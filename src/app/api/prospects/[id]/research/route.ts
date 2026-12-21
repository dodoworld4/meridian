import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { tierForScore } from "@/lib/ai";
import { researchProspect } from "@/lib/research";
import { completeBrief } from "@/lib/llm";
import type { IcpAnalysis } from "@/lib/types";
import { guard } from "@/lib/rate-limit";
import { logActivity } from "@/lib/audit";
import { accountForUser, reserveBrief, releaseBrief } from "@/lib/account";
import { applyConfirmedBuyer, buyerContext, inCallList } from "@/lib/campaign-intelligence";
import { callableOutcome, rejectionContext } from "@/lib/campaign-intelligence-server";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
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
  const previousStatus = prospect.status === "researching" ? (prospect.briefJson ? "researched" : "new") : prospect.status;
  const running = await db.prospect.updateMany({
    where: { id, AND: [{ OR: [...callableOutcome.OR] }, { OR: [{ status: { not: "researching" } }, { updatedAt: { lt: new Date(Date.now() - 120_000) } }] }] },
    data: { status: "researching" },
  });
  if (!running.count) return NextResponse.json({ error: "Research is already running for this prospect." }, { status: 409 });
  let reserved: Awaited<ReturnType<typeof reserveBrief>>;
  try {
    reserved = await reserveBrief(membership.account.id);
  } catch (error) {
    await db.prospect.updateMany({ where: { id, status: "researching" }, data: { status: previousStatus } });
    console.error("research allowance check failed", error);
    return NextResponse.json({ error: "Research allowance could not be checked. Try again." }, { status: 503 });
  }
  if (!reserved.ok) {
    await db.prospect.updateMany({ where: { id, status: "researching" }, data: { status: previousStatus } });
    return NextResponse.json({ error: reserved.reason, upgrade: true }, { status: 402 });
  }
  try {
    let icp: IcpAnalysis | null = null;
    if (prospect.campaign.icpJson) {
      try {
        icp = JSON.parse(prospect.campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }
    const context = buyerContext(prospect.campaign.brief, prospect.campaign.buyerIcp);
    const learned = await rejectionContext(prospect.campaignId);
    const brief = await researchProspect({ ...prospect, icp: applyConfirmedBuyer(icp, prospect.campaign.buyerIcp) }, {
      force: true,
      sellerContext: [learned, context].filter(Boolean).join("\n"),
      complete: (system, prompt) => completeBrief(system, prompt, req.headers),
    });
    if (prospect.briefJson && brief.generationMode === "evidence-only") throw new Error("Retained previous brief");
    const updated = await db.prospect.update({
      where: { id, status: "researching", OR: [...callableOutcome.OR] },
      data: {
        status: previousStatus === "new" ? "researched" : previousStatus,
        score: brief.score,
        tier: brief.generationMode === "evidence-only" ? "pending" : tierForScore(brief.score),
        recentSignal: brief.recentSignal ?? Prisma.DbNull,
        briefJson: JSON.stringify(brief),
      },
    });
    if (brief.generationMode === "evidence-only") {
      await releaseBrief(membership.account.id, reserved.month!).catch(() => undefined);
    }
    await logActivity(id, prospect.campaignId, user.id, "researched", brief.generationMode === "evidence-only" ? "Preliminary evidence saved. No brief charged." : `AI brief re-generated — priority score ${brief.score}/100 (${tierForScore(brief.score)})`).catch((error) => console.error("Research activity log failed", error));
    return NextResponse.json({ prospect: updated, brief });
  } catch (err) {
    console.error("prospect research error", err);
    await Promise.allSettled([
      db.prospect.updateMany({ where: { id, status: "researching" }, data: { status: previousStatus } }),
      releaseBrief(membership.account.id, reserved.month!),
    ]);
    const reason = err instanceof Error ? err.message : "";
    const message = reason === "Retained previous brief" ? "AI is temporarily unavailable. We kept the existing brief and released the charge."
      : reason === "No public research evidence found." ? "No matching evidence found. Check the company name or website and retry."
      : "Research failed for this prospect. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
