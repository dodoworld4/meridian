import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { JobError, startJob, jobStatus } from "@/lib/research/jobs";
import { accountForUser } from "@/lib/account";

export const runtime = "nodejs";
const FEED_SIZE = 100;
const PROSPECT_SELECT = { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } as const;

interface SignalProspect {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  score: number;
  tier: string;
  status: string;
}

interface SignalRow {
  id: string;
  campaignId: string;
  prospectId: string;
  type: string;
  headline: string;
  detail: string;
  severity: string;
  detectedAt: Date;
  sourceUrl: string | null;
  publishedAt: Date | null;
}

/* The Signal model stores prospectId as a scalar (no Prisma relation), so the
   prospect card data is joined in a second query and stitched here. */
const ORPHAN_PROSPECT: SignalProspect = {
  id: "",
  name: "Removed lead",
  title: null,
  company: null,
  score: 0,
  tier: "pending",
  status: "archived",
};

function toDto(signal: SignalRow, prospect: SignalProspect | undefined) {
  return {
    id: signal.id,
    campaignId: signal.campaignId,
    prospectId: signal.prospectId,
    type: signal.type,
    headline: signal.headline,
    detail: signal.detail,
    severity: signal.severity,
    detectedAt: signal.detectedAt.toISOString(),
    sourceUrl: signal.sourceUrl,
    publishedAt: signal.publishedAt?.toISOString() ?? null,
    prospect: prospect ?? { ...ORPHAN_PROSPECT, id: signal.prospectId },
  };
}

/* Shared feed loader — same shape returned by GET and the refresh POST. */
async function loadFeed(campaignId: string) {
  const signals = await db.signal.findMany({
    where: { campaignId },
    orderBy: [{ detectedAt: "desc" }],
    take: FEED_SIZE,
  });

  const prospectIds = Array.from(new Set(signals.map((s) => s.prospectId)));
  const prospects = prospectIds.length
    ? await db.prospect.findMany({ where: { campaignId, id: { in: prospectIds } }, select: PROSPECT_SELECT })
    : [];
  const prospectById = new Map<string, SignalProspect>(prospects.map((p) => [p.id, p]));

  const rows = signals.map((s) => toDto(s, prospectById.get(s.prospectId)));

  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.type] = (counts[row.type] || 0) + 1;

  const watched = await db.prospect.count({ where: { campaignId, watchedAt: { not: null } } });
  const job = await jobStatus(campaignId, "signals");
  const lastRefreshAt = job?.status === "completed" ? job.updatedAt.toISOString() : null;
  return { signals: rows, lastRefreshAt, counts, watched, job };
}

/* GET — signal feed for a campaign: newest 100 rows + per-type counts + watched-lead count */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const member = await accountForUser(user.id);
  const campaign = await db.campaign.findUnique({ where: { id }, include: { shares: true } });
  if (!member || !campaign || campaign.accountId !== member.account.id ||
      (member.role !== "ADMIN" && !campaign.shares.some(s => s.userId === user.id))) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const feed = await loadFeed(id);
  return NextResponse.json(feed);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "signals", max: 6, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  try {
    await startJob(id, user.id, { phase: "signals" });
    return NextResponse.json(await loadFeed(id), { status: 202 });
  } catch (err) {
    if (err instanceof JobError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Could not start signal refresh." }, { status: 503 });
  }
}
