import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized, clearSessionCookie, revokeAllSessions } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/** Sign out of EVERY session on every device (bumps the session token version). */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "logout-all", max: 5, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    await revokeAllSessions(user.id);
    await logAudit(user.id, AUDIT.LOGOUT_ALL, "all sessions revoked", req);
    const res = NextResponse.json({ ok: true, message: "Signed out of all devices." });
    return clearSessionCookie(res);
  } catch (err) {
    console.error("logout-all error", err);
    return NextResponse.json({ error: "Could not sign out all devices. Please try again." }, { status: 500 });
  }
}
