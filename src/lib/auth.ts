import { isOwner } from "@/lib/owner";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const SESSION_COOKIE = "meridian_session";
const DEV_FALLBACK_SECRET = "meridian-dev-secret-change-in-prod";
const SESSION_SECRET = process.env.SESSION_SECRET || DEV_FALLBACK_SECRET;
// Never run in production on the publicly-known fallback: anyone could forge a session.
if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be set to a random string of at least 32 characters in production.");
  }
}
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/* ---------------- Password hashing (scrypt) ---------------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

/* ---------------- Session tokens (HMAC signed) ---------------- */

interface SessionPayload {
  uid: string;
  /** Token version — matches User.tokenVersion; bumping it revokes every session. */
  tv: number;
  exp: number;
}

function sign(data: string): string {
  return createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
}

/** Constant-time signature comparison to prevent timing attacks. */
function signaturesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Still burn comparable time so length differences are not observable.
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function createSessionToken(uid: string, tokenVersion: number): string {
  const payload: SessionPayload = { uid, tv: tokenVersion, exp: Date.now() + SESSION_MAX_AGE * 1000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;
    if (!signaturesMatch(sign(body), sig)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (!payload.uid || typeof payload.tv !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ---------------- Cookie helpers ---------------- */

export function setSessionCookie(res: NextResponse, uid: string, tokenVersion: number): NextResponse {
  res.cookies.set(SESSION_COOKIE, createSessionToken(uid, tokenVersion), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_COOKIES !== "1",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, maxAge: 0, path: "/" });
  return res;
}

/* ---------------- Current user ---------------- */

export async function getSessionUser(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = await db.user.findUnique({ where: { id: payload.uid }, include: { account: true } });
  if (!user || user.blockedAt) return null;
  // Session revocation: any token issued before the latest tokenVersion is dead.
  if (user.tokenVersion !== payload.tv) return null;
  if (user.accountRole === "MEMBER") {
    if (user.account?.plan !== "team" && user.account?.plan !== "enterprise") return null;
    const path = req.nextUrl.pathname;
    const method = req.method;
    const allowed =
      (method === "GET" && (path === "/api/auth/me" || path === "/api/campaigns" || /^\/api\/campaigns\/[^/]+$/.test(path) || path === "/api/prospects/workspace" || path === "/api/pilot" || /^\/api\/campaigns\/[^/]+\/signals$/.test(path) || /^\/api\/prospects\/[^/]+$/.test(path))) ||
      (method === "PATCH" && /^\/api\/prospects\/[^/]+$/.test(path)) ||
      (method === "POST" && (path === "/api/auth/logout" || path === "/api/auth/logout-all" || /^\/api\/prospects\/[^/]+\/activity$/.test(path)));
    if (!allowed) return null;
  }
  return user;
}

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
}

/** Bump tokenVersion — immediately invalidates every session for this user. */
export async function revokeAllSessions(userId: string): Promise<number> {
  const user = await db.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
  return user.tokenVersion;
}

/* ---------------- Public user shape ---------------- */

export function publicUser(user: {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  plan: string;
  accountRole?: string;
  apolloKey: string | null;
  lushaKey: string | null;
  isDemo: boolean;
  lastLoginAt?: Date | null;
  account?: { pilot?: boolean } | null;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    company: user.company,
    plan: user.plan,
    accountRole: user.accountRole ?? "ADMIN",
    hasApollo: Boolean(user.apolloKey),
    hasLusha: Boolean(user.lushaKey),
    hasPdl: Boolean(process.env.PDL_API_KEY?.trim()),
    isDemo: user.isDemo,
    isOwner: isOwner(user),
    pilot: Boolean(user.account?.pilot),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

export type PublicUser = ReturnType<typeof publicUser>;
