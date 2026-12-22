import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isPaidTier, type BillingCycle } from "@/lib/entitlements";
import { track } from "@/lib/events";

export const runtime = "nodejs";

const TOLERANCE_SECONDS = 300;

/** Verify a Stripe-style `t=timestamp,v1=signature` header over the raw body. */
function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=", 2) as [string, string]));
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const supplied = Buffer.from(parts.v1 ?? "", "utf8");
  const wanted = Buffer.from(expected, "utf8");
  return supplied.length === wanted.length && timingSafeEqual(supplied, wanted);
}

/**
 * POST /api/billing/webhook
 *
 * Applies entitlement changes from the payment provider. Stripe signs the raw
 * body; unsigned calls are rejected. Without `STRIPE_WEBHOOK_SECRET` the
 * endpoint fails closed with 503 rather than trusting unverified events.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Billing webhooks are not configured." }, { status: 503 });
  }
  const rawBody = await req.text();
  if (!verifySignature(rawBody, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: {
    type?: string;
    data?: { object?: { metadata?: Record<string, string>; amount_total?: number; id?: string } };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const object = event.data?.object;
  const metadata = object?.metadata ?? {};
  if (event.type !== "checkout.session.completed" || !object?.id) {
    return NextResponse.json({ received: true });
  }

  const plan = metadata.plan;
  const accountId = metadata.accountId;
  const cycle: BillingCycle = metadata.cycle === "annual" ? "annual" : "monthly";
  if (!accountId || !isPaidTier(plan)) {
    return NextResponse.json({ received: true, ignored: "missing metadata" });
  }

  const account = await db.account.findUnique({ where: { id: accountId }, select: { id: true } });
  if (!account) return NextResponse.json({ error: "Unknown account." }, { status: 404 });

  const expiresAt = new Date();
  if (cycle === "annual") expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
  else expiresAt.setUTCMonth(expiresAt.getUTCMonth() + 1);

  await db.$transaction(async (tx) => {
    await tx.account.update({ where: { id: accountId }, data: { plan, planExpiresAt: expiresAt } });
    await tx.planRequest.updateMany({
      where: { accountId, plan, cycle, status: "pending" },
      data: { status: "activated" },
    });
    const user = await tx.user.findFirst({ where: { accountId, accountRole: "ADMIN" }, select: { id: true } });
    if (user) {
      await tx.user.update({ where: { id: user.id }, data: { plan } });
      await tx.payment.upsert({
        where: { reference: object.id! },
        create: {
          userId: user.id,
          plan,
          cycle,
          amount: typeof object.amount_total === "number" ? object.amount_total : 0,
          provider: "stripe",
          reference: object.id!,
        },
        update: { status: "paid" },
      });
    }
  });

  await track("checkout_completed", { accountId, plan, meta: { cycle, provider: "stripe" } });
  return NextResponse.json({ received: true });
}
