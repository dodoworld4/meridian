import "server-only";

import { createHash } from "node:crypto";
import { writeResearchBrief } from "@/lib/ai";
import { db } from "@/lib/db";
import type { ResearchBrief } from "@/lib/types";
import { researchSettings } from "./settings";
import { providers, type ResearchProspectInput } from "./types";
import { webSearch } from "./web-search";
import { quickBrief } from "./quick-brief";

interface ResearchOptions {
  sellerContext?: string;
  complete?: (system: string, prompt: string) => Promise<string>;
  batch?: boolean;
  force?: boolean;
}

export async function researchProspect(prospect: ResearchProspectInput, options: ResearchOptions = {}): Promise<ResearchBrief> {
  const enabled = providers.filter(provider => researchSettings.providers[provider].enabled);
  const { id, name, title, company, location, industry, companySize, website, icp } = prospect;
  const sellerContext = options.sellerContext || "";
  const inputKey = createHash("sha256").update(JSON.stringify([
    2, name, title, company, location, industry, companySize, website, icp, prospect.recentSignal, sellerContext, enabled,
  ])).digest("hex");

  if (id && !options.force) {
    const cached = await db.prospectResearch.findUnique({ where: { prospectId: id } });
    if (cached?.inputKey === inputKey && cached.expiresAt.getTime() > Date.now()) {
      return JSON.parse(cached.briefJson) as ResearchBrief;
    }
  }

  const query = [name, company, title, industry].filter(Boolean).join(" ");
  const { evidence, outcomes } = await webSearch(query, {
    prospect, prospectResearch: true, includeEvidence: true, limit: 12, retry: options.batch,
  });
  let brief: ResearchBrief;
  try {
    brief = await writeResearchBrief(prospect, sellerContext, evidence, options.complete);
    brief.generationMode = "ai";
  } catch (error) {
    if (!options.complete) throw error;
    console.warn("research.brief_evidence_fallback", { prospectId: id, error: error instanceof Error ? error.name : "UnknownError" });
    brief = await writeResearchBrief(prospect, sellerContext, evidence, async () => quickBrief(prospect, evidence));
    brief.generationMode = "evidence-only";
    brief.emailStrategy = "evidence-only";
  }
  brief.researchProviders = outcomes;

  if (id) {
    const ttl = brief.generationMode === "evidence-only" ? 5 * 60_000 : researchSettings.cacheTtlMs;
    const data = { inputKey, briefJson: JSON.stringify(brief), expiresAt: new Date(Date.now() + ttl) };
    await db.prospectResearch.upsert({ where: { prospectId: id }, create: { prospectId: id, ...data }, update: data });
  }
  return brief;
}
