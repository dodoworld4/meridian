import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized, publicUser } from "@/lib/auth";
import { profileSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "profile", max: 30, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, profileSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { name, company } = parsed.data;

  try {
    const data: { name?: string | null; company?: string | null } = {};
    if (name !== undefined) data.name = name || null;
    if (company !== undefined) data.company = company || null;
    const updated = await db.user.update({ where: { id: user.id }, data });

    if (name !== undefined || company !== undefined) {
      await logAudit(user.id, AUDIT.PROFILE_UPDATED, undefined, req);
    }
    return NextResponse.json({ user: publicUser(updated) });
  } catch (err) {
    console.error("profile patch error", err);
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
