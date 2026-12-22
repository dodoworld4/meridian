import "server-only";
import { headers } from "next/headers";
import { providerRequest, ProviderError } from "@/lib/reliability";

export interface Model {
  provider: string;
  model: string;
  direct?: boolean;
}
export function models(): Model[] {
  const primary = process.env.AI_GATEWAY_MODEL?.trim() || "openai/gpt-4.1-mini";
  const backups = (process.env.AI_GATEWAY_FALLBACK_MODELS ?? "anthropic/claude-haiku-4.5").split(",");
  const ids = [...new Set([primary, ...backups].map(m => m.trim()).filter(Boolean))];
  return [
    ...ids.map(model => ({ model, provider: "gateway:" + model })),
    ...(process.env.OPENAI_API_KEY?.trim() ? [{ model: process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini", provider: "openai", direct: true }] : []),
  ];
}
// Vercel injects a short-lived token on each function invocation, including
// queue and cron requests. Never cache it across requests or use a client
// supplied header when running outside Vercel.
export async function gatewayKey() {
  const configured = process.env.AI_GATEWAY_API_KEY?.trim();
  if (configured) return configured;
  if (process.env.VERCEL === "1") {
    try {
      const token = (await headers()).get("x-vercel-oidc-token")?.trim();
      if (token) return token;
    } catch { /* no Next request context, e.g. a local worker */ }
  }
  return process.env.VERCEL_OIDC_TOKEN?.trim();
}
type Options = {
  task: string; maxTokens?: number; timeoutMs?: number; json?: boolean;
  validate?: (raw: string) => boolean; probe?: Model; onBackup?: () => void;
};

export async function complete(system: string, input: string, opts: Options) {
  const gateway = await gatewayKey();
  const chain = opts.probe ? [opts.probe] : models().filter(m => m.direct || gateway);
  if (!chain.length) console.warn("research.ai_unconfigured", { task: opts.task });
  const end = Date.now() + (opts.timeoutMs ?? 24000);
  for (const [i, model] of chain.entries()) {
    const key = model.direct ? process.env.OPENAI_API_KEY?.trim() : gateway;
    if (!key) continue;
    const remaining = end - Date.now();
    if (remaining <= 0) break;
    // Reserve a useful time slice for every fallback, including the emergency key.
    const timeoutMs = Math.min(8000, Math.ceil(remaining / (chain.length - i)));
    try {
      const output = await providerRequest({ provider: model.provider, task: opts.task, timeoutMs, probe: !!opts.probe },
        model.direct ? "https://api.openai.com/v1/chat/completions" : "https://ai-gateway.vercel.sh/v1/chat/completions", {
          method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
          body: JSON.stringify({ model: model.model, max_completion_tokens: opts.maxTokens ?? 2800,
            ...(opts.json !== false && { response_format: { type: "json_object" } }),
            messages: [{ role: "system", content: system }, { role: "user", content: input }] }),
        }, value => {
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
    } catch { /* The runner records each failure. Continue with the next model. */ }
  }
  throw new ProviderError("AI models unavailable", 503);
}

export function generateBrief(system: string, input: string, onBackup?: () => void) {
  return complete(system, input, { task: "brief", onBackup, validate: raw => {
    const brief = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return Number.isFinite(brief.score) && typeof brief.scoreReasoning === "string" &&
      brief.scoreReasoning.trim().length > 0 && Array.isArray(brief.questionsToAsk);
  } });
}
