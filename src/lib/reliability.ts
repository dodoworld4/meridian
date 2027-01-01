import "server-only";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "@/lib/db";

export const DAY = 86_400_000;
export const today = () => new Date().toISOString().slice(0, 10);
export const scopeId = (provider: string, scope?: string) => scope
  ? provider + ":" + createHash("sha256").update(scope).digest("hex") : provider;

export class ProviderError extends Error {
  constructor(message: string, readonly status = 0, readonly retryAfter = 0) { super(message); }
}
export class SkippedProvider extends ProviderError {}

export function dailyLimit(provider: string) {
  if (provider.startsWith("gateway:")) return null;
  const prefix = provider === "gateway" ? "AI_GATEWAY" : provider.toUpperCase();
  const limit = Number(process.env[prefix + "_DAILY_LIMIT"]);
  return Number.isSafeInteger(limit) && limit > 0 ? limit : null;
}

export async function alertOwner(event: string, message: string) {
  const to = process.env.OWNER_EMAILS?.split(",").map(s => s.trim()).filter(Boolean);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.PROVIDER_ALERT_FROM || process.env.PASSWORD_RESET_FROM;
  if (!key || !from || !to?.length) {
    console.warn("provider.alert_unconfigured", { event });
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(3500),
      headers: { "content-type": "application/json", authorization: "Bearer " + key,
        "idempotency-key": createHash("sha256").update(today() + event).digest("hex") },
      body: JSON.stringify({ from, to, subject: "Meridian provider alert", text: message + "\nSee /owner/health for details." }),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return true;
  } catch (error) {
    console.error("provider.alert_failed", { event, error: String(error).slice(0, 100) });
    return false;
  }
}

// Never store raw bodies, request URLs, keys, credentials, model inputs or prospect details.
function diagnostic(error: unknown) {
  if (error instanceof ProviderError) return error.message;
  if (error instanceof Error && /Timeout|Abort/.test(error.name)) return "Timed out";
  if (error instanceof Error && /SyntaxError|ZodError/.test(error.name)) return "Invalid response format";
  const cause = (error as { cause?: { code?: string } })?.cause?.code;
  return cause && /^[A-Z_0-9]+$/.test(cause) ? cause : "Provider request failed";
}
function retryAfter(value: string | null) {
  if (!value) return 0;
  return Math.max(0, Number.isFinite(Number(value)) ? Number(value) * 1000 : Date.parse(value) - Date.now() || 0);
}

export async function bounded<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    signal.addEventListener("abort", stop, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

type RequestOptions = {
  provider: string; task: string; scope?: string; timeoutMs?: number; signal?: AbortSignal;
  probe?: boolean; retry?: boolean; notFound?: number[]; costEstimateUsd?: number;
};
export type Balance = { remaining: number; allowance?: number; unit: string };
export async function saveBalance(provider: string, balance: Balance) {
  const { remaining, unit } = balance;
  const prefix = provider === "gateway" ? "AI_GATEWAY" : provider.toUpperCase();
  const configured = Number(process.env[prefix + "_CREDIT_ALLOWANCE"]);
  const allowance = balance.allowance ?? (Number.isFinite(configured) && configured > 0 ? configured : undefined);
  if (!Number.isFinite(remaining)) return;
  const previous = await db.providerHealth.findUnique({ where: { id: provider }, select: { remaining: true, allowance: true } });
  const before = previous?.remaining != null && previous.allowance === (allowance ?? null) ? previous.remaining : Infinity;
  const data = { remaining, allowance: allowance ?? null, unit, balanceAt: new Date() };
  await db.providerHealth.upsert({ where: { id: provider }, create: { id: provider, provider, ...data }, update: data });
  if (allowance && before > allowance * 0.8 && remaining <= allowance * 0.8 && remaining > allowance * 0.2)
    await alertOwner(provider + "-balance-used", provider + " has used at least 20% of its reported allowance.");
  if (before > (allowance ?? 0) * 0.2 && remaining <= (allowance ?? 0) * 0.2)
    await alertOwner(provider + "-balance", provider + " has at most 20% of its reported allowance remaining.");
}

// Brave may return a per-second limit, a monthly limit and a shared burst limit.
function reportedBalance(provider: string, headers: Headers): Balance | undefined {
  if (provider === "brave") {
    const allowance = Number(headers.get("x-ratelimit-limit")?.split(",")[1]);
    const remaining = Number(headers.get("x-ratelimit-remaining")?.split(",")[1]);
    if (allowance > 0 && Number.isFinite(remaining)) return { remaining, allowance, unit: "requests" };
  }
  if (provider === "pdl" && headers.has("x-call-credits-balance"))
    return { remaining: Number(headers.get("x-call-credits-balance")), unit: "credits" };
}

async function checkAvailability(id: string, provider: string) {
  const rows = await db.providerHealth.findMany({ where: { id: { in: provider.startsWith("gateway:") ? [id, "gateway"] : [id] } } });
  for (const row of rows) {
    if (row.blockedUntil && row.blockedUntil.getTime() > Date.now()) {
      const limited = row.lastStatus === 429 && /rate_limit_exceeded/i.test(row.lastError || "");
      throw new SkippedProvider("Circuit open", limited ? 429 : 0, row.blockedUntil.getTime() - Date.now());
    }
    if (row.balanceAt && Date.now() - row.balanceAt.getTime() < DAY && row.remaining !== null &&
        row.remaining <= (row.allowance ?? 0) * 0.05) throw new SkippedProvider("Low balance");
  }
}

// Reserve before calling so parallel workers cannot spend past a configured ceiling.
async function reserve(id: string, provider: string, day: string, probe?: boolean) {
  const limit = dailyLimit(provider);
  const max = limit && !probe ? Math.ceil(limit * 0.95) : 2147483647;
  const rows = await db.$queryRaw<{ calls: number }[]>`
    INSERT INTO "ProviderUsage" ("id","provider","day","calls") VALUES (${id},${provider},${day},1)
    ON CONFLICT ("id","day") DO UPDATE SET "calls" = "ProviderUsage"."calls" + 1
    WHERE "ProviderUsage"."calls" < ${max} RETURNING "calls"`;
  if (!rows.length) throw new SkippedProvider("Near daily limit");
  return rows[0].calls;
}

async function record(id: string, provider: string, day: string, status: number, error: string | null, calls: number, delayMs: number) {
  const now = new Date();
  const limit = dailyLimit(provider);
  const restricted = [401, 402, 403, 429, 432, 433].includes(status) || /quota|credit|insufficient/i.test(error || "");
  const state = await db.providerHealth.upsert({
    where: { id },
    create: { id, provider, ...(error ? { lastFailure: now, lastError: error, consecutive: 1, accessErrors: restricted ? 1 : 0 } : { lastSuccess: now }), lastStatus: status },
    update: error ? { lastFailure: now, lastError: error, lastStatus: status, consecutive: { increment: 1 },
      accessErrors: restricted ? { increment: 1 } : 0 } :
      { lastSuccess: now, lastStatus: status, consecutive: 0, accessErrors: 0, blockedUntil: null },
  });
  if (error) {
    await db.providerUsage.updateMany({ where: { id, day }, data: { failures: { increment: 1 } } });
    const throttled = provider.startsWith("gateway:") && status === 429 && /rate_limit_exceeded/i.test(error);
    if (provider !== "gateway" && (throttled || state.consecutive >= 3)) {
      const blockedUntil = new Date(Date.now() + Math.max(throttled ? 60_000 : 600_000, delayMs));
      await db.providerHealth.updateMany({
        where: { id, consecutive: { gte: throttled ? 1 : 3 }, OR: [{blockedUntil:null},{blockedUntil:{lt:blockedUntil}}] },
        data: { blockedUntil },
      });
    }
    if (state.accessErrors === 2) await alertOwner(provider + "-access", provider + " returned repeated authentication, credit or quota errors.");
  }
  if (limit && (calls === Math.ceil(limit * 0.2) || calls === Math.ceil(limit * 0.8)))
    await alertOwner(provider + "-usage-" + calls, provider + " used " + calls + " of " + limit + " daily requests.");
  return !!error && state.consecutive >= 3;
}

function telemetryFailure(error: unknown) {
  console.warn("provider.telemetry_unavailable", { error: error instanceof Error ? error.name : "Unknown" });
}

// An outage in accounting must not take down every source at once.
export async function providerRequest<T>(opts: RequestOptions, endpoint: string | URL, init: RequestInit,
  parse: (data: unknown, response: Response) => T): Promise<T> {
  const { provider, task } = opts;
  const id = scopeId(provider, opts.scope);
  const timeout = opts.timeoutMs ?? 8000;
  const deadline = Date.now() + timeout;
  const signal = AbortSignal.any([AbortSignal.timeout(timeout), ...(opts.signal ? [opts.signal] : [])]);
  const operation = opts.provider === "reader" ? "/read" : new URL(endpoint).pathname.replace(/\/webhook_result\/.*/, "/webhook_result");
  for (let attempt = 1; ; attempt++) {
    const started = performance.now();
    const day = today();
    let calls = 0, gatewayCalls = 0, status = 0;
    const finish = async (error: string | null, delayMs = 0) => {
      const [open] = await Promise.all([
        record(id, provider, day, status, error, calls, delayMs).catch(telemetryFailure),
        gatewayCalls && record("gateway", "gateway", day, status, error, gatewayCalls, delayMs).catch(telemetryFailure),
      ]);
      return open;
    };
    try {
      try {
        if (!opts.probe) await bounded(checkAvailability(id, provider), signal);
        if (provider.startsWith("gateway:"))
          gatewayCalls = await bounded(reserve("gateway", "gateway", day, opts.probe), signal);
        calls = await bounded(reserve(id, provider, day, opts.probe), signal);
      } catch (error) {
        if (error instanceof SkippedProvider || signal.aborted) throw error;
        telemetryFailure(error);
      }
      const response = await bounded(fetch(endpoint, { ...init, cache: "no-store", redirect: "error", signal }), signal);
      status = response.status;
      const empty = opts.notFound?.includes(status);
      if (!response.ok && !empty) {
        const data = await bounded(response.json().catch(() => null), signal);
        const code = data?.error?.code ?? data?.code ?? data?.error?.type;
        const safeCode = typeof code === "string" && /^[a-z_:-]{2,50}$/i.test(code) ? " " + code : "";
        throw new ProviderError("HTTP " + status + safeCode, status, retryAfter(response.headers.get("retry-after")));
      }
      const result = parse(await bounded(empty ? response.json().catch(() => null) : response.json(), signal), response);
      const latencyMs = Math.round(performance.now() - started);
      console.info("research.provider_request", JSON.stringify({ provider, task, operation, attempt, status,
        latencyMs, costEstimateUsd: opts.costEstimateUsd, errorCode: null, outcome: "ok" }));
      const balance = reportedBalance(provider, response.headers);
      await Promise.all([finish(null), balance && saveBalance(provider, balance).catch(telemetryFailure)]);
      return result;
    } catch (err) {
      const message = diagnostic(err);
      const skipped = err instanceof SkippedProvider;
      const details = JSON.stringify({ provider, task, operation, attempt, status, latencyMs: Math.round(performance.now() - started),
        costEstimateUsd: opts.costEstimateUsd, errorCode: status || (err instanceof Error ? err.name : "Error"), outcome: message, skipped });
      console.info("research.provider_request", details);
      if (skipped) throw err;
      const delayMs = err instanceof ProviderError ? err.retryAfter : 0;
      const open = await finish(message, delayMs);
      if (provider.startsWith("gateway:") && status === 429 && /rate_limit_exceeded/i.test(message))
        throw new ProviderError(message, status, Math.max(60_000, delayMs));
      const wait = Math.max(200 + Math.random() * 300, err instanceof ProviderError ? err.retryAfter : 0);
      if (attempt === 2 || opts.retry === false || open || signal.aborted || Date.now() + wait >= deadline ||
          !(status === 429 || status >= 500)) throw new ProviderError(message, status);
      await delay(wait, undefined, { signal });
    }
  }
}
