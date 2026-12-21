import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type AccountPlan = "trial" | "solo" | "team" | "enterprise" | "unlimited";
export const PLAN_LIMITS = {
  trial: { campaigns: 1, briefs: 20, seats: 1 },
  solo: { campaigns: 3, briefs: 200, seats: 1 },
  team: { campaigns: 10, briefs: 750, seats: 3 },
  unlimited: { campaigns: Number.MAX_SAFE_INTEGER, briefs: Number.MAX_SAFE_INTEGER, seats: 1 },
} as const;

export async function accountForUser(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, include: { account: true } });
  if (!user?.account) return null;
  const account = user.account;
  const plan = account.plan as AccountPlan;
  const defaults = plan === "enterprise" ? null : PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS] ?? PLAN_LIMITS.trial;
  const expiresAt = plan === "unlimited" ? null : plan === "trial" ? account.trialEndsAt : account.planExpiresAt;
  return {
    user, account, plan, role: user.accountRole,
    active: !expiresAt || expiresAt > new Date(),
    limits: { campaigns: defaults?.campaigns ?? account.enterpriseCampaignLimit ?? 0,
      briefs: defaults?.briefs ?? account.enterpriseBriefLimit ?? 0,
      seats: defaults?.seats ?? account.enterpriseSeatLimit ?? 0 },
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
    const expiry = account.plan === "unlimited" ? null : account.plan === "trial" ? account.trialEndsAt : account.planExpiresAt;
    if (expiry && expiry <= new Date()) return { ok: false, reason: "Your plan has expired. Choose a plan to continue researching." };
    const limit = account.plan === "enterprise" ? account.enterpriseBriefLimit ?? 0 : PLAN_LIMITS[account.plan as keyof typeof PLAN_LIMITS]?.briefs ?? 0;
    const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const usage = account.plan === "trial" ? await tx.accountUsage.aggregate({where:{accountId},_sum:{briefs:true}}) : null;
    const used = usage?._sum.briefs ?? (await tx.accountUsage.findUnique({where:{accountId_month:{accountId,month}}}))?.briefs ?? 0;
    if (account.plan !== "unlimited" && used >= limit) return { ok: false, reason: "Research brief limit reached. Choose a plan to continue." };
    await tx.accountUsage.upsert({where:{accountId_month:{accountId,month}},create:{accountId,month,briefs:1},update:{briefs:{increment:1}}});
    return {ok:true,month};
}

export async function releaseBrief(accountId:string,month:Date) {
  await db.accountUsage.updateMany({where:{accountId,month,briefs:{gt:0}},data:{briefs:{decrement:1}}});
}
