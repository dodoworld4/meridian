import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { logActivity } from "@/lib/audit";

const input = z.object({ type: z.enum(["call", "email"]), note: z.string().trim().min(1).max(1000) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  const { id } = await params;
  const prospect = await db.prospect.findUnique({ where: { id }, include: { campaign: true } });
  if (!membership || !prospect || prospect.campaign.accountId !== membership.account.id || (membership.role !== "ADMIN" && prospect.ownerId !== user.id)) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Choose call or email and add a note." }, { status: 400 });
  await logActivity(id, prospect.campaignId, user.id, body.data.type, body.data.note);
  return NextResponse.json({ ok: true });
}
