import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type AccountPlan = "trial" | "solo" | "team" | "enterprise" | "unlimited";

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

/**
 * Single source of truth for account plans: labels, pricing and limits.
 * Enterprise limits are configured per account and override these values.
 */
export const ACCOUNT_PLANS: Record<AccountPlan, AccountPlanConfig> = {
  trial: {
    name: "Trial",
    price: 0,
    campaigns: 1,
    briefs: 20,
    seats: 1,
    aiLeadsPerCampaign: 10,
    csvLeadsPerCampaign: 25,
    integrations: false,
    features: ["1 active campaign", "20 research briefs", "25 CSV leads per campaign"],
  },
  solo: {
    name: "Solo",
    price: 29,
    campaigns: 3,
    briefs: 200,
    seats: 1,
    aiLeadsPerCampaign: 40,
    csvLeadsPerCampaign: 2000,
    integrations: true,
    features: ["3 active campaigns", "200 research briefs / month", "2,000 CSV leads per campaign"],
  },
  team: {
    name: "Team",
    price: 79,
    campaigns: 10,
    briefs: 750,
    seats: 3,
    aiLeadsPerCampaign: 40,
    csvLeadsPerCampaign: 5000,
    integrations: true,
    features: ["10 active campaigns", "750 research briefs / month", "Up to 3 seats", "5,000 CSV leads per campaign"],
  },
  enterprise: {
    name: "Enterprise",
    price: 0,
    campaigns: 0,
    briefs: 0,
    seats: 0,
    aiLeadsPerCampaign: 250,
    csvLeadsPerCampaign: UNLIMITED,
    integrations: true,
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
    campaigns: membership.limits.campaigns,
    integrations: config.integrations,
    seats: membership.limits.seats,
    features: config.features,
  };
}

export async function activeCampaignCount(accountId: string) {
  return db.campaign.count({ where: { accountId, status: { not: "archived" } } });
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
    const rows = await tx.$queryRaw<Array<{plan:string; trialEndsAt:Date; planExpiresAt:Date|null; enterpriseBriefLimit:number|null}>>
      `SELECT "plan", "trialEndsAt", "planExpiresAt", "enterpriseBriefLimit" FROM "Account" WHERE "id" = ${accountId} FOR UPDATE`;
    const account = rows[0];
    if (!account) return { ok: false, reason: "Account not found." };
    const plan = normalizeAccountPlan(account.plan);
    const expiry = plan === "unlimited" ? null : plan === "trial" ? account.trialEndsAt : account.planExpiresAt;
    if (expiry && expiry <= new Date()) return { ok: false, reason: "Your plan has expired. Choose a plan to continue researching." };
    const limit = plan === "enterprise" ? account.enterpriseBriefLimit ?? 0 : ACCOUNT_PLANS[plan].briefs;
    const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const usage = plan === "trial" ? await tx.accountUsage.aggregate({where:{accountId},_sum:{briefs:true}}) : null;
    const used = usage?._sum.briefs ?? (await tx.accountUsage.findUnique({where:{accountId_month:{accountId,month}}}))?.briefs ?? 0;
    if (plan !== "unlimited" && used >= limit) return { ok: false, reason: "Research brief limit reached. Choose a plan to continue." };
    await tx.accountUsage.upsert({where:{accountId_month:{accountId,month}},create:{accountId,month,briefs:1},update:{briefs:{increment:1}}});
    return {ok:true,month};
}

export async function releaseBrief(accountId:string,month:Date) {
  await db.accountUsage.updateMany({where:{accountId,month,briefs:{gt:0}},data:{briefs:{decrement:1}}});
}
