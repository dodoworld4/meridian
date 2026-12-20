import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/owner";
import { readPilotResults } from "@/lib/pilot-results";
import { guard } from "@/lib/rate-limit";

const pageSize = 15;
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  if (!isOwner(user)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const limited = guard(req, { name: "owner-pilots", max: 40, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const page = z.coerce.number().int().min(1).max(10000).catch(1).parse(req.nextUrl.searchParams.get("page") ?? 1);
  try {
    const accounts = await db.account.findMany({
      where: { users: { some: { accountRole: "ADMIN", isDemo: false } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize, take: pageSize + 1,
      select: { id: true, createdAt: true, users: {
        where: { accountRole: "ADMIN", isDemo: false }, orderBy: { createdAt: "asc" }, take: 1, select: { email: true, name: true },
      } },
    });
    const rows = await Promise.all(accounts.slice(0, pageSize).map(async (account) => ({
      id: account.id, user: account.users[0], results: await readPilotResults(account.id, account.createdAt),
    })));
    return NextResponse.json({ rows, hasNext: accounts.length > pageSize }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Pilot results could not be loaded." }, { status: 500 });
  }
}
