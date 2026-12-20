import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { computeDashboard, resolveWindow } from "@/lib/team-metrics";
import { guard } from "@/lib/rate-limit";

export const runtime = "nodejs";

const query = z.object({
  range: z.enum(["today", "7d", "30d", "custom"]).catch("7d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  campaign: z.string().max(80).catch(""),
  rep: z.string().max(80).catch(""),
});

/**
 * Manager dashboard: team + per-rep pipeline metrics for the account.
 * Admin only — the route sits outside the member allowlist in getSessionUser
 * and re-checks the role here, so the client can never read teammate data.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const limited = guard(req, { name: "team-dashboard", max: 120, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const { range, from, to, campaign, rep } = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const window = resolveWindow(range, from, to);
  const data = await computeDashboard({
    accountId: membership.account.id,
    campaignId: campaign || null,
    repId: rep || null,
    window,
  });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
