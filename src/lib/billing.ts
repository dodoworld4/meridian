import "server-only";
import { db } from "@/lib/db";
import { getEntitlement, type BillingCycle, type PaidTier } from "@/lib/entitlements";

/**
 * Self-serve checkout needs a payment provider. Until live Stripe keys are
 * configured, every purchase CTA honestly asks for access instead of showing
 * a buy button that cannot buy.
 */
export function canSelfServeCheckout(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
}

export const REQUEST_ACCESS_MESSAGE =
  "Online checkout is not open yet. Your request is with Meridian — we activate paid plans after confirming payment.";

export async function createPlanRequest(input: {
  userId: string;
  accountId: string;
  email: string;
  plan: PaidTier;
  cycle: BillingCycle;
}) {
  const tier = getEntitlement(input.plan);
  const existing = await db.planRequest.findFirst({
    where: { accountId: input.accountId, plan: input.plan, cycle: input.cycle, status: "pending" },
    orderBy: { createdAt: "desc" },
  });
  if (existing) return existing;
  return db.planRequest.create({
    data: {
      userId: input.userId,
      accountId: input.accountId,
      email: input.email,
      plan: input.plan,
      cycle: input.cycle,
      note: `${tier.name} · ${input.cycle}`,
    },
  });
}
