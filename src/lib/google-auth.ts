import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * Google OAuth 2.0 helpers (authorization-code flow, web application).
 *
 * Configuration (set as env vars — no SDK needed):
 *   GOOGLE_CLIENT_ID       OAuth 2.0 Client ID from Google Cloud Console
 *   GOOGLE_CLIENT_SECRET   corresponding client secret
 *   GOOGLE_REDIRECT_URI    optional override; defaults to
 *                          `<public origin>/api/auth/google/callback`
 *                          derived from x-forwarded-proto / x-forwarded-host
 *
 * In Google Cloud Console the authorized redirect URI must exactly match
 * the value this server derives (or the override above).
 */

const STATE_COOKIE = "meridian_oauth_state";
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes — one consent hop

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function clientId(): string {
  return process.env.GOOGLE_CLIENT_ID ?? "";
}

function clientSecret(): string {
  return process.env.GOOGLE_CLIENT_SECRET ?? "";
}

function stateSecret(): string {
  return process.env.SESSION_SECRET || "meridian-dev-secret-change-in-prod";
}

/** Public origin as seen by the browser (proxy-aware). */
function publicOrigin(req: NextRequest): string {
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (process.env.ALLOW_INSECURE_COOKIES === "1" ? "http" : "https");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    "localhost:3000";
  return `${proto}://${host}`;
}

export function googleRedirectUri(req: NextRequest): string {
  if (process.env.GOOGLE_REDIRECT_URI) return process.env.GOOGLE_REDIRECT_URI;
  return `${publicOrigin(req)}/api/auth/google/callback`;
}

/* ---------------- CSRF state (signed, single-use window) ---------------- */

function signState(data: string): string {
  return createHmac("sha256", stateSecret()).update(data).digest("base64url");
}

export function createOAuthState(): { value: string; cookie: { name: string; value: string; maxAge: number } } {
  const nonce = randomBytes(24).toString("base64url");
  const issuedAt = Date.now().toString(36);
  const value = `${nonce}.${issuedAt}.${signState(`${nonce}.${issuedAt}`)}`;
  return { value, cookie: { name: STATE_COOKIE, value, maxAge: STATE_TTL_MS / 1000 } };
}

/** Constant-time check that the callback state matches the cookie we issued. */
export function verifyOAuthState(stateFromQuery: string | null, stateFromCookie: string | undefined): boolean {
  if (!stateFromQuery || !stateFromCookie) return false;
  /* The callback state must be the exact value we set in the cookie. Verifying
     only the signature would let an attacker reuse any state they generated
     themselves (login CSRF), so compare the full values too. */
  const a = Buffer.from(stateFromQuery);
  const b = Buffer.from(stateFromCookie);
  if (a.length !== b.length) {
    timingSafeEqual(a, a); // burn comparable time — don't leak length differences
    return false;
  }
  if (!timingSafeEqual(a, b)) return false;
  const parts = stateFromQuery.split(".");
  if (parts.length !== 3) return false;
  const [nonce, issuedAt, sig] = parts;
  const expected = signState(`${nonce}.${issuedAt}`);
  const sigA = Buffer.from(sig);
  const sigB = Buffer.from(expected);
  if (sigA.length !== sigB.length || !timingSafeEqual(sigA, sigB)) return false;
  const age = Date.now() - parseInt(issuedAt, 36);
  return Number.isFinite(age) && age >= 0 && age < STATE_TTL_MS;
}

export function setOAuthStateCookie(res: NextResponse, state: { cookie: { name: string; value: string; maxAge: number } }): NextResponse {
  res.cookies.set(state.cookie.name, state.cookie.value, {
    httpOnly: true,
    sameSite: "lax", // top-level navigation must send it back on the callback
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_COOKIES !== "1",
    maxAge: state.cookie.maxAge,
    path: "/",
  });
  return res;
}

export function clearOAuthCookies(res: NextResponse): NextResponse {
  res.cookies.set(STATE_COOKIE, "", { httpOnly: true, maxAge: 0, path: "/" });
  return res;
}

/* ---------------- Google endpoints ---------------- */

export function googleAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    // let returning users pick among their Google accounts
    prompt: "select_account",
    access_type: "online",
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, redirectUri: string): Promise<{ accessToken: string } | { error: string }> {
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId(),
        client_secret: clientSecret(),
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("google token exchange failed", res.status, detail.slice(0, 300));
      return { error: "token_exchange" };
    }
    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) return { error: "token_missing" };
    return { accessToken: data.access_token };
  } catch (err) {
    console.error("google token exchange threw", err instanceof Error ? err.message : err);
    return { error: "network" };
  }
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile | { error: string }> {
  try {
    const res = await fetch(USERINFO_URL, {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("google userinfo failed", res.status);
      return { error: "userinfo" };
    }
    const data = (await res.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!data.sub || !data.email) return { error: "profile_shape" };
    return {
      sub: data.sub,
      email: data.email.toLowerCase(),
      emailVerified: Boolean(data.email_verified),
      name: data.name ?? null,
      picture: data.picture ?? null,
    };
  } catch (err) {
    console.error("google userinfo threw", err instanceof Error ? err.message : err);
    return { error: "network" };
  }
}

/* ---------------- Branded standalone pages (browser-navigation responses) ---------------- */

const PAGE_CSS = `
  :root { color-scheme: light; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: #f1eee6; color: #191712;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    padding: 24px;
  }
  .card {
    max-width: 460px; width: 100%;
    border: 1px solid rgba(25,23,18,0.12); border-radius: 18px;
    background: #fcfbf7; padding: 40px 36px; text-align: center;
  }
  .mono { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 10px;
    letter-spacing: 0.22em; text-transform: uppercase; color: rgba(25,23,18,0.4); }
  h1 { font-size: 21px; font-weight: 600; letter-spacing: -0.02em; margin: 18px 0 10px; }
  p { font-size: 13.5px; line-height: 1.65; color: rgba(25,23,18,0.64); }
  code {
    display: block; margin: 16px auto 0; padding: 10px 14px; border-radius: 10px;
    background: rgba(13,92,67,0.09); border: 1px solid rgba(13,92,67,0.32);
    font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px;
    color: #3f9c72; text-align: left; white-space: pre-wrap; word-break: break-all;
  }
  a {
    display: inline-block; margin-top: 24px; padding: 10px 22px; border-radius: 999px;
    border: 1px solid rgba(25,23,18,0.14); color: #191712; text-decoration: none;
    font-size: 13.5px; font-weight: 500; transition: border-color .2s;
  }
  a:hover { border-color: rgba(13,92,67,0.5); }
  .accent { color: #0d5c43; }
`;

function pageShell(title: string, bodyHtml: string, status: number): NextResponse {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} — Meridian</title><style>${PAGE_CSS}</style></head>
<body><div class="card">${bodyHtml}
<p style="margin-top:26px"><a href="/">Back to Meridian</a></p>
</div></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Shown when the visitor clicks "Continue with Google" before credentials exist. */
export function googleNotConfiguredPage(): NextResponse {
  return pageShell(
    "Google sign-in",
    `<div class="mono">Meridian · Google sign-in</div>
     <h1>Google sign-in isn&rsquo;t wired up yet</h1>
     <p>This deployment is missing its Google OAuth credentials. An owner can enable it in under
        five minutes: create an OAuth 2.0 Client ID in Google Cloud Console, then set these
        environment variables and redeploy.</p>
     <code>GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://your-domain/api/auth/google/callback</code>
     <p style="margin-top:14px">Until then, <span class="accent">email sign-in works exactly as before</span>.</p>`,
    503,
  );
}

/** Generic branded failure page for the callback (rare). */
export function googleErrorPage(message: string): NextResponse {
  return pageShell(
    "Google sign-in",
    `<div class="mono">Meridian · Google sign-in</div>
     <h1>Google sign-in failed</h1>
     <p>${message}</p>`,
    400,
  );
}
