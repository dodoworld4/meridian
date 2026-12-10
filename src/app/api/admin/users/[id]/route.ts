import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isOwner } from "@/lib/owner";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const Body = z.object({
  plan: z.enum(["free", "pro", "scale"]),
  /** optional manual payment record, e.g. a Razorpay/UPI reference */
  amountUsd: z.number().min(0).max(100000).optional(),
  reference: z.string().trim().max(120).optional(),
});

/** PATCH /api/admin/users/:id — owner sets a user's plan after payment. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser(req);
  if (!me) return unauthorized();
  if (!isOwner(me)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { plan, amountUsd, reference } = parsed.data;
  const { id } = await params;

  const target = await db.user.findUnique({ where: { id }, select: { id: true, email: true, plan: true } });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { plan } });
    if (plan !== "free" && amountUsd && amountUsd > 0) {
      await tx.payment.create({
        data: {
          userId: id, plan, cycle: "monthly", amount: Math.round(amountUsd * 100), status: "paid",
          provider: "manual",
          reference: reference || `manual-${Date.now()}-${id.slice(-6)}`,
        },
      });
    }
  });
  await logAudit(id, "plan.owner_change", `${target.plan} -> ${plan} by ${me.email}${reference ? ` (ref ${reference})` : ""}`, req);
  return NextResponse.json({ ok: true, plan });
}
