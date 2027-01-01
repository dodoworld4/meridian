import { loadSeller } from "@/lib/seller-knowledge-server";
import { playbookGuidance, sellerPrompt } from "@/lib/seller-knowledge";
import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import type { Campaign, CampaignJob, Prisma } from "@prisma/client";
import { accountUsage, chargeBrief, type accountForUser } from "@/lib/account";
import { recordBriefCost, withCostContext } from "@/lib/cost";
import { track } from "@/lib/events";
import { analyzeIcp, tierForScore, verifyCompanyConstraints } from "@/lib/ai";
import { applyConfirmedBuyer, buyerContext, recentLeadSignal } from "@/lib/campaign-intelligence";
import { callableOutcome, rejectionContext, signalFromHits, targetCandidates } from "@/lib/campaign-intelligence-server";
import { enrichPublicEmails, sourceCampaignLeads } from "@/lib/campaign-leads";
import { db } from "@/lib/db";
import { parseFiltersJson } from "@/lib/filters";
import { validPhase } from "./progressive";
import { complete, generateBrief } from "@/lib/ai/index";
import { makeItem, progress, rawSources, rateLimitedRetry, retry, type WorkItem } from "./work-items";
import type { CompanyConstraintCheck, IcpAnalysis } from "@/lib/types";
import { researchProspect } from "./index";
import { canonicalUrlKey } from "./urls";
import { webSearch } from "./web-search";

type Membership = NonNullable<Awaited<ReturnType<typeof accountForUser>>>;
export type CommitStep = (tx: Prisma.TransactionClient) => Promise<Prisma.CampaignJobUpdateInput>;
const callable = { OR: [...callableOutcome.OR] };
const pending = () => ({ OR: [{ briefPending: true }, { status: "new" }, { status: "researching", updatedAt: { lt: new Date(Date.now() - 120_000) } }] });
export const monitored = { AND: [callable, { OR: [
  { watchedAt: { not: null } }, { status: { in: ["researched", "contacted", "qualified"] } },
] }] };
export async function targetIds(tx: Prisma.TransactionClient, campaignId: string, phase: string, ids?: string[], force = false) {
  const eligible = phase === "signals" ? monitored : { AND: [callable, force ? { status: { not: "researching" } } : pending()] };
  const rows = await tx.prospect.findMany({
    where: { campaignId, ...eligible, ...(ids && { id: { in: ids } }) },
    select: { id: true }, orderBy: [{ watchedAt: { sort: "desc", nulls: "last" } }, { company: "asc" }, { id: "asc" }],
  });
  return rows.map(p => p.id);
}

function profile(campaign: Campaign) {
  let icp: IcpAnalysis | null = null;
  try { icp = JSON.parse(campaign.icpJson || "null"); } catch { /* rebuild from targeting */ }
  return applyConfirmedBuyer(icp, campaign.buyerIcp);
}

const key = (p: { name: string; company?: string | null }) =>
  [p.name, p.company || ""].map(s => s.trim().replace(/\s+/g, " ").toLowerCase()).join("|");

type StoredLead = {
  id: string; name: string; company: string;
  website: string | null; sourceUrl: string | null; notes: string | null;
};

function scheduleAfterResponse(task: () => Promise<void>) {
  const run = () => task().catch(error =>
    console.warn("campaign.lead_enrichment_failed", { error: error instanceof Error ? error.name : "Error" }));
  try { after(run); } catch { void run(); }
}

async function enrichStoredLeadEmails(leads: StoredLead[]) {
  await enrichPublicEmails(leads, {
    budgetMs: 6_000,
    onFound: async (lead, found) => {
      const notes = lead.notes?.replace(/Email not publicly verified/i, "Public email found via " + found.source) ?? null;
      await db.prospect.updateMany({
        where: { id: lead.id, email: null },
        data: { email: found.email.slice(0, 160), ...(notes ? { notes: notes.slice(0, 2_000) } : {}) },
      });
    },
  });
}

export async function searchStep(job: CampaignJob, campaign: Campaign, headers: Headers, item: WorkItem): Promise<CommitStep> {
  const id = campaign.id;
  const learned = await rejectionContext(id);
  const icp = profile(campaign) ?? await analyzeIcp(campaign.name,
    [buyerContext(campaign.brief, campaign.buyerIcp), learned].join("\n"), parseFiltersJson(campaign.filtersJson), headers);
  if (!icp) throw new Error("ICP unavailable");
  const existing = await db.prospect.findMany({ where: { campaignId: id }, select: { name: true, company: true } });
  const previous = item.raw;
  delete item.raw;
  const candidates = await sourceCampaignLeads(icp, job.requested - job.found, new Set(existing.map(key)), headers, learned, job.round * 12,
    hits => { item.raw = rawSources(hits); }, hits => {
      if (hits.some(h => h.olderResults)) item.message = "Using older results.";
      else if (!item.message && hits.some(h => h.usingBackup)) item.message = "Using a backup source.";
    }).catch(() => null);
  if (!candidates) {
    // A real outage: retry soon instead of waiting out the exponential backoff.
    if (previous) item.raw = previous;
    retry(item, "Search sources temporarily unavailable.");
    if (item.status === "retrying") item.retryAt = Date.now() + 4_000;
    return async () => progress([item]);
  }
  return async tx => {
    const current = await tx.prospect.findMany({ where: { campaignId: id }, select: { name: true, company: true, email: true } });
    const names = new Set(current.map(key));
    const emails = new Set(current.map(p => p.email?.toLowerCase()));
    const rows = candidates.flatMap(c => {
      const email = c.email?.slice(0, 160) || null;
      if (names.has(key(c)) || (email && emails.has(email.toLowerCase()))) return [];
      names.add(key(c));
      if (email) emails.add(email.toLowerCase());
      return [{
        campaignId: id, name: c.name.slice(0, 120), title: c.title?.slice(0, 160) || null,
        company: c.company.slice(0, 160), location: c.location?.slice(0, 120) || null,
        industry: c.industry?.slice(0, 120) || null, companySize: c.companySize?.slice(0, 60) || null,
        website: c.website?.slice(0, 200) || null, email, source: "ai", sourceUrl: c.sourceUrl || null,
        evidence: c.whyMatch || null,
        notes: [c.whyMatch && "Why matched: " + c.whyMatch, c.sourceUrl && "Source: " + c.sourceUrl,
          c.website && "Company website: " + c.website,
          email ? "Public email found via " + (c.emailSource || c.sourceUrl || "public web") : "Email not publicly verified"].filter(Boolean).join(" — "),
      }];
    });
    if (rows.length) {
      const created = await tx.prospect.createManyAndReturn({ data: rows, select: {
        id: true, name: true, company: true, website: true, sourceUrl: true, notes: true,
      } });
      await tx.activityEvent.createMany({ data: created.map(p => ({
        prospectId: p.id, campaignId: id, userId: job.userId, type: "created", message: "Sourced by AI web research",
      })) });
      const leads = created.flatMap(p => p.company ? [{
        id: p.id, name: p.name, company: p.company, website: p.website, sourceUrl: p.sourceUrl, notes: p.notes,
      }] : []);
      // Enrich public emails after the leads are visible and the response is
      // released, so slow company sites never hold up sourcing.
      if (leads.length) scheduleAfterResponse(() => enrichStoredLeadEmails(leads));
    }
    const latest = await tx.campaign.findUniqueOrThrow({ where: { id } });
    const mix = new Set(latest.sourceMix?.split(",").map(s => s.trim()).filter(Boolean));
    if (rows.length) mix.add("ai");
    await tx.campaign.update({ where: { id }, data: {
      status: "active", sourceMix: [...mix].join(", ") || null, icpJson: JSON.stringify(icp),
    } });
    const found = job.found + rows.length;
    const emptyRounds = rows.length ? 0 : job.emptyRounds + 1;
    const round = job.round + 1;
    const finished = found >= job.requested || round >= 8 || emptyRounds >= 2;
    if (!finished) {
      item.status = "queued"; item.attempts = 0;
      return { found, emptyRounds, round, items: [item], nextRunAt: null };
    }
    item.status = "done";
    const warning = found < job.requested ? "Public sources supported fewer new contacts than requested. Try another title or region." : null;
    const prospectIds = job.researchAfter ? await targetIds(tx, id, "research") : [];
    const labels = await tx.prospect.findMany({ where: { campaignId: id, id: { in: prospectIds } }, select: { id: true, name: true } });
    const followup = labels.map(p => makeItem(p.id, p.name));
    return { ...progress(followup.length ? followup : [item]), found, round, warning, prospectIds,
      ...(prospectIds.length ? { phase: "research" } : { status: "completed" }) };
  };
}

// Keep the lease, charges and cursor atomic while isolating a bad row in Postgres.
// The loop is serial within this transaction, so only one savepoint is active.
async function saveItem(tx: Prisma.TransactionClient, item: WorkItem, write: () => Promise<number>) {
  const pending = item.pending;
  await tx.$executeRaw`SAVEPOINT save_item`;
  try {
    const count = await write();
    await tx.$executeRaw`RELEASE SAVEPOINT save_item`;
    return count;
  } catch (error) {
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT save_item`;
    await tx.$executeRaw`RELEASE SAVEPOINT save_item`;
    console.error("research.item_write_failed", { code: (error as {code?: string})?.code || "unknown" });
    if (pending) item.pending = true;
    else delete item.pending;
    retry(item, "Could not save this item. Other results are saved.");
    return 0;
  }
}

export async function briefStep(job: CampaignJob, campaign: Campaign, member: Membership, items: WorkItem[], selected: WorkItem[]): Promise<CommitStep> {
  const accountId = member.account.id;
  const available = member.limits.briefs - await accountUsage(accountId, member.plan);
  if (available <= 0) {
    for (const item of items) if (item.status !== "done") retry(item, "Brief allowance reached.", true);
    return async () => ({ ...progress(items), saved: job.saved });
  }
  const group = selected.slice(0, available);
  for (const rest of selected.slice(group.length)) { rest.status = "queued"; rest.attempts--; }
  const [prospects, rejections, seller] = await Promise.all([
    db.prospect.findMany({ where: {
      id: { in: group.map(i => i.id) }, campaignId: campaign.id, AND: [callable, { OR: [{status: {not:"researching"}}, {updatedAt:{lt:new Date(Date.now() - 120000)}}] }],
    } }),
    rejectionContext(campaign.id),
    loadSeller(accountId,campaign.id),
  ]);
  const sellerContext = sellerPrompt(seller.profile,[rejections, buyerContext(campaign.brief, campaign.buyerIcp)].filter(Boolean).join("\n"));
  const icp = profile(campaign);
  const companySize = icp?.companySize?.trim() || "";
  const constraintChecks = new Map<string, Promise<CompanyConstraintCheck | null>>();
  const checkConstraints = (company: string) => {
    if (!companySize || !company.trim()) return Promise.resolve(null);
    const cached = constraintChecks.get(company);
    if (cached) return cached;
    const pending = verifyCompanyConstraints(company, companySize, new Headers()).catch(() => null);
    constraintChecks.set(company, pending);
    return pending;
  };
  const results = await Promise.allSettled(group.map(async item => {
    const prospect = prospects.find(p => p.id === item.id);
    if (!prospect || (!job.force && !item.pending && !prospect.briefPending && !["new", "researching"].includes(prospect.status))) return null;
    item.label = prospect.name;
    let backup = false, resumeAt = 0;
    const [costed, constraintCheck] = await Promise.all([
      withCostContext(() =>
        researchProspect({ ...prospect, icp }, {
          onThrottle: ms => { resumeAt = Date.now() + ms; },
          batch: true, force: job.force && !item.pending, sellerContext,
          complete: (system, prompt) => generateBrief(system, prompt, () => { backup = true; }),
          progressive: {
            write: (phase, system, prompt) => complete(system, prompt, {
              task: phase === "call" ? "brief-call" : "brief-details",
              timeoutMs: phase === "call" ? 32000 : 42000,
              maxTokens: phase === "call" ? 1200 : 2400,
              validate: raw => validPhase(phase, raw),
              onBackup: () => { backup = true; },
            }),
            publish: async call => {
              // Patch just this item under the worker lease. Sibling previews may
              // arrive concurrently. The final commit replaces all temporary data.
              const index = items.indexOf(item);
              const preview = JSON.stringify({ ...call, ...playbookGuidance(seller.profile,call.meetingAsk), usingBackup: backup || call.usingBackup });
              await db.$executeRaw`
                UPDATE "CampaignJob" SET "items" = jsonb_set("items",
                  ARRAY[${String(index)}, 'callPreview']::text[], to_jsonb(${preview}::text)),
                  "updatedAt" = clock_timestamp() AT TIME ZONE 'UTC'
                WHERE "id" = ${job.id} AND "campaignId" = ${campaign.id}
                  AND "status" = 'running' AND "token" = ${job.token}
                  AND "items" -> (${index}::int) ->> 'id' = ${prospect.id}
              `;
            },
          },
        }),
      ),
      checkConstraints(prospect.company || ""),
    ]);
    const { result: brief, sample: costSample } = costed;
    brief.usingBackup ||= backup;
    Object.assign(brief,playbookGuidance(seller.profile,brief.meetingAsk));
    if (constraintCheck && (!constraintCheck.verified || constraintCheck.sources.length)) brief.constraintCheck = constraintCheck;
    return { prospect, brief, costSample, resumeAt };
  }));
  return async tx => {
    let saved = job.saved, pauseUntil = 0;
    for (const [index, result] of results.entries()) {
      const row = group[index];
      if (result.status === "rejected") {
        const absent = result.reason?.message === "No public research evidence found.";
        retry(row, absent ? "No matching public evidence. Check the lead details." : "Sources temporarily unavailable.", absent);
        continue;
      }
      if (!result.value) { retry(row, "Lead unavailable or already processed.", true); continue; }
      const { prospect: p, brief, costSample, resumeAt } = result.value;
      saved += await saveItem(tx, row, async () => {
        const limited = brief.generationMode === "evidence-only";
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Prospect" WHERE id = ${p.id} FOR UPDATE`;
        const current = locked.length && await tx.prospect.findUnique({ where: { id: p.id } });
        if (!current || current.campaignId !== campaign.id || current.updatedAt.getTime() !== p.updatedAt.getTime()) {
          retry(row, "Lead changed during research.", true); return 0;
        }
        if (limited) {
          row.pending = true;
          if (resumeAt) {
            pauseUntil = Math.max(pauseUntil, resumeAt);
            rateLimitedRetry(row, pauseUntil);
          } else retry(row, "Brief pending. Evidence saved without charge.");
          // Preserve any previous full brief while a refreshed one is pending.
          if (p.briefJson && !p.briefJson.includes('"generationMode":"evidence-only"')) {
            await tx.prospect.update({ where: { id: p.id }, data: { briefPending: true } });
            return 0;
          }
        } else {
          const charge = await chargeBrief(tx, accountId);
          if (!charge.ok) {
            if (charge.code === "limit" || charge.code === "expired") {
              await track("limit_hit", { userId: job.userId, accountId, campaignId: campaign.id, prospectId: p.id, meta: { kind: "briefs", reason: charge.code } });
            }
            retry(row, charge.reason || "Brief allowance reached.", true); return 0;
          }
          await recordBriefCost(tx, { accountId, campaignId: campaign.id, prospectId: p.id, plan: charge.plan, month: charge.month, sample: costSample });
          row.pending = false;
          row.status = "done";
          row.message = brief.detailStatus === "unavailable" ? "Call brief saved. Additional details unavailable." : brief.olderResults ? "Using older results." : brief.usingBackup ? "Using a backup source." : "";
        }
        await tx.prospect.update({ where: { id: p.id }, data: {
          status: ["new", "researching"].includes(p.status) ? "researched" : p.status,
          briefPending: limited, score: brief.score, tier: limited ? "pending" : tierForScore(brief.score),
          briefJson: JSON.stringify(brief), recentSignal: brief.recentSignal,
        } });
        if (!limited || row.attempts === 1) await tx.activityEvent.create({ data: {
          prospectId: p.id, campaignId: campaign.id, userId: job.userId, type: "researched",
          message: limited ? "Brief pending. Evidence saved without charge." : "AI brief generated — priority score " + brief.score + "/100",
        } });
        return limited ? 0 : 1;
      });
    }
    const next = progress(items);
    if (pauseUntil && next.status === "queued") {
      next.nextRunAt = new Date(Math.max(pauseUntil, next.nextRunAt instanceof Date ? next.nextRunAt.getTime() : 0));
      next.warning = "AI rate limit reached. Research will resume automatically.";
    }
    return { ...next, saved };
  };
}

export async function targetStep(job: CampaignJob, campaign: Campaign, headers: Headers, item: WorkItem): Promise<CommitStep> {
  const website = job.targetUrl!;
  try {
    const candidates = await targetCandidates(website, buyerContext(campaign.brief, campaign.buyerIcp),
      await rejectionContext(campaign.id), headers, hits => { item.raw = rawSources(hits); });
    item.status = "done";
    item.message = item.raw?.some(h => h.olderResults) ? "Using older results." : "";
    if (candidates.length) delete item.raw;
    return async tx => {
      const result = await tx.targetAccountRun.create({ data: {
        campaignId: campaign.id, userId: job.userId, candidates, expiresAt: new Date(Date.now() + 1800000),
      } });
      return { ...progress([item]), targetRunId: result.id, saved: candidates.length };
    };
  } catch {
    retry(item, item.raw?.length ? "Unverified results. Checking names and roles." : "Account sources temporarily unavailable.");
    return async () => progress([item]);
  }
}

export async function signalStep(job: CampaignJob, campaign: Campaign, items: WorkItem[], selected: WorkItem[]): Promise<CommitStep> {
  const ids = selected.map(i => i.id);
  const leads = await db.prospect.findMany({ where: { id: { in: ids }, campaignId: campaign.id, ...monitored } });
  const byCompany = new Map<string, ReturnType<typeof webSearch>>();
  const checks = await Promise.allSettled(leads.map(async p => {
    const subject = (p.company || p.name).trim().replace(/"/g, "");
    const query = '"' + subject + '" (funding OR hiring OR appoints OR expansion OR launches OR acquisition OR layoffs)';
    let search = byCompany.get(query);
    if (!search) {
      search = webSearch(query, { task: "news", limit: 12, recencyDays: 30, retry: true, runId: job.id });
      byCompany.set(query, search);
    }
    const hits = await search;
    const row = selected.find(i => i.id === p.id)!;
    row.label = p.name;
    row.status = "done";
    row.message = hits.some(h => h.olderResults) ? "Using older results." : hits.some(h => h.usingBackup) ? "Using a backup source." : "";
    const signals = hits.flatMap(hit => {
      const signal = signalFromHits([hit], p.name, p.company || "");
      return signal && Date.parse(signal.date) >= Date.now() - 30 * 86400000 ? [signal] : [];
    }).sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
    return { p, signals, older: hits.some(h => h.olderResults) };
  }));
  for (const row of selected) if (row.status === "running") {
    const missing = !leads.some(p => p.id === row.id);
    retry(row, missing ? "No longer monitored." : "News sources temporarily unavailable.", missing);
  }
  return async tx => {
    let added = 0;
    for (const check of checks) {
      if (check.status === "rejected") continue;
      const { p, signals, older } = check.value;
      if (!signals.length) continue;
      added += await saveItem(tx, selected.find(row => row.id === p.id)!, async () => {
        const live = await tx.prospect.findFirst({ where: { id: p.id, campaignId: campaign.id, company: p.company, name: p.name, ...monitored } });
        if (!live) return 0;
        const inserted = await tx.signal.createMany({ skipDuplicates: true, data: signals.map(signal => ({
          id: createHash("sha256").update(JSON.stringify([campaign.id, p.id, canonicalUrlKey(new URL(signal.url)), signal.date])).digest("hex"),
          campaignId: campaign.id, prospectId: p.id, userId: job.userId, type: signal.kind,
          headline: signal.headline, sourceUrl: signal.url, publishedAt: new Date(signal.date),
          detail: (older ? "Using older results. " : "") + "Published " + signal.date + " by " + new URL(signal.url).hostname,
        })) });
        const previous = recentLeadSignal(live.recentSignal);
        if (!previous || previous.date < signals[0].date) {
          await tx.prospect.updateMany({ where: { id: p.id, updatedAt: live.updatedAt }, data: { recentSignal: signals[0] } });
        }
        return inserted.count;
      });
    }
    return { ...progress(items), saved: job.saved + added };
  };
}
