import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser, planDto } from "@/lib/account";
import { PAID_PLAN_IDS, chargeTotalFor, getEntitlement } from "@/lib/entitlements";
import { canSelfServeCheckout, createPlanRequest, REQUEST_ACCESS_MESSAGE } from "@/lib/billing";
import { parseBody } from "@/lib/validation";
import { track } from "@/lib/events";

export const runtime = "nodejs";

const input = z.object({
  plan: z.enum(PAID_PLAN_IDS as [string, ...string[]]),
  cycle: z.enum(["monthly", "annual"]).default("monthly"),
});

/**
 * POST /api/billing/checkout
 *
 * Creates a paid-plan request for the signed-in account. When a payment
 * provider is configured this is where a checkout session is created; until
 * then the request is stored for Meridian to confirm payment and activate the
 * plan, so the UI can show an honest confirmation instead of a dead button.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  if (membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Only the workspace admin can change the plan." }, { status: 403 });
  }

  const parsed = await parseBody(req, input);
  if (!parsed.ok) return NextResponse.json({ error: "Choose a plan and billing cycle." }, { status: 400 });
  const plan = parsed.data.plan as (typeof PAID_PLAN_IDS)[number];
  const cycle = parsed.data.cycle;
  const tier = getEntitlement(plan);

  if (membership.plan === plan && membership.active) {
    return NextResponse.json({ error: `Your workspace is already on ${tier.name}.` }, { status: 409 });
  }

  if (canSelfServeCheckout()) {
    try {
      const origin = new URL(req.url).origin;
      const amount = chargeTotalFor(plan, cycle) ?? 0;
      const body = new URLSearchParams({
        mode: "payment",
        success_url: `${origin}/#/app/settings?tab=plan&checkout=success`,
        cancel_url: `${origin}/#/pricing`,
        customer_email: user.email,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(amount * 100),
        "line_items[0][price_data][product_data][name]": `Meridian ${tier.name} — ${cycle}`,
        "line_items[0][price_data][recurring][interval]": cycle === "annual" ? "year" : "month",
        "metadata[accountId]": membership.account.id,
        "metadata[plan]": plan,
        "metadata[cycle]": cycle,
      });
      const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          authorization: `Bearer ${process.env.STRIPE_SECRET_KEY!.trim()}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
        signal: AbortSignal.timeout(8000),
      });
      const session = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
      if (!response.ok || !session.url) {
        console.error("billing.stripe_session_failed", { status: response.status, message: session.error?.message });
        return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
      }
      return NextResponse.json({ mode: "checkout", url: session.url, sessionId: session.id });
    } catch (err) {
      console.error("billing.stripe_session_error", err instanceof Error ? err.name : "Error");
      return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
    }
  }

  try {
    const request = await createPlanRequest({
      userId: user.id,
      accountId: membership.account.id,
      email: user.email,
      plan,
      cycle,
    });
    await track("checkout_requested", {
      userId: user.id,
      accountId: membership.account.id,
      plan,
      meta: { cycle, requestId: request.id },
    });
    return NextResponse.json({
      mode: "request_access",
      message: REQUEST_ACCESS_MESSAGE,
      request: {
        id: request.id,
        plan: request.plan,
        cycle: request.cycle,
        status: request.status,
        createdAt: request.createdAt.toISOString(),
      },
      plan: planDto(membership),
    });
  } catch (err) {
    console.error("billing.checkout_request_failed", err instanceof Error ? err.name : "Error");
    return NextResponse.json({ error: "Could not submit your plan request. Please try again." }, { status: 500 });
  }
}
