import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { analyzeIcp } from "@/lib/ai";
import { sourceCampaignLeads } from "@/lib/campaign-leads";
import type { IcpAnalysis } from "@/lib/types";
import { sourceCountSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { applyConfirmedBuyer, buyerContext, confirmedBuyer } from "@/lib/campaign-intelligence";
import { parseFiltersJson } from "@/lib/filters";
import { rejectionContext } from "@/lib/campaign-intelligence-server";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // AI sourcing burns web-search + LLM quota — 10 runs / 10 min / user.
  const limited = guard(req, { name: "campaign-source", max: 10, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if (campaign.status === "archived") return NextResponse.json({ error: "Unarchive this campaign before sourcing leads." }, { status: 409 });
  try {
    const parsed = await parseBody(req, sourceCountSchema);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const requested = Math.min(parsed.data.count || 10, 75);

    // Parse or (re)build ICP
    let icp: IcpAnalysis | null = null;
    if (campaign.icpJson) {
      try {
        icp = JSON.parse(campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }
    const learned = await rejectionContext(id);
    if (confirmedBuyer(campaign.buyerIcp)) {
      icp = applyConfirmedBuyer(icp, campaign.buyerIcp);
    } else if (!icp || !icp.searchQueries?.length || !icp.targetIndustries?.length || learned) {
      const context = buyerContext(campaign.brief, campaign.buyerIcp);
      const fresh = await analyzeIcp(campaign.name, [context, learned].filter(Boolean).join("\n"), parseFiltersJson(campaign.filtersJson), req.headers);
      if (fresh) icp = fresh;
      if (!icp) {
        return NextResponse.json({ error: "The research provider could not process your brief. Please retry shortly." }, { status: 502 });
      }
      // Keep the lightweight web query plan separate from full campaign analysis.
    }
    if (!icp) {
      return NextResponse.json({ error: "The campaign needs an ICP before sourcing." }, { status: 422 });
    }

    // Dedupe against existing prospects (name+company, and email when present)
    const existing = await db.prospect.findMany({
      where: { campaignId: id },
      select: { name: true, company: true, email: true },
    });
    const keys = new Set(existing.map((p) => `${p.name}|${p.company}`.toLowerCase().trim()));

    icp = applyConfirmedBuyer(icp, campaign.buyerIcp) ?? icp;
    const finalCandidates = await sourceCampaignLeads(icp, requested, keys, req.headers, learned, parsed.data.offset ?? 0);
    if (finalCandidates.length === 0) {
      return NextResponse.json(
        { error: "No new named contacts could be supported by public sources for this targeting. Try a different buyer title or region." },
        { status: 422 }
      );
    }

    const created = await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${id} FOR UPDATE`;
      const current = await tx.prospect.findMany({ where: { campaignId: id }, select: { name: true, company: true, email: true } });
      const names = new Set(current.map(p => `${p.name}|${p.company}`.toLowerCase().trim()));
      const usedEmails = new Set(current.flatMap(p => p.email ? [p.email.toLowerCase()] : []));
      const data = finalCandidates.flatMap(c => {
        const key = `${c.name}|${c.company}`.toLowerCase().trim();
        const email = c.email?.slice(0, 160) || null;
        if (names.has(key) || (email && usedEmails.has(email.toLowerCase()))) return [];
        names.add(key);
        if (email) usedEmails.add(email.toLowerCase());
        return [{
          campaignId: id, name: c.name.slice(0, 120), title: c.title?.slice(0, 160) || null,
          company: c.company.slice(0, 160), location: c.location?.slice(0, 120) || null,
          industry: c.industry?.slice(0, 120) || null, companySize: c.companySize?.slice(0, 60) || null,
          website: c.website?.slice(0, 200) || null, email, source: "ai", sourceUrl: c.sourceUrl || null,
          evidence: c.whyMatch || null,
          notes: [c.whyMatch && `Why matched: ${c.whyMatch}`, c.sourceUrl && `Source: ${c.sourceUrl}`,
            c.website && `Company website: ${c.website}`, !email && "Email not publicly verified"].filter(Boolean).join(" — "),
        }];
      });
      if (!data.length) return [];
      const rows = await tx.prospect.createManyAndReturn({ data });
      await tx.activityEvent.createMany({ data: rows.map(p => ({
        prospectId: p.id, campaignId: id, userId: user.id, type: "created", message: "Sourced by AI web research",
      })) });
      return rows;
    }, { timeout: 12000 });

    const mix = campaign.sourceMix?.split(",").map(s => s.trim()).includes("ai")
      ? campaign.sourceMix : campaign.sourceMix ? `${campaign.sourceMix}, ai` : "ai";
    await db.campaign.update({ where: { id }, data: { sourceMix: mix, status: "active" } });
    await logAudit(user.id, AUDIT.CAMPAIGN_AI_SOURCED, `${campaign.name}: ${created.length} leads`, req);
    return NextResponse.json({
      prospects: created,
      found: created.length,
      requested,
      planLimit: 75,
      emailOnly: false,
    });
  } catch (err) {
    console.error("source error", err);
    const message = err instanceof Error && /^(Web search unavailable|Lead extraction is unavailable|Lead extraction returned an invalid response)/.test(err.message)
      ? err.message : "AI sourcing failed. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
