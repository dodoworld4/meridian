import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { CHATGPT_AUTHORIZE_PATH } from "@/lib/chatgpt-connector";
import { readPending } from "@/lib/chatgpt-oauth";
import { logAudit, AUDIT } from "@/lib/audit";
import { track } from "@/lib/events";
import { guard } from "@/lib/rate-limit";
import {
  clearOAuthCookies,
  exchangeCodeForTokens,
  fetchGoogleProfile,
  googleErrorPage,
  googleRedirectUri,
  isGoogleConfigured,
  verifyOAuthState,
} from "@/lib/google-auth";

export const runtime = "nodejs";

/** Failure codes land in a real query param BEFORE the hash — the hash router ignores them there. */
function failRedirect(appOrigin: string, code: string): NextResponse {
  return clearOAuthCookies(NextResponse.redirect(`${appOrigin}/?google=${code}#/login`, 302));
}

/**
 * GET /api/auth/google/callback — completes the OAuth flow.
 *
 * 1. CSRF check: signed state cookie must match the query state.
 * 2. Exchange the authorization code for tokens (Google token endpoint).
 * 3. Fetch the verified profile (userinfo). Unverified emails are rejected.
 * 4. Upsert: find by googleId → find by email (link accounts) → create.
 *    Google-only accounts get an unguessable random password hash so the
 *    password path stays inert for them.
 * 5. Issue the standard Meridian session cookie and continue into the app.
 */
export async function GET(req: NextRequest) {
  const limited = guard(req, { name: "google-oauth-callback", max: 30, windowMs: 5 * 60 * 1000 });
  if (limited) return limited;

  const appUrl = new URL(req.url);
  const appOrigin = req.headers.get("x-forwarded-proto")?.split(",")[0]
    ? `${req.headers.get("x-forwarded-proto")!.split(",")[0]}://${req.headers.get("x-forwarded-host") ?? req.headers.get("host")}`
    : appUrl.origin;
  const intoApp = readPending(req) ? appOrigin + CHATGPT_AUTHORIZE_PATH : `${appOrigin}/#/app`;

  if (!isGoogleConfigured()) {
    return googleErrorPage("Google sign-in is not configured on this deployment.");
  }

  const q = req.nextUrl.searchParams;
  const oauthError = q.get("error");
  if (oauthError) {
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, `google reported: ${oauthError}`, req);
    return failRedirect(appOrigin, "denied");
  }

  if (!verifyOAuthState(q.get("state"), req.cookies.get("meridian_oauth_state")?.value)) {
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, "state mismatch (possible CSRF)", req);
    return failRedirect(appOrigin, "state");
  }

  const code = q.get("code");
  if (!code) {
    return failRedirect(appOrigin, "nocode");
  }

  const tokens = await exchangeCodeForTokens(code, googleRedirectUri(req));
  if (!("accessToken" in tokens)) {
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, `token exchange: ${tokens.error}`, req);
    return failRedirect(appOrigin, "exchange");
  }

  const profile = await fetchGoogleProfile(tokens.accessToken);
  if (!("sub" in profile)) {
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, `profile: ${profile.error}`, req);
    return failRedirect(appOrigin, "profile");
  }

  if (!profile.emailVerified) {
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, `email not verified: ${profile.email}`, req);
    return failRedirect(appOrigin, "unverified");
  }

  try {
    let user = await db.user.findUnique({ where: { googleId: profile.sub } });
    if (user?.blockedAt) return failRedirect(appOrigin, "blocked");
    let isNew = false;

    if (!user) {
      const byEmail = await db.user.findUnique({ where: { email: profile.email } });
      if (byEmail?.blockedAt) return failRedirect(appOrigin, "blocked");
      if (byEmail) {
        // Existing email account — link the Google identity to it.
        user = await db.user.update({
          where: { id: byEmail.id },
          data: { googleId: profile.sub, avatarUrl: profile.picture, lastLoginAt: new Date() },
        });
      } else {
        user = await db.user.create({
          data: {
            email: profile.email,
            name: profile.name?.trim() || null,
            googleId: profile.sub,
            avatarUrl: profile.picture,
            /* Random unusable hash — the password path stays inert for Google-only accounts. */
            passwordHash: `google:${randomBytes(32).toString("hex")}`,
            plan: "free",
            account: { create: { plan: "trial", trialEndsAt: new Date(Date.now() + 7 * 86400000) } },
            lastLoginAt: new Date(),
          },
        });
        isNew = true;
      }
    } else {
      await db.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), avatarUrl: profile.picture ?? user.avatarUrl },
      });
    }

    await logAudit(
      user.id,
      isNew ? AUDIT.SIGNUP : AUDIT.GOOGLE_LOGIN_SUCCESS,
      isNew ? "via Google OAuth" : "via Google OAuth",
      req,
    );

    if (isNew) await track("signup", { userId: user.id, accountId: user.accountId, plan: "trial", meta: { method: "google" } });

    const res = NextResponse.redirect(intoApp, 302);
    clearOAuthCookies(res);
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    console.error("google callback error", err instanceof Error ? err.message : err);
    await logAudit(null, AUDIT.GOOGLE_LOGIN_FAILED, `upsert: ${err instanceof Error ? err.message : "unknown"}`, req);
    return failRedirect(appOrigin, "server");
  }
}
