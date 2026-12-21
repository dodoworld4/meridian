import "server-only";

import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import type { ResearchBrief } from "@/lib/types";
import * as brave from "./brave";
import * as exa from "./exa";
import * as firecrawl from "./firecrawl";
import { rankEvidence, type RankedItem } from "./rank";
import { researchSettings } from "./settings";
import { providers, type ResearchProspectInput } from "./types";
import { companySite } from "./urls";

const adapters = { exa, brave, firecrawl };
let lastCacheSweepAt = 0;

export interface SearchHit {
  name: string;
  snippet: string;
  url: string;
  host: string;
  date: string;
}

interface WebSearchOptions {
  limit?: number;
  recencyDays?: number;
  prospect?: ResearchProspectInput;
  prospectResearch?: boolean;
  retry?: boolean;
  sitePaths?: string[];
  fresh?: boolean;
  runId?: string;
}

interface SearchEvidence {
  evidence: RankedItem[];
  outcomes: NonNullable<ResearchBrief["researchProviders"]>;
}

export function webSearch(query: string, opts: WebSearchOptions & { includeEvidence: true }): Promise<SearchEvidence>;
export function webSearch(query: string, opts?: WebSearchOptions): Promise<SearchHit[]>;
export async function webSearch(query: string, opts: WebSearchOptions & { includeEvidence?: boolean } = {}) {
  const input = query.trim().replace(/\s+/g, " ").slice(0, 470);
  if (!input && !opts.prospectResearch) return opts.includeEvidence ? { evidence: [], outcomes: [] } : [];
  const prospect = opts.prospect || {};
  const { name, title, company, location, industry, companySize, website, icp } = prospect;
  const enabled = providers.filter(source => researchSettings.providers[source].enabled &&
    (source !== "firecrawl" || companySite(website)));
  if (enabled.length === 0) throw new Error("Web search unavailable");
  const recencyDays = Number.isFinite(opts.recencyDays) && opts.recencyDays! > 0
    ? Math.min(3650, Math.ceil(opts.recencyDays!)) : undefined;
  const cacheKey = createHash("sha256").update(JSON.stringify([
    2, input, name, title, company, location, industry, companySize, website, icp,
    enabled, recencyDays, Boolean(opts.prospectResearch), opts.sitePaths, opts.runId,
  ])).digest("hex");

  let cached: SearchEvidence | undefined;
  if (!opts.fresh) try {
    const row = await db.webSearchCache.findUnique({ where: { key: cacheKey } });
    if (row && row.expiresAt.getTime() > Date.now()) cached = JSON.parse(row.resultJson) as SearchEvidence;
  } catch (error) {
    console.warn("research.search_cache_read_failed", error instanceof Error ? error.name : "Unknown error");
  }

  if (!cached) {
    // The deadline in each adapter covers provider queueing, HTTP and retries.
    const settled = await Promise.allSettled(enabled.map(source => adapters[source].search(prospect, {
      query: opts.prospectResearch ? undefined : input, recencyDays, retry: opts.retry, sitePaths: opts.sitePaths,
    })));
    const results = settled.map((result, index) => result.status === "fulfilled"
      ? result.value
      : { source: enabled[index], items: [], error: "Provider request failed" });
    if (results.every(result => result.error && !result.items.length)) throw new Error("Web search unavailable");
    const outcomes: SearchEvidence["outcomes"] = results.map(({ source, items, error }) => ({
      source,
      status: error ? (items.length ? "partial" : "failed") : "succeeded",
      itemCount: items.length,
      ...(error && { error }),
    }));
    const evidence = rankEvidence(prospect, results, input);
    cached = { evidence, outcomes };
    const now = Date.now();
    const ttl = !evidence.length || outcomes.some(o => o.status !== "succeeded") ? 60_000 : researchSettings.cacheTtlMs;
    const data = { resultJson: JSON.stringify(cached), expiresAt: new Date(now + ttl) };
    try {
      await db.webSearchCache.upsert({ where: { key: cacheKey }, create: { key: cacheKey, ...data }, update: data });
      if (Math.random() < 0.01 && now - lastCacheSweepAt >= 60 * 60 * 1_000) {
        lastCacheSweepAt = now;
        await db.webSearchCache.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
      }
    } catch (error) {
      console.warn("research.search_cache_write_failed", error instanceof Error ? error.name : "Unknown error");
    }
  }

  const limit = Number.isFinite(opts.limit) ? Math.min(100, Math.max(1, Math.trunc(opts.limit!))) : 8;
  const evidence = cached.evidence.slice(0, limit);
  if (opts.includeEvidence) return { evidence, outcomes: cached.outcomes };
  return evidence.map(hit => ({
    name: hit.title, snippet: hit.snippet, url: hit.url, host: new URL(hit.url).hostname.replace(/^www\./, ""),
    date: hit.publishedAt || "",
  }));
}
