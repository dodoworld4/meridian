import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { microsoftOAuth, outlookConfig, outlookScope } from "@/lib/outlook";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const config = outlookConfig();
  if (!config || new URL(config.redirectUri).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: "Outlook is not configured on this domain." }, { status: 503 });
  }
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = new URL(`${microsoftOAuth}/authorize`);
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code",
    scope: outlookScope, state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(url, 303);
  response.cookies.set("meridian_outlook_state", encryptSecret(JSON.stringify({
    state, verifier, userId: user.id, expiresAt: Date.now() + 600_000,
  })), { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", maxAge: 600, path: "/api/outlook" });
  return response;
}
