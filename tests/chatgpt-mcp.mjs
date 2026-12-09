// Run against a disposable Meridian instance with migrations applied.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

const origin = process.env.MERIDIAN_TEST_URL ?? "http://localhost:3100";
assert.match(origin, /^http:\/\/(localhost|127\.0\.0\.1)(?::\d+)?$/, "Run against a local test instance.");
const mcp = "/api/chatgpt/mcp";
const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
const resource = origin + mcp;
const raw = (path, init) => fetch(origin + path, { redirect: "manual", ...init });
const json = (path, payload, headers = {}) => raw(path, {
  method: "POST",
  body: JSON.stringify(payload),
  headers: { "content-type": "application/json", ...headers },
});
const form = (path, values, headers = {}) => raw(path, {
  method: "POST",
  body: new URLSearchParams(values),
  headers,
});
function cookie(res, name) {
  const value = res.headers.getSetCookie().find((entry) => entry.startsWith(name + "="));
  assert.ok(value, `Missing ${name} cookie`);
  return value.split(";")[0];
}

const rpc = (method, params, token) => json(mcp, { jsonrpc: "2.0", id: 1, method, params }, {
  accept: "application/json, text/event-stream",
  ...(token && { authorization: `Bearer ${token}` }),
});
const tool = (name, args, token) => rpc("tools/call", { name, arguments: args }, token);

const initialize = await (await rpc("initialize", { protocolVersion: "2025-11-25" })).json();
assert.equal(initialize.result.protocolVersion, "2025-11-25");
const listed = (await (await rpc("tools/list")).json()).result.tools;
assert.equal(listed.length, 11);
assert.ok(listed.every((item) => item.securitySchemes[0].type === "oauth2"));

const unauthorized = await tool("list_campaigns", {});
assert.equal(unauthorized.status, 401);
const discoveryPath = unauthorized.headers.get("www-authenticate").match(/resource_metadata="([^"]+)"/)[1];
assert.equal((await (await raw(new URL(discoveryPath).pathname)).json()).resource, resource);
const metadata = await (await raw("/.well-known/oauth-authorization-server")).json();
assert.equal(metadata.issuer, origin);
assert.deepEqual(metadata.code_challenge_methods_supported, ["S256"]);

const register = await json("/api/chatgpt/oauth/register", { redirect_uris: [callback], token_endpoint_auth_method: "none" });
assert.equal(register.status, 201);
const { client_id } = await register.json();
assert.equal((await json("/api/chatgpt/oauth/register", { redirect_uris: [callback + ".evil"] })).status, 400);

const verifier = randomBytes(32).toString("base64url");
const query = new URLSearchParams({
  client_id,
  redirect_uri: callback,
  resource,
  response_type: "code",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  code_challenge_method: "S256",
  state: "test-state",
});
const authorize = "/api/chatgpt/oauth/authorize";
const loginRedirect = await raw(authorize + "?" + query);
assert.equal(loginRedirect.status, 307);
assert.equal(loginRedirect.headers.get("location"), origin + "/?connect=chatgpt#/login");
const pending = cookie(loginRedirect, "meridian_chatgpt_oauth");

async function signup() {
  const res = await json("/api/auth/signup", {
    name: "Meridian MCP test",
    email: `mcp-${randomBytes(8).toString("hex")}@example.com`,
    password: randomBytes(24).toString("hex"),
  });
  assert.equal(res.status, 200, await res.clone().text());
  return cookie(res, "meridian_session");
}

const session = await signup();
const consent = await raw(authorize, { headers: { cookie: [pending, session].join("; ") } });
assert.equal(consent.status, 200);
assert.equal(consent.headers.get("referrer-policy"), "same-origin");
const consentPage = await consent.text();
const request = consentPage.match(/name="request" value="([^"]+)"/)[1];
const authorization = consentPage.match(/name="authorization" value="([^"]+)"/)[1];
const anotherTab = await raw(authorize + "?" + new URLSearchParams({ ...Object.fromEntries(query), state: "second-tab" }), {
  headers: { cookie: session },
});
assert.equal(anotherTab.status, 200);
const overwrittenCookie = cookie(anotherTab, "meridian_chatgpt_oauth");
assert.notEqual(overwrittenCookie, pending);
const consentCookies = [overwrittenCookie, session].join("; ");
const approval = { request, authorization, decision: "approve" };
assert.equal((await form(authorize, approval, { origin: "https://example.com", cookie: consentCookies })).status, 403);
assert.equal((await form(authorize, approval, { origin, cookie: [pending, await signup()].join("; ") })).status, 400);
assert.equal((await form(authorize, { ...approval, authorization: authorization + "x" }, { origin, cookie: consentCookies })).status, 400);
const approved = await form(authorize, approval, { origin, cookie: consentCookies });
assert.equal(approved.status, 303);
assert.equal(approved.headers.getSetCookie().length, 0);
assert.equal((await form(authorize, approval, { origin, cookie: consentCookies })).status, 400);
const redirect = new URL(approved.headers.get("location"));
assert.equal(redirect.origin + redirect.pathname, callback);
assert.equal(redirect.searchParams.get("state"), "test-state");
assert.equal(redirect.searchParams.get("iss"), origin);

const tokenPath = "/api/chatgpt/oauth/token";
const exchange = {
  grant_type: "authorization_code", client_id, redirect_uri: callback, resource,
  code: redirect.searchParams.get("code"), code_verifier: verifier,
};
assert.equal((await form(tokenPath, { ...exchange, code_verifier: randomBytes(32).toString("base64url") })).status, 400);
assert.equal((await form(tokenPath, { ...exchange, resource: "https://example.com/other" })).status, 400);
const token = await form(tokenPath, exchange);
assert.equal(token.status, 200, await token.clone().text());
const initial = await token.json();
assert.equal((await form(tokenPath, exchange)).status, 400);

const campaign = await tool("create_campaign", { name: "MCP test", brief: "Research retail SaaS prospects." }, initial.access_token);
assert.equal(campaign.status, 200);
const campaignData = (await campaign.json()).result.structuredContent;
assert.equal(campaignData.name, "MCP test");
const campaignList = await raw("/api/campaigns", { headers: { cookie: session } });
assert.equal(campaignList.status, 200);
assert.ok(JSON.stringify(await campaignList.json()).includes(campaignData.id));

const replacement = await form(tokenPath, { grant_type: "refresh_token", client_id, refresh_token: initial.refresh_token, resource });
assert.equal(replacement.status, 200);
const refreshed = await replacement.json();
assert.equal((await tool("list_campaigns", {}, initial.access_token)).status, 401);
assert.equal((await form(tokenPath, { grant_type: "refresh_token", client_id, refresh_token: initial.refresh_token, resource })).status, 400);
const connection = "/api/chatgpt/connection";
assert.equal((await (await raw(connection, { headers: { cookie: session } })).json()).connections, 1);
assert.equal((await raw(connection, { method: "DELETE", headers: { origin, cookie: session } })).status, 200);
assert.equal((await tool("list_campaigns", {}, refreshed.access_token)).status, 401);
assert.equal((await form(tokenPath, { grant_type: "refresh_token", client_id, refresh_token: refreshed.refresh_token, resource })).status, 400);

console.log("Meridian MCP discovery, OAuth, campaign sync, token rotation and revocation passed.");
