import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized, setSessionCookie, publicUser, verifyPassword } from "@/lib/auth";
import { changePasswordSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * Change password.
 * - Verifies the current password (timing-safe scrypt compare). Demo accounts
 *   are exempt — they never receive a starting password, so they can set one
 *   directly; real accounts must always prove the current one.
 * - Bumps tokenVersion: every previously issued session on ANY device is revoked.
 * - Re-issues a fresh session cookie for the current device so the user stays signed in here.
 */
export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // 5 password changes per hour
  const limited = guard(req, { name: "password-change", max: 5, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, changePasswordSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { currentPassword, newPassword } = parsed.data;

  try {
    if (!user.isDemo) {
      if (!currentPassword) {
        return NextResponse.json({ error: "Current password is required." }, { status: 400 });
      }
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        await logAudit(user.id, AUDIT.PASSWORD_CHANGED, "rejected — wrong current password", req);
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
      }
    } else if (currentPassword && !verifyPassword(currentPassword, user.passwordHash)) {
      // Demo users who DO supply the current password still get it verified.
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }
    if (verifyPassword(newPassword, user.passwordHash)) {
      return NextResponse.json({ error: "New password must be different from the current one." }, { status: 400 });
    }

    const { hashPassword, revokeAllSessions } = await import("@/lib/auth");
    const hash = hashPassword(newPassword);
    const newVersion = await revokeAllSessions(user.id);
    const updated = await db.user.update({
      where: { id: user.id },
      data: { passwordHash: hash, tokenVersion: newVersion },
    });

    await logAudit(user.id, AUDIT.PASSWORD_CHANGED, "all other sessions revoked", req);
    const res = NextResponse.json({ user: publicUser(updated), message: "Password changed. Other devices have been signed out." });
    return setSessionCookie(res, user.id, updated.tokenVersion);
  } catch (err) {
    console.error("password change error", err);
    return NextResponse.json({ error: "Could not change password. Please try again." }, { status: 500 });
  }
}
