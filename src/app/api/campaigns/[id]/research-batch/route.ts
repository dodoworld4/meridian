import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { tierForScore } from "@/lib/ai";
import { researchProspect } from "@/lib/research";
import { completeResearchWithGateway } from "@/lib/llm";
import type { IcpAnalysis } from "@/lib/types";
import { applyConfirmedBuyer, buyerContext } from "@/lib/campaign-intelligence";
import { callableOutcome, rejectionContext } from "@/lib/campaign-intelligence-server";
import { Prisma } from "@prisma/client";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { accountForUser, reserveBrief, releaseBrief } from "@/lib/account";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

const BATCH_SIZE = 3;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // Research loop runs client-side in batches — allow a steady cadence: 60 batches / 10 min.
  const limited = guard(req, { name: "research-batch", max: 60, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  const membership = await accountForUser(user.id);
  if (!campaign || !membership || membership.role !== "ADMIN" || campaign.accountId !== membership.account.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { limit?: number; prospectIds?: string[] };
    const ids = Array.isArray(body.prospectIds)
      ? body.prospectIds.filter((x) => typeof x === "string" && x.length <= 64).slice(0, 20)
      : undefined;
    const limit = Number.isInteger(body.limit) ? Math.min(Math.max(1, body.limit!), BATCH_SIZE) : BATCH_SIZE;

    const pending = await db.prospect.findMany({
      where: {
        campaignId: id,
        AND: [{ OR: [...callableOutcome.OR] }, { OR: [{ status: "new" }, { status: "researching", updatedAt: { lt: new Date(Date.now() - 120_000) } }] }],
        ...(ids?.length ? { id: { in: ids } } : {}),
      },
      orderBy: [{ createdAt: "asc" }],
      take: limit,
    });

    let icp: IcpAnalysis | null = null;
    if (campaign.icpJson) {
      try {
        icp = JSON.parse(campaign.icpJson) as IcpAnalysis;
      } catch {
        icp = null;
      }
    }

    const context = buyerContext(campaign.brief, campaign.buyerIcp);
    const learned = await rejectionContext(id);
    const confirmed = applyConfirmedBuyer(icp, campaign.buyerIcp);
    const results: { id: string; name: string; score: number; tier: string; ok: boolean; error?: string }[] = [];

    const reserved: typeof pending = [];
    const months = new Map<string, Date>();
    let limitReason: string | undefined;
    for (const prospect of pending) {
      const claimed = await db.prospect.updateMany({ where: { id: prospect.id, AND: [{ OR: [...callableOutcome.OR] }, { OR: [{ status: "new" }, { status: "researching", updatedAt: { lt: new Date(Date.now() - 120_000) } }] }] }, data: { status: "researching" } });
      if (!claimed.count) continue;
      let result: Awaited<ReturnType<typeof reserveBrief>>;
      try { result = await reserveBrief(membership.account.id); }
      catch { await db.prospect.update({ where: { id: prospect.id }, data: { status: "new" } }); limitReason = "Research allowance could not be checked. Try again."; break; }
      if (!result.ok) { await db.prospect.update({ where: { id: prospect.id }, data: { status: "new" } }); limitReason = result.reason; break; }
      reserved.push(prospect);
      months.set(prospect.id, result.month!);
    }
    if (!reserved.length && limitReason) return NextResponse.json({ error: limitReason, upgrade: true }, { status: 402 });

    // Research the batch in parallel so 3 prospects cost ~1 prospect of wall time,
    // keeping each request well inside the 60s serverless cap.
    const settled = await Promise.all(
      reserved.map(async (p) => {
        try {
          const brief = await researchProspect({ ...p, icp: confirmed }, {
            sellerContext: [learned, context].filter(Boolean).join("\n"), batch: true,
            complete: (system, prompt) => completeResearchWithGateway(system, prompt, req.headers, 9000),
          });
          const tier = brief.generationMode === "evidence-only" ? "pending" : tierForScore(brief.score);
          await db.prospect.update({
            where: { id: p.id },
            data: {
              status: "researched",
              score: brief.score,
              tier,
              recentSignal: brief.recentSignal ?? Prisma.DbNull,
              briefJson: JSON.stringify(brief),
            },
          });
          if (brief.generationMode === "evidence-only") {
            await releaseBrief(membership.account.id, months.get(p.id)!).catch(() => undefined);
          }
          await logActivity(p.id, id, user.id, "researched", `AI brief generated — priority score ${brief.score}/100 (${tierForScore(brief.score)})`);
          return { id: p.id, name: p.name, score: brief.score, tier, ok: true as const };
        } catch (err) {
          console.error(`research failed for ${p.name}:`, err);
          await db.prospect.update({ where: { id: p.id }, data: { status: "new" } }).catch(() => undefined);
          await releaseBrief(membership.account.id, months.get(p.id)!).catch(() => undefined);
          /* Distinguish rate limiting so the client research loop can show its
             friendlier "give it a minute" message instead of a generic failure. */
          const msg = err instanceof Error ? err.message : String(err ?? "");
          const rateLimited = /429|432|rate[ _-]?limit|too many/i.test(msg);
          return { id: p.id, name: p.name, score: p.score, tier: p.tier, ok: false as const, error: rateLimited ? "rate limited" : "research failed" };
        }
      })
    );
    results.push(...settled);

    const okCount = results.filter((r) => r.ok).length;
    if (okCount > 0) {
      await logAudit(user.id, AUDIT.RESEARCH_BATCH, `${campaign.name}: ${okCount} briefs generated`, req);
    }

    const remaining = await db.prospect.count({
      where: { campaignId: id, status: { in: ["new", "researching"] }, OR: [...callableOutcome.OR] },
    });

    return NextResponse.json({ researched: okCount, results, remaining, limitReason });
  } catch (err) {
    console.error("research-batch error", err);
    return NextResponse.json({ error: "Research batch failed." }, { status: 500 });
  }
}
