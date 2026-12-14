import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { outlookConfig } from "@/lib/outlook";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const configured = Boolean(outlookConfig());
  const mailbox = configured
    ? await db.outlookMailbox.findUnique({ where: { userId: user.id }, select: { email: true } })
    : null;
  return NextResponse.json({ configured, email: mailbox?.email ?? null });
}

export async function DELETE(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  await db.outlookMailbox.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ ok: true });
}
