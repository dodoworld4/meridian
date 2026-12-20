import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { commandRecommendation } from "@/lib/ai";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

const OUTREACH_STATUSES = ["pending", "approved", "sent", "replied", "meeting", "nurture"] as const;
const REPLY_INTENTS = ["high_intent", "info", "not_now", "ooo", "negative"] as const;

function formatPipeline(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

function topKeywords(entries: string[], limit: number): string[] {
  const freq = new Map<string, number>();
  for (const raw of entries) {
    const key = raw.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!key) continue;
    freq.set(key, (freq.get(key) || 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([text, count]) => (count > 1 ? `${text} (${count}x)` : text));
}

/* GET — org-wide Command Center aggregates + AI recommendation + Sales Memory */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const view = req.nextUrl.searchParams.get("view");
  const includeDetails = view !== "recommendation";
  try {
    const [campaigns, meetings, notes, sentRows, repliedRows, funnelMeetingNotes] = await Promise.all([
      db.campaign.findMany({
        where: { userId: user.id },
        select: {
          prospects: { select: { id: true, status: true, tier: true, industry: true, outcome: true } },
          outreach: { select: { status: true, replyIntent: true, replyText: true } },
        },
      }),
      db.meetingNote.count({ where: { userId: user.id } }),
      includeDetails ? db.meetingNote.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { summaryJson: true },
      }) : Promise.resolve([]),
      includeDetails ? db.outreach.findMany({
        where: { userId: user.id, status: { in: ["sent", "replied", "meeting"] } },
        select: { prospectId: true },
      }) : Promise.resolve([]),
      includeDetails ? db.outreach.findMany({
        where: { userId: user.id, OR: [{ replyIntent: { not: null } }, { status: { in: ["replied", "meeting"] } }] },
        select: { prospectId: true },
      }) : Promise.resolve([]),
      includeDetails ? db.meetingNote.findMany({ where: { userId: user.id }, select: { prospectId: true }, distinct: ["prospectId"] }) : Promise.resolve([]),
    ]);

    const prospects = campaigns.flatMap((c) => c.prospects);
    const outreach = campaigns.flatMap((c) => c.outreach);
    const researched = prospects.filter((p) => ["researched", "contacted", "qualified", "meeting"].includes(p.status)).length;
    const hot = prospects.filter((p) => p.tier === "hot" && p.outcome !== "not_a_fit").length;

    const outreachByStatus: Record<string, number> = {};
    for (const s of OUTREACH_STATUSES) outreachByStatus[s] = outreach.filter((o) => o.status === s).length;

    const replied = outreach.filter((o) => Boolean(o.replyText));
    const withIntent = outreach.filter((o) => o.replyIntent);
    const repliesByIntent: Record<string, number> = {};
    for (const i of REPLY_INTENTS) repliesByIntent[i] = withIntent.filter((o) => o.replyIntent === i).length;

    const pipelineValue = meetings * 8000 + hot * 1200;

    /* Top segments by industry with conversion = researched / total */
    const byIndustry = new Map<string, { total: number; researched: number }>();
    for (const p of prospects) {
      const key = (p.industry || "Other").trim() || "Other";
      const bucket = byIndustry.get(key) || { total: 0, researched: 0 };
      bucket.total++;
      if (["researched", "contacted", "qualified", "meeting"].includes(p.status)) bucket.researched++;
      byIndustry.set(key, bucket);
    }
    const segments = Array.from(byIndustry.entries())
      .map(([industry, v]) => ({
        industry,
        total: v.total,
        researched: v.researched,
        conversion: v.total > 0 ? Math.round((v.researched / v.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

        /* ---------------- AI recommendation (fail-soft) ---------------- */
    const statsText = `campaigns: ${campaigns.length}; prospects: ${prospects.length}; researched: ${researched}; hot leads: ${hot}; outreach sent: ${outreachByStatus.sent}; pending approval: ${outreachByStatus.pending}; replies: ${replied.length} (high_intent ${repliesByIntent.high_intent}); meetings: ${meetings}; top industry: ${segments[0]?.industry || "n/a"}`;
    const recommendation = view === "summary"
      ? null
      : await commandRecommendation(statsText, campaigns.length + meetings);
    if (view === "recommendation") {
      return NextResponse.json({ recommendation });
    }

    /* Contacted = status-based ∪ outreach-based, merged by prospect id in JS */
    const contactedIds = new Set<string>();
    for (const p of prospects) {
      if (["contacted", "qualified", "meeting"].includes(p.status)) contactedIds.add(p.id);
    }
    for (const o of sentRows) contactedIds.add(o.prospectId);

    /* Meeting = status "meeting" ∪ any MeetingNote row */
    const meetingIds = new Set(funnelMeetingNotes.map((n) => n.prospectId));
    for (const p of prospects) if (p.status === "meeting") meetingIds.add(p.id);

    const funnelRaw: { stage: string; label: string; value: number }[] = [
      { stage: "researched", label: "Researched", value: prospects.filter((p) => p.tier !== "pending").length },
      { stage: "contacted", label: "Contacted", value: contactedIds.size },
      { stage: "replied", label: "Replied", value: new Set(repliedRows.map((o) => o.prospectId)).size },
      { stage: "qualified", label: "Qualified", value: prospects.filter((p) => p.status === "qualified" || p.status === "meeting").length },
      { stage: "meeting", label: "Meeting", value: meetingIds.size },
    ];
    /* Keep the funnel honest and monotonic: propagate later stages upward so a
       booked meeting lifts qualification/reply/contacted counts (stages are
       cumulative milestones), rather than hiding real wins behind clamp-downs. */
    const funnel: { stage: string; label: string; value: number }[] = [];
    let laterStage = 0;
    for (let i = funnelRaw.length - 1; i >= 0; i--) {
      const row = funnelRaw[i];
      const lifted = i === funnelRaw.length - 1 ? row.value : Math.max(row.value, laterStage);
      laterStage = lifted;
      funnel.unshift({ ...row, value: lifted });
    }

    /* ---------------- Sales Memory (from meeting summaries) ---------------- */
    const painPoints: string[] = [];
    const objections: string[] = [];
    const nextSteps: string[] = [];
    for (const n of notes) {
      try {
        const s = JSON.parse(n.summaryJson) as { painPoints?: string[]; objections?: string[]; nextSteps?: string[] };
        painPoints.push(...(s.painPoints || []).slice(0, 5));
        objections.push(...(s.objections || []).slice(0, 3));
        nextSteps.push(...(s.nextSteps || []).slice(0, 4));
      } catch {
        /* skip malformed summary */
      }
    }
    const resonate: string[] = [];
    const totalReplies = withIntent.length;
    const highIntent = repliesByIntent.high_intent || 0;
    if (totalReplies > 0) {
      resonate.push(
        highIntent > 0
          ? `${highIntent} of ${totalReplies} replies show high intent — trigger-based openers are landing`
          : `${totalReplies} replies so far, none high-intent yet — tighten the why-call-now angle`
      );
      if ((repliesByIntent.info || 0) > 0) resonate.push(`${repliesByIntent.info} repl${repliesByIntent.info === 1 ? "y asks" : "ies ask"} for more detail — lead with one concrete proof point`);
      if ((repliesByIntent.not_now || 0) > 0) resonate.push(`${repliesByIntent.not_now} repl${repliesByIntent.not_now === 1 ? "y says" : "ies say"} not-now — park in nurture and set a revisit reminder`);
    }
    const stalling: string[] = [];
    if ((repliesByIntent.ooo || 0) > 0) stalling.push(`${repliesByIntent.ooo} conversation${repliesByIntent.ooo === 1 ? " is" : "s are"} waiting on out-of-office callbacks`);
    if (outreachByStatus.pending > 0) stalling.push(`${outreachByStatus.pending} draft${outreachByStatus.pending === 1 ? " sits" : "s sit"} unapproved — nothing ships until they clear review`);
    if (outreachByStatus.nurture > 0) stalling.push(`${outreachByStatus.nurture} thread${outreachByStatus.nurture === 1 ? " is" : "s are"} parked in nurture`);
    const stallingFromNotes = topKeywords(objections, 2);
    if (stallingFromNotes.length === 0 && stalling.length === 0) stalling.push("No stalls detected yet — keep the queue moving");

    return NextResponse.json({
      totals: {
        campaigns: campaigns.length,
        prospects: prospects.length,
        researched,
        hot,
        meetings,
        replies: replied.length,
        outreach: outreachByStatus,
        repliesByIntent,
      },
      pipeline: {
        value: pipelineValue,
        label: formatPipeline(pipelineValue),
        basis: "meetings × $8K + hot leads × $1.2K",
      },
      segments,
      funnel,
      recommendation,
      memory: {
        painPoints: topKeywords(painPoints, 5),
        objections: topKeywords(objections, 4),
        nextSteps: topKeywords(nextSteps, 5),
        resonate: resonate.slice(0, 3),
        stalling: stalling.slice(0, 3),
        meetingCount: notes.length,
      },
    });
  } catch (err) {
    console.error("command-center error", err);
    return NextResponse.json({ error: "Command Center data failed to load." }, { status: 500 });
  }
}
