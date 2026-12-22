import { NextRequest, NextResponse } from "next/server";

/* ------------------------------------------------------------------ */
/* Sliding-window rate limiter (in-memory, per server instance)        */
/* ------------------------------------------------------------------ */

interface Bucket {
  hits: number[];
  blockedUntil: number;
  /** Timestamp after which the bucket holds no useful state. */
  expiresAt: number;
  /** Last time the bucket was used; decides which entries are evicted first. */
  lastSeen: number;
}

/** Hard cap on stored buckets so attacker-controlled keys cannot grow memory without bound. */
const MAX_BUCKETS = 10_000;
const store = new Map<string, Bucket>();
let lastSweep = Date.now();

/** Long keys (e.g. raw emails) are hashed so stored keys stay bounded. */
function bucketKey(key: string): string {
  if (key.length <= 160) return key;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return `h:${h1.toString(16)}${h2.toString(16)}:${key.length}`;
}

function sweep(now: number, force = false) {
  if (!force && now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of store) {
    if (bucket.expiresAt <= now) store.delete(key);
  }
}

/** Insert or refresh a bucket so Map order tracks recency of use. */
function remember(key: string, bucket: Bucket) {
  store.delete(key);
  store.set(key, bucket);
}

function trimStore(now: number) {
  if (store.size < MAX_BUCKETS) return;
  sweep(now, true);
  if (store.size < MAX_BUCKETS) return;
  // Still full: drop the least recently used entries that are not actively
  // blocking anyone, so a flood of fresh keys cannot evict the blocks that are
  // holding back a real abuser. Only if every bucket is blocking do we fall
  // back to evicting the oldest block.
  let excess = store.size - MAX_BUCKETS + 1;
  const byPriority = [...store.entries()].sort((a, b) =>
    Number(a[1].blockedUntil > now) - Number(b[1].blockedUntil > now) || a[1].lastSeen - b[1].lastSeen
  );
  for (const [key] of byPriority) {
    if (excess-- <= 0) break;
    store.delete(key);
  }
}

export interface RateLimitOptions {
  /** Number of requests allowed inside the window. */
  max: number;
  /** Window length in ms. */
  windowMs: number;
  /** Optional penalty lock in ms once the limit is exceeded. Defaults to windowMs. */
  blockMs?: number;
}

export interface RateLimitResult {
  ok: boolean;
  retryAfter: number; // seconds
  remaining: number;
}

export function rateLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const normalized = bucketKey(key);
  const bucket = store.get(normalized) || { hits: [], blockedUntil: 0, expiresAt: 0, lastSeen: now };
  bucket.lastSeen = now;

  if (bucket.blockedUntil > now) {
    remember(normalized, bucket);
    return { ok: false, retryAfter: Math.ceil((bucket.blockedUntil - now) / 1000), remaining: 0 };
  }

  bucket.hits = bucket.hits.filter((t) => now - t < opts.windowMs);
  if (bucket.hits.length >= opts.max) {
    const blockMs = opts.blockMs ?? opts.windowMs;
    bucket.blockedUntil = now + blockMs;
    bucket.expiresAt = Math.max(bucket.expiresAt, bucket.blockedUntil, now + opts.windowMs);
    trimStore(now);
    remember(normalized, bucket);
    return { ok: false, retryAfter: Math.ceil(blockMs / 1000), remaining: 0 };
  }

  bucket.hits.push(now);
  bucket.expiresAt = Math.max(bucket.blockedUntil, now + opts.windowMs);
  trimStore(now);
  remember(normalized, bucket);
  return { ok: true, retryAfter: 0, remaining: opts.max - bucket.hits.length };
}

/** Read-only check — reports whether the key is currently blocked without recording a hit. */
export function rateLimitCheck(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const bucket = store.get(bucketKey(key));
  if (bucket && bucket.blockedUntil > now) {
    return { ok: false, retryAfter: Math.ceil((bucket.blockedUntil - now) / 1000), remaining: 0 };
  }
  const hits = bucket ? bucket.hits.filter((t) => now - t < opts.windowMs).length : 0;
  return { ok: hits < opts.max, retryAfter: 0, remaining: Math.max(opts.max - hits, 0) };
}

/** Forgive a key's recorded hits (e.g. after a successful login). */
export function clearRateLimit(key: string): void {
  store.delete(bucketKey(key));
}

/* ------------------------------------------------------------------ */
/* Request helpers                                                     */
/* ------------------------------------------------------------------ */

const IPV4 = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const IPV6 = /^[0-9a-f:.]+$/i;

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    ip = end > 0 ? ip.slice(1, end) : "";
  } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }
  if (!ip || ip.length > 45) return null;
  if (IPV4.test(ip) || (ip.includes(":") && IPV6.test(ip))) return ip;
  return null;
}

/**
 * Client address for rate limiting and audit logs.
 *
 * The left-most x-forwarded-for entry is whatever the client sent, so it is
 * trivially spoofable. Prefer the platform-set x-real-ip, then walk
 * x-forwarded-for from the right: each trusted proxy appends the address it
 * actually received the connection from.
 */
export function clientIp(req: NextRequest): string {
  const real = normalizeIp(req.headers.get("x-real-ip"));
  if (real) return real;
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",");
    for (let i = parts.length - 1; i >= 0; i--) {
      const ip = normalizeIp(parts[i]);
      if (ip) return ip;
    }
  }
  return "unknown";
}

/** Hosts a same-origin request may present, accounting for proxies/gateways. */
function acceptableHosts(req: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const host = req.headers.get("host");
  if (host) hosts.add(host.trim().toLowerCase());
  // Reverse proxies commonly rewrite Host; x-forwarded-host carries the original.
  const fwdHost = req.headers.get("x-forwarded-host");
  if (fwdHost) {
    for (const h of fwdHost.split(",")) {
      const t = h.trim().toLowerCase();
      if (t) hosts.add(t);
    }
  }
  // Extra origins allowed for deployments behind unusual gateways.
  for (const o of (process.env.TRUSTED_ORIGINS || "").split(",")) {
    const t = o.trim().toLowerCase();
    if (!t) continue;
    try {
      hosts.add(new URL(t).host);
    } catch {
      hosts.add(t);
    }
  }
  return hosts;
}

/**
 * CSRF defense-in-depth: for state-changing requests that carry an Origin
 * header (browsers always send one on cross-site fetches), the origin host
 * must match the request host (or a forwarded/trusted host). Non-browser
 * clients without Origin are allowed.
 */
export function sameOrigin(req: NextRequest): NextResponse | null {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return null;
  const origin = req.headers.get("origin");
  if (!origin) return null;
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return NextResponse.json({ error: "Malformed origin header." }, { status: 403 });
  }

  if (acceptableHosts(req).has(originHost)) return null;

  const diag = `origin=${origin} host=${req.headers.get("host") ?? "-"} x-forwarded-host=${req.headers.get("x-forwarded-host") ?? "-"}`;
  // Sandbox/preview gateways may rewrite Host in ways we cannot predict —
  // ALLOW_ORIGIN_MISMATCH=1 downgrades this check to a logged warning there.
  // In non-production builds we allow mismatch by default (sameSite cookies
  // already protect mutations); production stays strict unless explicitly opened.
  const allowMismatch =
    process.env.ALLOW_ORIGIN_MISMATCH === "1" ||
    (process.env.NODE_ENV !== "production" && process.env.ALLOW_ORIGIN_MISMATCH !== "0");
  if (allowMismatch) {
    console.warn(`[csrf] origin/host mismatch allowed (sandbox mode): ${diag}`);
    return null;
  }
  console.warn(`[csrf] blocked cross-origin request: ${diag}`);
  return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
}

export interface GuardOptions extends RateLimitOptions {
  /** Logical endpoint name — part of the limiter key. */
  name: string;
  /** Rate-limit key suffix: "ip" (default), "user", or "ip-user" (requires userId). */
  scope?: "ip" | "user" | "ip-user";
  userId?: string;
}

/**
 * Combined guard for every mutating/sensitive endpoint:
 * 1. CSRF origin check
 * 2. Sliding-window rate limit
 * Returns a NextResponse to reject with, or null when the request may proceed.
 */
export function guard(req: NextRequest, opts: GuardOptions): NextResponse | null {
  const csrf = sameOrigin(req);
  if (csrf) return csrf;

  const ip = clientIp(req);
  let key = `rl:${opts.name}`;
  if (opts.scope === "user" && opts.userId) key += `:u:${opts.userId}`;
  else if (opts.scope === "ip-user" && opts.userId) key += `:u:${opts.userId}:ip:${ip}`;
  else key += `:ip:${ip}`;

  const result = rateLimit(key, { max: opts.max, windowMs: opts.windowMs, blockMs: opts.blockMs });
  if (!result.ok) {
    const res = NextResponse.json(
      { error: `Too many requests. Try again in ${result.retryAfter > 90 ? `${Math.ceil(result.retryAfter / 60)} minutes` : `${result.retryAfter} seconds`}.` },
      { status: 429 }
    );
    res.headers.set("Retry-After", String(result.retryAfter));
    return res;
  }
  return null;
}
