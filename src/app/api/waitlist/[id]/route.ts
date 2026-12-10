import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/owner";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { waitlistPatchSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/* PATCH — authed waitlist triage: mark contacted / archive / restore */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  if (!isOwner(user)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const limited = guard(req, { name: "waitlist-patch", max: 40, windowMs: 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, waitlistPatchSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const lead = await db.waitlistLead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: "Waitlist lead not found." }, { status: 404 });
    }
    const updated = await db.waitlistLead.update({ where: { id }, data: { status: parsed.data.status } });
    await logAudit(user.id, AUDIT.WAITLIST_STATUS, `${lead.firstName} ${lead.lastName} → ${updated.status}`, req);
    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("waitlist patch error", err);
    return NextResponse.json({ error: "Could not update this lead." }, { status: 500 });
  }
}
