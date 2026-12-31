import { loadSeller } from "@/lib/seller-knowledge-server";
import { sellerPrompt } from "@/lib/seller-knowledge";
import { accountForUser } from "@/lib/account";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { outreachActionSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { draftSlotProposal } from "@/lib/ai";

export const runtime = "nodejs";

/** Two concrete daytime slots on the next two business days (deterministic). */
function computeSlots(): string[] {
  const slots: string[] = [];
  const cursor = new Date();
  while (slots.length < 2) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay();
    if (day === 0 || day === 6) continue;
    const label = cursor.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    slots.push(slots.length === 0 ? `${label}, 10:00-10:30am` : `${label}, 2:00-2:30pm`);
  }
  return slots;
}

/* POST — reply handling: offer meeting slots / book meeting / park in nurture */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "outreach-action", max: 30, windowMs: 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const outreach = await db.outreach.findUnique({
    where: { id },
    include: {
      campaign: { select: { id: true, name: true, userId: true, accountId: true, brief: true } },
      prospect: { select: { id: true, name: true, company: true } },
    },
  });
  if (!outreach || outreach.campaign.userId !== user.id) {
    return NextResponse.json({ error: "Outreach not found." }, { status: 404 });
  }

  const member = await accountForUser(user.id);
  if(!member || member.account.id!==outreach.campaign.accountId) return NextResponse.json({error:"Outreach unavailable."},{status:404});
  const parsed = await parseBody(req, outreachActionSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { action } = parsed.data;

  if (action === "offer_slots" && !["high_intent", "info"].includes(outreach.replyIntent || "") ) {
    return NextResponse.json(
      { error: "Slot offers make sense for high-intent or info replies. Classify or simulate a reply first." },
      { status: 409 }
    );
  }
  if (action === "book_meeting" && outreach.status !== "replied") {
    return NextResponse.json({ error: "Book a meeting from a replied outreach." }, { status: 409 });
  }

  try {
    if (action === "offer_slots") {
      const slots = computeSlots();
      const draft = await draftSlotProposal({
        firstName: outreach.prospect.name.split(" ")[0] || outreach.prospect.name,
        company: outreach.prospect.company,
        slots,
        sellerContext: sellerPrompt((await loadSeller(member.account.id, outreach.campaign.id)).profile,outreach.campaign.brief),
      });
      const followUp = await db.outreach.create({
        data: {
          userId: user.id,
          campaignId: outreach.campaignId,
          prospectId: outreach.prospectId,
          subject: draft.subject,
          body: draft.body,
          sequenceStep: outreach.sequenceStep + 1,
          status: "pending",
          scheduledFor: new Date(Date.now() + 24 * 3600 * 1000),
        },
      });
      await logActivity(outreach.prospectId, outreach.campaignId, user.id, "outreach", `Follow-up drafted — two time slots offered (step ${followUp.sequenceStep})`);
      await logAudit(user.id, AUDIT.REPLY_ACTION, `offer_slots on "${outreach.subject.slice(0, 60)}" — follow-up step ${followUp.sequenceStep} drafted`, req);
      return NextResponse.json({ ok: true, action, followUp: { id: followUp.id, subject: followUp.subject, sequenceStep: followUp.sequenceStep, status: followUp.status } });
    }

    if (action === "book_meeting") {
      const now = new Date();
      await db.$transaction([
        db.outreach.update({ where: { id: outreach.id }, data: { status: "meeting", updatedAt: now } }),
        db.prospect.update({ where: { id: outreach.prospectId }, data: { status: "meeting" } }),
      ]);
      await logActivity(outreach.prospectId, outreach.campaignId, user.id, "meeting", "Meeting booked from reply — demo calendar simulated");
      await logAudit(user.id, AUDIT.REPLY_ACTION, `book_meeting with ${outreach.prospect.name}`, req);
      return NextResponse.json({ ok: true, action });
    }

    /* nurture */
    await db.outreach.update({ where: { id: outreach.id }, data: { status: "nurture" } });
    await logActivity(outreach.prospectId, outreach.campaignId, user.id, "status", "Reply parked in nurture — revisit in two weeks");
    await logAudit(user.id, AUDIT.REPLY_ACTION, `nurture "${outreach.subject.slice(0, 60)}"`, req);
    return NextResponse.json({ ok: true, action });
  } catch (err) {
    console.error("outreach action error", err);
    return NextResponse.json({ error: "Reply action failed." }, { status: 500 });
  }
}
