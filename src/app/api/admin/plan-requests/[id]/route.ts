import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";
import { track } from "@/lib/events";

const input = z.object({ status: z.enum(["pending", "activated", "declined"]) });

/** PATCH /api/admin/plan-requests/[id] — mark a paid-plan request handled. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isPrimaryOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  const { id } = await params;
  const request = await db.planRequest.update({ where: { id }, data: { status: body.data.status } });
  if (body.data.status === "activated") {
    await track("checkout_completed", { userId: request.userId, accountId: request.accountId, plan: request.plan, meta: { cycle: request.cycle, method: "manual_activation" } });
  }
  return NextResponse.json({ request });
}
