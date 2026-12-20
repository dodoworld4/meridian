import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { acquireProspectLock, lockStateFor, releaseProspectLock } from "@/lib/team-pool";

export const runtime = "nodejs";

/** Same visibility rule as GET /api/prospects/[id]: admins and shared-campaign viewers can look, only the owner can work the lead. */
async function getContext(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() as NextResponse };
  const membership = await accountForUser(user.id);
  const prospect = await db.prospect.findUnique({ where: { id }, include: { campaign: { include: { shares: true } } } });
  if (!membership || !prospect || prospect.campaign.accountId !== membership.account.id ||
    (membership.role !== "ADMIN" && prospect.ownerId !== user.id && !prospect.campaign.shares.some((share) => share.userId === user.id))) {
    return { error: NextResponse.json({ error: "Prospect not found." }, { status: 404 }) };
  }
  return { user, membership, prospect };
}

/** Current lock state — lets the UI show "being worked by X" without acquiring. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, error } = await getContext(req, id);
  if (error || !user) return error ?? unauthorized();
  const state = await lockStateFor(id, user.id);
  return NextResponse.json(state);
}

/** Acquire (or heartbeat-refresh) the call lock for this lead. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, membership, prospect, error } = await getContext(req, id);
  if (error || !user || !membership || !prospect) return error ?? unauthorized();
  // Members may only lock leads assigned to them; admins manage the whole pool.
  if (membership.role !== "ADMIN" && prospect.ownerId !== user.id) {
    return NextResponse.json({ error: "This lead is assigned to someone else." }, { status: 403 });
  }
  const result = await acquireProspectLock(id, user.id, user.name);
  if (!result.ok) {
    if (!result.holderName && !result.holderAt) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
    return NextResponse.json(
      { error: `This lead is being worked by ${result.holderName}.`, lockedBy: result.holderName, lockedAt: result.holderAt },
      { status: 409 }
    );
  }
  return NextResponse.json({ ok: true, lock: result.state });
}

/** Release the lock — the holder, or any admin of the account. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, membership, error } = await getContext(req, id);
  if (error || !user || !membership) return error ?? unauthorized();
  const released = await releaseProspectLock(id, user.id);
  if (!released && membership.role === "ADMIN") {
    // Admin override: clear the lock even when someone else holds it.
    await db.prospect.updateMany({ where: { id, lockedById: { not: null } }, data: { lockedById: null, lockedAt: null } });
  }
  return NextResponse.json({ ok: true, released });
}
