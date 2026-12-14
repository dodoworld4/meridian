import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { researchProspect, tierForScore } from "@/lib/ai";
import { completeResearchWithGateway } from "@/lib/llm";
import type { IcpAnalysis } from "@/lib/types";
import { guard } from "@/lib/rate-limit";
import { AUDIT, logActivity, logAudit } from "@/lib/audit";
import { getPlan } from "@/lib/plans";
import { releaseResearchUsage, reserveWorkspaceUsage, usageMonth } from "@/lib/workspace-usage";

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
  if (!prospect || prospect.campaign.userId !== user.id) {
    return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
  }
  const month = usageMonth();
  const previousStatus = prospect.status === "researching" ? (prospect.briefJson ? "researched" : "new") : prospect.status;
  const reserved = await db.$transaction(async (tx) => {
    const running = await tx.prospect.updateMany({
      where: { id, OR: [{ status: { not: "researching" } }, { updatedAt: { lt: new Date(Date.now() - 120_000) } }] },
      data: { status: "researching" },
    });
    if (!running.count) return "busy";
    if (await reserveWorkspaceUsage(tx, user.id, month, "research", getPlan(user.plan).monthlyLeads)) return "ok";
    await tx.prospect.update({ where: { id }, data: { status: previousStatus } });
    return "limit";
  });
  if (reserved === "busy") return NextResponse.json({ error: "Research is already running for this prospect." }, { status: 409 });
  if (reserved === "limit") return NextResponse.json({ error: "You’ve reached your prospect research limit for this month." }, { status: 429 });
  try {
    let icp: IcpAnalysis | null = null;
    if (prospect.campaign.icpJson) {
      try {
        icp = JSON.parse(prospect.campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }
    const brief = await researchProspect(prospect, icp, prospect.campaign.brief, (system, prompt) =>
      completeResearchWithGateway(system, prompt, req.headers)
    );
    const updated = await db.prospect.update({
      where: { id },
      data: {
        status: previousStatus === "new" ? "researched" : previousStatus,
        score: brief.score,
        tier: tierForScore(brief.score),
        briefJson: JSON.stringify(brief),
      },
    });
    await logActivity(id, prospect.campaignId, user.id, "researched", `AI brief re-generated — priority score ${brief.score}/100 (${tierForScore(brief.score)})`).catch((error) => console.error("Research activity log failed", error));
    await logAudit(user.id, AUDIT.RESEARCH_SINGLE, undefined, req);
    return NextResponse.json({ prospect: updated, brief });
  } catch (err) {
    console.error("prospect research error", err);
    await Promise.allSettled([
      db.prospect.updateMany({ where: { id, status: "researching" }, data: { status: previousStatus } }),
      releaseResearchUsage(user.id, month),
    ]);
    return NextResponse.json({ error: "AI research failed for this prospect. Please try again." }, { status: 500 });
  }
}
