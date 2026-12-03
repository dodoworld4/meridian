import { NextRequest, NextResponse } from "next/server";
import {
  createOAuthState,
  googleAuthUrl,
  googleRedirectUri,
  googleNotConfiguredPage,
  isGoogleConfigured,
  setOAuthStateCookie,
} from "@/lib/google-auth";
import { guard } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * GET /api/auth/google — starts the OAuth authorization-code flow.
 * Redirects the browser to Google's consent screen with a CSRF state
 * parameter mirrored in a short-lived signed cookie.
 *
 * If Google credentials are not configured, renders a branded page that
 * explains the env setup instead of a raw error.
 */
export async function GET(req: NextRequest) {
  const limited = guard(req, { name: "google-oauth-start", max: 30, windowMs: 5 * 60 * 1000 });
  if (limited) return limited;

  if (!isGoogleConfigured()) {
    return googleNotConfiguredPage();
  }

  const redirectUri = googleRedirectUri(req);
  const state = createOAuthState();
  const res = NextResponse.redirect(googleAuthUrl(redirectUri, state.value), 302);
  return setOAuthStateCookie(res, state);
}
