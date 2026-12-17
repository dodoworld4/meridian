import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

async function context(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() };
  const account = await accountForUser(user.id);
  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!account || account.role !== "ADMIN" || !campaign || campaign.accountId !== account.account.id) return { error: NextResponse.json({ error: "Campaign not found." }, { status: 404 }) };
  return { account, campaign };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { account, error } = await context(req, id);
  if (error) return error;
  const body = z.object({ userId: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Select a member." }, { status: 400 });
  const member = await db.user.findFirst({ where: { id: body.data.userId, accountId: account.account.id, accountRole: "MEMBER" } });
  if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  await db.campaignShare.upsert({ where: { campaignId_userId: { campaignId: id, userId: member.id } }, create: { campaignId: id, userId: member.id }, update: {} });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { account, error } = await context(req, id);
  if (error) return error;
  const body = z.object({ userId: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Select a member." }, { status: 400 });
  await db.campaignShare.deleteMany({ where: { campaignId: id, userId: body.data.userId, user: { accountId: account.account.id } } });
  return NextResponse.json({ ok: true });
}
