import "server-only";
import { createHash } from "node:crypto";
import type { Campaign, CampaignJob, Prisma } from "@prisma/client";
import { accountUsage, chargeBrief, type accountForUser } from "@/lib/account";
import { analyzeIcp, tierForScore } from "@/lib/ai";
import { applyConfirmedBuyer, buyerContext, recentLeadSignal } from "@/lib/campaign-intelligence";
import { callableOutcome, rejectionContext, signalFromHits } from "@/lib/campaign-intelligence-server";
import { sourceCampaignLeads } from "@/lib/campaign-leads";
import { db } from "@/lib/db";
import { parseFiltersJson } from "@/lib/filters";
import { completeBrief } from "@/lib/llm";
import type { IcpAnalysis } from "@/lib/types";
import { researchProspect } from "./index";
import { canonicalUrlKey } from "./urls";
import { webSearch } from "./web-search";

type Membership = NonNullable<Awaited<ReturnType<typeof accountForUser>>>;
export type CommitStep = (tx: Prisma.TransactionClient) => Promise<Prisma.CampaignJobUpdateInput>;
const callable = { OR: [...callableOutcome.OR] };
const pending = () => ({ OR: [{ status: "new" }, { status: "researching", updatedAt: { lt: new Date(Date.now() - 120_000) } }] });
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

export async function searchStep(job: CampaignJob, campaign: Campaign, headers: Headers): Promise<CommitStep> {
  const id = campaign.id;
  const learned = await rejectionContext(id);
  const icp = profile(campaign) ?? await analyzeIcp(campaign.name,
    [buyerContext(campaign.brief, campaign.buyerIcp), learned].join("\n"), parseFiltersJson(campaign.filtersJson), headers);
  if (!icp) throw new Error("ICP unavailable");
  const existing = await db.prospect.findMany({ where: { campaignId: id }, select: { name: true, company: true } });
  const candidates = await sourceCampaignLeads(icp, job.requested - job.found, new Set(existing.map(key)), headers, learned, job.round * 12);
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
          c.website && "Company website: " + c.website, !email && "Email not publicly verified"].filter(Boolean).join(" — "),
      }];
    });
    if (rows.length) {
      const created = await tx.prospect.createManyAndReturn({ data: rows, select: { id: true } });
      await tx.activityEvent.createMany({ data: created.map(p => ({
        prospectId: p.id, campaignId: id, userId: job.userId, type: "created", message: "Sourced by AI web research",
      })) });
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
    if (!finished) return { found, emptyRounds, round };
    const warning = found < job.requested ? "Public sources supported fewer new contacts than requested. Try another title or region." : null;
    const prospectIds = job.researchAfter ? await targetIds(tx, id, "research") : [];
    return { found, round, warning, prospectIds, total: prospectIds.length,
      ...(prospectIds.length ? { phase: "research" } : { status: "completed" }) };
  };
}

export async function briefStep(job: CampaignJob, campaign: Campaign, member: Membership, headers: Headers): Promise<CommitStep> {
  const accountId = member.account.id;
  const available = member.limits.briefs - await accountUsage(accountId, member.plan);
  if (available <= 0) return async () => ({ status: "failed", warning: "Research brief limit reached. Upgrade or retry when the allowance resets." });
  const ids = job.prospectIds.slice(job.cursor, job.cursor + Math.min(available, 4));
  const prospects = await db.prospect.findMany({ where: { id: { in: ids }, campaignId: campaign.id,
    AND: [callable, job.force ? { status: { not: "researching" } } : pending()] } });
  const sellerContext = [await rejectionContext(campaign.id), buyerContext(campaign.brief, campaign.buyerIcp)].filter(Boolean).join("\n");
  const icp = profile(campaign);
  const results = await Promise.allSettled(prospects.map(async prospect => ({
    prospect, brief: await researchProspect({ ...prospect, icp }, {
      batch: true, force: job.force, sellerContext,
      complete: (system, prompt) => completeBrief(system, prompt, headers),
    }),
  })));
  if (results.length && results.every(r => r.status === "rejected" && r.reason?.message === "Web search unavailable")) {
    throw new Error("Web search unavailable");
  }
  return async tx => {
    let saved = job.saved, preliminary = job.preliminary;
    for (const result of results) {
      if (result.status !== "fulfilled") continue;
      const { prospect: p, brief } = result.value;
      const limited = brief.generationMode === "evidence-only";
      // Never replace a full brief with a degraded retry.
      if (limited && p.briefJson) continue;
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Prospect" WHERE id = ${p.id} FOR UPDATE`;
      const current = locked.length && await tx.prospect.findUnique({ where: { id: p.id } });
      if (!current || current.campaignId !== campaign.id || current.updatedAt.getTime() !== p.updatedAt.getTime()) continue;
      if (!limited) {
        const charge = await chargeBrief(tx, accountId);
        if (!charge.ok) return { saved, preliminary, status: "failed", warning: charge.reason };
      }
      const tier = limited ? "pending" : tierForScore(brief.score);
      await tx.prospect.update({ where: { id: p.id }, data: {
        status: ["new", "researching"].includes(p.status) ? "researched" : p.status,
        score: brief.score, tier, briefJson: JSON.stringify(brief), recentSignal: brief.recentSignal,
      } });
      await tx.activityEvent.create({ data: {
        prospectId: p.id, campaignId: campaign.id, userId: job.userId, type: "researched",
        message: limited ? "Preliminary evidence saved. No brief charged." : "AI brief generated — priority score " + brief.score + "/100",
      } });
      saved++;
      if (limited) preliminary++;
    }
    const cursor = job.cursor + ids.length;
    const failed = cursor - saved;
    return { saved, preliminary, cursor, failed, ...(cursor >= job.total && { status: "completed" }),
      ...(failed && { warning: "Some leads had no usable evidence, changed during research or could not be processed. Retry those leads." }) };
  };
}

export async function signalStep(job: CampaignJob, campaign: Campaign): Promise<CommitStep> {
  const ids = job.prospectIds.slice(job.cursor, job.cursor + 4);
  const leads = await db.prospect.findMany({ where: { id: { in: ids }, campaignId: campaign.id, ...monitored } });
  const byCompany = new Map<string, ReturnType<typeof webSearch>>();
  const checks = await Promise.allSettled(leads.map(async p => {
    const subject = (p.company || p.name).trim().replace(/"/g, "");
    const query = '"' + subject + '" (funding OR hiring OR appoints OR expansion OR launches OR acquisition OR layoffs)';
    let search = byCompany.get(query);
    if (!search) {
      search = webSearch(query, { limit: 12, recencyDays: 30, retry: true, runId: job.id });
      byCompany.set(query, search);
    }
    const hits = await search;
    const signals = hits.flatMap(hit => {
      const signal = signalFromHits([hit], p.name, p.company || "");
      return signal && Date.parse(signal.date) >= Date.now() - 30 * 86400000 ? [signal] : [];
    }).sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
    return { p, signals };
  }));
  if (checks.length && checks.every(r => r.status === "rejected")) throw new Error("Web search unavailable");
  return async tx => {
    let added = 0;
    for (const check of checks) {
      if (check.status === "rejected") continue;
      const { p, signals } = check.value;
      if (!signals.length) continue;
      const live = await tx.prospect.findFirst({ where: { id: p.id, campaignId: campaign.id, company: p.company, name: p.name, ...monitored } });
      if (!live) continue;
      const inserted = await tx.signal.createMany({ skipDuplicates: true, data: signals.map(signal => ({
        id: createHash("sha256").update(JSON.stringify([campaign.id, p.id, canonicalUrlKey(new URL(signal.url)), signal.date])).digest("hex"),
        campaignId: campaign.id, prospectId: p.id, userId: job.userId, type: signal.kind,
        headline: signal.headline, sourceUrl: signal.url, publishedAt: new Date(signal.date),
        detail: "Published " + signal.date + " by " + new URL(signal.url).hostname,
      })) });
      added += inserted.count;
      const previous = recentLeadSignal(live.recentSignal);
      if (!previous || previous.date < signals[0].date) {
        await tx.prospect.updateMany({ where: { id: p.id, updatedAt: live.updatedAt }, data: { recentSignal: signals[0] } });
      }
    }
    const cursor = job.cursor + ids.length;
    const failed = job.failed + checks.filter(r => r.status === "rejected").length;
    return { cursor, saved: job.saved + added, failed, ...(cursor >= job.total && { status: "completed" }),
      ...(failed && { warning: "Some leads could not be checked. Refresh to retry." }) };
  };
}
