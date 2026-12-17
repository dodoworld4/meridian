import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

const input = z.object({ email: z.email().max(200) });

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const [members, invites] = await Promise.all([
    db.user.findMany({ where: { accountId: membership.account.id }, select: { id: true, email: true, name: true, accountRole: true }, orderBy: { createdAt: "asc" } }),
    db.accountInvite.findMany({ where: { accountId: membership.account.id, acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, expiresAt: true } }),
  ]);
  return NextResponse.json({ members, invites, seats: membership.limits.seats, plan: membership.plan });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  if (membership.plan !== "team" && membership.plan !== "enterprise") return NextResponse.json({ error: "Team access requires a Team or Enterprise plan." }, { status: 402 });
  if (!membership.active) return NextResponse.json({ error: "Your plan has expired." }, { status: 402 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${membership.account.id} FOR UPDATE`;
    const [members, invites, existing] = await Promise.all([
      tx.user.count({ where: { accountId: membership.account.id } }),
      tx.accountInvite.count({ where: { accountId: membership.account.id, acceptedAt: null, expiresAt: { gt: new Date() } } }),
      tx.user.findUnique({ where: { email } }),
    ]);
    if (existing?.accountId === membership.account.id) return { error: "This user is already a member." };
    if (members + invites >= membership.limits.seats) return { error: "All team seats are in use." };
    const invite = await tx.accountInvite.create({ data: { accountId: membership.account.id, email, tokenHash, expiresAt: new Date(Date.now() + 7 * 86400000) } });
    return { invite };
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json({ invite: result.invite, link: `${req.nextUrl.origin}/join?token=${token}` }, { status: 201 });
}
