import { NextRequest, NextResponse } from "next/server";
import { CHATGPT_AUTHORIZE_PATH } from "@/lib/chatgpt-connector";
import { CHATGPT_SCOPE, connectorOrigin } from "@/lib/chatgpt-oauth";

export function GET(req: NextRequest) {
  const issuer = connectorOrigin(req);
  return NextResponse.json({
    issuer,
    authorization_response_iss_parameter_supported: true,
    authorization_endpoint: issuer + CHATGPT_AUTHORIZE_PATH,
    token_endpoint: issuer + "/api/chatgpt/oauth/token",
    registration_endpoint: issuer + "/api/chatgpt/oauth/register",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: [CHATGPT_SCOPE],
  });
}
