import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";

const input = z.object({ pilot: z.boolean() });

/** PATCH /api/admin/accounts/[id]/pilot — owner-only pilot results enrolment. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid pilot setting." }, { status: 400 });
  const { id } = await params;
  const account = await db.account.update({ where: { id }, data: { pilot: body.data.pilot } });
  return NextResponse.json({ account: { id: account.id, pilot: account.pilot } });
}
