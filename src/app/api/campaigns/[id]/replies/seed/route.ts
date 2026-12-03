import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { classifyReply } from "@/lib/ai";
import type { ReplyIntent } from "@/lib/ai";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

/* Curated demo reply pool — realistic short B2B replies per intent family */
const REPLY_POOL: { text: string; family: ReplyIntent }[] = [
  { text: "This is timely — we're rethinking outbound this quarter. Send over a couple of times.", family: "high_intent" },
  { text: "Happy to chat. Thursday afternoon works for me if you can send an invite.", family: "high_intent" },
  { text: "Interesting. We're actually rebuilding our outbound motion right now, so the timing works. What does onboarding look like?", family: "high_intent" },
  { text: "Could you send more detail? Specifically how your sourcing works and whether you cover our vertical.", family: "info" },
  { text: "What does pricing look like for a team of three, and do you have a case study from a company our size?", family: "info" },
  { text: "Appreciate the note. Timing isn't great — we're mid-renewal. Circle back next quarter and I'll have budget clarity.", family: "not_now" },
  { text: "Not the right time, we just rolled out new tooling in January. Happy to revisit later this year.", family: "not_now" },
  { text: "I'm out of office until Monday with limited email access — forwarding to my teammate Deshawn, who covers vendor evaluations.", family: "ooo" },
  { text: "Away on annual leave for two weeks. If this is urgent please reach out to the team alias.", family: "ooo" },
  { text: "We already use a research tool and are happy with it. Not interested in switching right now.", family: "negative" },
];

/* POST — demo simulation: N sent outreaches receive replies, classified by AI */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "replies-seed", max: 10, windowMs: 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { count?: number };
    const count = Math.min(Math.max(1, Math.round(body.count || 3)), 8);

    const sent = await db.outreach.findMany({
      where: { campaignId: id, status: "sent", replyText: null },
      orderBy: [{ sentAt: "asc" }],
      include: {
        prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
      },
      take: count,
    });

    if (sent.length === 0) {
      return NextResponse.json(
        { error: "No sent outreach is waiting on a reply. Generate drafts and send them from the Outreach tab first." },
        { status: 409 }
      );
    }

    /* Rotate through the pool deterministically so consecutive demos differ */
    const poolOffset = Math.floor(Date.now() / (1000 * 60 * 10)) % REPLY_POOL.length;

    const created: {
      id: string;
      prospectName: string;
      replyText: string;
      replyIntent: ReplyIntent;
    }[] = [];

    for (let i = 0; i < sent.length; i++) {
      const row = sent[i];
      const pick = REPLY_POOL[(poolOffset + i) % REPLY_POOL.length];
      const intent = await classifyReply(pick.text);
      await db.outreach.update({
        where: { id: row.id },
        data: { status: "replied", replyText: pick.text, replyIntent: intent },
      });
      await logActivity(row.prospectId, id, user.id, "reply", `Reply received — classified as ${intent.replace("_", " ")}`);
      created.push({ id: row.id, prospectName: row.prospect.name, replyText: pick.text, replyIntent: intent });
    }

    await logAudit(user.id, AUDIT.REPLY_SEEDED, `${campaign.name}: ${created.length} simulated replies received`, req);

    const outreach = await db.outreach.findMany({
      where: { campaignId: id, replyText: { not: null } },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
      },
    });

    return NextResponse.json({ created: created.length, replies: created, outreach });
  } catch (err) {
    console.error("replies seed error", err);
    return NextResponse.json({ error: "Reply simulation failed." }, { status: 500 });
  }
}
