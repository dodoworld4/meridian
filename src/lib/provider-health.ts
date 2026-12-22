import "server-only";
import { complete, gatewayCredential, models } from "./ai/index";
import { decryptSecret } from "./crypto";
import { db } from "./db";
import { alertOwner, dailyLimit, providerRequest, saveBalance, today, type Balance } from "./reliability";
import { adapters } from "./search/index";
import { researchSettings } from "./research/settings";
import { providers } from "./research/types";

const ownerEmails = () => (process.env.OWNER_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
const searchKeys = {
  exa: "EXA_API_KEY", brave: "BRAVE_API_KEY", firecrawl: "FIRECRAWL_API_KEY", tavily: "TAVILY_API_KEY",
};
const ownerKeys = async () => db.user.findMany({
  where: { email: { in: ownerEmails(), mode: "insensitive" }, blockedAt: null },
  select: { id: true, apolloKey: true, lushaKey: true },
});

export async function healthRows() {
  const [health, usage, owners, gateway] = await Promise.all([
    db.providerHealth.findMany(), db.providerUsage.findMany({ where: { day: today() } }), ownerKeys(), gatewayCredential(),
  ]);
  const config = [
    ...providers.map(name => ({ name, key: !process.env[searchKeys[name]]?.trim() ? "Missing" :
      researchSettings.providers[name].enabled ? "Present" : "Disabled" })),
    { name: "reader", key: "Public" },
    { name: "gateway", key: process.env.AI_GATEWAY_API_KEY?.trim() ? "Present" : gateway?.oidc ? "OIDC" : "Missing" },
    ...models().filter(m => !m.direct).map(m => ({ name: m.provider, key: gateway ? "Gateway" : "Missing" })),
    { name: "openai", key: process.env.OPENAI_API_KEY?.trim() ? "Present" : "Optional" },
    { name: "pdl", key: process.env.PDL_API_KEY?.trim() ? "Present" : "Optional" },
    { name: "apollo", key: owners.some(u => u.apolloKey) ? "Owner connected" : "User-managed" },
    { name: "lusha", key: owners.some(u => u.lushaKey) ? "Owner connected" : "User-managed" },
  ];
  return config.map(({ name, key }) => {
    const states = health.filter(r => r.provider === name);
    const lastSuccess = Math.max(0, ...states.map(r => r.lastSuccess?.getTime() ?? 0));
    const latest = states.sort((a,b) => (b.lastFailure?.getTime() || 0) - (a.lastFailure?.getTime() || 0))[0];
    const balance = states.find(r => r.remaining != null);
    const counts = usage.filter(r => r.provider === name);
    const calls = counts.reduce((n, r) => n + r.calls, 0);
    const errors = counts.reduce((n, r) => n + r.failures, 0);
    const limit = dailyLimit(name);
    return { name, key, lastSuccess: lastSuccess ? new Date(lastSuccess).toISOString() : null,
      lastError: latest?.lastError, lastFailure: latest?.lastFailure?.toISOString(),
      remaining: balance ? balance.remaining + " " + balance.unit : null, balanceAt: balance?.balanceAt?.toISOString(),
      limit, calls, errors, blocked: states.some(r => r.blockedUntil && r.blockedUntil > new Date()) };
  });
}

type Check = { name: string; run: () => Promise<unknown> };
function creditChecks() {
  const checks: Check[] = [];
  const add = (name: string, key: string | undefined, url: string, read: (data: Record<string, unknown>) => Balance, exa = false) => {
    if (!key?.trim()) return;
    checks.push({ name: name + " balance", run: async () => {
      const balance = await providerRequest({ provider: name + "-balance", task: "credits", probe: true }, url,
        { headers: exa ? { "x-api-key": key } : { authorization: "Bearer " + key } }, data => {
          const result = read(data as Record<string, unknown>);
          if (!Number.isFinite(result.remaining)) throw new Error("No balance");
          return result;
        });
      await saveBalance(name, balance);
    } });
  };
  add("gateway", process.env.AI_GATEWAY_API_KEY, "https://ai-gateway.vercel.sh/v1/credits",
    d => ({ remaining: Number(d.balance), unit: "USD" }));
  add("exa", process.env.EXA_SERVICE_KEY, "https://admin-api.exa.ai/team-management/credits",
    d => ({ remaining: Number(d.credits_usd), unit: "USD" }), true);
  add("firecrawl", process.env.FIRECRAWL_API_KEY, "https://api.firecrawl.dev/v2/team/credit-usage", d => {
    const data = d.data as {remainingCredits: number; planCredits: number};
    return { remaining: data.remainingCredits, allowance: data.planCredits, unit: "credits" };
  });
  add("tavily", process.env.TAVILY_API_KEY, "https://api.tavily.com/usage", d => {
    const account = d.account as { plan_usage: number; plan_limit: number };
    const key = d.key as { usage: number; limit: number };
    const limited = key?.limit > 0 && key.limit - key.usage <= account.plan_limit - account.plan_usage;
    return { remaining: limited ? key.limit - key.usage : account.plan_limit - account.plan_usage,
      allowance: limited ? key.limit : account.plan_limit, unit: "credits" };
  });
  return checks;
}

export async function checkProviders() {
  const checks: Check[] = providers.filter(p => researchSettings.providers[p].enabled).map(name => ({
    name, run: async () => {
      const result = await adapters[name]({ website: "https://example.com" }, {
        query: "IANA example domains", pageOnly: true, task: "health", probe: true,
      });
      if (result.error || !result.items.length) throw new Error(result.error || "Empty probe");
    },
  }));
  checks.push({ name: "reader", run: () => providerRequest({ provider: "reader", task: "health", probe: true },
    "https://r.jina.ai/https://example.com", { headers: { accept: "application/json" } }, value => {
      if (!(value as {data?: {content?: string}})?.data?.content) throw new Error("Empty reader response");
    }) });
  for (const model of models()) checks.push({ name: model.provider, run: () =>
    complete("Return only JSON.", 'Return {"ok":true}', { task: "health", maxTokens: 48, probe: model, validate: r => JSON.parse(r).ok === true }) });
  if (!providers.some(p => p !== "firecrawl" && researchSettings.providers[p].enabled))
    checks.push({ name: "web search keys missing", run: async () => { throw new Error(); } });
  if (process.env.PDL_API_KEY) checks.push({ name: "pdl", run: () =>
    providerRequest({ provider: "pdl", task: "health", probe: true, notFound: [404] },
      "https://api.peopledatalabs.com/v5/person/enrich?email=meridian-health-check%40example.com",
      { headers: { "X-Api-Key": process.env.PDL_API_KEY! } }, () => true) });
  // Test only owner-connected integrations. Never spend customers' credentials on a global cron.
  for (const owner of await ownerKeys()) {
    const apollo = decryptSecret(owner.apolloKey), lusha = decryptSecret(owner.lushaKey);
    if (apollo) checks.push({ name: "apollo", run: () =>
      providerRequest({ provider: "apollo", scope: owner.id, task: "health", probe: true },
        "https://api.apollo.io/api/v1/auth/health", { headers: { "X-Api-Key": apollo } }, value => {
          if (!(value as { is_logged_in: boolean }).is_logged_in) throw new Error("Not authenticated");
        }) });
    if (lusha) checks.push({ name: "lusha", run: () =>
      providerRequest({ provider: "lusha", scope: owner.id, task: "health", probe: true },
        "https://api.lusha.com/v3/contacts/search", { method: "POST", headers: { api_key: lusha, "content-type": "application/json" },
          body: JSON.stringify({ contacts: [{ email: "meridian-health-check@example.com" }] }) }, () => true) });
  }
  checks.push(...creditChecks());
  const results = await Promise.allSettled(checks.map(c => c.run()));
  const failed = checks.filter((_,i) => results[i].status === "rejected").map(c => c.name);
  const notified = failed.length ? await alertOwner("health-" + failed.join(","), "Daily checks failed for " + failed.join(", ") + ".") : null;
  return { checked: checks.length, failed, notified };
}
