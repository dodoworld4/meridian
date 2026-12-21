import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { analyzeIcp } from "@/lib/ai";
import { parseFiltersJson } from "@/lib/filters";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { applyConfirmedBuyer, buyerContext } from "@/lib/campaign-intelligence";
import { rejectionContext } from "@/lib/campaign-intelligence-server";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // ICP analysis is an expensive AI call — 15 per user per 10 minutes.
  const limited = guard(req, { name: "campaign-analyze", max: 15, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  await db.campaign.update({ where: { id }, data: { status: "analyzing" } });
  try {
    const context = buyerContext(campaign.brief, campaign.buyerIcp);
    const learned = await rejectionContext(id);
    const analysis = applyConfirmedBuyer(null, campaign.buyerIcp) ??
      await analyzeIcp(campaign.name, [context, learned].filter(Boolean).join("\n"), parseFiltersJson(campaign.filtersJson), req.headers);
    const icp = applyConfirmedBuyer(analysis, campaign.buyerIcp);
    if (!icp) {
      await db.campaign.update({ where: { id }, data: { status: "active" } });
      return NextResponse.json({ error: "The AI could not analyze your brief. Try rephrasing it with more detail about what you sell and who you sell to." }, { status: 502 });
    }
    const updated = await db.campaign.update({
      where: { id },
      data: { status: "active", icpJson: JSON.stringify(icp) },
    });
    await logAudit(user.id, AUDIT.CAMPAIGN_ANALYZED, campaign.name, req);
    return NextResponse.json({ campaign: updated, icp });
  } catch (err) {
    await db.campaign.update({ where: { id }, data: { status: "active" } });
    console.error("analyze error", err);
    return NextResponse.json({ error: "ICP analysis failed. Please try again." }, { status: 500 });
  }
}
