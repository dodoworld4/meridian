import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { meetingCreateSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { summarizeMeeting } from "@/lib/ai";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

/* GET — list meeting notes for a campaign with their prospect */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const meetings = await db.meetingNote.findMany({
    where: { campaignId: id },
    orderBy: [{ createdAt: "desc" }],
    include: {
      prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
    },
  });

  return NextResponse.json({ meetings });
}

/* POST — log a meeting: AI summary (fail-soft) + status flips to "meeting" */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "meetings-create", max: 20, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const parsed = await parseBody(req, meetingCreateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { prospectId, transcript } = parsed.data;

  try {
    const prospect = await db.prospect.findFirst({ where: { id: prospectId, campaignId: id } });
    if (!prospect) {
      return NextResponse.json({ error: "Prospect not found in this campaign." }, { status: 404 });
    }

    const summary = await summarizeMeeting(transcript);

    const [meeting] = await db.$transaction([
      db.meetingNote.create({
        data: {
          userId: user.id,
          campaignId: id,
          prospectId: prospect.id,
          transcript,
          summaryJson: JSON.stringify(summary),
        },
        include: {
          prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
        },
      }),
      db.prospect.update({ where: { id: prospect.id }, data: { status: "meeting" } }),
      db.outreach.updateMany({
        where: { prospectId: prospect.id, status: { not: "archived" } },
        data: { status: "meeting" },
      }),
    ]);

    await logActivity(prospect.id, id, user.id, "meeting", "Meeting logged + summarized by AI");
    await logAudit(user.id, AUDIT.MEETING_LOGGED, `${campaign.name}: meeting with ${prospect.name} logged (${summary.sentiment})`, req);

    return NextResponse.json({ meeting });
  } catch (err) {
    console.error("meeting log error", err);
    return NextResponse.json({ error: "Meeting logging failed." }, { status: 500 });
  }
}
