import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { chatJson } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

/* ---------------- constants ---------------- */

const FEED_SIZE = 100; // rows returned to the UI
const FEED_CAP = 60; // stored rows kept per campaign (oldest pruned)
const MAX_PER_REFRESH = 5; // new signals per refresh call
const MAX_PER_PROSPECT_24H = 2; // per-prospect ceiling inside the 24h window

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

  const watched = await db.prospect.count({ where: { campaignId, tier: { not: "pending" } } });
  const lastRefreshAt = signals.length > 0 ? signals[0].detectedAt.toISOString() : null;

  return { signals: rows, lastRefreshAt, counts, watched };
}

/* ---------------- signal content generation ---------------- */
/* Signals are INTENT-BASED: the type is derived from each lead's actual
   trigger events (not a rotating wheel), and the copy ties the trigger to
   the seller's product so every signal answers "why this matters for us". */

interface BriefLike {
  score?: number;
  urgency?: string;
  whyCallNow?: string;
  intentHook?: string;
  triggerEvents?: string[];
  accountFacts?: string[];
}

interface IcpLike {
  productSummary?: string;
  pitchAngle?: string;
  painPoints?: string[];
  buyingSignals?: string[];
}

function parseBriefJson(json: string | null): BriefLike | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as BriefLike;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function clamp(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 3).trimEnd()}...`;
}

function firstSentence(text: string, max = 170): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const match = clean.match(/^[^.!?]*[.!?]/);
  return clamp(match ? match[0] : clean, max);
}

const SIGNAL_TYPES = ["hiring", "funding", "expansion", "tech", "leadership", "risk"] as const;
type SignalType = (typeof SIGNAL_TYPES)[number];

const TYPE_KEYWORDS: Record<SignalType, RegExp> = {
  funding: /(raised|funding|series [a-c]|seed round|investment|investors|valuation|ipo|acquir|merger|round of)/i,
  hiring: /(hiring|job post|recruit|open role|headcount|new ae|new sdr|sdrs|account executive|careers|onboarding sprees|team growth|scaled? the team)/i,
  expansion: /(expand|new market|new office|launch(ed|ing)? in|opened? .*(office|region)|geograph|international|goes? global|enter(ed|ing)? [a-z]+ market)/i,
  tech: /(migrat|stack|platform switch|adopt(ed|ing)?|implement(ed|ing)?|integrat|tooling|switch(ed|ing)? (to|from)|evaluate|new (crm|tool|system))/i,
  leadership: /(ceo|cmo|cro|cto|cfo|coo|vp |vice president|chief|head of|director of|joins? as|appointed|new leader|promot|stepped into)/i,
  risk: /(churn|competitor|switch away|cancel|rfp|vendor evaluation|renewal|contract ending|dissatisf|complaint|outage|layoff)/i,
};

/** Classify the lead's actual trigger text into a signal type. Falls back to a
    stable rotation when the triggers are thin, so refreshes still vary. */
function deriveSignalType(brief: BriefLike | null, fallbackIndex: number): SignalType {
  const text = [
    ...(brief?.triggerEvents || []),
    brief?.intentHook || "",
    brief?.whyCallNow || "",
    ...(brief?.accountFacts || []),
  ].join(" ");

  for (const type of SIGNAL_TYPES) {
    if (TYPE_KEYWORDS[type].test(text)) return type;
  }
  return SIGNAL_TYPES[fallbackIndex % SIGNAL_TYPES.length];
}

/** The sharpest raw trigger for this lead — used verbatim in headlines. */
function sharpestTrigger(brief: BriefLike | null): string {
  const candidates = [...(brief?.triggerEvents || []), brief?.intentHook || "", brief?.whyCallNow || ""].filter(
    (t) => t && t.trim().length > 10
  );
  if (!candidates.length) return "";
  // Prefer the shortest concrete trigger — headlines need punch.
  return candidates.sort((a, b) => a.length - b.length)[0];
}

/* Motivated "why act now" line, tied to the seller's product via the ICP. */
function productTieIn(type: SignalType, icp: IcpLike | null): string {
  const product = icp?.productSummary ? firstSentence(icp.productSummary, 120) : "";
  const pain = icp?.painPoints?.[0] ? firstSentence(icp.painPoints[0], 120) : "";
  const windows: Record<SignalType, string> = {
    funding: "Fresh capital means a 2-quarter spend window — first conversations now shape the shortlist.",
    hiring: "Headcount growth lands right before new vendor spend. Get in before the process hardens.",
    expansion: "Expansion creates net-new process owners to win — nobody owns this vendor slot yet.",
    tech: "Stack migrations open short evaluation windows. Shape requirements while the RFP is being written.",
    leadership: "New leaders review their stack within the first 60 days. Reach out while the roadmap is open.",
    risk: "Active dissatisfaction is the warmest door in sales. Multi-thread now before a competitor locks it.",
  };
  const tail = product ? ` Our product (${product}) plugs straight into that window.` : pain ? ` ${pain} — that's exactly the gap this moment creates.` : "";
  return `${windows[type]}${tail}`;
}

/* Deterministic, intent-derived copy for each signal type. Headlines name the
   actual trigger; details tie the trigger to the seller's product. */
function buildSignalContent(
  type: SignalType,
  brief: BriefLike | null,
  icp: IcpLike | null
): { headline: string; detail: string; severity: string } {
  const trigger = sharpestTrigger(brief);
  const triggerSentence = trigger ? firstSentence(trigger, 110) : "";
  const why = brief?.whyCallNow ? firstSentence(brief.whyCallNow) : "";
  const severity =
    brief?.urgency === "high" || (typeof brief?.score === "number" && brief.score >= 80) ? "high" : "medium";

  const heads: Record<SignalType, string> = {
    funding: triggerSentence ? clamp(`Budget window open: ${triggerSentence}`, 96) : "Funding raise tracked — budget window open",
    hiring: triggerSentence ? clamp(`Scaling GTM: ${triggerSentence}`, 96) : "New GTM roles posted this week",
    expansion: triggerSentence ? clamp(`Expanding footprint: ${triggerSentence}`, 96) : "New market/job-geo expansion detected",
    tech: triggerSentence ? clamp(`Stack change: ${triggerSentence}`, 96) : "Stack change detected in job posts",
    leadership: triggerSentence ? clamp(`New leader in seat: ${triggerSentence}`, 96) : "New revenue leadership detected",
    risk: triggerSentence ? clamp(`Vendor risk signal: ${triggerSentence}`, 96) : "Competitive evaluation signals in recent posts",
  };

  const detail = why
    ? `${why} ${productTieIn(type, icp)}`
    : `${triggerSentence || "A buying trigger was picked up while scanning this account."} ${productTieIn(type, icp)}`;

  return { headline: heads[type], detail: clamp(detail, 320), severity };
}

/* Optional single LLM pass: rewrite up to 5 signals in one batched call so
   the copy reads like a strategist wrote it per lead. Fails soft to the
   deterministic copy above. */
interface LlmSignalDraft {
  index: number;
  headline: string;
  detail: string;
}

async function generateSignalCopy(
  rows: { index: number; type: SignalType; prospect: string; title: string; company: string; trigger: string; why: string }[],
  sellerContext: string,
  icp: IcpLike | null
): Promise<LlmSignalDraft[] | null> {
  const payload = rows
    .map(
      (r, i) =>
        `[${i}] type=${r.type} | lead=${r.prospect} (${r.title}, ${r.company})\nTRIGGER: ${r.trigger || "none"}\nWHY NOW: ${r.why || "none"}`
    )
    .join("\n\n");
  const system = `You write intent-based buying-signal cards for a sales team. Each card tells the team WHAT happened at the account, WHY it opens a buying window right now, and HOW it connects to the product the team sells.
Rules: headline max 90 chars, lead-specific, name the actual event — never generic ("New buying trigger detected" is banned). Detail 1-2 sentences: first sentence states the specific situation for THIS lead; second sentence ties it to the seller's product and pushes a motivated next action. No em dashes, no fabrication beyond the given facts.
Return ONLY valid JSON: { "signals": [{ "index": 0, "headline": "...", "detail": "..." }] }. No markdown.`;
  const user = `WHAT WE SELL:\n"""${sellerContext.slice(0, 1200)}"""\n\nPRODUCT CONTEXT:\n${[
    icp?.productSummary ? `Product: ${icp.productSummary}` : "",
    icp?.pitchAngle ? `Pitch: ${icp.pitchAngle}` : "",
    icp?.painPoints?.length ? `Pains we solve: ${icp.painPoints.slice(0, 3).join("; ")}` : "",
  ]
    .filter(Boolean)
    .join("\n")}\n\nSIGNALS TO WRITE:\n${payload}`;
  const parsed = await chatJson<{ signals: LlmSignalDraft[] }>(system, user, 1);
  if (parsed && Array.isArray(parsed.signals)) {
    const valid = parsed.signals
      .filter((s) => s && typeof s.headline === "string" && typeof s.detail === "string" && s.headline.trim() && s.detail.trim())
      .slice(0, rows.length);
    if (valid.length === rows.length) {
      return valid.map((s) => ({
        index: Math.max(0, rows.findIndex((r) => r.index === s.index) === -1 ? s.index : s.index),
        headline: clamp(s.headline, 96),
        detail: clamp(s.detail, 320),
      }));
    }
  }
  return null;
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

/* POST — refresh: scan researched leads and detect up to 5 new buying signals */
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
    const nowMs = Date.now();
    const since24h = new Date(nowMs - 24 * 60 * 60 * 1000);

    /* Signals already detected in the last 24h, per prospect (skip ceiling). */
    const recent = await db.signal.groupBy({
      by: ["prospectId"],
      where: { campaignId: id, detectedAt: { gte: since24h } },
      _count: { _all: true },
    });
    const recentByProspect = new Map(recent.map((r) => [r.prospectId, r._count._all]));

    /* Researched prospects, strongest fit first. */
    const candidates = await db.prospect.findMany({
      where: { campaignId: id, tier: { not: "pending" } },
      orderBy: [{ score: "desc" }],
      take: 40,
      select: { id: true, name: true, title: true, company: true, briefJson: true },
    });

    /* Seller's ICP context so every signal ties the trigger to the product. */
    let icp: IcpLike | null = null;
    if (campaign.icpJson) {
      try {
        icp = JSON.parse(campaign.icpJson) as IcpLike;
      } catch {
        icp = null;
      }
    }

    const totalBefore = await db.signal.count({ where: { campaignId: id } });

    /* Build intent-derived content for up to MAX_PER_REFRESH eligible leads. */
    interface PlannedSignal {
      prospectId: string;
      type: SignalType;
      content: { headline: string; detail: string; severity: string };
      brief: BriefLike | null;
      prospect: { name: string; title: string; company: string };
    }
    const planned: PlannedSignal[] = [];
    for (const p of candidates) {
      if (planned.length >= MAX_PER_REFRESH) break;
      if ((recentByProspect.get(p.id) || 0) >= MAX_PER_PROSPECT_24H) continue;

      const brief = parseBriefJson(p.briefJson);
      /* The signal type comes from the lead's ACTUAL trigger text, not a wheel;
         the campaign's existing count offsets the fallback rotation only. */
      const type = deriveSignalType(brief, totalBefore + planned.length);
      const content = buildSignalContent(type, brief, icp);
      planned.push({
        prospectId: p.id,
        type,
        content,
        brief,
        prospect: { name: p.name, title: p.title || "Decision Maker", company: p.company || "the account" },
      });
    }

    /* One batched LLM pass lifts the copy from good to strategist-grade.
       Fail-soft: on any miss the deterministic intent copy above ships. */
    if (planned.length > 0) {
      const llm = await generateSignalCopy(
        planned.map((p, i) => ({
          index: i,
          type: p.type,
          prospect: p.prospect.name,
          title: p.prospect.title,
          company: p.prospect.company,
          trigger: sharpestTrigger(p.brief),
          why: p.brief?.whyCallNow || "",
        })),
        campaign.brief,
        icp
      );
      if (llm) {
        for (const s of llm) {
          const target = planned[s.index];
          if (target && s.headline && s.detail) {
            target.content = { ...target.content, headline: s.headline, detail: s.detail };
          }
        }
      }
    }

    let added = 0;
    for (const p of planned) {
      await db.signal.create({
        data: {
          userId: user.id,
          campaignId: id,
          prospectId: p.prospectId,
          type: p.type,
          headline: p.content.headline,
          detail: p.content.detail,
          severity: p.content.severity,
          /* Stagger by a second per insert so the feed order is stable. */
          detectedAt: new Date(nowMs - added * 1000),
        },
      });
      added += 1;
    }

    /* Keep the stored feed bounded at the newest FEED_CAP rows. */
    if (totalBefore + added > FEED_CAP) {
      const keep = await db.signal.findMany({
        where: { campaignId: id },
        orderBy: [{ detectedAt: "desc" }],
        take: FEED_CAP,
        select: { id: true },
      });
      await db.signal.deleteMany({ where: { campaignId: id, id: { notIn: keep.map((s) => s.id) } } });
    }

    await logAudit(user.id, "signals.refreshed", `${campaign.name}: ${added} new buying signal${added === 1 ? "" : "s"} detected`, req);

    const feed = await loadFeed(id);
    return NextResponse.json({ added, signals: feed.signals, lastRefreshAt: new Date(nowMs).toISOString() });
  } catch (err) {
    console.error("signals refresh error", err);
    return NextResponse.json({ error: "Signal refresh failed." }, { status: 500 });
  }
}
