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

type Provider = "anthropic" | "deepseek" | "openai";

function pickProvider(): Provider | null {
  const forced = (process.env.LLM_PROVIDER || "").toLowerCase();
  if (forced === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (forced === "deepseek" && process.env.DEEPSEEK_API_KEY) return "deepseek";
  if (forced === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.DEEPSEEK_API_KEY) return "deepseek";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

export function aiConfigured(): { llm: boolean; search: boolean; provider: Provider | null } {
  const provider = pickProvider();
  return { llm: provider !== null, search: Boolean(process.env.TAVILY_API_KEY), provider };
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

/** One system+user completion. Returns the text. Throws UpstreamError on HTTP failure. */
export async function llmComplete(system: string, user: string, opts: { maxTokens?: number; temperature?: number } = {}): Promise<string> {
  const provider = pickProvider();
  if (!provider) throw new UpstreamError("No LLM key configured. Set ANTHROPIC_API_KEY, DEEPSEEK_API_KEY or OPENAI_API_KEY.", 500);
  const maxTokens = opts.maxTokens ?? 3000;
  const temperature = opts.temperature ?? 0.4;
  const timeout = 45_000;

  if (provider === "anthropic") {
    const res = await fetchWithTimeout(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY as string,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.LLM_MODEL || "claude-sonnet-4-6",
          max_tokens: maxTokens,
          temperature,
          system,
          messages: [{ role: "user", content: user }],
        }),
      },
      timeout
    );
    if (!res.ok) throw new UpstreamError(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status);
    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    return (data.content || []).filter((b) => b.type === "text").map((b) => b.text || "").join("");
  }

  const base =
    provider === "deepseek"
      ? "https://api.deepseek.com"
      : process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  const key = provider === "deepseek" ? process.env.DEEPSEEK_API_KEY : process.env.OPENAI_API_KEY;
  const model = process.env.LLM_MODEL || (provider === "deepseek" ? "deepseek-chat" : "gpt-4o-mini");
  const res = await fetchWithTimeout(
    `${base.replace(/\/$/, "")}/chat/completions`,
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    },
    timeout
  );
  if (!res.ok) throw new UpstreamError(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content ?? "";
}

/* ---------------- Web search (Tavily) ---------------- */

export interface RawSearchHit {
  url: string;
  name: string;
  snippet: string;
  host_name: string;
  date: string;
}

export async function tavilySearch(query: string, num = 8, recencyDays?: number | null): Promise<RawSearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new UpstreamError("TAVILY_API_KEY is not set.", 500);
  const body: Record<string, unknown> = {
    query,
    max_results: Math.min(Math.max(num, 1), 10),
    search_depth: "basic",
    include_answer: false,
  };
  if (recencyDays) {
    body.time_range = recencyDays <= 7 ? "week" : recencyDays <= 31 ? "month" : "year";
  }
  const res = await fetchWithTimeout(
    "https://api.tavily.com/search",
    { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(body) },
    20_000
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
