/* ------------------------------------------------------------------ */
/* Provider layer: LLM chat, web search, page reading.                 */
/* Works on any host (Vercel, local) — no sandbox SDK needed.          */
/*                                                                     */
/* LLM (first key found wins, or force with LLM_PROVIDER):             */
/*   ANTHROPIC_API_KEY  -> Claude  (model: LLM_MODEL, default below)   */
/*   DEEPSEEK_API_KEY   -> DeepSeek (OpenAI-compatible)                */
/*   OPENAI_API_KEY     -> OpenAI-compatible (LLM_BASE_URL to override)  */
/* Search: TAVILY_API_KEY                                              */
/* ------------------------------------------------------------------ */

import { lookup } from "node:dns/promises";
import net from "node:net";

type Provider = "gemini" | "groq" | "anthropic" | "deepseek" | "openai";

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
  return { llm: providers.length > 0, search: Boolean(process.env.TAVILY_API_KEY), provider: providers[0] ?? null, providers };
}

export class UpstreamError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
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
export async function llmComplete(system: string, user: string, opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}): Promise<string> {
  const providers = availableProviders();
  if (!providers.length) {
    throw new UpstreamError("No AI provider configured. Set GEMINI_API_KEY or GROQ_API_KEY (or an existing supported provider key).", 500);
  }
  const maxTokens = opts.maxTokens ?? 3000;
  const temperature = opts.temperature ?? 0.4;
  const deadline = opts.timeoutMs === undefined ? undefined : Date.now() + opts.timeoutMs;
  let lastError: unknown;
  for (const provider of providers) {
    const remaining = deadline === undefined ? 45_000 : deadline - Date.now();
    if (remaining <= 0) break;
    const timeout = Math.min(remaining, deadline === undefined ? 45_000 : 8_000);
    try {
      const result = await completeWithProvider(provider, system, user, maxTokens, temperature, timeout);
      if (result.trim()) return result;
      throw new UpstreamError(`${provider} returned an empty response.`, 502);
    } catch (err) {
      lastError = err;
      console.warn("AI provider failed", { provider, status: err instanceof UpstreamError ? err.status : undefined, error: err instanceof Error ? err.name : "UnknownError" });
    }
  }
  if (lastError instanceof UpstreamError) throw lastError;
  throw new UpstreamError("All configured AI providers failed. Check provider keys, quotas and network access.", 502);
}

export function researchGatewayToken(requestHeaders: Headers) {
  return process.env.AI_GATEWAY_API_KEY || requestHeaders.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
}

/** Generate the signed-in research brief through AI Gateway. */
export async function completeResearchWithGateway(system: string, user: string, requestHeaders: Headers, timeoutMs = 25_000): Promise<string> {
  const token = researchGatewayToken(requestHeaders);
  if (!token) throw new UpstreamError("AI Gateway authentication is unavailable.", 503);

  const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: "openai/gpt-4.1-mini",
      max_completion_tokens: 4000,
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
  return content;
}

/* ---------------- Web search (Tavily) ---------------- */

export interface RawSearchHit {
  url: string;
  name: string;
  snippet: string;
  host_name: string;
  date: string;
}

export async function tavilySearch(query: string, num = 8, recencyDays?: number | null, timeoutMs = 20_000, options?: { includeDomains?: string[]; excludeDomains?: string[]; topic?: "news" }): Promise<RawSearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new UpstreamError("TAVILY_API_KEY is not set.", 500);
  const body: Record<string, unknown> = {
    query,
    max_results: Math.min(Math.max(num, 1), 10),
    search_depth: "basic",
    include_answer: false,
    ...(options?.includeDomains && { include_domains: options.includeDomains }),
    ...(options?.excludeDomains && { exclude_domains: options.excludeDomains }),
    ...(options?.topic && { topic: options.topic }),
  };
  if (recencyDays) {
    body.time_range = recencyDays <= 7 ? "week" : recencyDays <= 31 ? "month" : "year";
  }
  const res = await fetchWithTimeout(
    "https://api.tavily.com/search",
    { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(body) },
    timeoutMs
  );
  if (!res.ok) throw new UpstreamError(`tavily ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status);
  const data = (await res.json()) as { results?: Array<{ url: string; title?: string; content?: string; published_date?: string }> };
  return (data.results || []).map((r) => {
    let host = "";
    try {
      host = new URL(r.url).hostname.replace(/^www\./, "");
    } catch {
      /* ignore */
    }
    return { url: r.url, name: r.title || "", snippet: r.content || "", host_name: host, date: r.published_date || "" };
  });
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
