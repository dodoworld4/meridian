import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { campaignCreateSchema, parseBody } from "@/lib/validation";
import { composeBrief, normalizeFilters, parseFiltersJson } from "@/lib/filters";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const campaigns = await db.campaign.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { prospects: true } },
      prospects: { select: { tier: true, status: true, score: true } },
    },
  });
  const data = campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    brief: c.brief,
    status: c.status,
    sourceMix: c.sourceMix,
    /* Fields declared on CampaignDto — null here; full payloads come from /api/campaigns/[id]. */
    filters: parseFiltersJson(c.filtersJson),
    icpJson: null,
    bookingJson: null,
    hasIcp: Boolean(c.icpJson),
    prospectCount: c._count.prospects,
    hot: c.prospects.filter((p) => p.tier === "hot").length,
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
  return NextResponse.json({ campaigns: data });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "campaign-create", max: 30, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, campaignCreateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { name, brief, filters } = parsed.data;
  const cleanFilters = normalizeFilters(filters);

  try {
    const plan = getPlan(user.plan);
    const count = await db.campaign.count({ where: { userId: user.id, status: { not: "archived" } } });
    if (count >= plan.campaigns) {
      return NextResponse.json(
        { error: `Your ${plan.name} plan allows ${plan.campaigns} active campaigns. Upgrade or archive one to continue.` },
        { status: 402 }
      );
    }
    /* The composed brief (structured filters + optional free-form notes) is stored in
       Campaign.brief so every downstream consumer (ICP analysis, sourcing, research,
       Apollo/Lusha sync) keeps consuming the exact same field with zero changes. */
    const composedBrief = composeBrief(cleanFilters, brief) || brief.trim();
    const campaign = await db.campaign.create({
      data: {
        userId: user.id,
        name,
        brief: composedBrief,
        filtersJson: JSON.stringify(cleanFilters),
      },
    });
    await logAudit(user.id, AUDIT.CAMPAIGN_CREATED, campaign.name, req);
    return NextResponse.json({ campaign });
  } catch (err) {
    console.error("campaign create error", err);
    return NextResponse.json({ error: "Could not create campaign." }, { status: 500 });
  }
}
