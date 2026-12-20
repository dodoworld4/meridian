import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser, accountUsage } from "@/lib/account";
import { getPlan } from "@/lib/plans";
import { getWorkspaceUsage } from "@/lib/workspace-usage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  const [campaigns, meetingCount, usage] = await Promise.all([
    db.campaign.findMany({
    where: { accountId: membership.account.id },
    select: {
      id: true,
      name: true,
      createdAt: true,
      prospects: { select: { status: true, tier: true, score: true, source: true, createdAt: true, outcome: true } },
    },
    }),
    db.meetingNote.count({ where: { userId: user.id } }),
    getWorkspaceUsage(user.id),
  ]);
  const prospects = campaigns.flatMap((c) => c.prospects);

  const researchedCount = prospects.filter((p) => ["researched", "contacted", "qualified", "meeting"].includes(p.status)).length;
  const contactedCount = prospects.filter((p) => ["contacted", "qualified", "meeting"].includes(p.status)).length;
  const qualifiedCount = prospects.filter((p) => p.status === "qualified" || p.status === "meeting").length;
  const meetingProspects = prospects.filter((p) => p.status === "meeting").length;

  // Score distribution across researched leads
  const scored = prospects.filter((p) => p.score > 0);
  const distribution = [
    { bucket: "0-39", label: "Low", count: 0 },
    { bucket: "40-59", label: "Weak", count: 0 },
    { bucket: "60-74", label: "Fair", count: 0 },
    { bucket: "75-84", label: "Strong", count: 0 },
    { bucket: "85-100", label: "Hot", count: 0 },
  ];
  for (const p of scored) {
    if (p.score >= 85) distribution[4].count++;
    else if (p.score >= 75) distribution[3].count++;
    else if (p.score >= 60) distribution[2].count++;
    else if (p.score >= 40) distribution[1].count++;
    else distribution[0].count++;
  }

  // Leads added per day, last 7 days
  const now = Date.now();
  const weekly: { day: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const start = new Date(now - i * 86400000);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86400000);
    const count = prospects.filter((p) => p.createdAt >= start && p.createdAt < end).length;
    weekly.push({ day: start.toLocaleDateString("en-US", { weekday: "short" }), count });
  }

  return NextResponse.json({
    stats: {
      campaigns: campaigns.length,
      campaignLimit: membership.limits.campaigns,
      prospects: prospects.length,
      monthlyLimit: membership.limits.briefs,
      researched: researchedCount,
      researchRunsThisMonth: await accountUsage(membership.account.id, membership.plan),
      webProspectsThisMonth: usage.webSourced,
      hot: prospects.filter((p) => p.tier === "hot" && p.outcome !== "not_a_fit").length,
      warm: prospects.filter((p) => p.tier === "warm").length,
      cold: prospects.filter((p) => p.tier === "cold").length,
      contacted: contactedCount,
      qualified: qualifiedCount,
      meetings: Math.max(meetingProspects, meetingCount),
      avgScore: prospects.length ? Math.round(prospects.reduce((a, p) => a + p.score, 0) / prospects.length) : 0,
      bySource: {
        ai: prospects.filter((p) => p.source === "ai").length,
        csv: prospects.filter((p) => p.source === "csv").length,
        apollo: prospects.filter((p) => p.source === "apollo").length,
        lusha: prospects.filter((p) => p.source === "lusha").length,
        inbound: prospects.filter((p) => p.source === "inbound").length,
        manual: prospects.filter((p) => p.source === "manual").length,
      },
      funnel: [
        { stage: "Sourced", value: prospects.length },
        { stage: "Researched", value: researchedCount },
        { stage: "Contacted", value: contactedCount },
        { stage: "Qualified", value: qualifiedCount },
        { stage: "Meetings", value: Math.max(meetingProspects, meetingCount) },
      ],
      scoreDistribution: distribution,
      weekly,
    },
    plan: { ...getPlan(user.plan), id: membership.plan, name: membership.plan, price: membership.plan === "solo" ? 29 : membership.plan === "team" ? 79 : 0, campaigns: membership.limits.campaigns, monthlyLeads: membership.limits.briefs, seats: membership.limits.seats },
  });
}
