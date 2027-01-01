import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";
import { providerRequest, ProviderError } from "@/lib/reliability";
import { recordModelUsage } from "@/lib/cost";

export interface Model {
  provider: string;
  model: string;
  direct?: boolean;
}
export function models(): Model[] {
  const primary = process.env.AI_GATEWAY_MODEL?.trim() || "openai/gpt-4.1-mini";
  const backups = (process.env.AI_GATEWAY_FALLBACK_MODELS ?? "google/gemini-2.5-flash").split(",");
  const ids = [...new Set([primary, ...backups].map(m => m.trim()).filter(Boolean))];
  return [
    ...ids.map(model => ({ model, provider: "gateway:" + model })),
    ...(process.env.OPENAI_API_KEY?.trim() ? [{ model: process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini", provider: "openai", direct: true }] : []),
  ];
}
export type GatewayCredential = { token: string; oidc: boolean };

async function oidcToken() {
  try {
    const token = (await getVercelOidcToken()).trim();
    if (token) return token;
  } catch {
    // Invocations without a Vercel OIDC context (local runs, tests) fall through.
  }
  try {
    const { headers } = await import("next/headers");
    return (await headers()).get("x-vercel-oidc-token")?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/* On Vercel, AI Gateway authenticates with the project's OIDC token that arrives
   in the x-vercel-oidc-token request header, so no API key has to be configured. */
export async function gatewayCredential(): Promise<GatewayCredential | undefined> {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (apiKey) return { token: apiKey, oidc: false };
  const token = await oidcToken();
  return token ? { token, oidc: true } : undefined;
}

async function gatewayHeaders(): Promise<Record<string, string> | undefined> {
  const credential = await gatewayCredential();
  if (!credential) return undefined;
  return credential.oidc
    ? { authorization: "Bearer " + credential.token, "x-vercel-oidc-token": credential.token }
    : { authorization: "Bearer " + credential.token };
}

type Options = {
  task: string; maxTokens?: number; timeoutMs?: number; json?: boolean;
  validate?: (raw: string) => boolean; probe?: Model; onBackup?: () => void;
};

const REASONING_MODEL = /(?:^|\/)(?:gemini-(?:2\.5|3)|gpt-5|o[134](?:-|$))/i;

/* Reasoning models spend part of max_completion_tokens on hidden thinking, so a
   tight JSON ceiling ends with finish_reason "length" before the JSON is written.
   Keep their effort low and add room for the thinking tokens. */
function completionBudget(model: string, maxTokens = 10000) {
  if (!REASONING_MODEL.test(model)) return { max_completion_tokens: maxTokens };
  return { max_completion_tokens: maxTokens + 6000, reasoning_effort: "low" };
}

export async function complete(system: string, input: string, opts: Options) {
  let retryAt = Infinity;
  const chain = opts.probe ? [opts.probe] : models();
  const end = Date.now() + (opts.timeoutMs ?? 60000);
  for (const [i, model] of chain.entries()) {
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    const headers = model.direct
      ? openaiKey ? { authorization: "Bearer " + openaiKey } : undefined
      : await gatewayHeaders();
    if (!headers) continue;
    const remaining = end - Date.now();
    if (remaining <= 0) break;
    // Reserve a useful time slice for every fallback, including the emergency key.
    const timeoutMs = Math.min(30000, Math.ceil(remaining / (chain.length - i)));
    try {
      const output = await providerRequest({ provider: model.provider, task: opts.task, timeoutMs, probe: !!opts.probe },
        model.direct ? "https://api.openai.com/v1/chat/completions" : "https://ai-gateway.vercel.sh/v1/chat/completions", {
          method: "POST", headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify({ model: model.model, ...completionBudget(model.model, opts.maxTokens),
            ...(opts.json !== false && { response_format: { type: "json_object" } }),
            messages: [{ role: "system", content: system }, { role: "user", content: input }] }),
        }, value => {
          recordModelUsage(model, (value as { usage?: { prompt_tokens?: number; completion_tokens?: number } })?.usage);
          const choice = (value as {choices?: {message?: {content?: string}; finish_reason?: string}[]})?.choices?.[0];
          const content = choice?.message?.content;
          if (!content?.trim() || choice?.finish_reason === "length") throw new ProviderError("Incomplete model response", 502);
          try {
            if (opts.validate ? !opts.validate(content) : opts.json !== false && !JSON.parse(content))
              throw new Error();
          } catch { throw new ProviderError("Invalid model response", 502); }
          return content;
        });
      if (i || model.direct) opts.onBackup?.();
      return output;
    } catch (error) {
      if (error instanceof ProviderError && error.status === 429 && error.retryAfter > 0)
        retryAt = Math.min(retryAt, Date.now() + error.retryAfter);
    }
  }
  if (Number.isFinite(retryAt)) throw new ProviderError("AI rate limited", 429, Math.max(1, retryAt - Date.now()));
  throw new ProviderError("AI models unavailable", 503);
}

export function generateBrief(system: string, input: string, onBackup?: () => void) {
  return complete(system, input, { task: "brief", onBackup, validate: raw => {
    const brief = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return Number.isFinite(brief.score) && typeof brief.scoreReasoning === "string" &&
      brief.scoreReasoning.trim().length > 0 && Array.isArray(brief.questionsToAsk);
  } });
}
