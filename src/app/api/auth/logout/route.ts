import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { logAudit, AUDIT } from "@/lib/audit";
import { guard } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limited = guard(req, { name: "logout", max: 30, windowMs: 10 * 60 * 1000 });
  if (limited) return limited;

  // Read the (possibly valid) session user for the audit trail before clearing.
  const { getSessionUser } = await import("@/lib/auth");
  const user = await getSessionUser(req);
  if (user) await logAudit(user.id, AUDIT.LOGOUT, undefined, req);

  const res = NextResponse.json({ ok: true });
  return clearSessionCookie(res);
}
