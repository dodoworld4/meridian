import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { CHATGPT_AUTHORIZE_PATH } from "@/lib/chatgpt-connector";
import {
  CHATGPT_SCOPE, connectorOrigin, digest, noStore, oauthError, parseAuthorization,
  PENDING_COOKIE, randomToken, readPending, savePending,
} from "@/lib/chatgpt-oauth";

const html = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export async function GET(req: NextRequest) {
  const pending = req.nextUrl.search ? parseAuthorization(req) : readPending(req);
  if (!pending) return oauthError("invalid_request");

  const origin = connectorOrigin(req);
  const user = await getSessionUser(req);
  if (!user) {
    const res = NextResponse.redirect(origin + "/?connect=chatgpt#/login");
    res.headers.set("Cache-Control", "no-store");
    return savePending(res, pending, origin.startsWith("https:"));
  }

  if (user.isDemo) {
    return new NextResponse("Sign in to your own Meridian account to connect ChatGPT.", { status: 403, headers: noStore });
  }

  const res = new NextResponse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connect ChatGPT · Meridian</title>
<style>
:root { color-scheme: dark; font-family: system-ui, sans-serif; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #110d19; color: #f2ede3; }
main { width: min(28rem, calc(100% - 5rem)); padding: 2rem; border-radius: 1.25rem; border: 1px solid #443457; background: #1c1428; }
h1 { font-size: 1.7rem; margin: .5rem 0; } p, li { color: #d4c9dd; line-height: 1.6; overflow-wrap: anywhere; }
ul { padding-left: 1.2rem; } form { display: flex; gap: .75rem; margin-top: 1.5rem; }
button { background: #d8c7ff; color: #21142e; padding: .7rem 1rem; border: 1px solid #d8c7ff; border-radius: .6rem; font: inherit; cursor: pointer; }
button[value="deny"] { background: transparent; color: inherit; border-color: #695780; }
</style></head><body><main>
<div>Meridian</div><h1>Connect ChatGPT</h1>
<p>Allow ChatGPT to access the Meridian workspace for <strong>${html(user.email)}</strong>.</p>
<ul><li>Read campaigns, prospects and tasks.</li><li>Create campaigns, import prospects and save research briefs, tasks and email drafts.</li></ul>
<p>You can disconnect ChatGPT from Meridian’s Integrations page.</p>
<form method="post" action="${CHATGPT_AUTHORIZE_PATH}">
<input type="hidden" name="request" value="${digest(pending.id + ":" + user.id + ":" + user.tokenVersion)}">
<button name="decision" value="approve">Allow access</button><button name="decision" value="deny">Cancel</button>
</form></main></body></html>`, {
    headers: { ...noStore, "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer" },
  });
  return savePending(res, pending, origin.startsWith("https:"));
}

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== connectorOrigin(req)) return oauthError("invalid_request", 403);
  const user = await getSessionUser(req);
  const pending = readPending(req);
  const form = await req.formData().catch(() => null);
  const decision = form?.get("decision");
  if (!pending || !user || user.isDemo || (decision !== "approve" && decision !== "deny") ||
      form?.get("request") !== digest(pending.id + ":" + user.id + ":" + user.tokenVersion)) {
    return oauthError("invalid_request");
  }

  const redirect = new URL(pending.redirectUri);
  redirect.searchParams.set("state", pending.state);
  redirect.searchParams.set("iss", connectorOrigin(req));
  if (decision === "approve") {
    const code = randomToken();
    const { count } = await db.chatGptGrant.createMany({
      data: {
        id: pending.id,
        userId: user.id,
        tokenVersion: user.tokenVersion,
        clientId: pending.clientId,
        redirectUri: pending.redirectUri,
        resource: pending.resource,
        scope: CHATGPT_SCOPE,
        codeHash: digest(code),
        codeChallenge: pending.challenge,
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
      skipDuplicates: true,
    });
    if (!count) return oauthError("invalid_request");
    await db.chatGptGrant.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
    redirect.searchParams.set("code", code);
  } else {
    redirect.searchParams.set("error", "access_denied");
  }

  const res = NextResponse.redirect(redirect, 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.cookies.delete(PENDING_COOKIE);
  return res;
}
