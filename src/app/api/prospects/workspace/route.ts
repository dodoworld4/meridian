import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";

const filters = z.object({
  q: z.string().trim().max(120).catch(""),
  campaign: z.string().max(80).catch(""),
  filter: z.enum(["all", "watchlist", "needs-research"]).catch("all"),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
const pageSize = 25;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const { q, campaign, filter, page } = filters.parse(Object.fromEntries(req.nextUrl.searchParams));
  const where: Prisma.ProspectWhereInput = { campaign: { userId: user.id }, ...(campaign && { campaignId: campaign }) };
  if (q) {
    const match = { contains: q, mode: "insensitive" as const };
    where.OR = [{ name: match }, { title: match }, { company: match }];
  }
  if (filter === "watchlist") where.watchedAt = { not: null };
  if (filter === "needs-research") where.briefJson = null;

  const [prospects, total, campaigns] = await Promise.all([
    db.prospect.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize,
      orderBy: [{ score: "desc" }, { id: "asc" }],
      select: { id: true, name: true, title: true, company: true, status: true, score: true,
        watchedAt: true, sourceUrl: true, campaign: { select: { id: true, name: true } } },
    }),
    db.prospect.count({ where }),
    db.campaign.findMany({ where: { userId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return NextResponse.json({ prospects, campaigns, total, pageSize }, { headers: { "Cache-Control": "private, no-store" } });
}
