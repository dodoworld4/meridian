import "server-only";
import { randomUUID } from "node:crypto";
import type { CampaignJob } from "@prisma/client";
import { send } from "@vercel/queue";
import { after } from "next/server";
import { accountForUser } from "@/lib/account";
import { logAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { begin, itemsOf, makeItem, progress } from "./work-items";
import { briefStep, searchStep, signalStep, targetStep, targetIds, type CommitStep } from "./job-steps";

export const active = ["queued", "running"];
export const progressFields = {
  items: true, nextRunAt: true, targetRunId: true, targetUrl: true,
  id: true, phase: true, status: true, requested: true, found: true, round: true,
  total: true, cursor: true, saved: true, preliminary: true, failed: true, warning: true, updatedAt: true,
} as const;
export function jobStatus(campaignId: string, lane = "work") {
  return db.campaignJob.findUnique({ where: { campaignId_lane: { campaignId, lane } }, select: progressFields });
}

type Options = {
  phase: "search" | "research" | "signals" | "target";
  targetUrl?: string;
  requested?: number;
  researchAfter?: boolean;
  ids?: string[];
  force?: boolean;
  daily?: boolean;
};

export class JobError extends Error {
  constructor(message: string, readonly status = 409) { super(message); }
}

export async function startJob(campaignId: string, userId: string, options: Options) {
  const member = await accountForUser(userId);
  if (!member || member.user.blockedAt || member.role !== "ADMIN") throw new JobError("Admin access required.", 403);
  if (!member.active) throw new JobError("Activate your plan to continue.", 402);
  const lane = options.phase === "signals" || options.phase === "target" ? options.phase : "work";
  const job = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${campaignId} FOR UPDATE`;
    const campaign = await tx.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign || campaign.accountId !== member.account.id) throw new JobError("Campaign not found.", 404);
    if (campaign.status === "archived") throw new JobError("Unarchive this campaign first.");
    const current = await tx.campaignJob.findUnique({ where: { campaignId_lane: { campaignId, lane } } });
    if (current && active.includes(current.status)) throw new JobError("A run is already in progress.");
    if (options.daily && current?.status === "completed" &&
        current.createdAt.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)) return null;
    const lookup = options.phase === "search" || options.phase === "target";
    const prospectIds = lookup ? [] :
      await targetIds(tx, campaignId, options.phase, options.ids, options.force);
    if (!prospectIds.length && !lookup) {
      throw new JobError(lane === "signals" ? "Watch or research a prospect first." : "No eligible leads to research.", 422);
    }
    const items = lookup ? [makeItem(options.phase, options.targetUrl || "Find leads")] :
      (await tx.prospect.findMany({ where: { campaignId, id: { in: prospectIds } }, select: { id: true, name: true } }))
        .map(p => makeItem(p.id, p.name));
    if (current) await tx.campaignJob.delete({ where: { id: current.id } });
    return tx.campaignJob.create({ data: {
      userId, campaignId, lane, phase: options.phase, requested: options.requested,
      items, targetUrl: options.targetUrl, researchAfter: options.researchAfter, prospectIds, total: items.length, force: options.force,
    }, select: progressFields });
  });
  if (!job) return null;
  try {
    await dispatch(job.id);
  } catch {
    await failJob(job.id, "Background delivery failed. Retry this run.");
    throw new JobError("Could not start the background worker. Retry shortly.", 503);
  }
  return job;
}

export async function failJob(id: string, warning: string) {
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "CampaignJob" WHERE id = ${id} FOR UPDATE`;
    const job = await tx.campaignJob.findFirst({ where: { id, status: { in: active } } });
    if (!job) return;
    const items = itemsOf(job);
    for (const item of items) {
      if (item.status === "done" || item.status === "needs attention") continue;
      delete item.callPreview;
      item.status = "needs attention";
      item.message = warning;
      delete item.retryAt;
    }
    await tx.campaignJob.update({ where: { id },
      data: { ...progress(items), warning, status: "failed", leaseUntil: null, token: null } });
  });
}

// A queue message contains only a run ID. All authority, inputs and progress live in Postgres.
export async function dispatch(id: string, delaySeconds = 0) {
  if (process.env.VERCEL === "1") {
    await send("meridian-research", { id }, { delaySeconds });
  } else {
    after(async () => {
      let attempts = 0;
      for (;;) {
        try {
          if (!await runStep(id, new Headers())) return;
          const delay = await nextDelay(id);
          if (delay) await new Promise(resolve => setTimeout(resolve, delay * 1000));
          attempts = 0;
        } catch (error) {
          if (++attempts >= 3) return failJob(id, failureMessage(error));
          await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
        }
      }
    });
  }
}

export async function nextDelay(id: string) {
  const job = await db.campaignJob.findUnique({ where: { id }, select: { nextRunAt: true } });
  return Math.max(0, Math.ceil(((job?.nextRunAt?.getTime() || 0) - Date.now()) / 1000));
}

export async function retryItem(campaignId: string, userId: string, id: string, itemId: string) {
  const member = await accountForUser(userId);
  if (!member?.active || member.role !== "ADMIN" || member.user.blockedAt) throw new JobError("Admin access required.", 403);
  const job = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${campaignId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "CampaignJob" WHERE id = ${id} AND "campaignId" = ${campaignId} FOR UPDATE`;
    const run = await tx.campaignJob.findFirst({ where: { id, campaignId, campaign: {
      accountId: member.account.id, status: { not: "archived" },
    } } });
    if (!run || run.userId !== userId) throw new JobError("Run unavailable.", 404);
    const items = itemsOf(run);
    const item = items.find(i => i.id === itemId);
    if (run.status === "cancelled" || !item || !["needs attention","retrying"].includes(item.status) || run.token)
      throw new JobError("Wait for this group to finish, then retry.");
    item.status = "queued";
    item.attempts = 0;
    delete item.retryAt;
    delete item.message;
    return tx.campaignJob.update({ where: { id }, data: { ...progress(items), status: "queued", nextRunAt: null }, select: progressFields });
  });
  try { await dispatch(id); } catch {
    await failJob(id, "Could not deliver the retry. Try again.");
    throw new JobError("Could not deliver the retry.", 503);
  }
  return job;
}

export function failureMessage(error: unknown) {
  return error instanceof Error && error.message === "Web search unavailable"
    ? "Web search is unavailable. Check search provider access and retry."
    : "Processing stopped after repeated errors. Saved results are available. Retry the remaining leads.";
}

export async function runStep(id: string, headers: Headers) {
  const startedAt = Date.now();
  const token = randomUUID();
  const claimed = await db.campaignJob.updateMany({
    where: { id, status: { in: active }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
    data: { status: "running", token, leaseUntil: new Date(Date.now() + 150_000) },
  });
  if (!claimed.count) {
    const current = await db.campaignJob.findUnique({ where: { id } });
    if (current && active.includes(current.status)) throw new BusyJob();
    return false;
  }
  const job = await db.campaignJob.findUnique({ where: { id }, include: { campaign: true } });
  if (!job || job.token !== token) return false;
  try {
    const { campaign } = job;
    const member = await accountForUser(job.userId);
    if (!member?.active || member.user.blockedAt || member.role !== "ADMIN" ||
        member.account.id !== campaign.accountId || campaign.status === "archived") {
      await failJob(id, "Campaign or account access changed. Run stopped.");
      return false;
    }
    const items = itemsOf(job);
    const recovering = job.phase === "research" && items.some(item => item.throttled);
    const selected = begin(items, job.phase === "search" || job.phase === "target" ? 1 : recovering ? 2 : 6);
    const marked = await db.campaignJob.updateMany({ where: { id, token, status: "running" }, data: { items } });
    if (!marked.count) return false;
    const preparedAt = Date.now();
    const commit: CommitStep = !selected.length ? async () => progress(items)
      : job.phase === "search" ? await searchStep(job, campaign, headers, selected[0])
      : job.phase === "target" ? await targetStep(job, campaign, headers, selected[0])
      : job.phase === "signals" ? await signalStep(job, campaign, items, selected)
      : await briefStep(job, campaign, member, items, selected);
    const processedAt = Date.now();
    const next = await commitStep(job, token, commit);
    console.info("research.step_timing", { phase: job.phase, count: selected.length,
      setupMs: preparedAt - startedAt, workMs: processedAt - preparedAt, commitMs: Date.now() - processedAt });
    if (!next) return false;
    if (!active.includes(next.status)) {
      console.info("research.run_finished", { phase: next.phase, status: next.status, found: next.found, saved: next.saved, incomplete: next.failed });
      await logAudit(job.userId, "campaign." + job.lane + "." + next.status,
        campaign.id + " found=" + next.found + " saved=" + next.saved + " incomplete=" + next.failed);
      return false;
    }
    return true;
  } catch (error) {
    await db.campaignJob.updateMany({ where: { id, token }, data: { token: null, leaseUntil: null, status: "queued" } });
    throw error;
  }
}

export class BusyJob extends Error {}

// No database connection is held while upstream providers run. Recheck the lease,
// targeting and cancellation before saving results, usage and the cursor together.
async function commitStep(job: CampaignJob & { campaign: import("@prisma/client").Campaign }, token: string, commit: CommitStep) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${job.campaignId} FOR UPDATE`;
    const owns = await tx.campaignJob.updateMany({ where: { id: job.id, token, status: "running" },
      data: { token: null, leaseUntil: null, status: "queued" } });
    if (!owns.count) return null;
    const current = await tx.campaign.findUniqueOrThrow({ where: { id: job.campaignId } });
    const changed = current.status === "archived" || current.accountId !== job.campaign.accountId ||
      current.brief !== job.campaign.brief || current.filtersJson !== job.campaign.filtersJson;
    const data = changed ? { status: "failed", warning: "Campaign changed. Restart with the new targeting." } : await commit(tx);
    return tx.campaignJob.update({ where: { id: job.id }, data, select: progressFields });
  }, { timeout: 15_000 });
}
