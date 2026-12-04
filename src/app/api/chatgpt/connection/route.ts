import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { connectorOrigin, noStore, resourceUrl } from "@/lib/chatgpt-oauth";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const connections = await db.chatGptGrant.count({
    where: {
      userId: user.id,
      tokenVersion: user.tokenVersion,
      resource: resourceUrl(req),
      refreshHash: { not: null },
      expiresAt: { gt: new Date() },
    },
  });
  return NextResponse.json({ connections }, { headers: noStore });
}

export async function DELETE(req: NextRequest) {
  if (req.headers.get("origin") !== connectorOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  await db.chatGptGrant.deleteMany({ where: { userId: user.id, resource: resourceUrl(req) } });
  return NextResponse.json({ connections: 0 }, { headers: noStore });
}
