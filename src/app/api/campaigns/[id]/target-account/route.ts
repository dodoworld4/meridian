import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountForUser } from "@/lib/account";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { candidateSchema } from "@/lib/campaign-intelligence";
import { JobError, startJob, progressFields } from "@/lib/research/jobs";
import { publicWebsite } from "@/lib/campaign-intelligence-server";
import { db } from "@/lib/db";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("search"), website: z.string().trim().min(3).max(400) }),
  z.object({ action: z.literal("add"), runId: z.string().min(1).max(64), ids: z.array(z.string().min(1).max(40)).min(1).max(12) }),
]);

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const member = await accountForUser(user.id);
  if (!member?.active || member.role !== "ADMIN") return NextResponse.json({ error: "Unavailable." }, { status: 403 });
  const campaignId = (await params).id;
  const job = await db.campaignJob.findFirst({ where: { campaignId, userId: user.id, lane: "target",
    campaign: { accountId: member.account.id } }, select: progressFields });
  const run = job?.targetRunId ? await db.targetAccountRun.findFirst({ where: {
    id: job.targetRunId, userId: user.id, campaignId, expiresAt: { gt: new Date() },
  } }) : null;
  return NextResponse.json({ job, runId: run?.id ?? null, candidates: run?.candidates ?? [] });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  const { id } = await params;
  const campaign = membership?.role === "ADMIN"
    ? await db.campaign.findFirst({ where: { id, accountId: membership.account.id } }) : null;
  if (!campaign) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  if (campaign.status === "archived") return NextResponse.json({ error: "Unarchive this campaign first." }, { status: 409 });
  const body = await parseBody(req, requestSchema);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  const input = body.data;
  const limited = guard(req, { name: `target-account-${input.action}`, max: input.action === "search" ? 6 : 30, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  try {
    if (input.action === "search") {
      if (!membership?.active) return NextResponse.json({ error: "Activate your plan to research target accounts." }, { status: 402 });
      const website = publicWebsite(input.website);
      if (!website) return NextResponse.json({ error: "Enter a public company website, such as example.com." }, { status: 400 });
      const job = await startJob(id, user.id, { phase: "target", targetUrl: website });
      return NextResponse.json({ job, runId: null, candidates: [] }, { status: 202 });
    }
    const run = await db.targetAccountRun.findFirst({ where: { id: input.runId, userId: user.id, campaignId: id, expiresAt: { gt: new Date() } } });
    const parsed = z.array(candidateSchema).max(12).safeParse(run?.candidates);
    if (!parsed.success) return NextResponse.json({ error: "These results expired. Run the target account search again." }, { status: 410 });
    const selected = parsed.data.filter((candidate) => input.ids.includes(candidate.id));
    if (!selected.length || selected.length !== new Set(input.ids).size) return NextResponse.json({ error: "Select prospects from the current results." }, { status: 400 });
    const inserted = await db.$transaction(async (tx) => {
      // Serialize with CSV and web imports that lock the same campaign row.
      await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${id} FOR UPDATE`;
      const current = await tx.campaign.findUnique({ where: { id }, select: { status: true, accountId: true } });
      if (!current || current.status === "archived" || current.accountId !== membership?.account.id) return null;
      let added = 0;
      for (const candidate of selected) {
        const email = candidate.email?.value ?? null;
        const existing = await tx.prospect.findFirst({
          where: { campaignId: id, OR: [
            { name: { equals: candidate.name, mode: "insensitive" }, OR: [
              { company: { equals: candidate.company, mode: "insensitive" } }, { website: candidate.website },
            ] },
            ...(email ? [{ email: { equals: email, mode: "insensitive" as const } }] : []),
          ] }, select: { id: true },
        });
        if (existing) continue;
        const prospect = await tx.prospect.create({ data: {
          campaignId: id, name: candidate.name, title: candidate.title, company: candidate.company,
          website: candidate.website, email, phone: candidate.phone?.value ?? null,
          source: "ai", sourceUrl: candidate.sources[0], evidence: candidate.reason, targetAccountEvidence: candidate,
        } });
        await tx.activityEvent.create({ data: { prospectId: prospect.id, campaignId: id, userId: user.id, type: "imported", message: "Added from target account research." } });
        added++;
      }
      return added;
    });
    if (inserted === null) return NextResponse.json({ error: "Campaign is no longer active." }, { status: 409 });
    return NextResponse.json({ inserted, duplicates: selected.length - inserted });
  } catch (error) {
    if (error instanceof JobError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: input.action === "search" ? "Target account research is temporarily unavailable. Try again shortly." : "Could not add those prospects. Try again." }, { status: 502 });
  }
}
