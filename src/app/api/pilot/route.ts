import { NextRequest, NextResponse } from "next/server";
import { accountForUser } from "@/lib/account";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { readPilotResults } from "@/lib/pilot-results";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "pilot-results", max: 40, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  if (!membership.account.pilot) return NextResponse.json({ error: "Pilot results are not enabled for this account." }, { status: 404 });
  const admin = membership.role === "ADMIN";
  try {
    const results = await readPilotResults(membership.account.id, admin ? membership.account.createdAt : membership.user.createdAt, admin ? undefined : user.id);
    return NextResponse.json({ results, scope: admin ? "account" : "assigned" }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Pilot results could not be loaded." }, { status: 500 });
  }
}
