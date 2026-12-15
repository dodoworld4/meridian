import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, setSessionCookie, publicUser } from "@/lib/auth";
import { loginSchema, parseBody } from "@/lib/validation";
import { guard, rateLimit, rateLimitCheck, clientIp } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Brute-force defense: 10 attempts / 5 min / IP
  const limited = guard(req, { name: "login", max: 10, windowMs: 5 * 60 * 1000 });
  if (limited) return limited;

  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { email, password } = parsed.data;

  try {
    // Per-account lockout: 8 consecutive failures in 10 min locks the account for 10 min.
    // The check is read-only; only real failures below record a hit.
    const failKey = `login-fail:${email}:${clientIp(req)}`;
    const failOpts = { max: 8, windowMs: 10 * 60 * 1000 };
    const failCheck = rateLimitCheck(failKey, failOpts);
    if (!failCheck.ok) {
      await logAudit(null, AUDIT.LOGIN_RATE_LIMITED, `account: ${email}`, req);
      return NextResponse.json(
        { error: `Too many failed attempts for this account. Try again in ${Math.ceil(failCheck.retryAfter / 60)} minutes.` },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.blockedAt || !verifyPassword(password, user.passwordHash)) {
      rateLimit(failKey, failOpts); // record the failure
      await logAudit(user?.id || null, AUDIT.LOGIN_FAILED, `account: ${email}`, req);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await logAudit(user.id, AUDIT.LOGIN_SUCCESS, undefined, req);
    const res = NextResponse.json({ user: publicUser(user) });
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    console.error("login error", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
