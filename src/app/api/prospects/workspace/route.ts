import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

const filters = z.object({
  q: z.string().trim().max(120).catch(""),
  campaign: z.string().max(80).catch(""),
  filter: z.enum(["all", "watchlist", "needs-research"]).catch("all"),
  /* Admin-only: mine | unassigned | a member id — defaults to the whole pool. */
  owner: z.string().max(80).catch(""),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
const pageSize = 25;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });

  const { q, campaign, filter, owner, page } = filters.parse(Object.fromEntries(req.nextUrl.searchParams));
  /* Team pool: reps work only their own assigned leads; admins see the whole team pool. */
  const isAdmin = membership.role === "ADMIN";
  const accessibleCampaign = isAdmin
    ? { accountId: membership.account.id }
    : { accountId: membership.account.id, OR: [{ shares: { some: { userId: user.id } } }, { prospects: { some: { ownerId: user.id } } }] };
  const where: Prisma.ProspectWhereInput = {
    campaign: accessibleCampaign,
    ...(campaign && { campaignId: campaign }),
    ...(isAdmin
      ? owner === "unassigned"
        ? { ownerId: null }
        : owner === "mine"
          ? { ownerId: user.id }
          : owner && owner !== "all"
            ? { ownerId: owner }
            : {}
      : { ownerId: user.id }),
  };
  if (q) {
    const match = { contains: q, mode: "insensitive" as const };
    where.AND = [{ OR: [{ name: match }, { title: match }, { company: match }] }];
  }
  if (filter === "watchlist") where.watchedAt = { not: null };
  if (filter === "needs-research") where.briefJson = null;

  const [prospects, total, campaigns] = await Promise.all([
    db.prospect.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize,
      orderBy: [{ score: "desc" }, { id: "asc" }],
      select: {
        id: true, name: true, title: true, company: true, status: true, score: true,
        watchedAt: true, sourceUrl: true,
        campaign: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true } },
        lockedById: true, lockedAt: true,
        lockOwner: { select: { id: true, name: true, email: true } },
      },
    }),
    db.prospect.count({ where }),
    db.campaign.findMany({ where: accessibleCampaign, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const members = isAdmin
    ? await db.user.findMany({
        where: { accountId: membership.account.id },
        select: { id: true, name: true, email: true, accountRole: true },
        orderBy: { createdAt: "asc" },
      })
    : [];
  return NextResponse.json({
    prospects: prospects.map(({ owner: leadOwner, lockOwner, ...row }) => ({
      ...row,
      ownerName: leadOwner?.name || leadOwner?.email || null,
      lockedByName: row.lockedById ? lockOwner?.name || lockOwner?.email || "another rep" : null,
    })),
    campaigns,
    members,
    total,
    pageSize,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
