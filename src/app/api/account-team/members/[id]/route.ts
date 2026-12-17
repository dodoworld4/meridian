import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getSessionUser(req);
  if (!admin) return unauthorized();
  const membership = await accountForUser(admin.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const { id } = await params;
  if (id === admin.id) return NextResponse.json({ error: "You cannot remove yourself." }, { status: 400 });
  const member = await db.user.findFirst({ where: { id, accountId: membership.account.id, accountRole: "MEMBER" } });
  if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  await db.$transaction(async (tx) => {
    await tx.prospect.updateMany({ where: { ownerId: id, campaign: { accountId: membership.account.id } }, data: { ownerId: admin.id } });
    await tx.campaignShare.deleteMany({ where: { userId: id, campaign: { accountId: membership.account.id } } });
    const account = await tx.account.create({ data: { plan: "trial", trialEndsAt: new Date(Date.now() + 7 * 86400000) } });
    await tx.user.update({ where: { id }, data: { accountId: account.id, accountRole: "ADMIN", tokenVersion: { increment: 1 } } });
  });
  return NextResponse.json({ ok: true });
}
