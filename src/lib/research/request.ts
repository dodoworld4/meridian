import "server-only";

import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "@/lib/db";
import { researchSettings } from "./settings";
import type { ResearchItem, ResearchProvider, ResearchProspectInput, SearchOptions, SearchResult } from "./types";
import { publicResearchUrl } from "./urls";

class RequestError extends Error {
  constructor(readonly status: number, readonly retryAfterMs = 0) {
    super(`HTTP ${status}`);
  }
}

function retryAfter(value: string | null) {
  if (!value) return 0;
  const seconds = Number(value);
  return Math.max(0, Number.isFinite(seconds) ? seconds * 1_000 : (Date.parse(value) - Date.now()) || 0);
}

function untilAborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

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
      ORDER BY candidate.slot LIMIT 1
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
  if (error instanceof RequestError) return error.message;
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
  const deadline = Date.now() + researchSettings.timeoutMs;
  const signal = AbortSignal.timeout(researchSettings.timeoutMs);

  async function request<T>(endpoint: string | URL, init: RequestInit, parse: (value: unknown) => T, requestSignal = signal): Promise<T> {
    const maxAttempts = options?.retry ? 2 : 1;
    const operation = new URL(endpoint).pathname;
    for (let attempt = 1; ; attempt++) {
      const token = await claimSlot(source, requestSignal);
      let status: number | undefined;
      let error: unknown;
      const started = performance.now();
      try {
        requestSignal.throwIfAborted();
        const response = await fetch(endpoint, { ...init, cache: "no-store", redirect: "error", signal: requestSignal });
        status = response.status;
        if (!response.ok) {
          void response.body?.cancel().catch(() => {});
          throw new RequestError(status, retryAfter(response.headers.get("retry-after")));
        }
        return parse(await response.json());
      } catch (err) {
        error = err;
      } finally {
        console.info("research.provider_request", JSON.stringify({
          provider: source, operation, prospectId: prospect.id, attempt, status,
          errorCode: error instanceof RequestError ? error.status : error instanceof Error ? error.name : error ? "REQUEST_FAILED" : null,
          latencyMs: Math.round(performance.now() - started),
          costEstimateUsd: researchSettings.providers[source].estimatedUsdPerRequest,
          outcome: error ? providerError(error) : "ok",
        }));
        await untilAborted(db.researchProviderSlot.deleteMany({ where: { provider: source, token } }), requestSignal)
          .catch(() => { /* The lease also expires automatically. */ });
      }
      const permanent = error instanceof RequestError && error.status < 500 && ![408, 429, 432].includes(error.status);
      const backoff = Math.max(350 + Math.random() * 150, error instanceof RequestError ? error.retryAfterMs : 0);
      if (requestSignal.aborted || permanent || attempt >= maxAttempts || Date.now() + backoff >= deadline) throw error;
      await delay(backoff, undefined, { signal: requestSignal });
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
