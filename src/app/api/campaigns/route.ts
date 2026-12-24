import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser, activeCampaignCount, accountUsage } from "@/lib/account";
import { campaignCreateSchema, parseBody } from "@/lib/validation";
import { composeBrief, normalizeFilters, parseFiltersJson } from "@/lib/filters";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { track } from "@/lib/events";
import { withWebsiteSources } from "@/lib/campaign-intelligence-server";
import { inCallList, applyConfirmedBuyer } from "@/lib/campaign-intelligence";
import { campaignDescription } from "@/lib/campaign-description";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  const campaigns = await db.campaign.findMany({
    where: membership.role === "ADMIN" ? { accountId: membership.account.id } : { accountId: membership.account.id, shares: { some: { userId: user.id } } },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { prospects: true } },
      prospects: { select: { tier: true, status: true, score: true, outcome: true } },
    },
  });
  const data = campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    brief: c.brief,
    status: c.status,
    sourceMix: c.sourceMix,
    isSample: c.isSample,
    /* Fields declared on CampaignDto — null here; full payloads come from /api/campaigns/[id]. */
    filters: parseFiltersJson(c.filtersJson),
    icpJson: null,
    bookingJson: null,
    hasIcp: Boolean(c.icpJson),
    prospectCount: c._count.prospects,
    hot: c.prospects.filter((p) => p.tier === "hot" && inCallList(p.outcome)).length,
    warm: c.prospects.filter((p) => p.tier === "warm").length,
    cold: c.prospects.filter((p) => p.tier === "cold").length,
    researched: c.prospects.filter((p) => p.status === "researched" || p.status === "contacted" || p.status === "qualified").length,
    contacted: c.prospects.filter((p) => p.status === "contacted" || p.status === "qualified").length,
    avgScore: c.prospects.length
      ? Math.round(c.prospects.reduce((a, p) => a + p.score, 0) / c.prospects.length)
      : 0,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
  const [activeCampaigns, briefsUsed] = await Promise.all([activeCampaignCount(membership.account.id), accountUsage(membership.account.id, membership.plan)]);
  /* trialEndsAt powers the Today trial card's days-left readout (additive;
     every existing consumer of .usage ignores unknown fields). */
  return NextResponse.json({ campaigns: data, usage: { activeCampaigns, campaignLimit: membership.limits.campaigns, briefsUsed, briefLimit: membership.limits.briefs, plan: membership.plan, active: membership.active, trialEndsAt: membership.plan === "trial" ? membership.account.trialEndsAt : null } });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Only an account admin can create campaigns." }, { status: 403 });
  const limited = guard(req, { name: "campaign-create", max: 30, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, campaignCreateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { name, brief, filters, buyerIcp } = parsed.data;
  const cleanFilters = normalizeFilters(filters);

  try {
    /* The composed brief (structured filters + optional free-form notes) is stored in
       Campaign.brief so every downstream consumer (ICP analysis, sourcing, research,
       Apollo/Lusha sync) keeps consuming the exact same field with zero changes. */
    const confirmed = buyerIcp ? await withWebsiteSources(buyerIcp) : undefined;
    const composedBrief = composeBrief(cleanFilters, campaignDescription(brief, confirmed)) || brief.trim();
    const analysis = applyConfirmedBuyer(null, confirmed);
    const campaign = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${membership.account.id} FOR UPDATE`;
      const count = await tx.campaign.count({ where: { accountId: membership.account.id, status: { not: "archived" }, isSample: false } });
      if (membership.plan !== "unlimited" && count >= membership.limits.campaigns) return null;
      return tx.campaign.create({ data: { userId: user.id, accountId: membership.account.id, name, brief: composedBrief, filtersJson: JSON.stringify(cleanFilters), buyerIcp: confirmed, ...(analysis && { icpJson: JSON.stringify(analysis) }) } });
    });
    if (!campaign) {
      await track("limit_hit", { userId: user.id, accountId: membership.account.id, plan: membership.plan, meta: { kind: "campaigns" } });
      return NextResponse.json({ error: `Your ${membership.plan} plan allows ${membership.limits.campaigns} active campaigns. Upgrade or archive one to continue.`, upgrade: true }, { status: 402 });
    }
    await logAudit(user.id, AUDIT.CAMPAIGN_CREATED, campaign.name, req);
    await track("campaign_created", { userId: user.id, accountId: membership.account.id, campaignId: campaign.id, plan: membership.plan });
    return NextResponse.json({ campaign });
  } catch (err) {
    console.error("campaign create error", err);
    return NextResponse.json({ error: "Could not create campaign." }, { status: 500 });
  }
}
