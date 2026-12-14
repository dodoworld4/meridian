import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { exchangeOutlookToken, getOutlookAddress, outlookConfig } from "@/lib/outlook";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const config = outlookConfig();
  const redirect = (status: string) => {
    const response = NextResponse.redirect(new URL(`/?outlook=${status}#/app/integrations`, req.nextUrl.origin), 303);
    response.cookies.set("meridian_outlook_state", "", { path: "/api/outlook", maxAge: 0 });
    return response;
  };

  const user = await getSessionUser(req);
  const code = req.nextUrl.searchParams.get("code");
  const cookie = req.cookies.get("meridian_outlook_state")?.value;
  if (!user || !code || !cookie?.startsWith("enc:v1:") || !config) return redirect("failed");

  try {
    const state = JSON.parse(decryptSecret(cookie) ?? "{}") as { state?: string; verifier?: string; userId?: string; expiresAt?: number };
    if (!state.state || state.state !== req.nextUrl.searchParams.get("state") ||
        state.userId !== user.id || !state.verifier || (state.expiresAt ?? 0) < Date.now()) return redirect("failed");
    const token = await exchangeOutlookToken({
      grant_type: "authorization_code", code, redirect_uri: config.redirectUri, code_verifier: state.verifier,
    });
    if (!token.refreshToken) return redirect("failed");
    const email = await getOutlookAddress(token.accessToken);
    const refreshToken = encryptSecret(token.refreshToken);
    await db.outlookMailbox.upsert({
      where: { userId: user.id }, create: { userId: user.id, email, refreshToken }, update: { email, refreshToken },
    });
    return redirect("connected");
  } catch {
    return redirect("failed");
  }
}
