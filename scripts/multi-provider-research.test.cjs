const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const ts = require("typescript");

function harness(fetch, config = {}) {
  const modules = new Map();
  const cache = new Map();
  const searchCache = new Map();
  const slots = new Map();
  const logs = [];
  const env = { EXA_API_KEY: "example", BRAVE_API_KEY: "example", FIRECRAWL_API_KEY: "example", ...config };
  const db = {
    async $queryRaw(strings, provider, token, limit) {
      const active = slots.get(provider) || new Set();
      slots.set(provider, active);
      if (active.size >= limit) return [];
      active.add(token);
      return [{ slot: active.size }];
    },
    researchProviderSlot: { async deleteMany({ where }) { slots.get(where.provider).delete(where.token); } },
    prospectResearch: {
      async findUnique({ where }) { return cache.get(where.prospectId); },
      async upsert({ where, update }) { cache.set(where.prospectId, update); },
    },
    webSearchCache: {
      async findUnique({ where }) { return searchCache.get(where.key); },
      async upsert({ where, update }) { searchCache.set(where.key, update); },
      async deleteMany() {},
    },
  };

  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    function resolve(name) {
      if (name === "server-only" || name === "@/lib/llm") return {};
      if (name === "@/lib/db") return { db };
      if (name.startsWith("@/")) return load(path.join(__dirname, "../src", `${name.slice(2)}.ts`));
      if (name.startsWith(".")) return load(path.resolve(path.dirname(file), `${name}.ts`));
      return require(name);
    }
    const run = new Function("require", "module", "exports", "process", "fetch", "console", outputText);
    run(resolve, module, module.exports, { env }, fetch, { ...console, info: (_, json) => logs.push(JSON.parse(json)) });
    return module.exports;
  }

  return { load: name => load(path.join(__dirname, "../src/lib/research", `${name}.ts`)), cache, searchCache, logs };
}

const prospect = { id: "p1", name: "Taylor Lee", company: "Example Robotics", website: "example.com" };

test("batch retries a rate limit, keeps partial results, links claims to real evidence and reuses the 24-hour cache", async () => {
  let braveCalls = 0;
  const exaSearches = [];
  const fetch = async (input, init) => {
    const url = new URL(input);
    if (url.hostname === "api.exa.ai") {
      const body = JSON.parse(init.body);
      assert.deepEqual(Object.keys(body).sort(), ["contents", "excludeDomains", "objective", "query", "type"]);
      assert.deepEqual(body.contents, { highlights: true });
      assert.equal(body.type, "auto");
      assert.ok(body.objective);
      assert.ok(body.excludeDomains.includes("*.linkedin.com"));
      exaSearches.push(body);
      return Response.json({ results: [
        { title: "Example Robotics LinkedIn", url: "https://www.linkedin.com/company/example", highlights: ["Hiring"] },
        { title: "Example Robotics blog", url: "https://example.com/blog/?utm_medium=search#post", highlights: ["Example Robotics"] },
      ] });
    }
    if (url.hostname === "api.search.brave.com") {
      if (++braveCalls === 1) return new Response(null, { status: 429, headers: { "Retry-After": "0" } });
      return Response.json({ web: { results: [{
        title: "Example Robotics launches product", url: "https://news.example.org/example", description: "Example Robotics launched a robot.",
        page_age: new Date().toISOString(),
      }] } });
    }
    const requested = new URL(JSON.parse(init.body).url);
    assert.equal(requested.hostname, "example.com");
    if (requested.pathname === "/careers") return new Response(null, { status: 403 });
    return Response.json({ success: true, data: {
      markdown: "Example Robotics builds robots.",
      metadata: { url: requested.href, title: "Example Robotics" },
      links: ["https://www.linkedin.com/company/example/news", "https://example.com/blog"],
    } });
  };

  const { load, cache, logs } = harness(fetch);
  const { researchProspect } = load("index");
  let modelCalls = 0;
  const complete = async (_, prompt) => {
    modelCalls++;
    const evidence = JSON.parse(prompt.split("LIVE RESEARCH RESULTS:\n")[1]);
    assert.equal(evidence.filter(item => new URL(item.url).pathname.replace(/\/$/, "") === "/blog").length, 1);
    assert.ok(evidence.every(item => !item.url.includes("linkedin")));
    const id = evidence.find(item => item.url === "https://news.example.org/example").id;
    return JSON.stringify({
      score: 72,
      whyCallNow: `Example Robotics launched a robot. [${id}]`,
      triggerEvents: ["Invented funding round [S99]", `Product launch [${id}]`],
      questionsToAsk: [`How will you support the new launch? [${id}]`],
    });
  };
  const started = Date.now();
  const brief = await researchProspect(prospect, { batch: true, complete });
  assert.deepEqual(brief.researchProviders.map(({ source, status }) => [source, status]), [
    ["exa", "succeeded"], ["brave", "succeeded"], ["firecrawl", "partial"],
  ]);
  assert.deepEqual(brief.claimCitations.whyCallNow, [{
    claim: "Example Robotics launched a robot.", sourceUrls: ["https://news.example.org/example"],
  }]);
  assert.deepEqual(brief.claimCitations["triggerEvents.0"][0].sourceUrls, brief.claimCitations.whyCallNow[0].sourceUrls);
  assert.deepEqual(brief.claimCitations["questionsToAsk.0"][0].sourceUrls, brief.claimCitations.whyCallNow[0].sourceUrls);
  assert.equal(brief.triggerEvents.length, 1);
  assert.match(brief.triggerEvents[0], /^Example Robotics launches product/);
  assert.equal(braveCalls, 2);
  assert.equal(exaSearches.length, 1);
  assert.match(exaSearches[0].query, /Taylor Lee/);
  assert.doesNotMatch(exaSearches[0].query, /similar to/);
  assert.ok(logs.some(log => log.provider === "brave" && log.status === 429 && log.costEstimateUsd > 0 && log.latencyMs >= 0));
  assert.ok(cache.get(prospect.id).expiresAt.getTime() >= started + 86_400_000);
  assert.deepEqual(await researchProspect(prospect, { complete }), brief);
  assert.equal(modelCalls, 1);
  cache.get(prospect.id).expiresAt = new Date(0);
  await researchProspect(prospect, { complete });
  assert.equal(modelCalls, 2);
});

test("provider queue bounds parallel calls and releases capacity on timeout", async () => {
  let active = 0;
  let peak = 0;
  const fetch = async (_, { signal }) => {
    active++;
    peak = Math.max(peak, active);
    try {
      await delay(30, undefined, { signal });
      return Response.json({ web: { results: [] } });
    } finally {
      active--;
    }
  };
  const { load, logs } = harness(fetch, { RESEARCH_BRAVE_CONCURRENCY: "1" });
  const { search } = load("brave");
  const { researchSettings } = load("settings");
  const searches = await Promise.all([search(prospect), search({ ...prospect, id: "p2" })]);
  assert.equal(peak, 1);
  assert.ok(searches.every(result => !result.error));
  researchSettings.timeoutMs = 10;
  assert.equal((await search(prospect)).error, "Timed out");
  researchSettings.timeoutMs = 1_000;
  assert.equal((await search(prospect)).error, undefined);
  assert.equal(logs.length, 4);
});

test("Firecrawl rejects LinkedIn as a company website before making a request", async () => {
  const { load, logs } = harness(() => assert.fail("Unexpected upstream request"));
  const result = await load("firecrawl").search({ website: "https://uk.linkedin.com./company/example" });
  assert.equal(result.error, "No supported company website");
  assert.equal(logs.length, 0);
});

test("web search keeps the legacy hit shape and caches the surviving provider when another returns 432", async () => {
  const { load, searchCache, logs } = harness(async input => {
    const url = new URL(input);
    if (url.hostname === "api.exa.ai") return new Response(null, { status: 432 });
    assert.equal(url.hostname, "api.search.brave.com");
    return Response.json({ web: { results: [{
      title: "Example Robotics launches product", url: "https://www.example.org/launch", description: "Example Robotics launched a robot.",
      page_age: "2026-12-01",
    }] } });
  });
  const { webSearch } = load("web-search");
  const first = await webSearch("Example Robotics product launch", { limit: 3 });
  assert.deepEqual(first, [{
    name: "Example Robotics launches product", url: "https://www.example.org/launch", snippet: "Example Robotics launched a robot.",
    host: "example.org", date: "2026-12-01T00:00:00.000Z",
  }]);
  assert.deepEqual(await webSearch(" Example   Robotics product launch ", { limit: 1 }), first);
  assert.equal(logs.length, 2);
  assert.ok(logs.some(log => log.provider === "exa" && log.errorCode === 432));
  searchCache.values().next().value.expiresAt = new Date(0);
  await webSearch("Example Robotics product launch");
  assert.equal(logs.length, 4);
});

test("web search throws only when every eligible provider fails and never caches an outage", async () => {
  let recover = false;
  const { load, searchCache } = harness(async input => {
    const url = new URL(input);
    if (recover && url.hostname === "api.exa.ai") return Response.json({ results: [] });
    return new Response(null, { status: 429 });
  });
  const { webSearch } = load("web-search");
  await assert.rejects(webSearch("Company hiring"), { message: "Web search unavailable" });
  assert.equal(searchCache.size, 0);
  recover = true;
  assert.deepEqual(await webSearch("Company hiring"), []);
  assert.equal(searchCache.size, 1);
});

test("generic searches keep the app name out of Exa and rank explicit executive titles", async () => {
  let body;
  const { load } = harness(async (url, init) => {
    body = JSON.parse(init.body);
    return Response.json({ results: [
      { title: "Software executive team", url: "https://example.org/team", highlights: ["Executive leadership team"] },
      { title: "Ann Blake, CFO at Example", url: "https://example.org/bio", highlights: ["Company CFO and board member"] },
    ] });
  }, { BRAVE_API_KEY: "" });
  const hits = await load("web-search").webSearch("CFO software executive team");
  assert.equal(body.query, "CFO software executive team");
  assert.doesNotMatch(body.objective, /meridian/i);
  assert.equal(hits[0].url, "https://example.org/bio");
});

test("limited evidence windows represent each successful query before taking second choices", () => {
  const { load } = harness();
  const batch = (...urls) => ({ status: "fulfilled", value: urls.map(url => ({ url })) });
  const hits = load("merge-hits").mergeHits([batch("a","b","c"), { status: "rejected" }, batch("d","a"), batch("e")]);
  assert.deepEqual(hits.map(h => h.url), ["a","d","e","b","c"]);
});
