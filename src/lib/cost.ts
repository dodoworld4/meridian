import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "@prisma/client";
import { PLAN_CATALOG, type PlanTier } from "@/lib/entitlements";

/**
 * Cost accounting for a single research brief. A brief runs inside an
 * AsyncLocalStorage context; model and search calls add their estimated cost
 * to that context, and when the brief is saved the total is written to
 * BriefCost and rolled into AccountUsage.costMicros.
 */
export interface CostSample {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  searchCalls: number;
  /** Total estimated cost in USD micros (1e-6 USD). */
  costMicros: number;
}

const storage = new AsyncLocalStorage<CostSample>();

/** USD per 1,000,000 tokens → tokens × pricePerM = micro-dollars. */
const MODEL_PRICES: Array<{ match: RegExp; inputPerM: number; outputPerM: number }> = [
  { match: /gpt-4\.1-mini|gpt-4o-mini/i, inputPerM: 0.4, outputPerM: 1.6 },
  { match: /gemini-(?:2\.5|3)[-.]flash/i, inputPerM: 0.3, outputPerM: 2.5 },
  { match: /gemini-(?:2\.5|3)[-.]pro/i, inputPerM: 1.25, outputPerM: 10 },
  { match: /gpt-4\.1(?!-mini)/i, inputPerM: 2, outputPerM: 8 },
  { match: /gpt-5|o[134](?:-|$)/i, inputPerM: 1.25, outputPerM: 10 },
];

export function estimateModelCostMicros(model: string, inputTokens: number, outputTokens: number): number {
  const price = MODEL_PRICES.find((entry) => entry.match.test(model)) ?? { inputPerM: 0.5, outputPerM: 2 };
  return Math.round(inputTokens * price.inputPerM + outputTokens * price.outputPerM);
}

/** Estimated cost of one search-provider call, in USD micros. Overridable per provider. */
export function estimateSearchCostMicros(provider: string): number {
  const configured = Number(process.env[`SEARCH_COST_MICROS_${provider.toUpperCase()}`]);
  if (Number.isFinite(configured) && configured >= 0) return Math.round(configured);
  const defaults: Record<string, number> = { exa: 4000, brave: 5000, firecrawl: 8000, tavily: 8000, pdl: 2000, reader: 2000 };
  return defaults[provider] ?? 0;
}

/** Called from the model gateway layer with the usage block of a response. */
export function recordModelUsage(
  model: { provider: string; model: string },
  usage: { prompt_tokens?: number; completion_tokens?: number; input_tokens?: number; output_tokens?: number } | undefined,
): void {
  const context = storage.getStore();
  if (!context || !usage) return;
  const inputTokens = Math.max(0, Math.round(usage.prompt_tokens ?? usage.input_tokens ?? 0));
  const outputTokens = Math.max(0, Math.round(usage.completion_tokens ?? usage.output_tokens ?? 0));
  context.provider = model.provider;
  context.model = model.model;
  context.inputTokens += inputTokens;
  context.outputTokens += outputTokens;
  context.costMicros += estimateModelCostMicros(model.model, inputTokens, outputTokens);
}

/** Called after web search returns provider outcomes, one call per provider that responded. */
export function recordSearchUsage(outcomes: Array<{ source: string; status: string }>): void {
  const context = storage.getStore();
  if (!context) return;
  for (const outcome of outcomes) {
    if (outcome.status === "failed") continue;
    context.searchCalls += 1;
    context.costMicros += estimateSearchCostMicros(outcome.source);
    if (context.provider === "unknown") context.provider = outcome.source;
  }
}

export async function withCostContext<T>(fn: () => Promise<T>): Promise<{ result: T; sample: CostSample }> {
  const sample: CostSample = { provider: "unknown", model: "unknown", inputTokens: 0, outputTokens: 0, searchCalls: 0, costMicros: 0 };
  const result = await storage.run(sample, fn);
  return { result, sample };
}

/** Persist the cost of one brief and roll it into the account's monthly usage. */
export async function recordBriefCost(
  tx: Prisma.TransactionClient,
  input: { accountId: string; campaignId?: string | null; prospectId?: string | null; plan: string; month: Date; sample: CostSample },
): Promise<void> {
  const { sample } = input;
  if (sample.costMicros <= 0 && sample.inputTokens === 0 && sample.outputTokens === 0 && sample.searchCalls === 0) return;
  await tx.briefCost.create({
    data: {
      accountId: input.accountId,
      campaignId: input.campaignId ?? null,
      prospectId: input.prospectId ?? null,
      plan: input.plan.slice(0, 40),
      provider: sample.provider.slice(0, 80),
      model: sample.model.slice(0, 120),
      inputTokens: sample.inputTokens,
      outputTokens: sample.outputTokens,
      searchCalls: sample.searchCalls,
      costMicros: Math.max(0, Math.round(sample.costMicros)),
    },
  });
  await tx.accountUsage.updateMany({
    where: { accountId: input.accountId, month: input.month },
    data: { costMicros: { increment: Math.max(0, Math.round(sample.costMicros)) } },
  });
}

export function percentile(sortedAscending: number[], p: number): number {
  if (sortedAscending.length === 0) return 0;
  const index = Math.min(sortedAscending.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAscending.length) - 1));
  return sortedAscending[index];
}

export const ALLOWANCE_RULE = "Allowance ≤ price ÷ (4 × measured cost per brief) holds a 75% gross-margin floor.";

export interface PlanEconomics {
  plan: PlanTier;
  name: string;
  monthly: number | null;
  briefs: number | null;
  samples: number;
  p50Micros: number;
  p95Micros: number;
  avgMicros: number;
  revenuePerBriefMicros: number | null;
  marginAtP50: number | null;
  marginAtP95: number | null;
  allowanceAtP50: number | null;
  allowanceAtP95: number | null;
}

/** Unit economics for one plan from its measured per-brief cost samples. */
export function planEconomics(plan: PlanTier, costsMicros: number[]): PlanEconomics {
  const tier = PLAN_CATALOG[plan];
  const sorted = [...costsMicros].sort((a, b) => a - b);
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const avg = sorted.length ? Math.round(sorted.reduce((sum, value) => sum + value, 0) / sorted.length) : 0;
  const monthlyMicros = tier.monthly !== null ? tier.monthly * 1_000_000 : null;
  const revenuePerBriefMicros = monthlyMicros !== null && tier.briefs ? Math.round(monthlyMicros / tier.briefs) : null;
  const margin = (cost: number) =>
    monthlyMicros !== null && tier.briefs && cost > 0
      ? Math.round((1 - (cost * tier.briefs) / monthlyMicros) * 100)
      : null;
  const allowance = (cost: number) =>
    monthlyMicros !== null && cost > 0 ? Math.floor(monthlyMicros / (4 * cost)) : null;
  return {
    plan,
    name: tier.name,
    monthly: tier.monthly,
    briefs: tier.briefs,
    samples: sorted.length,
    p50Micros: p50,
    p95Micros: p95,
    avgMicros: avg,
    revenuePerBriefMicros,
    marginAtP50: margin(p50),
    marginAtP95: margin(p95),
    allowanceAtP50: allowance(p50),
    allowanceAtP95: allowance(p95),
  };
}
