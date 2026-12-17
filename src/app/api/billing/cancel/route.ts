import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (!await getSessionUser(req)) return unauthorized();
  return NextResponse.json({ error: "Contact Meridian to change an account plan." }, { status: 410 });
}
