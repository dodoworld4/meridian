import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { outreachPatchSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  edit: ["pending", "approved"],
  approve: ["pending"],
  send: ["pending", "approved"],
  nurture: ["pending", "approved", "sent", "replied", "meeting", "archived"],
  archive: ["pending", "approved", "sent", "replied", "meeting", "nurture"],
};

async function getOwnedOutreach(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() as NextResponse, user: null, outreach: null };
  const outreach = await db.outreach.findUnique({
    where: { id },
    include: { campaign: { select: { id: true, name: true, userId: true } } },
  });
  if (!outreach || outreach.campaign.userId !== user.id) {
    return { error: NextResponse.json({ error: "Outreach not found." }, { status: 404 }), user: null, outreach: null };
  }
  return { error: null, user, outreach };
}

/* PATCH — edit / approve / send (via the Outlook endpoint) / nurture / archive */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, user, outreach } = await getOwnedOutreach(req, id);
  if (error) return error;

  const limited = guard(req, { name: "outreach-patch", max: 40, windowMs: 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, outreachPatchSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { action, subject, body } = parsed.data;

  if (action === "edit" && !subject && !body) {
    return NextResponse.json({ error: "Nothing to edit — provide a subject or body." }, { status: 400 });
  }
  if (!ALLOWED_TRANSITIONS[action]?.includes(outreach.status)) {
    return NextResponse.json({ error: `Cannot ${action} an outreach in "${outreach.status}" state.` }, { status: 409 });
  }

  try {
    if (action === "edit") {
      const updated = await db.outreach.update({
        where: { id: outreach.id, updatedAt: outreach.updatedAt, status: outreach.status },
        data: {
          ...(subject ? { subject } : {}),
          ...(body ? { body } : {}),
        },
        include: {
          prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
        },
      });
      await logAudit(user.id, AUDIT.OUTREACH_UPDATED, `edited draft "${outreach.subject.slice(0, 80)}"`, req);
      return NextResponse.json({ outreach: updated });
    }

    if (action === "send") {
      return NextResponse.json({ error: "Open the draft in Meridian and review it for Outlook sending." }, { status: 409 });
    }

    /* approve / nurture / archive */
    const nextStatus = action === "approve" ? "approved" : action === "nurture" ? "nurture" : "archived";
    const updated = await db.outreach.update({
      where: { id: outreach.id, updatedAt: outreach.updatedAt, status: outreach.status },
      data: { status: nextStatus },
      include: {
        prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
      },
    });
    await logAudit(user.id, AUDIT.OUTREACH_UPDATED, `${action} "${outreach.subject.slice(0, 80)}"`, req);
    return NextResponse.json({ outreach: updated });
  } catch (err) {
    console.error("outreach patch error", err);
    return NextResponse.json({ error: "Outreach update failed." }, { status: 500 });
  }
}

/* DELETE — remove a draft/sequence row entirely */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, user, outreach } = await getOwnedOutreach(req, id);
  if (error) return error;

  if (["sending", "send_unknown"].includes(outreach.status)) {
    return NextResponse.json({ error: "Check Outlook Sent Items before removing this message." }, { status: 409 });
  }
  const removed = await db.outreach.deleteMany({ where: { id: outreach.id, updatedAt: outreach.updatedAt, status: outreach.status } });
  if (!removed.count) return NextResponse.json({ error: "The draft changed. Reload before removing it." }, { status: 409 });
  await logAudit(user.id, AUDIT.OUTREACH_DELETED, `${outreach.campaign.name}: deleted "${outreach.subject.slice(0, 80)}"`, req);
  return NextResponse.json({ ok: true });
}
