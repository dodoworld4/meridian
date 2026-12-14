import { NextRequest, NextResponse } from "next/server";
import { AUDIT } from "@/lib/audit";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPrimaryOwner } from "@/lib/owner";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  if (!isPrimaryOwner(user)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const events = await db.auditLog.findMany({
    where: {
      OR: [
        { userId: { not: user.id } },
        { action: { in: [AUDIT.LOGIN_FAILED, AUDIT.LOGIN_RATE_LIMITED, AUDIT.GOOGLE_LOGIN_FAILED] } },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 30,
    select: { id: true, createdAt: true, action: true },
  });
  return NextResponse.json({ events }, { headers: { "Cache-Control": "private, no-store" } });
}
