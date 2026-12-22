import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { canSelfServeCheckout } from "@/lib/billing";
import { db } from "@/lib/db";

export const runtime = "nodejs";

/**
 * GET /api/billing/portal
 *
 * Reports whether a self-serve customer portal is available and returns the
 * account's latest plan request. The settings screen uses this to show the
 * real state of billing instead of a button that does nothing.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });

  const latestRequest = await db.planRequest.findFirst({
    where: { accountId: membership.account.id },
    orderBy: { createdAt: "desc" },
  });

  const available = canSelfServeCheckout();
  return NextResponse.json(
    {
      available,
      plan: membership.plan,
      request: latestRequest
        ? {
            id: latestRequest.id,
            plan: latestRequest.plan,
            cycle: latestRequest.cycle,
            status: latestRequest.status,
            createdAt: latestRequest.createdAt.toISOString(),
          }
        : null,
      reason: available
        ? null
        : "Self-serve billing management is not open yet. Meridian activates plans after confirming payment.",
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/** POST /api/billing/portal — opens a portal session when available. */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  if (!canSelfServeCheckout()) {
    return NextResponse.json(
      { error: "The billing portal is not open yet. Meridian manages plan changes directly for now." },
      { status: 409 },
    );
  }
  return NextResponse.json({ error: "Billing portal sessions are not configured in this build." }, { status: 503 });
}
