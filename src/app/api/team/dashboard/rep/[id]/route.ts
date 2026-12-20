import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { computeDashboard, resolveWindow } from "@/lib/team-metrics";

export const runtime = "nodejs";

const query = z.object({
  range: z.enum(["today", "7d", "30d", "custom"]).catch("7d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  campaign: z.string().max(80).catch(""),
});

/** Manager drill-down for one rep: their metrics, lead list and recent activity. Admin only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { id } = await params;
  const rep = await db.user.findFirst({
    where: { id, accountId: membership.account.id },
    select: { id: true, name: true, email: true, accountRole: true, lastLoginAt: true },
  });
  if (!rep) return NextResponse.json({ error: "Rep not found." }, { status: 404 });

  const { range, from, to, campaign } = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const window = resolveWindow(range, from, to);
  const dashboard = await computeDashboard({ accountId: membership.account.id, campaignId: campaign || null, repId: id, window });
  const metrics = dashboard.reps[0] || null;

  const campaignScope = { accountId: membership.account.id, ...(campaign ? { id: campaign } : {}) };
  const scopedCampaignIds = (
    await db.campaign.findMany({ where: campaignScope, select: { id: true } })
  ).map((c) => c.id);
  const [leads, activity] = await Promise.all([
    db.prospect.findMany({
      where: { ownerId: id, campaign: campaignScope },
      select: {
        id: true, name: true, title: true, company: true, status: true, score: true, tier: true,
        lockedById: true, lockOwner: { select: { name: true, email: true } },
        campaign: { select: { id: true, name: true } },
      },
      orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
      take: 200,
    }),
    db.activityEvent.findMany({
      where: { userId: id, campaignId: { in: scopedCampaignIds }, createdAt: { gte: window.from, lte: window.to } },
      select: {
        id: true, type: true, message: true, createdAt: true,
        prospect: { select: { name: true, company: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    rep: { ...rep, lastLoginAt: rep.lastLoginAt?.toISOString() ?? null },
    metrics,
    window,
    leads: leads.map(({ lockOwner, ...lead }) => ({
      ...lead,
      lockedByName: lead.lockedById ? lockOwner?.name || lockOwner?.email || "another rep" : null,
    })),
    activity,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
