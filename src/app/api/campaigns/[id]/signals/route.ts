import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { createHash } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

/* ---------------- constants ---------------- */

const FEED_SIZE = 100; // rows returned to the UI
const MAX_PER_REFRESH = 5; // new saved triggers per refresh call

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
    ? await db.prospect.findMany({ where: { id: { in: prospectIds } }, select: PROSPECT_SELECT })
    : [];
  const prospectById = new Map<string, SignalProspect>(prospects.map((p) => [p.id, p]));

  const rows = signals.map((s) => toDto(s, prospectById.get(s.prospectId)));

  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.type] = (counts[row.type] || 0) + 1;

  const watched = await db.prospect.count({ where: { campaignId, watchedAt: { not: null } } });
  const lastRefreshAt = signals.length > 0 ? signals[0].detectedAt.toISOString() : null;

  return { signals: rows, lastRefreshAt, counts, watched };
}

const SIGNAL_TYPES = {
  hiring: /\b(hiring|job postings?|open roles?|recruiting)\b/i,
  funding: /\b(funding|raised|seed round|series [a-e]|investment round)\b/i,
  expansion: /\b(expansion|new office|new market|expanded)\b/i,
  tech: /\b(migration|adopted|implemented|platform switch)\b/i,
  leadership: /\b(appointed|promoted|named|joins? as|new leadership)\b/i,
  risk: /\b(layoffs?|outage|churn|vendor evaluation)\b/i,
};

function readTriggers(json: string | null): string[] {
  if (!json) return [];
  try {
    const brief = JSON.parse(json);
    if (!Array.isArray(brief?.sources) || !brief.sources.some(
      (source: { url?: unknown } | null) => typeof source?.url === "string" && /^https?:\/\//i.test(source.url)
    )) return [];
    if (!Array.isArray(brief.triggerEvents)) return [];
    return brief.triggerEvents.flatMap((trigger: unknown) =>
      typeof trigger === "string" && trigger.trim() ? [trigger.replace(/\s+/g, " ").trim().slice(0, 320)] : []
    );
  } catch {
    return [];
  }
}

/* GET — signal feed for a campaign: newest 100 rows + per-type counts + watched-lead count */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const feed = await loadFeed(id);
  return NextResponse.json(feed);
}

/* POST — add up to five signals from saved research briefs */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "signals", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  try {
    const [candidates, existing] = await Promise.all([
      db.prospect.findMany({
        where: { campaignId: id, briefJson: { not: null }, status: { in: ["researched", "contacted", "qualified"] } },
        orderBy: [{ watchedAt: { sort: "desc", nulls: "last" } }, { score: "desc" }],
        select: { id: true, briefJson: true },
      }),
      db.signal.findMany({ where: { campaignId: id }, select: { id: true } }),
    ]);
    const seen = new Set(existing.map((row) => row.id));
    const checkedAt = new Date();
    const planned: Array<{
      id: string; userId: string; campaignId: string; prospectId: string;
      type: string; headline: string; detail: string; severity: string; detectedAt: Date;
    }> = [];
    for (const lead of candidates) {
      if (planned.length >= MAX_PER_REFRESH) break;
      for (const trigger of readTriggers(lead.briefJson)) {
        const type = Object.entries(SIGNAL_TYPES).find(([, pattern]) => pattern.test(trigger))?.[0];
        if (!type) continue;
        const signalId = createHash("sha256").update(JSON.stringify([id, lead.id, trigger.toLowerCase()])).digest("hex");
        if (seen.has(signalId)) continue;
        planned.push({
          id: signalId, userId: user.id, campaignId: id, prospectId: lead.id, type,
          headline: trigger.length <= 96 ? trigger : trigger.slice(0, 93).trimEnd() + "…",
          detail: trigger + " Review the sources in the prospect brief before using this in outreach.",
          severity: "medium", detectedAt: checkedAt,
        });
        break;
      }
    }

    const { count: added } = planned.length
      ? await db.signal.createMany({ data: planned, skipDuplicates: true })
      : { count: 0 };

    await logAudit(user.id, "signals.refreshed", `${campaign.name}: ${added} saved research signals added`, req);
    const feed = await loadFeed(id);
    return NextResponse.json({ ...feed, added, lastRefreshAt: checkedAt.toISOString() });
  } catch (err) {
    console.error("signals refresh error", err);
    return NextResponse.json({ error: "Signal refresh failed." }, { status: 500 });
  }
}
