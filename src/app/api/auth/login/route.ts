import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, setSessionCookie, publicUser } from "@/lib/auth";
import { loginSchema, parseBody } from "@/lib/validation";
import { durableGuard, hitDurable, peekDurable, clearDurable, hashIdentifier } from "@/lib/rate-limit-durable";
import { clientIp } from "@/lib/rate-limit";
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
    // Lockout is per client IP + account (8 failures / 10 min) so one source can't
    // lock a victim out of their own account. A shared per-account counter only
    // trips at a much higher threshold, capping distributed guessing without
    // turning a handful of bad attempts into a denial of service. Counters live in
    // Postgres so rotating IPs or hitting parallel instances can't reset them. The
    // checks are read-only; only real failures below record a hit.
    const accountHash = hashIdentifier(email);
    const pairKey = `d:login-fail:acct:${accountHash}:ip:${clientIp(req)}`;
    const pairOpts = { max: 8, windowMs: 10 * 60 * 1000 };
    const accountKey = `d:login-fail:acct:${accountHash}`;
    const accountOpts = { max: 40, windowMs: 15 * 60 * 1000 };
    const noLimit = { ok: true, retryAfter: 0, remaining: 0 };
    const pairCheck = await peekDurable(pairKey, pairOpts).catch(() => noLimit);
    const accountCheck = pairCheck.ok ? await peekDurable(accountKey, accountOpts).catch(() => noLimit) : noLimit;
    const blocked = !pairCheck.ok ? pairCheck : !accountCheck.ok ? accountCheck : null;
    if (blocked) {
      await logAudit(null, AUDIT.LOGIN_RATE_LIMITED, `account: ${email}`, req);
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${Math.ceil(blocked.retryAfter / 60)} minutes.` },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({ where: { email }, include: { account: { select: { pilot: true } } } });
    const passwordOk = verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!user || user.blockedAt || !passwordOk) {
      await Promise.all([
        hitDurable(pairKey, pairOpts).catch(() => undefined),
        hitDurable(accountKey, accountOpts).catch(() => undefined),
      ]);
      await logAudit(user?.id || null, AUDIT.LOGIN_FAILED, `account: ${email}`, req);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await Promise.all([
      clearDurable(pairKey).catch(() => undefined),
      clearDurable(accountKey).catch(() => undefined),
    ]);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await logAudit(user.id, AUDIT.LOGIN_SUCCESS, undefined, req);
    const res = NextResponse.json({ user: publicUser(user) });
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    console.error("login error", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
