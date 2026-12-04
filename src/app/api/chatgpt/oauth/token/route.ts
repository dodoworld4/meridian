import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHATGPT_SCOPE, digest, noStore, oauthError, randomToken, resourceUrl } from "@/lib/chatgpt-oauth";

const ACCESS_SECONDS = 60 * 60;
const CONNECTION_MS = 90 * 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return oauthError("invalid_request");
  }
  const form = await req.formData().catch(() => null);
  const grantType = form?.get("grant_type");
  const exchangeCode = grantType === "authorization_code";
  if (!exchangeCode && grantType !== "refresh_token") return oauthError("unsupported_grant_type");

  const credential = form?.get(exchangeCode ? "code" : "refresh_token");
  const clientId = form?.get("client_id");
  const resource = form?.get("resource");
  if (typeof credential !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(credential) ||
      typeof clientId !== "string" || (resource !== null && resource !== resourceUrl(req))) {
    return oauthError("invalid_grant");
  }

  const credentialFilter = exchangeCode ? { codeHash: digest(credential) } : { refreshHash: digest(credential) };
  const grant = await db.chatGptGrant.findUnique({
    where: credentialFilter,
    include: { user: { select: { tokenVersion: true } } },
  });
  const now = new Date();
  if (!grant || grant.expiresAt <= now || grant.tokenVersion !== grant.user.tokenVersion ||
      grant.clientId !== clientId || grant.resource !== resourceUrl(req) || grant.scope !== CHATGPT_SCOPE) {
    return oauthError("invalid_grant");
  }

  if (exchangeCode) {
    const verifier = form?.get("code_verifier");
    if (form?.get("redirect_uri") !== grant.redirectUri || typeof verifier !== "string" ||
        !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || digest(verifier) !== grant.codeChallenge) {
      return oauthError("invalid_grant");
    }
  } else if (form?.has("scope") && form.get("scope") !== grant.scope) {
    return oauthError("invalid_scope");
  }

  const accessToken = randomToken();
  const refreshToken = randomToken();
  const { count } = await db.chatGptGrant.updateMany({
    where: {
      id: grant.id,
      ...credentialFilter,
      expiresAt: { gt: now },
      user: { tokenVersion: grant.tokenVersion },
    },
    data: {
      codeHash: null,
      codeChallenge: null,
      accessHash: digest(accessToken),
      accessExpiresAt: new Date(now.getTime() + ACCESS_SECONDS * 1000),
      refreshHash: digest(refreshToken),
      expiresAt: new Date(now.getTime() + CONNECTION_MS),
    },
  });
  if (!count) return oauthError("invalid_grant");

  return NextResponse.json({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_SECONDS,
    refresh_token: refreshToken,
    scope: grant.scope,
  }, { headers: noStore });
}
