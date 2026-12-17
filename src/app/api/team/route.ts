import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const runtime = "nodejs";
const retired = () => NextResponse.json({ error: "Team access moved to /api/account-team/invites." }, { status: 410 });
export async function GET(req: NextRequest) { if (!await getSessionUser(req)) return unauthorized(); return retired(); }
export async function POST(req: NextRequest) { if (!await getSessionUser(req)) return unauthorized(); return retired(); }
