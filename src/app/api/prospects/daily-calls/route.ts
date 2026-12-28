import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { OUT_OF_QUEUE_OUTCOMES } from "@/lib/campaign-intelligence";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const member = await accountForUser(user.id);
  if (!member) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  const end = new Date(req.nextUrl.searchParams.get("end") || "");
  if (!Number.isFinite(end.getTime()) || Math.abs(end.getTime() - Date.now()) > 48 * 3600000)
    return NextResponse.json({ error: "Invalid day boundary." }, { status: 400 });
  const campaign = { accountId: member.account.id, status: { not: "archived" },
    ...(member.role !== "ADMIN" && { OR: [{ shares: { some: { userId: user.id } } }, { prospects: { some: { ownerId: user.id } } }] }) };
  const base = { campaign, status: { notIn: ["archived", "researching", "meeting"] },
    OR: [{ outcome: null }, { outcome: { notIn: [...OUT_OF_QUEUE_OUTCOMES] } }], ...(member.role !== "ADMIN" && { ownerId: user.id }) };
  const select = { id: true, name: true, title: true, company: true, score: true, followUpAt: true, campaignId: true };
  const [due, ready, pending] = await Promise.all([
    db.prospect.findMany({ where: { ...base, followUpAt: { lte: end } }, select, orderBy: { followUpAt: "asc" }, take: 10 }),
    db.prospect.findMany({ where: { ...base, followUpAt: null, briefPending: false, briefJson: { not: null }, score: { gte: 75 },
      status: { in: ["researched", "contacted", "qualified"] } }, select, orderBy: { score: "desc" }, take: 10 }),
    db.prospect.count({ where: { ...base, AND: [{ OR: [{ briefPending: true }, { briefJson: null }] }] } }),
  ]);
  return NextResponse.json({ due, ready, pending });
}
