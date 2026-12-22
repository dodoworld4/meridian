import { db } from "@/lib/db";
import { active, dispatch, JobError, startJob } from "@/lib/research/jobs";
import { monitored } from "@/lib/research/job-steps";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const stale = await db.campaignJob.findMany({
    where: { status: { in: active }, OR: [{ nextRunAt: null }, { nextRunAt: { lte: new Date() } }], updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } }, select: { id: true },
  });
  let queued = 0, failed = 0;
  for (const job of stale) {
    try { await dispatch(job.id); } catch { failed++; }
  }
  const campaigns = await db.campaign.findMany({
    where: { status: { not: "archived" }, accountId: { not: null }, user: { blockedAt: null }, prospects: { some: monitored } },
    select: { id: true, userId: true },
  });
  for (let index = 0; index < campaigns.length; index += 5) {
    await Promise.all(campaigns.slice(index, index + 5).map(async c => {
      try {
        if (await startJob(c.id, c.userId, { phase: "signals", daily: true })) queued++;
      } catch (error) {
        if (!(error instanceof JobError) || error.status >= 500) failed++;
      }
    }));
  }
  return Response.json({ queued, failed }, { status: failed ? 503 : 200 });
}
