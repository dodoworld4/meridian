import "server-only";

import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import type { ResearchBrief } from "@/lib/types";
import { searchSources } from "../search/index";
import { rankEvidence, type RankedItem } from "./rank";
import { researchSettings } from "./settings";
import type { ResearchProspectInput, SearchTask } from "./types";
import { companySite } from "./urls";

let lastCacheSweepAt = 0;

export interface SearchHit {
  name: string;
  snippet: string;
  url: string;
  host: string;
  date: string;
  olderResults?: boolean;
  usingBackup?: boolean;
}

interface WebSearchOptions {
  task?: SearchTask;
  domains?: string[];
  limit?: number;
  recencyDays?: number;
  prospect?: ResearchProspectInput;
  prospectResearch?: boolean;
  retry?: boolean;
  sitePaths?: string[];
  fresh?: boolean;
  // Brief generation can overlap this write. The caller must join it before returning.
  onCacheWrite?: (write: Promise<void>) => void;
  runId?: string;
}

interface SearchEvidence {
  olderResults?: boolean;
  usingBackup?: boolean;
  runId?: string;
  evidence: RankedItem[];
  outcomes: NonNullable<ResearchBrief["researchProviders"]>;
}

export function webSearch(query: string, opts: WebSearchOptions & { includeEvidence: true }): Promise<SearchEvidence>;
export function webSearch(query: string, opts?: WebSearchOptions): Promise<SearchHit[]>;
export async function webSearch(query: string, opts: WebSearchOptions & { includeEvidence?: boolean } = {}) {
  const input = query.trim().replace(/\s+/g, " ").slice(0, 470);
  if (!input && !opts.prospectResearch) return opts.includeEvidence ? { evidence: [], outcomes: [] } : [];
  const prospect = opts.prospect || {};
  const site = companySite(prospect.website);
  const task = opts.task ?? (opts.prospectResearch ? "research" : "web");
  const recencyDays = Number.isFinite(opts.recencyDays) && opts.recencyDays! > 0
    ? Math.min(3650, Math.ceil(opts.recencyDays!)) : undefined;
  const cacheKey = createHash("sha256").update(JSON.stringify([
    4, task, input.toLowerCase(), site?.hostname.replace(/^www\./, ""), site?.pathname,
    prospect.name, prospect.title, prospect.company, prospect.industry,
    recencyDays, opts.domains, opts.sitePaths,
  ])).digest("hex");

  let cached: SearchEvidence | undefined;
  let previous: SearchEvidence | undefined;
  try {
    const row = await db.webSearchCache.findUnique({ where: { key: cacheKey } });
    if (row && row.expiresAt.getTime() > Date.now() - 30 * researchSettings.cacheTtlMs) {
      previous = JSON.parse(row.resultJson) as SearchEvidence;
      if (!opts.fresh && row.expiresAt.getTime() > Date.now() && (!opts.runId || previous.runId === opts.runId)) cached = previous;
    }
  } catch { console.warn("research.search_cache_read_failed"); }

  if (!cached) {
    const results = await searchSources(prospect, { task, query: opts.prospectResearch ? undefined : input,
      recencyDays, domains: opts.domains, retry: opts.retry, sitePaths: opts.sitePaths });
    const evidence = rankEvidence(prospect, results, input);
    const outcomes: SearchEvidence["outcomes"] = results.map(({ source, items, error }) => ({
      source, status: error ? (items.length ? "partial" : "failed") : "succeeded", itemCount: items.length,
      ...(error && { error }),
    }));
    const outage = results.every(r => r.error && !r.items.length);
    if (!evidence.length && previous?.evidence.length && (outage || results.some(r => r.error))) {
      cached = { ...previous, olderResults: true, outcomes };
    } else if (evidence.some(h => h.olderResults)) {
      cached = { evidence, outcomes, olderResults: true };
    } else if (outage) {
      throw new Error("Web search unavailable");
    } else {
      cached = { evidence, outcomes, runId: opts.runId, usingBackup: results.some(r => !!r.error) ||
        results[0]?.source !== (task === "website" ? "firecrawl" : "exa") };
      const now = Date.now();
      const ttl = evidence.length ? researchSettings.cacheTtlMs : 60_000;
      const data = { resultJson: JSON.stringify(cached), expiresAt: new Date(now + ttl) };
      const write = (async () => {
        await db.webSearchCache.upsert({ where: { key: cacheKey }, create: { key: cacheKey, ...data }, update: data });
        if (now - lastCacheSweepAt >= 3600000) {
          lastCacheSweepAt = now;
          await db.webSearchCache.deleteMany({ where: { expiresAt: { lt: new Date(now - 30 * researchSettings.cacheTtlMs) } } });
        }
      })().catch(() => { console.warn("research.search_cache_write_failed"); });
      if (opts.onCacheWrite) opts.onCacheWrite(write);
      else await write;
    }
  }

  const limit = Number.isFinite(opts.limit) ? Math.min(100, Math.max(1, Math.trunc(opts.limit!))) : 8;
  const evidence = cached.evidence.slice(0, limit);
  if (opts.includeEvidence) return { ...cached, evidence };
  return evidence.map(hit => ({
    name: hit.title, snippet: hit.snippet, url: hit.url, host: new URL(hit.url).hostname.replace(/^www\./, ""),
    date: hit.publishedAt || "",
    ...(cached.olderResults && { olderResults: true }), ...(cached.usingBackup && { usingBackup: true }),
  }));
}
