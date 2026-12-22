import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";
import { ALLOWANCE_RULE, planEconomics } from "@/lib/cost";
import { PAID_PLAN_IDS, PLAN_CATALOG } from "@/lib/entitlements";

export const runtime = "nodejs";

/** GET /api/admin/unit-economics — measured cost per brief, p50/p95 by plan, and dashboard alerts. */
export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const now = new Date();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const thresholdMicros = Number(process.env.COST_ALERT_DAILY_MICROS) || 10_000_000;

  const [samples, usages, todayCosts, pendingRequests] = await Promise.all([
    db.briefCost.findMany({ where: { createdAt: { gte: since } }, select: { plan: true, costMicros: true } }),
    db.accountUsage.findMany({
      where: { month },
      select: {
        accountId: true, briefs: true, costMicros: true,
        account: {
          select: {
            plan: true, pilot: true,
            users: { select: { email: true }, orderBy: { createdAt: "asc" }, take: 1 },
          },
        },
      },
    }),
    db.briefCost.groupBy({ by: ["accountId"], where: { createdAt: { gte: dayStart } }, _sum: { costMicros: true } }),
    db.planRequest.count({ where: { status: "pending" } }),
  ]);

  const byPlan = new Map<string, number[]>();
  for (const sample of samples) {
    const list = byPlan.get(sample.plan) ?? [];
    list.push(sample.costMicros);
    byPlan.set(sample.plan, list);
  }

  const plans = PAID_PLAN_IDS.map((id) => planEconomics(id, byPlan.get(id) ?? []));

  const alerts = todayCosts
    .filter((row) => (row._sum.costMicros ?? 0) > thresholdMicros)
    .sort((a, b) => (b._sum.costMicros ?? 0) - (a._sum.costMicros ?? 0))
    .slice(0, 20)
    .map((row) => {
      const usage = usages.find((item) => item.accountId === row.accountId);
      return {
        accountId: row.accountId,
        email: usage?.account.users[0]?.email ?? null,
        plan: usage?.account.plan ?? "unknown",
        todayMicros: row._sum.costMicros ?? 0,
        monthMicros: usage?.costMicros ?? 0,
        monthBriefs: usage?.briefs ?? 0,
      };
    });

  const monthTotals = usages.reduce(
    (acc, item) => ({ briefs: acc.briefs + item.briefs, costMicros: acc.costMicros + item.costMicros }),
    { briefs: 0, costMicros: 0 },
  );

  return NextResponse.json(
    {
      generatedAt: now.toISOString(),
      windowDays: 30,
      rule: ALLOWANCE_RULE,
      thresholdMicros,
      plans,
      totals: {
        ...monthTotals,
        avgMicros: monthTotals.briefs > 0 ? Math.round(monthTotals.costMicros / monthTotals.briefs) : 0,
        recentSamples: samples.length,
      },
      alerts,
      pendingRequests,
      catalog: PAID_PLAN_IDS.map((id) => ({
        plan: id,
        name: PLAN_CATALOG[id].name,
        monthly: PLAN_CATALOG[id].monthly,
        briefs: PLAN_CATALOG[id].briefs,
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
