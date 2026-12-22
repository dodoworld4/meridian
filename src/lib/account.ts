import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PLAN_CATALOG, PAID_PLAN_IDS, type AccountPlan, type PaidTier, type PlanEntitlement, type PlanTier } from "@/lib/entitlements";

export type { AccountPlan };

const UNLIMITED = Number.MAX_SAFE_INTEGER;

interface AccountPlanConfig {
  name: string;
  price: number;
  campaigns: number;
  briefs: number;
  seats: number;
  aiLeadsPerCampaign: number;
  csvLeadsPerCampaign: number;
  integrations: boolean;
  features: string[];
}

function fromCatalog(tier: PlanEntitlement): AccountPlanConfig {
  return {
    name: tier.id === "trial" ? "Trial" : tier.name,
    price: tier.monthly ?? 0,
    campaigns: tier.campaigns ?? UNLIMITED,
    briefs: tier.briefs ?? 0,
    seats: tier.seats ?? 0,
    aiLeadsPerCampaign: tier.aiLeadsPerCampaign,
    csvLeadsPerCampaign: tier.csvLeadsPerCampaign,
    integrations: tier.integrations,
    features: tier.features,
  };
}

/**
 * Limits for every account plan. Names, prices, brief allowances, seats and
 * campaigns come from the single entitlements catalogue (`src/lib/entitlements.ts`).
 * Enterprise limits are configured per account and override these values.
 */
export const ACCOUNT_PLANS: Record<AccountPlan, AccountPlanConfig> = {
  trial: fromCatalog(PLAN_CATALOG.trial),
  solo: fromCatalog(PLAN_CATALOG.solo),
  team: fromCatalog(PLAN_CATALOG.team),
  scale: fromCatalog(PLAN_CATALOG.scale),
  enterprise: {
    ...fromCatalog(PLAN_CATALOG.enterprise),
    campaigns: UNLIMITED,
    briefs: 0,
    seats: 0,
    features: ["Custom campaign, brief and seat limits"],
  },
  unlimited: {
    name: "Unlimited",
    price: 0,
    campaigns: UNLIMITED,
    briefs: UNLIMITED,
    seats: 1,
    aiLeadsPerCampaign: 250,
    csvLeadsPerCampaign: UNLIMITED,
    integrations: true,
    features: ["Unlimited campaigns", "Unlimited research briefs", "Unlimited CSV leads per campaign"],
  },
};

/** Per-plan ceiling lookup (campaigns, briefs, seats, CSV leads). */
export const PLAN_LIMITS = ACCOUNT_PLANS;

export { PAID_PLAN_IDS };
export type { PaidTier, PlanTier };

export function normalizeAccountPlan(value: string | null | undefined): AccountPlan {
  return value && value in ACCOUNT_PLANS ? (value as AccountPlan) : "trial";
}

export async function accountForUser(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, include: { account: true } });
  if (!user?.account) return null;
  const account = user.account;
  const plan = normalizeAccountPlan(account.plan);
  const config = ACCOUNT_PLANS[plan];
  const expiresAt = plan === "unlimited" ? null : plan === "trial" ? account.trialEndsAt : account.planExpiresAt;
  return {
    user, account, plan, role: user.accountRole,
    active: !expiresAt || expiresAt > new Date(),
    limits: {
      campaigns: plan === "enterprise" ? account.enterpriseCampaignLimit ?? 0 : config.campaigns,
      briefs: plan === "enterprise" ? account.enterpriseBriefLimit ?? 0 : config.briefs,
      seats: plan === "enterprise" ? account.enterpriseSeatLimit ?? 0 : config.seats,
      csvLeadsPerCampaign: config.csvLeadsPerCampaign,
    },
  };
}

export type AccountMembership = NonNullable<Awaited<ReturnType<typeof accountForUser>>>;

/** Plan payload for API responses — always derived from Account.plan, never User.plan. */
export function planDto(membership: AccountMembership) {
  const config = ACCOUNT_PLANS[membership.plan];
  return {
    id: membership.plan,
    name: config.name,
    price: config.price,
    aiLeadsPerCampaign: config.aiLeadsPerCampaign,
    csvLeadsPerCampaign: membership.limits.csvLeadsPerCampaign,
    monthlyLeads: membership.limits.briefs,
    campaigns: membership.limits.campaigns >= UNLIMITED ? 999 : membership.limits.campaigns,
    integrations: config.integrations,
    seats: membership.limits.seats,
    features: config.features,
  };
}

export async function activeCampaignCount(accountId: string) {
  return db.campaign.count({ where: { accountId, status: { not: "archived" }, isSample: false } });
}

export async function accountUsage(accountId: string, plan: AccountPlan) {
  const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const where = plan === "trial" ? { accountId } : { accountId, month };
  const result = await db.accountUsage.aggregate({ where, _sum: { briefs: true } });
  return result._sum.briefs ?? 0;
}

export async function reserveBrief(accountId: string) {
  return db.$transaction(tx => chargeBrief(tx, accountId));
}

// Reuse the account lock when saving a result and advancing a job atomically.
export async function chargeBrief(tx: Prisma.TransactionClient, accountId: string) {
    const rows = await tx.$queryRaw<Array<{plan:string; trialEndsAt:Date; planExpiresAt:Date|null; enterpriseBriefLimit:number|null}>>`
      SELECT "plan", "trialEndsAt", "planExpiresAt", "enterpriseBriefLimit" FROM "Account" WHERE "id" = ${accountId} FOR UPDATE`;
    const account = rows[0];
    if (!account) return { ok: false as const, reason: "Account not found.", code: "account" as const };
    const plan = normalizeAccountPlan(account.plan);
    const expiry = plan === "unlimited" ? null : plan === "trial" ? account.trialEndsAt : account.planExpiresAt;
    if (expiry && expiry <= new Date()) return { ok: false as const, reason: "Your plan has expired. Choose a plan to continue researching.", code: "expired" as const };
    const limit = plan === "enterprise" ? account.enterpriseBriefLimit ?? 0 : ACCOUNT_PLANS[plan].briefs;
    const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const usage = plan === "trial" ? await tx.accountUsage.aggregate({where:{accountId},_sum:{briefs:true}}) : null;
    const used = usage?._sum.briefs ?? (await tx.accountUsage.findUnique({where:{accountId_month:{accountId,month}}}))?.briefs ?? 0;
    if (plan !== "unlimited" && used >= limit) return { ok: false as const, reason: "Research brief limit reached. Choose a plan to continue.", code: "limit" as const };
    await tx.accountUsage.upsert({where:{accountId_month:{accountId,month}},create:{accountId,month,briefs:1},update:{briefs:{increment:1}}});
    return {ok:true as const,month,plan};
}

export async function releaseBrief(accountId:string,month:Date) {
  await db.accountUsage.updateMany({where:{accountId,month,briefs:{gt:0}},data:{briefs:{decrement:1}}});
}
