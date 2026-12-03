import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized, publicUser } from "@/lib/auth";
import { checkoutSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { getPlan, isPaidPlan } from "@/lib/plans";

export const runtime = "nodejs";

/**
 * POST /api/billing/checkout
 *
 * Purchases a paid plan (pro | scale) for the signed-in user.
 *
 * Payments in this launch environment run through the sandbox provider:
 * the subscription activates instantly and a Payment receipt is recorded,
 * but no real card is charged. Swapping in Stripe later only requires
 * replacing the provider block below — the plan mutation stays identical.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // Sandbox checkout upgrades plans without charging anything. Keep it off in
  // production unless explicitly enabled (e.g. for a demo environment).
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_BILLING !== "1") {
    return NextResponse.json(
      { error: "Paid plans are not open yet. Join the waitlist or contact us for early access." },
      { status: 503 }
    );
  }

  // 10 purchases per hour per account — generous, but blocks abuse.
  const limited = guard(req, { name: "billing-checkout", max: 10, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, checkoutSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { plan: planId, cycle, cardLast4 } = parsed.data;

  if (!isPaidPlan(planId)) {
    return NextResponse.json({ error: "This plan cannot be purchased. Choose Pro or Scale." }, { status: 400 });
  }

  const plan = getPlan(planId);
  if (user.plan === planId) {
    return NextResponse.json(
      { error: `You are already on the ${plan.name} plan.` },
      { status: 409 }
    );
  }

  const amount = cycle === "annual" ? plan.priceAnnual * 12 * 100 : plan.price * 100;

  try {
    const payment = await db.$transaction(async (tx) => {
      const receipt = await tx.payment.create({
        data: {
          userId: user.id,
          plan: planId,
          cycle,
          amount,
          status: "paid",
          provider: "sandbox",
          reference: `sbx_${randomUUID().replace(/-/g, "")}`,
        },
      });
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { plan: planId },
      });
      return { receipt, updated };
    });

    await logAudit(
      user.id,
      AUDIT.PLAN_CHANGED,
      `${user.plan} -> ${planId} (sandbox checkout, ${cycle}, ref ${payment.receipt.reference}${cardLast4 ? `, card ****${cardLast4}` : ""})`,
      req
    );

    return NextResponse.json({
      user: publicUser(payment.updated),
      payment: {
        id: payment.receipt.id,
        plan: payment.receipt.plan,
        cycle: payment.receipt.cycle,
        amount: payment.receipt.amount,
        status: payment.receipt.status,
        provider: payment.receipt.provider,
        reference: payment.receipt.reference,
        createdAt: payment.receipt.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("billing checkout error", err);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
