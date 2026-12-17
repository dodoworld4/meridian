import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

const input = z.object({ prospectIds: z.array(z.string().min(1)).min(1).max(500), ownerId: z.string().min(1) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getSessionUser(req);
  if (!admin) return unauthorized();
  const membership = await accountForUser(admin.id);
  const { id } = await params;
  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!membership || membership.role !== "ADMIN" || !campaign || campaign.accountId !== membership.account.id) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Select leads and an owner." }, { status: 400 });
  const owner = await db.user.findFirst({ where: { id: body.data.ownerId, accountId: membership.account.id } });
  if (!owner) return NextResponse.json({ error: "Owner is not in this account." }, { status: 400 });
  const ids = [...new Set(body.data.prospectIds)];
  const found = await db.prospect.count({ where: { id: { in: ids }, campaignId: id } });
  if (found !== ids.length) return NextResponse.json({ error: "One or more leads are outside this campaign." }, { status: 400 });
  const result = await db.prospect.updateMany({ where: { id: { in: ids }, campaignId: id }, data: { ownerId: owner.id } });
  return NextResponse.json({ assigned: result.count });
}
