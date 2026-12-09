import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type UsageKind = "webSourced" | "research";

export function usageMonth(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getWorkspaceUsage(userId: string, month = usageMonth()) {
  return await db.workspaceUsage.findUnique({
    where: { userId_month: { userId, month } },
    select: { webSourced: true, research: true },
  }) ?? { webSourced: 0, research: 0 };
}

/** Atomically reserve one unit. Predictions from GET are only UI feedback. */
export async function reserveWorkspaceUsage(
  client: Prisma.TransactionClient, userId: string, month: Date, kind: UsageKind, limit: number,
): Promise<boolean> {
  if (limit < 1) return false;
  const column = kind === "webSourced" ? Prisma.sql`"webSourced"` : Prisma.sql`"research"`;
  return (await client.$executeRaw`
    INSERT INTO "WorkspaceUsage" ("userId", "month", ${column})
    VALUES (${userId}, ${month}::date, 1)
    ON CONFLICT ("userId", "month") DO UPDATE
      SET ${column} = "WorkspaceUsage".${column} + 1
      WHERE "WorkspaceUsage".${column} < ${limit}
  `) === 1;
}

export async function releaseResearchUsage(userId: string, month: Date) {
  await db.workspaceUsage.updateMany({
    where: { userId, month, research: { gt: 0 } },
    data: { research: { decrement: 1 } },
  });
}
