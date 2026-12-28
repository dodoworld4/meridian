import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { callableOutcome } from "@/lib/campaign-intelligence-server";

const filters = z.object({
  q: z.string().trim().max(120).catch(""),
  campaign: z.string().max(80).catch(""),
  filter: z.enum(["all", "hot", "watchlist", "needs-research", "not-a-fit"]).catch("all"),
  includeClosed: z.enum(["true", "false"]).catch("false"),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
const pageSize = 25;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });

  const { q, campaign, filter, page, includeClosed } = filters.parse(Object.fromEntries(req.nextUrl.searchParams));
  const accessibleCampaign = membership.role === "ADMIN" ? { accountId: membership.account.id } : { accountId: membership.account.id, shares: { some: { userId: user.id } } };
  const where: Prisma.ProspectWhereInput = { campaign: { accountId: membership.account.id }, ...(membership.role !== "ADMIN" && { OR: [{ ownerId: user.id }, { campaign: accessibleCampaign }] }), ...(campaign && { campaignId: campaign }) };
  if (q) {
    const match = { contains: q, mode: "insensitive" as const };
    where.AND = [{ OR: [{ name: match }, { title: match }, { company: match }] }];
  }
  if (filter === "watchlist") where.watchedAt = { not: null };
  if (filter === "needs-research") {
    const conditions = Array.isArray(where.AND) ? where.AND : [];
    where.AND = [...conditions, { OR: [{ briefJson: null }, { briefPending: true }] }];
  }
  if (filter === "hot") where.tier = "hot";
  if (filter === "not-a-fit") where.outcome = "not_a_fit";
  else if (filter !== "watchlist" && includeClosed !== "true") {
    const conditions = Array.isArray(where.AND) ? where.AND : [];
    where.AND = [...conditions, { OR: [...callableOutcome.OR] }];
  }

  const [prospects, total, campaigns] = await Promise.all([
    db.prospect.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize,
      orderBy: [{ score: "desc" }, { id: "asc" }],
      select: { id: true, name: true, title: true, company: true, email: true, notes: true, status: true, score: true, briefPending: true,
        watchedAt: true, sourceUrl: true, outcome: true, outcomeReason: true, recentSignal: true, ownerId: true,
        campaign: { select: { id: true, name: true } } },
    }),
    db.prospect.count({ where }),
    db.campaign.findMany({ where: accessibleCampaign, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return NextResponse.json({ prospects: prospects.map(({ ownerId, ...lead }) => ({ ...lead, canEdit: membership.role === "ADMIN" || ownerId === user.id })), campaigns, total, pageSize }, { headers: { "Cache-Control": "private, no-store" } });
}
