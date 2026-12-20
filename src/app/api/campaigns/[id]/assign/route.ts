import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";

const input = z.object({
  prospectIds: z.array(z.string().min(1)).max(500).optional(),
  ownerId: z.string().min(1).optional(),
  /* round-robin distributes the campaign's unassigned leads across all members */
  mode: z.enum(["manual", "round-robin"]).default("manual"),
  unassignedOnly: z.boolean().default(true),
}).refine((v) => v.mode === "round-robin" || Boolean(v.ownerId && v.prospectIds?.length), {
  message: "Select leads and an owner.",
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getSessionUser(req);
  if (!admin) return unauthorized();
  const membership = await accountForUser(admin.id);
  const { id } = await params;
  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!membership || membership.role !== "ADMIN" || !campaign || campaign.accountId !== membership.account.id) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Select leads and an owner." }, { status: 400 });

  const members = await db.user.findMany({
    where: { accountId: membership.account.id },
    select: { id: true, name: true, email: true, accountRole: true },
    orderBy: { createdAt: "asc" },
  });
  if (!members.length) return NextResponse.json({ error: "No members in this account." }, { status: 400 });

  /* ---------- round-robin distribution ---------- */
  if (body.data.mode === "round-robin") {
    const where = { campaignId: id, ownerId: null as string | null };
    const pool = await db.prospect.findMany({
      where: body.data.unassignedOnly ? where : { campaignId: id },
      select: { id: true },
      orderBy: [{ score: "desc" }, { createdAt: "asc" }],
    });
    if (!pool.length) return NextResponse.json({ error: "No unassigned leads to distribute in this campaign." }, { status: 400 });

    // Reps first, then admins — reps own the calling queue. The account cursor
    // keeps successive runs fair across members instead of always starting at rep #1.
    const reps = members.filter((m) => m.accountRole === "MEMBER");
    const queue = reps.length ? reps : members;
    const start = Math.abs(membership.account.roundRobinCursor) % queue.length;
    const order = [...queue.slice(start), ...queue.slice(0, start)];

    const assignments = new Map<string, string[]>(); // ownerId -> prospectIds
    pool.forEach((prospect, i) => {
      const owner = order[i % order.length];
      assignments.set(owner.id, [...(assignments.get(owner.id) || []), prospect.id]);
    });

    await db.$transaction([
      ...[...assignments.entries()].map(([ownerId, ids]) =>
        db.prospect.updateMany({ where: { id: { in: ids } }, data: { ownerId } })
      ),
      db.account.update({ where: { id: membership.account.id }, data: { roundRobinCursor: { increment: 1 } } }),
      db.activityEvent.createMany({
        data: [...assignments.entries()].flatMap(([ownerId, ids]) =>
          ids.map((prospectId) => ({
            prospectId,
            campaignId: id,
            userId: admin.id,
            type: "assigned",
            message: `Assigned to ${queue.find((m) => m.id === ownerId)?.name || queue.find((m) => m.id === ownerId)?.email || "a teammate"} (round-robin)`,
          }))
        ),
      }),
    ]);
    return NextResponse.json({
      assigned: pool.length,
      mode: "round-robin",
      breakdown: [...assignments.entries()].map(([ownerId, ids]) => ({
        ownerId,
        name: queue.find((m) => m.id === ownerId)?.name || queue.find((m) => m.id === ownerId)?.email || "",
        assigned: ids.length,
      })),
    });
  }

  /* ---------- manual assignment / reassignment ---------- */
  const owner = await db.user.findFirst({ where: { id: body.data.ownerId!, accountId: membership.account.id } });
  if (!owner) return NextResponse.json({ error: "Owner is not in this account." }, { status: 400 });
  const ids = [...new Set(body.data.prospectIds!)];
  const found = await db.prospect.count({ where: { id: { in: ids }, campaignId: id } });
  if (found !== ids.length) return NextResponse.json({ error: "One or more leads are outside this campaign." }, { status: 400 });
  const ownerLabel = owner.name || owner.email;
  const result = await db.$transaction([
    db.prospect.updateMany({ where: { id: { in: ids }, campaignId: id }, data: { ownerId: owner.id } }),
    db.activityEvent.createMany({
      data: ids.map((prospectId) => ({
        prospectId,
        campaignId: id,
        userId: admin.id,
        type: "assigned",
        message: `Assigned to ${ownerLabel}`,
      })),
    }),
  ]);
  return NextResponse.json({ assigned: result[0].count, mode: "manual", breakdown: [{ ownerId: owner.id, name: ownerLabel, assigned: result[0].count }] });
}
