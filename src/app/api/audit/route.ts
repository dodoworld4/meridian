import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const runtime = "nodejs";

/** Audit trail feed — the signed-in user sees their own security-relevant events. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const take = Math.min(Math.max(parseInt(url.searchParams.get("limit") || "50", 10) || 50, 1), 200);

  const logs = await db.auditLog.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, action: true, detail: true, ip: true, createdAt: true },
  });

  return NextResponse.json({ logs });
}
