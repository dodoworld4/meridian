import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHATGPT_MCP_PATH } from "@/lib/chatgpt-connector";

export const CHATGPT_SCOPE = "meridian:workspace";
export const PENDING_COOKIE = "meridian_chatgpt_oauth";
export const DISCOVERY_PATH = "/.well-known/oauth-protected-resource" + CHATGPT_MCP_PATH;
export const noStore = { "Cache-Control": "no-store", "Pragma": "no-cache" };
const opaqueToken = /^[A-Za-z0-9_-]{43}$/;

export function connectorOrigin(req: NextRequest) {
  // Next can normalize the request URL to localhost. Preserve the host that the client used.
  const host = req.headers.get("host");
  const protocol = process.env.VERCEL ? "https:" : req.nextUrl.protocol;
  if (host && /^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])(?::\d{1,5})?$/i.test(host)) {
    const url = URL.parse(`${protocol}//${host}`);
    if (url) return url.origin;
  }
  return req.nextUrl.origin;
}

export const resourceUrl = (req: NextRequest) => connectorOrigin(req) + CHATGPT_MCP_PATH;
export const randomToken = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("base64url");

export function callbackAllowed(uri: string) {
  return /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]{1,128})$/.test(uri);
}

export function clientIdFor(uri: string) {
  return `meridian-chatgpt-${digest(uri)}`;
}

export function oauthError(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: noStore });
}

interface PendingAuthorization {
  id: string;
  clientId: string;
  redirectUri: string;
  resource: string;
  challenge: string;
  state: string;
  expiresAt: number;
}

export function parseAuthorization(req: NextRequest): PendingAuthorization | null {
  const p = req.nextUrl.searchParams;
  const redirectUri = p.get("redirect_uri") ?? "";
  const clientId = p.get("client_id") ?? "";
  const state = p.get("state") ?? "";
  const challenge = p.get("code_challenge") ?? "";
  const scope = p.get("scope");
  const resource = resourceUrl(req);
  if (!callbackAllowed(redirectUri) || clientId !== clientIdFor(redirectUri)) return null;
  if (p.get("response_type") !== "code" || p.get("code_challenge_method") !== "S256") return null;
  if (!opaqueToken.test(challenge) || !state || state.length > 1024) return null;
  if ((p.has("resource") && p.get("resource") !== resource) || (scope && scope.trim() !== CHATGPT_SCOPE)) return null;
  return { id: randomToken(), clientId, redirectUri, resource, challenge, state, expiresAt: Date.now() + 15 * 60_000 };
}

function signPending(encoded: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ChatGPT OAuth requires SESSION_SECRET.");
  return createHmac("sha256", secret).update("meridian-chatgpt-oauth:" + encoded).digest("base64url");
}

export function sealPending(pending: PendingAuthorization) {
  const encoded = Buffer.from(JSON.stringify(pending)).toString("base64url");
  return `${encoded}.${signPending(encoded)}`;
}

export function savePending(res: NextResponse, pending: PendingAuthorization, secure: boolean) {
  res.cookies.set(PENDING_COOKIE, sealPending(pending), {
    httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 15 * 60,
  });
  return res;
}

export function readPending(req: NextRequest): PendingAuthorization | null {
  return openPending(req, req.cookies.get(PENDING_COOKIE)?.value);
}

export function openPending(req: NextRequest, value: unknown): PendingAuthorization | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  const [encoded, signature, extra] = value.split(".");
  if (!encoded || !signature || extra !== undefined || !opaqueToken.test(signature)) return null;
  const expected = Buffer.from(signPending(encoded));
  if (!timingSafeEqual(expected, Buffer.from(signature))) return null;
  try {
    const pending = JSON.parse(Buffer.from(encoded, "base64url").toString()) as PendingAuthorization;
    return pending.expiresAt > Date.now() && pending.resource === resourceUrl(req) ? pending : null;
  } catch {
    return null;
  }
}

export async function authenticateChatGpt(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
  if (!token) return null;
  const grant = await db.chatGptGrant.findUnique({
    where: { accessHash: digest(token) },
    include: { user: true },
  });
  const now = new Date();
  if (!grant?.accessExpiresAt || grant.accessExpiresAt <= now || grant.expiresAt <= now ||
      grant.resource !== resourceUrl(req) || grant.scope !== CHATGPT_SCOPE ||
      grant.user.blockedAt || grant.user.accountRole !== "ADMIN" || grant.tokenVersion !== grant.user.tokenVersion) return null;
  return grant.user;
}

export function protectedResource(req: NextRequest) {
  return NextResponse.json({
    resource: resourceUrl(req),
    authorization_servers: [connectorOrigin(req)],
    bearer_methods_supported: ["header"],
    scopes_supported: [CHATGPT_SCOPE],
  });
}
