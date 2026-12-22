import "server-only";

import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "@/lib/db";
import { researchSettings } from "./settings";
import type { ResearchItem, ResearchProvider, ResearchProspectInput, SearchOptions, SearchResult } from "./types";
import { publicResearchUrl } from "./urls";

import { bounded as untilAborted, providerRequest, ProviderError } from "@/lib/reliability";

// Short leases cap actual upstream requests across Next.js instances. No DB
// connection is held during fetch, and a stopped worker's slot expires.
async function claimSlot(source: ResearchProvider, signal: AbortSignal): Promise<string> {
  const token = randomUUID();
  while (!signal.aborted) {
    const slots = await untilAborted(db.$queryRaw<{ slot: number }[]>`
      INSERT INTO "ResearchProviderSlot" AS lease ("provider", "slot", "token", "expiresAt")
      SELECT ${source}, candidate.slot, ${token}, (now() AT TIME ZONE 'UTC') + interval '15 seconds'
      FROM generate_series(1, ${researchSettings.providers[source].concurrency}::integer) AS candidate(slot)
      LEFT JOIN "ResearchProviderSlot" AS existing
        ON existing."provider" = ${source} AND existing."slot" = candidate.slot AND existing."expiresAt" > (now() AT TIME ZONE 'UTC')
      WHERE existing."slot" IS NULL
      ORDER BY random() LIMIT 1
      ON CONFLICT ("provider", "slot") DO UPDATE
        SET "token" = EXCLUDED."token", "expiresAt" = EXCLUDED."expiresAt"
        WHERE lease."expiresAt" <= (now() AT TIME ZONE 'UTC')
      RETURNING "slot"
    `, signal);
    if (slots.length) return token;
    await delay(100 + Math.random() * 100, undefined, { signal });
  }
  throw signal.reason;
}

interface SearchContext {
  signal: AbortSignal;
  request<T>(endpoint: string | URL, init: RequestInit, parse: (value: unknown) => T, signal?: AbortSignal): Promise<T>;
}

export function providerError(error: unknown) {
  if (error instanceof ProviderError) return error.message;
  if (error instanceof Error && /^(TimeoutError|AbortError)$/.test(error.name)) return "Timed out";
  return "Provider request failed";
}

export async function runSearch(
  source: ResearchProvider,
  prospect: ResearchProspectInput,
  options: SearchOptions | undefined,
  load: (context: SearchContext) => Promise<Omit<SearchResult, "source">>,
): Promise<SearchResult> {
  if (!researchSettings.providers[source].enabled) return { source, items: [], error: "Provider disabled or missing API key" };
  const timeoutMs = options?.task === "discovery"
    ? Math.min(researchSettings.timeoutMs, researchSettings.discoveryTimeoutMs)
    : researchSettings.timeoutMs;
  const signal = AbortSignal.timeout(timeoutMs);

  async function request<T>(endpoint: string | URL, init: RequestInit, parse: (value: unknown) => T, requestSignal = signal): Promise<T> {
    const start = performance.now();
    const token = await claimSlot(source, requestSignal).catch(error => {
      console.info("research.provider_request", JSON.stringify({ provider: source, task: options?.task ?? "research",
        operation: "waiting for capacity", status: 0, latencyMs: Math.round(performance.now() - start),
        outcome: providerError(error), skipped: true }));
      throw error;
    });
    try {
      return await providerRequest({
        provider: source, task: options?.task ?? (prospect.id ? "research" : "web"),
        signal: requestSignal, probe: options?.probe, retry: options?.retry,
        costEstimateUsd: researchSettings.providers[source].estimatedUsdPerRequest,
      }, endpoint, init, parse);
    } finally {
      await db.researchProviderSlot.deleteMany({ where: { provider: source, token } }).catch(() => {});
    }
  }

  try {
    const result = await load({ signal, request });
    return { source, ...result };
  } catch (error) {
    return { source, items: [], error: providerError(error) };
  }
}

export function item(url: string | undefined, title: string | undefined, snippet: string | undefined, date?: string): ResearchItem[] {
  const safe = publicResearchUrl(url);
  const text = snippet?.trim();
  if (!safe || !text) return [];
  const time = date ? Date.parse(date) : NaN;
  return [{
    url: safe.href,
    title: (title?.trim() || safe.hostname).slice(0, 180),
    snippet: text.slice(0, 2_000),
    publishedAt: Number.isFinite(time) ? new Date(time).toISOString() : null,
  }];
}

export function combinePages<T>(
  results: PromiseSettledResult<T>[],
  toItems: (page: T) => ResearchItem[],
): Omit<SearchResult, "source"> {
  const items = results.flatMap(result => result.status === "fulfilled" ? toItems(result.value) : []);
  const errors = results.flatMap(result => result.status === "rejected" ? [providerError(result.reason)] : []);
  return { items, ...(errors.length ? { error: Array.from(new Set(errors)).join(", ") } : {}) };
}
