import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { startJob, JobError } from "@/lib/research/jobs";
import { guard } from "@/lib/rate-limit";
import { accountForUser } from "@/lib/account";
import { inCallList } from "@/lib/campaign-intelligence";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // Single-prospect re-research: 20 per 10 minutes per user.
  const limited = guard(req, { name: "prospect-research", max: 20, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const prospect = await db.prospect.findUnique({ where: { id }, include: { campaign: true } });
  const membership = await accountForUser(user.id);
  if (!prospect || !membership || membership.role !== "ADMIN" || prospect.campaign.accountId !== membership.account.id) {
    return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
  }
  if (prospect.campaign.status === "archived") return NextResponse.json({ error: "Unarchive the campaign first." }, { status: 409 });
  if (!inCallList(prospect.outcome)) return NextResponse.json({ error: "Restore this lead to the call list before researching it." }, { status: 409 });
  try {
    const job = await startJob(prospect.campaignId, user.id, { phase: "research", ids: [id], force: true });
    return NextResponse.json({ job, campaignId: prospect.campaignId }, { status: 202 });
  } catch (error) {
    if (error instanceof JobError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Could not queue research. Please retry." }, { status: 503 });
  }
}
