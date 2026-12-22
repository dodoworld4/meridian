import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";
import { FUNNEL_EVENTS } from "@/lib/events";

export const runtime = "nodejs";

/** GET /api/admin/funnel — one-screen funnel counts, all time and last 30 days. */
export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const since = new Date(Date.now() - 30 * 86_400_000);
  const [allTime, recent] = await Promise.all([
    db.funnelEvent.groupBy({ by: ["name"], _count: { _all: true } }),
    db.funnelEvent.groupBy({ by: ["name"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
  ]);
  const allMap = new Map(allTime.map((row) => [row.name, row._count._all]));
  const recentMap = new Map(recent.map((row) => [row.name, row._count._all]));
  const events = FUNNEL_EVENTS.map((name) => ({ name, all: allMap.get(name) ?? 0, last30: recentMap.get(name) ?? 0 }));

  return NextResponse.json(
    { events, generatedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
