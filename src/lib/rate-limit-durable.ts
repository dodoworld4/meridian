import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIp, rateLimit, sameOrigin } from "@/lib/rate-limit";

/*
 * Durable (cross-instance) rate limiting backed by Postgres.
 *
 * The in-memory limiter in rate-limit.ts is per serverless instance, so
 * parallel lambdas each get their own allowance. Authentication endpoints
 * (login, signup, password recovery) therefore also count against a shared
 * Postgres table via the atomic upsert below.
 */

export interface DurableLimitOptions {
  /** Number of requests allowed inside the window. */
  max: number;
  /** Window length in ms. Windows are aligned to absolute time. */
  windowMs: number;
}

export interface DurableLimitResult {
  ok: boolean;
  retryAfter: number; // seconds
  remaining: number;
}

/** Opaque, bounded identifier for values like emails that must not be stored raw. */
export function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function windowBounds(opts: DurableLimitOptions, now: number) {
  const start = Math.floor(now / opts.windowMs) * opts.windowMs;
  return { start: new Date(start), end: start + opts.windowMs };
}

/** Increment `key`'s counter for the current window and report whether the request is allowed. */
export async function hitDurable(key: string, opts: DurableLimitOptions): Promise<DurableLimitResult> {
  const now = Date.now();
  const { start, end } = windowBounds(opts, now);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitCounter" ("key", "count", "windowStart")
    VALUES (${key}, 1, ${start})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitCounter"."windowStart" = ${start} THEN "RateLimitCounter"."count" + 1
        ELSE 1
      END,
      "windowStart" = ${start}
    RETURNING "count"
  `;
  if (Math.random() < 0.01) {
    db.$executeRaw`DELETE FROM "RateLimitCounter" WHERE "windowStart" < ${new Date(now - 24 * 60 * 60 * 1000)}`.catch(() => {});
  }
  const count = Number(rows[0]?.count ?? 1);
  if (count <= opts.max) return { ok: true, retryAfter: 0, remaining: opts.max - count };
  return { ok: false, retryAfter: Math.max(Math.ceil((end - now) / 1000), 1), remaining: 0 };
}

/** Read the current counter without recording a hit. */
export async function peekDurable(key: string, opts: DurableLimitOptions): Promise<DurableLimitResult> {
  const now = Date.now();
  const { start, end } = windowBounds(opts, now);
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    SELECT "count", "windowStart" FROM "RateLimitCounter" WHERE "key" = ${key} LIMIT 1
  `;
  const row = rows[0];
  const active = row && new Date(row.windowStart).getTime() === start.getTime();
  const count = active ? Number(row.count) : 0;
  if (count < opts.max) return { ok: true, retryAfter: 0, remaining: opts.max - count };
  return { ok: false, retryAfter: Math.max(Math.ceil((end - now) / 1000), 1), remaining: 0 };
}

/** Reset a counter, e.g. after a successful login. */
export async function clearDurable(key: string): Promise<void> {
  await db.$executeRaw`DELETE FROM "RateLimitCounter" WHERE "key" = ${key}`;
}

function tooMany(retryAfter: number): NextResponse {
  const res = NextResponse.json(
    { error: `Too many requests. Try again in ${retryAfter > 90 ? `${Math.ceil(retryAfter / 60)} minutes` : `${retryAfter} seconds`}.` },
    { status: 429 }
  );
  res.headers.set("Retry-After", String(retryAfter));
  return res;
}

export interface DurableGuardOptions extends DurableLimitOptions {
  /** Logical endpoint name — part of the limiter key. */
  name: string;
  /** "ip" (default) keys on the client IP; "identifier" keys on `identifier`. */
  scope?: "ip" | "identifier";
  identifier?: string;
}

/**
 * Durable counterpart of `guard()`: CSRF origin check plus a Postgres-backed
 * counter shared by every serverless instance. If Postgres is unreachable the
 * in-memory limiter takes over so a database outage does not remove the limit.
 */
export async function durableGuard(req: NextRequest, opts: DurableGuardOptions): Promise<NextResponse | null> {
  const csrf = sameOrigin(req);
  if (csrf) return csrf;

  const subject =
    opts.scope === "identifier" && opts.identifier
      ? `id:${hashIdentifier(opts.identifier)}`
      : `ip:${clientIp(req)}`;
  const key = `d:${opts.name}:${subject}`;

  try {
    const durable = await hitDurable(key, opts);
    if (!durable.ok) return tooMany(durable.retryAfter);
  } catch (err) {
    console.error("[rate-limit] durable store unavailable; using in-memory limit", err);
    const memory = rateLimit(key, { max: opts.max, windowMs: opts.windowMs });
    if (!memory.ok) return tooMany(memory.retryAfter);
  }
  return null;
}
