import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (!await getSessionUser(req)) return unauthorized();
  return NextResponse.json(
    { error: "Self-serve cancellation is not open yet. Meridian manages plan changes directly for now." },
    { status: 409 },
  );
}
