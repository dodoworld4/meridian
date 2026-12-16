import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  if (!await getSessionUser(req)) return unauthorized();
  // Historical demo counters are not proof of external synchronization.
  return NextResponse.json({ syncs: ["hubspot", "salesforce", "pipedrive"].map(provider => ({ provider, connected: false, autoSync: false, syncedCount: 0, lastSyncAt: null, log: [] })) });
}
export async function POST(req: NextRequest) {
  if (!await getSessionUser(req)) return unauthorized();
  return NextResponse.json({ error: "Direct CRM sync is not available. Export your campaign CSV and import it into your CRM." }, { status: 501 });
}
export const PUT = POST;
