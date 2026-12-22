import { lookup } from "node:dns/promises";
import net from "node:net";
import { cachedPage } from "./page-cache";
import { isLinkedInHost, publicResearchUrl } from "@/lib/research/urls";

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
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
  const page = publicResearchUrl(url);
  if (!page) return null;
  const result = await cachedPage(page, "html", () => readFreshPage(url, timeoutMs), text => !!text);
  // Never present a stale email as currently verified.
  return result.older ? null : result.data;
}

async function readFreshPage(url: string, timeoutMs: number): Promise<string | null> {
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
