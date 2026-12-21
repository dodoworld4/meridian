import "server-only";
import { randomUUID } from "node:crypto";
import type { CampaignJob } from "@prisma/client";
import { send } from "@vercel/queue";
import { after } from "next/server";
import { accountForUser } from "@/lib/account";
import { logAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { briefStep, searchStep, signalStep, targetIds, type CommitStep } from "./job-steps";

export const active = ["queued", "running"];
export const progressFields = {
  id: true, phase: true, status: true, requested: true, found: true, round: true,
  total: true, cursor: true, saved: true, preliminary: true, failed: true, warning: true, updatedAt: true,
} as const;
export function jobStatus(campaignId: string, lane = "work") {
  return db.campaignJob.findUnique({ where: { campaignId_lane: { campaignId, lane } }, select: progressFields });
}

type Options = {
  phase: "search" | "research" | "signals";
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
  const lane = options.phase === "signals" ? "signals" : "work";
  const job = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${campaignId} FOR UPDATE`;
    const campaign = await tx.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign || campaign.accountId !== member.account.id) throw new JobError("Campaign not found.", 404);
    if (campaign.status === "archived") throw new JobError("Unarchive this campaign first.");
    const current = await tx.campaignJob.findUnique({ where: { campaignId_lane: { campaignId, lane } } });
    if (current && active.includes(current.status)) throw new JobError("A run is already in progress.");
    if (options.daily && current?.status === "completed" &&
        current.createdAt.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)) return null;
    const prospectIds = options.phase === "search" ? [] :
      await targetIds(tx, campaignId, options.phase, options.ids, options.force);
    if (!prospectIds.length && options.phase !== "search") {
      throw new JobError(lane === "signals" ? "Watch or research a prospect first." : "No eligible leads to research.", 422);
    }
    if (current) await tx.campaignJob.delete({ where: { id: current.id } });
    return tx.campaignJob.create({ data: {
      userId, campaignId, lane, phase: options.phase, requested: options.requested,
      researchAfter: options.researchAfter, prospectIds, total: prospectIds.length, force: options.force,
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
  await db.campaignJob.updateMany({ where: { id, status: { in: active } },
    data: { warning, status: "failed", leaseUntil: null, token: null } });
}

// A queue message contains only a run ID. All authority, inputs and progress live in Postgres.
export async function dispatch(id: string) {
  if (process.env.VERCEL === "1") {
    await send("meridian-research", { id });
  } else {
    after(async () => {
      let attempts = 0;
      for (;;) {
        try {
          if (!await runStep(id, new Headers())) return;
          attempts = 0;
        } catch (error) {
          if (++attempts >= 3) return failJob(id, failureMessage(error));
          await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
        }
      }
    });
  }
}

export function failureMessage(error: unknown) {
  return error instanceof Error && error.message === "Web search unavailable"
    ? "Web search is unavailable. Check search provider access and retry."
    : "Processing stopped after repeated errors. Saved results are available. Retry the remaining leads.";
}

export async function runStep(id: string, headers: Headers) {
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
    const commit = job.phase === "search" ? await searchStep(job, campaign, headers)
      : job.phase === "signals" ? await signalStep(job, campaign)
      : await briefStep(job, campaign, member, headers);
    const next = await commitStep(job, token, commit);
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
