import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const parsed = z.object({ token: z.string().min(30).max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid invitation." }, { status: 400 });
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const invite = await db.accountInvite.findUnique({ where: { tokenHash }, include: { account: true } });
  if (!invite || invite.acceptedAt || invite.expiresAt <= new Date() || invite.email.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "Invitation is invalid or expired." }, { status: 403 });
  }
  if (invite.account.plan !== "team" && invite.account.plan !== "enterprise") return NextResponse.json({ error: "Team plan is inactive." }, { status: 402 });
  if (invite.account.planExpiresAt && invite.account.planExpiresAt <= new Date()) return NextResponse.json({ error: "Team plan has expired." }, { status: 402 });
  const limit = invite.account.plan === "team" ? 3 : invite.account.enterpriseSeatLimit ?? 0;
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${invite.accountId} FOR UPDATE`;
    const fresh = await tx.accountInvite.findUnique({ where: { id: invite.id } });
    if (!fresh || fresh.acceptedAt || fresh.expiresAt <= new Date()) return "expired";
    if (await tx.user.count({ where: { accountId: invite.accountId } }) >= limit) return "full";
    if (await tx.campaign.count({ where: { userId: user.id } })) return "campaigns";
    await tx.user.update({ where: { id: user.id }, data: { accountId: invite.accountId, accountRole: "MEMBER" } });
    await tx.accountInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    return "ok";
  });
  if (result !== "ok") return NextResponse.json({ error: result === "campaigns" ? "This account has personal campaigns. Contact the admin before moving to a team so those campaigns remain accessible." : "This invitation is no longer available." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
