import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { researchProspect, tierForScore } from "@/lib/ai";
import type { IcpAnalysis } from "@/lib/types";
import { guard } from "@/lib/rate-limit";
import { logActivity } from "@/lib/audit";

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
  await db.prospect.update({ where: { id }, data: { status: "researching" } });
  try {
    let icp: IcpAnalysis | null = null;
    if (prospect.campaign.icpJson) {
      try {
        icp = JSON.parse(prospect.campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }
    const brief = await researchProspect(prospect, icp, prospect.campaign.brief);
    const updated = await db.prospect.update({
      where: { id },
      data: {
        status: "researched",
        score: brief.score,
        tier: tierForScore(brief.score),
        briefJson: JSON.stringify(brief),
      },
    });
    await logActivity(id, prospect.campaignId, user.id, "researched", `AI brief re-generated — priority score ${brief.score}/100 (${tierForScore(brief.score)})`);
    return NextResponse.json({ prospect: updated, brief });
  } catch (err) {
    console.error("prospect research error", err);
    await db.prospect.update({ where: { id }, data: { status: "new" } });
    return NextResponse.json({ error: "AI research failed for this prospect. Please try again." }, { status: 500 });
  }
}
