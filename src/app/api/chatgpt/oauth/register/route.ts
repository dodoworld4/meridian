import { NextRequest, NextResponse } from "next/server";
import { callbackAllowed, CHATGPT_SCOPE, clientIdFor, noStore, oauthError } from "@/lib/chatgpt-oauth";

export async function POST(req: NextRequest) {
  const data = await req.json().catch(() => null);
  const uri = data?.redirect_uris?.[0];
  if (!Array.isArray(data?.redirect_uris) || data.redirect_uris.length !== 1 ||
      typeof uri !== "string" || !callbackAllowed(uri)) {
    return oauthError("invalid_redirect_uri");
  }
  if (data.token_endpoint_auth_method && data.token_endpoint_auth_method !== "none") {
    return oauthError("invalid_client_metadata");
  }

  // Public clients are bound to their exact approved callback and use S256 PKCE.
  return NextResponse.json({
    client_id: clientIdFor(uri),
    client_name: "ChatGPT",
    redirect_uris: [uri],
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: CHATGPT_SCOPE,
  }, { status: 201, headers: noStore });
}
