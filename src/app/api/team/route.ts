import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getPlan } from "@/lib/plans";
import type { TeamInvite } from "@prisma/client";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = new Set(["admin", "member"]);

interface SeatsSummary {
  included: number;
  used: number;
  available: number;
  planName: string;
  ownerEmail: string;
}

/** Owner occupies one seat permanently; non-revoked invites occupy the rest. */
function computeSeats(ownerEmail: string, plan: string, invites: TeamInvite[]): SeatsSummary {
  const included = getPlan(plan).seats;
  const planName = getPlan(plan).name;
  const used = 1 + invites.filter((i) => i.status !== "revoked").length;
  return { included, used, available: Math.max(included - used, 0), planName, ownerEmail };
}

/* GET — team roster + seat usage for the signed-in owner */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "team", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const invites = await db.teamInvite.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    invites,
    seats: computeSeats(user.email, user.plan, invites),
  });
}

/* POST — invite a teammate (pending until they accept) */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "team", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: { email?: string; role?: string; name?: string };
  try {
    body = (await req.json()) as { email?: string; role?: string; name?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const role = body.role || "member";
  if (!ROLES.has(role)) {
    return NextResponse.json({ error: "Role must be admin or member." }, { status: 400 });
  }
  if (email === user.email.toLowerCase()) {
    return NextResponse.json({ error: "That's your own seat — you're the owner." }, { status: 400 });
  }

  try {
    const invites = await db.teamInvite.findMany({ where: { ownerId: user.id } });
    const seats = computeSeats(user.email, user.plan, invites);
    if (seats.used >= seats.included) {
      return NextResponse.json(
        {
          error: `Seat limit reached — ${seats.used}/${seats.included} seats used on the ${seats.planName} plan. Upgrade to add teammates.`,
        },
        { status: 403 }
      );
    }

    const invite = await db.teamInvite.create({
      data: {
        ownerId: user.id,
        email,
        name: body.name?.trim() || null,
        role,
        status: "pending",
      },
    });

    await logAudit(user.id, "team.invited", `invited ${email} as ${role}`, req);

    const fresh = await db.teamInvite.findMany({ where: { ownerId: user.id } });
    return NextResponse.json({ invite, seats: computeSeats(user.email, user.plan, fresh) });
  } catch (err) {
    console.error("team invite error", err);
    return NextResponse.json({ error: "Could not send the invite right now. Please try again." }, { status: 500 });
  }
}
