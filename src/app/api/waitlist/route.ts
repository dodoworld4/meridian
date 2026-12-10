import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/owner";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { waitlistSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";

export const runtime = "nodejs";

/* POST — PUBLIC waitlist application (rate-limited, honeypot-protected) */
export async function POST(req: NextRequest) {
  const limited = guard(req, { name: "waitlist-submit", max: 5, windowMs: 60 * 1000 });
  if (limited) return limited;

  const parsed = await parseBody(req, waitlistSchema);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }
  const data = parsed.data;

  /* Honeypot: real users never fill the hidden verifyHp field.
     Respond 200 without storing so bots believe success. */
  if (data.verifyHp && data.verifyHp.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  try {
    await db.waitlistLead.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        company: data.company,
        jobTitle: data.jobTitle,
        website: data.website,
        salesTeamSize: data.salesTeamSize || null,
        pipelineSource: data.pipelineSource || null,
        aiPriority: data.aiPriority || null,
        meetingsTarget: data.meetingsTarget || null,
        notes: data.notes || null,
        timeSinks: data.timeSinks ? JSON.stringify(data.timeSinks) : null,
        utm: data.utm || null,
        status: "new",
      },
    });
    /* Public route — no session user exists, so no audit write (the lead row itself is the record). */
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("waitlist submit error", err);
    return NextResponse.json({ error: "Could not join the waitlist right now. Please try again." }, { status: 500 });
  }
}

/* GET — authed admin inbox: leads newest first + status counts */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  if (!isOwner(user)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const leads = await db.waitlistLead.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 200,
  });

  const counts = {
    total: leads.length,
    new: leads.filter((l) => l.status === "new").length,
    contacted: leads.filter((l) => l.status === "contacted").length,
    archived: leads.filter((l) => l.status === "archived").length,
  };

  return NextResponse.json({ leads, counts });
}
