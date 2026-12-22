import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { guard } from "@/lib/rate-limit";
import { SAMPLE_CAMPAIGN, sampleProspects } from "@/lib/sample-workspace";

export const runtime = "nodejs";

/** POST /api/sample-workspace — seed a clearly labelled sample campaign (no briefs charged). */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  if (membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const limited = guard(req, { name: "sample-workspace", max: 10, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    const existing = await db.campaign.findFirst({
      where: { accountId: membership.account.id, isSample: true },
      select: { id: true },
    });
    if (existing) return NextResponse.json({ campaign: existing, existing: true });

    const campaign = await db.campaign.create({
      data: {
        userId: user.id,
        accountId: membership.account.id,
        name: SAMPLE_CAMPAIGN.name,
        brief: SAMPLE_CAMPAIGN.brief,
        status: "active",
        isSample: true,
        sourceMix: "manual",
        prospects: { create: sampleProspects() },
      },
      select: { id: true },
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    console.error("sample workspace create failed", err instanceof Error ? err.name : "Error");
    return NextResponse.json({ error: "Could not create the sample workspace." }, { status: 500 });
  }
}

/** DELETE /api/sample-workspace — remove every sample campaign in one click. */
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
  if (membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const result = await db.campaign.deleteMany({
      where: { accountId: membership.account.id, isSample: true },
    });
    return NextResponse.json({ removed: result.count });
  } catch (err) {
    console.error("sample workspace delete failed", err instanceof Error ? err.name : "Error");
    return NextResponse.json({ error: "Could not remove the sample workspace." }, { status: 500 });
  }
}
