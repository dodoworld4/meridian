import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, setSessionCookie, publicUser } from "@/lib/auth";
import { loginSchema, parseBody } from "@/lib/validation";
import { durableGuard, hitDurable, peekDurable, clearDurable, hashIdentifier } from "@/lib/rate-limit-durable";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/** Verified against when no account exists so unknown emails take as long as known ones. */
const DUMMY_PASSWORD_HASH =
  "e6b7b1aef41f5dc62653ae51d8028d47:c443e07d2b3ec6142291bc30502fdf1a6b1cb225ee836493c94edf95504faae7b64ef66ad2820b5c4d3ff055834aa255311df9f3cf8ad9a6570ba48f241e0f39";

export async function POST(req: NextRequest) {
  // Brute-force defense: 10 attempts / 5 min / IP, shared across all instances.
  const limited = await durableGuard(req, { name: "login", max: 10, windowMs: 5 * 60 * 1000 });
  if (limited) return limited;

  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { email, password } = parsed.data;

  try {
    // Per-account lockout: 8 consecutive failures in 10 min locks the account for 10 min.
    // Keyed by a hash of the account email and stored in Postgres so rotating IPs
    // or hitting parallel instances cannot reset it. The check is read-only; only
    // real failures below record a hit.
    const failKey = `d:login-fail:acct:${hashIdentifier(email)}`;
    const failOpts = { max: 8, windowMs: 10 * 60 * 1000 };
    const failCheck = await peekDurable(failKey, failOpts).catch(() => ({ ok: true, retryAfter: 0, remaining: 0 }));
    if (!failCheck.ok) {
      await logAudit(null, AUDIT.LOGIN_RATE_LIMITED, `account: ${email}`, req);
      return NextResponse.json(
        { error: `Too many failed attempts for this account. Try again in ${Math.ceil(failCheck.retryAfter / 60)} minutes.` },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({ where: { email } });
    const passwordOk = verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!user || user.blockedAt || !passwordOk) {
      await hitDurable(failKey, failOpts).catch(() => undefined);
      await logAudit(user?.id || null, AUDIT.LOGIN_FAILED, `account: ${email}`, req);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await clearDurable(failKey).catch(() => undefined);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await logAudit(user.id, AUDIT.LOGIN_SUCCESS, undefined, req);
    const res = NextResponse.json({ user: publicUser(user) });
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    console.error("login error", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
