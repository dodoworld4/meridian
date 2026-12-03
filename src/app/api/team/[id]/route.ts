import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getPlan } from "@/lib/plans";
import type { TeamInvite } from "@prisma/client";

export const runtime = "nodejs";

const STATUSES = new Set(["pending", "accepted", "revoked"]);
const ROLES = new Set(["admin", "member"]);

interface SeatsSummary {
  included: number;
  used: number;
  available: number;
  planName: string;
  ownerEmail: string;
}

function computeSeats(ownerEmail: string, plan: string, invites: TeamInvite[]): SeatsSummary {
  const included = getPlan(plan).seats;
  const planName = getPlan(plan).name;
  const used = 1 + invites.filter((i) => i.status !== "revoked").length;
  return { included, used, available: Math.max(included - used, 0), planName, ownerEmail };
}

async function getOwnedInvite(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() as NextResponse, user: null, invite: null };
  const invite = await db.teamInvite.findUnique({ where: { id } });
  if (!invite || invite.ownerId !== user.id) {
    return { error: NextResponse.json({ error: "Team member not found." }, { status: 404 }), user: null, invite: null };
  }
  return { error: null, user, invite };
}

/* PATCH — simulate accept (demo), revoke a seat, or change role */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, user, invite } = await getOwnedInvite(req, id);
  if (error) return error;

  const limited = guard(req, { name: "team", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: { status?: string; role?: string };
  try {
    body = (await req.json()) as { status?: string; role?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (body.status !== undefined && !STATUSES.has(body.status)) {
    return NextResponse.json({ error: "Status must be pending, accepted or revoked." }, { status: 400 });
  }
  if (body.role !== undefined && !ROLES.has(body.role)) {
    return NextResponse.json({ error: "Role must be admin or member." }, { status: 400 });
  }
  if (body.status === undefined && body.role === undefined) {
    return NextResponse.json({ error: "Nothing to update — provide a status or role." }, { status: 400 });
  }

  try {
    const updated = await db.teamInvite.update({
      where: { id: invite.id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
      },
    });

    await logAudit(
      user.id,
      "team.updated",
      `${invite.email}: ${[body.status ? `status -> ${body.status}` : null, body.role ? `role -> ${body.role}` : null].filter(Boolean).join(", ")}`,
      req
    );

    const invites = await db.teamInvite.findMany({ where: { ownerId: user.id } });
    return NextResponse.json({ invite: updated, seats: computeSeats(user.email, user.plan, invites) });
  } catch (err) {
    console.error("team patch error", err);
    return NextResponse.json({ error: "Could not update the team member right now." }, { status: 500 });
  }
}

/* DELETE — remove the member row entirely (revoking first frees the seat) */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, user, invite } = await getOwnedInvite(req, id);
  if (error) return error;

  const limited = guard(req, { name: "team", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    await db.teamInvite.delete({ where: { id: invite.id } });
    await logAudit(user.id, "team.removed", `removed ${invite.email} (${invite.role})`, req);

    const invites = await db.teamInvite.findMany({ where: { ownerId: user.id } });
    return NextResponse.json({ ok: true, seats: computeSeats(user.email, user.plan, invites) });
  } catch (err) {
    console.error("team delete error", err);
    return NextResponse.json({ error: "Could not remove the team member right now." }, { status: 500 });
  }
}
