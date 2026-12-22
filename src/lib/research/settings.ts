import "server-only";

import type { ResearchProvider } from "./types";

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 100 ? parsed : fallback;
}

function unitCost(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return value?.trim() && Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function providerSettings(
  key: string | undefined,
  enabled: string | undefined,
  concurrency: string | undefined,
  cost: string | undefined,
  defaults: { concurrency: number; cost: number },
) {
  return {
    enabled: Boolean(key?.trim()) && enabled !== "false" && enabled !== "0",
    concurrency: positiveInt(concurrency, defaults.concurrency),
    estimatedUsdPerRequest: unitCost(cost, defaults.cost),
  };
}

function millis(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 60_000 ? parsed : fallback;
}

export const researchSettings = {
  timeoutMs: 8_000,
  // Lead discovery fans out to every provider at once; don't let one slow
  // index hold the whole sourcing round.
  discoveryTimeoutMs: millis(process.env.RESEARCH_DISCOVERY_TIMEOUT_MS, 5_000),
  cacheTtlMs: 24 * 60 * 60 * 1_000,
  providers: {
    tavily: providerSettings(process.env.TAVILY_API_KEY, process.env.RESEARCH_TAVILY_ENABLED,
      process.env.RESEARCH_TAVILY_CONCURRENCY, process.env.RESEARCH_TAVILY_USD_PER_REQUEST, { concurrency: 5, cost: 0.008 }),
    exa: providerSettings(process.env.EXA_API_KEY, process.env.RESEARCH_EXA_ENABLED,
      process.env.RESEARCH_EXA_CONCURRENCY, process.env.RESEARCH_EXA_USD_PER_REQUEST, { concurrency: 6, cost: 0.007 }),
    brave: providerSettings(process.env.BRAVE_API_KEY, process.env.RESEARCH_BRAVE_ENABLED,
      process.env.RESEARCH_BRAVE_CONCURRENCY, process.env.RESEARCH_BRAVE_USD_PER_REQUEST, { concurrency: 6, cost: 0.005 }),
    firecrawl: providerSettings(process.env.FIRECRAWL_API_KEY, process.env.RESEARCH_FIRECRAWL_ENABLED,
      process.env.RESEARCH_FIRECRAWL_CONCURRENCY, process.env.RESEARCH_FIRECRAWL_USD_PER_REQUEST, { concurrency: 6, cost: 0.005 }),
  } satisfies Record<ResearchProvider, { enabled: boolean; concurrency: number; estimatedUsdPerRequest: number }>,
};

export function hasWebSearch() {
  return researchSettings.providers.exa.enabled || researchSettings.providers.brave.enabled || researchSettings.providers.tavily.enabled;
}
