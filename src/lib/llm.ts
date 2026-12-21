/* ------------------------------------------------------------------ */
/* Provider layer: LLM chat, web search, page reading.                 */
/* Works on any host (Vercel, local) — no sandbox SDK needed.          */
/*                                                                     */
/* LLM (first key found wins, or force with LLM_PROVIDER):             */
/*   ANTHROPIC_API_KEY  -> Claude  (model: LLM_MODEL, default below)   */
/*   DEEPSEEK_API_KEY   -> DeepSeek (OpenAI-compatible)                */
/*   OPENAI_API_KEY     -> OpenAI-compatible (LLM_BASE_URL to override)  */
/* ------------------------------------------------------------------ */

import { lookup } from "node:dns/promises";
import net from "node:net";
import { hasWebSearch } from "@/lib/research/settings";
import { isLinkedInHost } from "@/lib/research/urls";

type Provider = "gemini" | "groq" | "anthropic" | "deepseek" | "openai";

// Warm serverless instances should not repeatedly wait on a failing provider.
const unavailableUntil = new Map<string, number>();
function coolingDown(provider: string) {
  return (unavailableUntil.get(provider) ?? 0) > Date.now();
}
function recordFailure(provider: string, error: unknown) {
  const status = error instanceof UpstreamError ? error.status : 0;
  const delay = status === 402 || status === 401 || status === 403 ? 300_000
    : status === 429 || status === 503 ? 30_000 : 10_000;
  unavailableUntil.set(provider, Date.now() + delay);
}

function availableProviders(): Provider[] {
  const forced = (process.env.LLM_PROVIDER || "").toLowerCase();
  const preferred: Provider[] = ["gemini", "groq", "anthropic", "deepseek", "openai"];
  const configured: Provider[] = preferred.filter((p) => {
    if (p === "gemini") return Boolean(process.env.GEMINI_API_KEY);
    if (p === "groq") return Boolean(process.env.GROQ_API_KEY);
    if (p === "anthropic") return Boolean(process.env.ANTHROPIC_API_KEY);
    if (p === "deepseek") return Boolean(process.env.DEEPSEEK_API_KEY);
    return Boolean(process.env.OPENAI_API_KEY);
  });
  if (forced && configured.includes(forced as Provider)) {
    return [forced as Provider, ...configured.filter((p) => p !== forced)];
  }
  return configured;
}

function pickProvider(): Provider | null {
  return availableProviders()[0] ?? null;
}

export function aiConfigured(): { llm: boolean; search: boolean; provider: Provider | null; providers: Provider[] } {
  const providers = availableProviders();
  return { llm: providers.length > 0, search: hasWebSearch(), provider: providers[0] ?? null, providers };
}

export class UpstreamError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
}

async function completeWithProvider(
  provider: Provider,
  system: string,
  user: string,
  maxTokens: number,
  temperature: number,
  timeout: number
): Promise<string> {
  if (provider === "anthropic") {
    const res = await fetchWithTimeout("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY as string,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || process.env.LLM_MODEL || "claude-sonnet-4-6",
        max_tokens: maxTokens,
        temperature,
        system,
        messages: [{ role: "user", content: user }],
      }),
    }, timeout);
    if (!res.ok) throw new UpstreamError(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status);
    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    return (data.content || []).filter((b) => b.type === "text").map((b) => b.text || "").join("");
  }

  let base = "";
  let key = "";
  let defaultModel = "";
  if (provider === "gemini") {
    base = "https://generativelanguage.googleapis.com/v1beta/openai";
    key = process.env.GEMINI_API_KEY as string;
    defaultModel = "gemini-3.8-flash";
  } else if (provider === "groq") {
    base = "https://api.groq.com/openai/v1";
    key = process.env.GROQ_API_KEY as string;
    defaultModel = "openai/gpt-oss-120b";
  } else if (provider === "deepseek") {
    base = "https://api.deepseek.com";
    key = process.env.DEEPSEEK_API_KEY as string;
    defaultModel = "deepseek-chat";
  } else {
    base = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
    key = process.env.OPENAI_API_KEY as string;
    defaultModel = "gpt-4o-mini";
  }

  const model = provider === "gemini"
    ? (process.env.GEMINI_MODEL || defaultModel)
    : provider === "groq"
      ? (process.env.GROQ_MODEL || defaultModel)
      : (process.env.LLM_MODEL || defaultModel);
  const res = await fetchWithTimeout(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      temperature,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  }, timeout);
  if (!res.ok) throw new UpstreamError(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content ?? "";
}

/** Try configured providers in priority order; a quota or provider outage falls through to the next key. */
export async function llmComplete(system: string, user: string, opts: { maxTokens?: number; temperature?: number; timeoutMs?: number; validate?: (raw: string) => boolean } = {}): Promise<string> {
  const providers = availableProviders();
  if (!providers.length) {
    throw new UpstreamError("No AI provider configured. Set GEMINI_API_KEY or GROQ_API_KEY (or an existing supported provider key).", 500);
  }
  const maxTokens = opts.maxTokens ?? 3000;
  const temperature = opts.temperature ?? 0.4;
  const deadline = Date.now() + (opts.timeoutMs ?? 12_000);
  let lastError: unknown;
  for (const provider of providers) {
    if (coolingDown(provider)) continue;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const timeout = Math.min(remaining, 10_000);
    try {
      const result = await completeWithProvider(provider, system, user, maxTokens, temperature, timeout);
      if (result.trim() && (!opts.validate || opts.validate(result))) { unavailableUntil.delete(provider); return result; }
      throw new UpstreamError(`${provider} returned an empty response.`, 502);
    } catch (err) {
      lastError = err;
      recordFailure(provider, err);
      console.warn("AI provider failed", { provider, status: err instanceof UpstreamError ? err.status : undefined, error: err instanceof Error ? err.name : "UnknownError" });
    }
  }
  if (lastError instanceof UpstreamError) throw lastError;
  throw new UpstreamError("All configured AI providers failed. Check provider keys, quotas and network access.", 502);
}

async function gatewayCompletion(system: string, user: string, requestHeaders: Headers, timeoutMs: number, maxTokens: number): Promise<string> {
  const token = process.env.AI_GATEWAY_API_KEY || requestHeaders.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new UpstreamError("AI Gateway authentication is unavailable.", 503);
  if (coolingDown("gateway")) throw new UpstreamError("AI Gateway is temporarily unavailable.", 503);
  try {
    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: "openai/gpt-4.1-mini",
      max_completion_tokens: maxTokens,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!response.ok) throw new UpstreamError(`AI Gateway returned HTTP ${response.status}.`, response.status);
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string }; finish_reason?: string }> };
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  if (!content?.trim() || choice?.finish_reason === "length") {
    throw new UpstreamError("AI Gateway returned an incomplete research brief.", 502);
  }
    unavailableUntil.delete("gateway");
    return content;
  } catch (error) {
    recordFailure("gateway", error);
    throw error;
  }
}

/* ---------------- Page reader (SSRF-safe) ---------------- */

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  const v = ip.toLowerCase();
  return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v === "::";
}

/**
 * Fetch a public web page's HTML. URLs come from search results and model output,
 * so we refuse anything that resolves to a private/internal address.
 */
export async function readPageHtml(url: string, timeoutMs = 8000): Promise<string | null> {
  try {
    let current = new URL(url);
    // Follow redirects manually so every hop is checked against private ranges.
    for (let hop = 0; hop < 4; hop++) {
      if (isLinkedInHost(current.hostname)) return null;
      if (current.protocol !== "http:" && current.protocol !== "https:") return null;
      if (current.port && !["80", "443"].includes(current.port)) return null;
      const addrs = await lookup(current.hostname, { all: true });
      if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) return null;
      const res = await fetchWithTimeout(
        current.toString(),
        { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; MeridianBot/1.0)", accept: "text/html,*/*;q=0.5" } },
        timeoutMs
      );
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return null;
        current = new URL(loc, current);
        continue;
      }
      if (!res.ok) return null;
      const type = res.headers.get("content-type") || "";
      if (!/text\/html|text\/plain|xhtml/i.test(type)) return null;
      const text = await res.text();
      return text.slice(0, 600_000);
    }
    return null;
  } catch {
    return null;
  }
}

/** One deadline across the gateway and configured direct providers, including JSON validation. */
export async function completeResearchWithGateway(
  system: string, user: string, headers: Headers, timeoutMs = 18_000, maxTokens = 2400,
  validate: (raw: string) => boolean = raw => {
    const value = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return value && typeof value === "object" && Object.keys(value).length > 0;
  },
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  const direct = availableProviders().some(p => !coolingDown(p));
  const valid = (raw: string) => { try { return Boolean(validate(raw)); } catch { return false; } };
  try {
    const result = await gatewayCompletion(system, user, headers,
      direct ? Math.min(6000, Math.ceil(timeoutMs / 3)) : timeoutMs, maxTokens);
    if (valid(result)) return result;
    throw new UpstreamError("Invalid gateway response.", 502);
  } catch (error) {
    const remaining = deadline - Date.now();
    if (!direct || remaining <= 0) throw error;
    return llmComplete(system, user, { maxTokens, temperature: 0.2, timeoutMs: remaining, validate: valid });
  }
}

export function completeBrief(system: string, prompt: string, headers: Headers) {
  return completeResearchWithGateway(system, prompt, headers, 22_000, 2800, raw => {
    const brief = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return Number.isFinite(brief.score) && typeof brief.scoreReasoning === "string" &&
      brief.scoreReasoning.trim().length > 0 && Array.isArray(brief.questionsToAsk);
  });
}
