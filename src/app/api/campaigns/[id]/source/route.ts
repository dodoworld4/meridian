import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { analyzeIcp, generateProspects } from "@/lib/ai";
import { getPlan } from "@/lib/plans";
import { getWorkspaceUsage, reserveWorkspaceUsage, usageMonth } from "@/lib/workspace-usage";
import type { IcpAnalysis } from "@/lib/types";
import { sourceCountSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import type { Prospect } from "@prisma/client";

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
  try {
    const parsed = await parseBody(req, sourceCountSchema);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const plan = getPlan(user.plan);
    const month = usageMonth();
    const monthlyLimit = plan.monthlyWebProspects;
    const remaining = monthlyLimit === undefined ? plan.aiLeadsPerCampaign :
      monthlyLimit - (await getWorkspaceUsage(user.id, month)).webSourced;
    if (remaining <= 0) return NextResponse.json({ error: "You’ve reached your web-sourced prospect limit for this month." }, { status: 429 });
    const requested = Math.min(parsed.data.count || plan.aiLeadsPerCampaign, plan.aiLeadsPerCampaign, remaining);

    // Parse or (re)build ICP
    let icp: IcpAnalysis | null = null;
    if (campaign.icpJson) {
      try {
        icp = JSON.parse(campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }
    if (!icp || !icp.searchQueries?.length) {
      icp = await analyzeIcp(campaign.name, campaign.brief);
      if (!icp) {
        return NextResponse.json({ error: "AI could not understand the brief. Edit the campaign brief and try again." }, { status: 502 });
      }
      await db.campaign.update({ where: { id }, data: { icpJson: JSON.stringify(icp) } });
    }

    // Dedupe against existing prospects (name+company, and email when present)
    const existing = await db.prospect.findMany({
      where: { campaignId: id },
      select: { name: true, company: true, email: true },
    });
    const keys = new Set(existing.map((p) => `${p.name}|${p.company}`.toLowerCase().trim()));
    const emails = new Set(existing.map((p) => (p.email || "").toLowerCase().trim()).filter(Boolean));

    const candidates = await generateProspects(icp, requested, keys);
    let finalCandidates = candidates;
    if (finalCandidates.length === 0 && campaign.icpJson) {
      // The cached ICP was built under an older prompt — its search queries are
      // often over-strict (site:-locked) and surface pages that never expose
      // public emails. Re-analyze once with the current prompt and try again
      // inside the same request budget.
      const rebuilt = await analyzeIcp(campaign.name, campaign.brief);
      if (rebuilt?.searchQueries?.length) {
        await db.campaign.update({ where: { id }, data: { icpJson: JSON.stringify(rebuilt) } });
        finalCandidates = await generateProspects(rebuilt, requested, keys);
      }
    }
    if (finalCandidates.length === 0) {
      return NextResponse.json(
        { error: "No matching prospects surfaced from the web results. Try broadening the industries, job titles or target region." },
        { status: 502 }
      );
    }

    const created: Prospect[] = [];
    for (const c of finalCandidates) {
      const email = c.email?.slice(0, 160) || null;
      // A verified public email is useful enrichment, not a prerequisite
      // for saving a real prospect found in public web sources.
      if (email && emails.has(email.toLowerCase())) continue;
      if (email) emails.add(email.toLowerCase());
      const whyNote = c.whyMatch ? `Why matched: ${c.whyMatch}` : "";
      const sourceNote = c.emailSource ? `Public email found via ${c.emailSource}` : "";
      const prospect = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${id} FOR UPDATE`;
        const existingProspect = await tx.prospect.findFirst({
          where: {
            campaignId: id,
            OR: [
              { name: { equals: c.name.slice(0, 120), mode: "insensitive" }, company: { equals: c.company.slice(0, 160), mode: "insensitive" } },
              ...(email ? [{ email: { equals: email, mode: "insensitive" as const } }] : []),
            ],
          },
          select: { id: true },
        });
        if (existingProspect) return "duplicate" as const;
        if (monthlyLimit !== undefined && !await reserveWorkspaceUsage(tx, user.id, month, "webSourced", monthlyLimit)) return null;
        return tx.prospect.create({
        data: {
          campaignId: id,
          name: c.name.slice(0, 120),
          title: c.title?.slice(0, 160) || null,
          company: c.company.slice(0, 160),
          location: c.location?.slice(0, 120) || null,
          industry: c.industry?.slice(0, 120) || null,
          companySize: c.companySize?.slice(0, 60) || null,
          website: c.website?.slice(0, 200) || null,
          linkedinUrl: c.linkedinUrl?.slice(0, 300) || null,
          email,
          source: "ai",
          sourceUrl: c.sourceUrl || null,
          status: "new",
          score: 0,
          tier: "pending",
          notes: [whyNote, sourceNote, c.sourceUrl ? `Source: ${c.sourceUrl}` : "", c.website ? `Company website: ${c.website}` : "", !email ? "Email not publicly verified" : ""].filter(Boolean).join(" — ") || null,
        },
        });
      });
      if (prospect === "duplicate") continue;
      if (!prospect) break;
      await logActivity(
        prospect.id,
        id,
        user.id,
        "created",
        `Sourced by AI web research${email ? " with public email" : ""}${c.whyMatch ? ` — ${c.whyMatch.slice(0, 160)}` : ""}`
      );
      created.push(prospect);
    }

    if (!created.length && monthlyLimit !== undefined && (await getWorkspaceUsage(user.id, month)).webSourced >= monthlyLimit) {
      return NextResponse.json({ error: "You’ve reached your web-sourced prospect limit for this month." }, { status: 429 });
    }
    const mix = campaign.sourceMix ? `${campaign.sourceMix}, ai` : "ai";
    await db.campaign.update({ where: { id }, data: { sourceMix: mix, status: "active" } });
    await logAudit(user.id, AUDIT.CAMPAIGN_AI_SOURCED, `${campaign.name}: ${created.length} leads`, req);
    return NextResponse.json({
      prospects: created,
      found: created.length,
      requested,
      planLimit: plan.aiLeadsPerCampaign,
      emailOnly: false,
    });
  } catch (err) {
    console.error("source error", err);
    return NextResponse.json({ error: "AI sourcing failed. Please try again." }, { status: 500 });
  }
}
