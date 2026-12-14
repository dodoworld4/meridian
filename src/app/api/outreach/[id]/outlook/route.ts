import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logActivity, logAudit, AUDIT } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { outlookAccess, OutlookError, submitOutlookMail } from "@/lib/outlook";

export const runtime = "nodejs";

const sendSchema = z.object({
  test: z.boolean(),
  from: z.string().trim().email().max(320),
  to: z.string().trim().email().max(320),
  updatedAt: z.string().datetime({ offset: true }),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (req.headers.get("origin") !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "outlook-send", max: 8, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, sendSchema);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { test, from, to, updatedAt } = parsed.data;
  const { id } = await params;
  const row = await db.outreach.findUnique({
    where: { id, campaign: { userId: user.id } },
    include: { prospect: { select: { email: true } } },
  });
  if (!row) return NextResponse.json({ error: "Outreach not found." }, { status: 404 });
  if (row.updatedAt.toISOString() !== updatedAt || (row.status !== "approved" && !(test && row.status === "pending"))) {
    return NextResponse.json({ error: "The draft changed or is no longer ready. Reopen it and review it again." }, { status: 409 });
  }
  const recipient = test ? from : row.prospect.email;
  if (!recipient || recipient !== to) {
    return NextResponse.json({ error: "The recipient changed or has no email address. Review the draft again." }, { status: 409 });
  }

  let claimed = false;
  let accepted = false;
  try {
    const accessToken = await outlookAccess(user.id, from);
    if (!test) {
      const claim = await db.outreach.updateMany({
        where: { id, status: "approved", updatedAt: row.updatedAt, prospect: { email: to } },
        data: { status: "sending" },
      });
      if (!claim.count) return NextResponse.json({ error: "This draft or recipient changed. Refresh and review it again." }, { status: 409 });
      claimed = true;
    }
    await submitOutlookMail(accessToken, recipient, test ? `[Meridian test] ${row.subject}` : row.subject, row.body);
    accepted = true;
    if (!test) {
      const now = new Date();
      await db.$transaction([
        db.outreach.update({ where: { id, status: "sending" }, data: { status: "sent", sentAt: now } }),
        db.prospect.update({ where: { id: row.prospectId }, data: { contactedAt: now } }),
        db.prospect.updateMany({
          where: { id: row.prospectId, status: { in: ["new", "researched"] } },
          data: { status: "contacted" },
        }),
      ]);
    }
    await Promise.allSettled([
      logActivity(row.prospectId, row.campaignId, user.id, "outreach", test ? "Test email submitted to Outlook" : "Email submitted to Outlook"),
      logAudit(user.id, AUDIT.OUTREACH_SENT, test ? "Outlook campaign test" : "Outlook campaign email", req),
    ]);
    return NextResponse.json({ submitted: true, test }, { status: 202 });
  } catch (err) {
    const uncertain = accepted || (err instanceof OutlookError && err.uncertain);
    if (claimed) {
      await db.outreach.updateMany({
        where: { id, status: "sending" },
        data: { status: uncertain ? "send_unknown" : "approved" },
      }).catch(() => undefined);
    }
    const error = accepted
      ? "Outlook accepted the email, but Meridian could not save the status. Check Sent Items before sending another copy."
      : err instanceof OutlookError ? err.message : "Outlook sending is temporarily unavailable.";
    return NextResponse.json({ error }, { status: 502 });
  }
}
