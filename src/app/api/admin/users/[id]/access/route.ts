import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { isOwner, isPrimaryOwner } from "@/lib/owner";
import { parseBody } from "@/lib/validation";

const input = z.object({ blocked: z.boolean() });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (req.headers.get("origin") !== req.nextUrl.origin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const { id } = await params;
  const parsed = await parseBody(req, input);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const user = await db.user.findUnique({
    where: { id }, select: { email: true, blockedAt: true },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (id === me.id || isOwner(user)) return NextResponse.json({ error: "Owner accounts cannot be blocked." }, { status: 409 });

  const { blocked } = parsed.data;
  const blockedAt = blocked ? new Date() : null;
  const updated = await db.user.updateMany({
    where: { id, blockedAt: blocked ? null : { not: null } },
    data: { blockedAt, tokenVersion: { increment: 1 }, resetTokenHash: null, resetExpiresAt: null },
  });
  if (updated.count) await logAudit(me.id, blocked ? "owner.user_blocked" : "owner.user_unblocked", id, req);
  return NextResponse.json({ blocked });
}
