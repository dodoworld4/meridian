import "server-only";

import { createHash } from "node:crypto";
import { writeResearchBrief } from "@/lib/ai";
import { recordSearchUsage } from "@/lib/cost";
import { ProviderError } from "@/lib/reliability";
import { db } from "@/lib/db";
import type { ResearchBrief } from "@/lib/types";
import { researchSettings } from "./settings";
import { providers, type ResearchProspectInput } from "./types";
import { webSearch } from "./web-search";
import { companySite } from "./urls";
import { progressiveBrief, type PhaseWriter } from "./progressive";
import { quickBrief } from "./quick-brief";

interface ResearchOptions {
  sellerContext?: string;
  onThrottle?: (retryAfter: number) => void;
  complete?: (system: string, prompt: string) => Promise<string>;
  batch?: boolean;
  progressive?: {write: PhaseWriter; publish: (brief: ResearchBrief) => Promise<void>};
  force?: boolean;
}

export async function researchProspect(prospect: ResearchProspectInput, options: ResearchOptions = {}): Promise<ResearchBrief> {
  const enabled = providers.filter(provider => researchSettings.providers[provider].enabled);
  const { id, name, title, company, location, industry, companySize, website, icp } = prospect;
  const sellerContext = options.sellerContext || "";
  const inputKey = createHash("sha256").update(JSON.stringify([
    5, name, title, company, location, industry, companySize, website, icp, prospect.recentSignal, sellerContext, enabled,
  ])).digest("hex");

  if (id && !options.force) {
    const cached = await db.prospectResearch.findUnique({ where: { prospectId: id } });
    if (cached?.inputKey === inputKey && cached.expiresAt.getTime() > Date.now()) {
      const brief = JSON.parse(cached.briefJson) as ResearchBrief;
      if (brief.generationMode !== "evidence-only") return brief;
    }
  }

  const started = Date.now();
  let cacheWrite: Promise<void> | undefined;
  try {
    const query = [name, company, title, industry].filter(Boolean).join(" ");
    const { evidence: results, outcomes, olderResults, usingBackup } = await webSearch(query, {
      prospect, prospectResearch: true, includeEvidence: true, limit: 12, retry: true, fresh: options.force,
      onCacheWrite: write => { cacheWrite = write; },
    });
    const searched = Date.now();
    recordSearchUsage(outcomes);
    const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const terms = [company, name].filter(Boolean).map(term => normalize(term!)).filter(Boolean);
    const host = companySite(website)?.hostname.replace(/^www\./, "");
    const evidence = results.filter(hit => {
      const domain = new URL(hit.url).hostname;
      const text = " " + normalize(hit.title + " " + hit.snippet) + " ";
      return (host && (domain === host || domain.endsWith("." + host))) || terms.some(term => text.includes(" " + term + " "));
    });
    if (!evidence.length) throw new Error("No public research evidence found.");
    let brief: ResearchBrief;
    try {
      if (options.progressive) {
        const { write, publish } = options.progressive;
        try {
          brief = await progressiveBrief(prospect, sellerContext, evidence, write,
            call => publish({ ...call, olderResults, usingBackup }));
        } catch (error) {
          // An unusable first pass should not prevent the original full research path.
          if (!options.complete || (error instanceof ProviderError && error.status === 429)) throw error;
          brief = await writeResearchBrief(prospect, sellerContext, evidence, options.complete);
        }
      } else {
        brief = await writeResearchBrief(prospect, sellerContext, evidence, options.complete);
      }
      brief.generationMode = "ai";
    } catch (error) {
      if (error instanceof ProviderError && error.status === 429) options.onThrottle?.(error.retryAfter);
      console.warn("research.brief_evidence_fallback", { prospectId: id, error: error instanceof Error ? error.name : "UnknownError" });
      brief = await writeResearchBrief(prospect, sellerContext, evidence, async () => quickBrief(prospect, evidence));
      brief.generationMode = "evidence-only";
      brief.emailStrategy = "evidence-only";
    }
    const generated = Date.now();
    brief.researchProviders = outcomes;
    brief.olderResults = !!olderResults;
    brief.usingBackup = !!usingBackup;

    if (id && !brief.detailStatus) {
      const ttl = brief.generationMode === "evidence-only" ? 5 * 60_000 : researchSettings.cacheTtlMs;
      const data = { inputKey, briefJson: JSON.stringify(brief), expiresAt: new Date(Date.now() + ttl) };
      await db.prospectResearch.upsert({ where: { prospectId: id }, create: { prospectId: id, ...data }, update: data });
    }
    console.info("research.brief_timing", {
      searchMs: searched - started, generationMs: generated - searched,
      saveMs: Date.now() - generated, mode: brief.generationMode, sources: evidence.length,
    });
    return brief;
  } finally {
    await cacheWrite;
  }
}
