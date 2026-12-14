import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isOwner, isPrimaryOwner } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/users — every signup and waitlist lead (owner only). */
export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [users, waitlist] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: {
        id: true, email: true, blockedAt: true, name: true, company: true, plan: true, isDemo: true, createdAt: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1, select: { amount: true, provider: true, reference: true, createdAt: true } },
      },
    }),
    db.waitlistLead.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      select: { id: true, firstName: true, lastName: true, email: true, company: true, jobTitle: true, salesTeamSize: true, status: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({ users, waitlist, canManageAccess: isPrimaryOwner(me), ownerId: me?.id });
}
