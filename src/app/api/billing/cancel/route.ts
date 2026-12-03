import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized, publicUser } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/billing/cancel
 *
 * Cancels the current subscription and moves the account back to the Free
 * plan. Data is never deleted — campaigns, leads and briefs are kept; they
 * simply become read-only where they exceed Free limits.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "billing-cancel", max: 10, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  if (user.plan === "free") {
    return NextResponse.json({ error: "You are already on the Free plan." }, { status: 409 });
  }

  try {
    const updated = await db.user.update({
      where: { id: user.id },
      data: { plan: "free" },
    });
    await logAudit(user.id, AUDIT.PLAN_CHANGED, `${user.plan} -> free (subscription cancelled)`, req);
    return NextResponse.json({ user: publicUser(updated) });
  } catch (err) {
    console.error("billing cancel error", err);
    return NextResponse.json({ error: "Could not cancel the subscription. Please try again." }, { status: 500 });
  }
}
