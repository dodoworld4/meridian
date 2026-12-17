import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Authenticate a Meridian personal API key. The raw key is never stored. */
export async function authenticateApiKey(req: NextRequest) {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(mrk_live_[a-f0-9]{48})$/i);
  if (!match) return null;
  const digest = createHash("sha256").update(match[1]).digest("hex");
  const setting = await db.developerSetting.findFirst({
    where: { apiKeyHash: digest },
    select: { userId: true, apiKeyHash: true },
  });
  if (!setting?.apiKeyHash) return null;
  const a = Buffer.from(digest, "hex");
  const b = Buffer.from(setting.apiKeyHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const user = await db.user.findUnique({ where: { id: setting.userId } });
  return user && !user.blockedAt && user.accountRole === "ADMIN" ? { user } : null;
}

export function apiUnauthorized() {
  return NextResponse.json({ error: "Missing or invalid Meridian API key.", code: "unauthorized" }, { status: 401 });
}

export function apiError(message: string, status = 400, code?: string) {
  return NextResponse.json({ error: message, ...(code ? { code } : {}) }, { status });
}

export async function ownedCampaign(userId: string, campaignId: string) {
  return db.campaign.findFirst({ where: { id: campaignId, userId } });
}

export async function ownedProspect(userId: string, prospectId: string) {
  return db.prospect.findFirst({ where: { id: prospectId, campaign: { userId } }, include: { campaign: true } });
}
