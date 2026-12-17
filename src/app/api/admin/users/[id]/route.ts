import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";

export const runtime = "nodejs";

/** Legacy per-user plan changes are retired; account plans use /api/admin/accounts/:id. */
export async function PATCH(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ error: "Use the account plans screen to change this account's plan." }, { status: 410 });
}
