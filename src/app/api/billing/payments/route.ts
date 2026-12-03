import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPlan } from "@/lib/plans";

export const runtime = "nodejs";

/**
 * GET /api/billing/payments
 *
 * Returns the signed-in user's purchase history plus their current plan
 * config — powers the Plan & billing settings panel.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const payments = await db.payment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    plan: getPlan(user.plan),
    payments: payments.map((p) => ({
      id: p.id,
      plan: p.plan,
      cycle: p.cycle,
      amount: p.amount,
      status: p.status,
      provider: p.provider,
      reference: p.reference,
      createdAt: p.createdAt.toISOString(),
    })),
  });
}
