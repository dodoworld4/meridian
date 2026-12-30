import { z } from "zod";
import { db } from "@/lib/db";
import { accountForUser } from "@/lib/account";
import { active, jobStatus } from "@/lib/research/jobs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { track } from "@/lib/events";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { JobError, startJob, retryItem } from "@/lib/research/jobs";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

const input = z.object({
  prospectIds: z.array(z.string().min(1).max(64)).min(1).max(5000).optional(),
  force: z.boolean().optional(),
}).refine(body => !body.force || body.prospectIds, "Select leads to re-research.");

export async function PATCH(req: NextRequest, { params }: Context) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "retry-item", max: 30, windowMs: 600000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const body = await parseBody(req, z.object({ jobId: z.string().max(80), itemId: z.string().max(80) }));
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  try {
    const job = await retryItem((await params).id, user.id, body.data.jobId, body.data.itemId);
    return NextResponse.json({ job }, { status: 202 });
  } catch (error) {
    if (error instanceof JobError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "The retry could not start." }, { status: 503 });
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "research-batch", max: 30, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const body = await parseBody(req, input);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  try {
    const job = await startJob(id, user.id, { phase: "research", ids: body.data.prospectIds, force: body.data.force });
    await track("research_started", { userId: user.id, accountId: user.account?.id ?? user.accountId ?? null, campaignId: id, meta: { requested: body.data.prospectIds?.length ?? 0, force: Boolean(body.data.force) } });
    return NextResponse.json({ job }, { status: 202 });
  } catch (err) {
    if (err instanceof JobError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Could not queue research." }, { status: 503 });
  }
}

async function access(req: NextRequest, id: string, cancel = false) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  // Reading run status follows campaign visibility (admins and shared members);
  // starting, retrying and cancelling runs stay admin-only.
  const [membership, campaign] = await Promise.all([
    accountForUser(user.id),
    db.campaign.findUnique({
      where: { id },
      select: { accountId: true, shares: { where: { userId: user.id }, select: { userId: true } } },
    }),
  ]);
  if (!membership || !campaign || campaign.accountId !== membership.account.id ||
      (membership.role !== "ADMIN" && campaign.shares.length === 0)) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  // Avoid loading and transferring thousands of work items on unchanged polls.
  const revision = req.nextUrl.searchParams.get("revision");
  if (!cancel && revision) {
    const latest = await db.campaignJob.findUnique({
      where: { campaignId_lane: { campaignId: id, lane: "work" } },
      select: { id: true, updatedAt: true, status: true },
    });
    if (latest && active.includes(latest.status) && revision === latest.id + "." + latest.updatedAt.toISOString()) {
      return NextResponse.json({ unchanged: true }, { headers: { "Cache-Control": "private, no-store" } });
    }
  }
  if (cancel) {
    if (membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    const runId = req.nextUrl.searchParams.get("run");
    if (!runId) return NextResponse.json({ error: "Missing run ID." }, { status: 400 });
    await db.campaignJob.updateMany({ where: { campaignId: id, id: runId, lane: "work", status: { in: active } },
      data: { status: "cancelled", token: null, leaseUntil: null } });
  }
  return NextResponse.json({ job: await jobStatus(id) });
}

export async function GET(req: NextRequest, { params }: Context) {
  return access(req, (await params).id);
}

export async function DELETE(req: NextRequest, { params }: Context) {
  return access(req, (await params).id, true);
}
