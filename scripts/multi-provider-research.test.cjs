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
    providerHealth: { async findMany() { return []; }, async upsert() { return { consecutive: 0 }; } },
    providerUsage: { async updateMany() { return { count: 1 }; } },
    async $queryRaw(strings, provider, token, limit) {
      if (strings.join("").includes("ProviderUsage")) return [{ calls: 1 }];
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
      if (name === "server-only") return {};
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
  const { search } = load("../search/brave");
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
  const result = await load("../search/firecrawl").search({ website: "https://uk.linkedin.com./company/example" });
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
    host: "example.org", date: "2026-12-01T00:00:00.000Z", usingBackup: true,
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

const sample = {
  url: "https://example.com/team", title: "Taylor Lee, CEO at Example Robotics",
  content: "Taylor Lee is CEO at Example Robotics, a robotics company serving industrial customers. ".repeat(4),
};
const names = ["exa", "brave", "firecrawl", "tavily"];
const keys = { TAVILY_API_KEY: "example" };
function responseFor(provider, init) {
  if (provider === "exa") return Response.json({results:[{...sample,text:sample.content,highlights:[sample.content]}]});
  if (provider === "brave") return Response.json({web: {results:[{...sample, description:sample.content}]},
    results:[{...sample,description:sample.content,page_age:"2026-12-01"}]});
  if (provider === "firecrawl") return Response.json({success:true,data:{metadata:{url:JSON.parse(init.body).url},markdown:sample.content}});
  return Response.json({results:[{...sample,published_date:"2026-12-01"}]});
}
for (const missing of names) test("runs every search path without " + missing, async () => {
  const called = [];
  const {load} = harness(async (input, init) => {
    const url = new URL(input);
    const provider = names.find(n => url.host.includes(n));
    called.push(provider);
    if (url.pathname.includes("/news/")) assert.ok(url.searchParams.has("freshness"));
    return responseFor(provider,init);
  }, {...keys,[missing.toUpperCase()+"_API_KEY"]:""});
  const {webSearch} = load("web-search");
  for (const task of ["research","discovery","news","website","target","web"]) {
    const hits = await webSearch("Robotics CEO", {task,prospect,prospectResearch:task==="research",recencyDays:30, sitePaths:["/team"]});
    assert.ok(hits.length, task);
    assert.equal(hits.length, new Set(hits.map(h=>h.url)).size);
  }
  assert.ok(!called.includes(missing));
});

test("disabled search keys and expired cache return older results, never another company's hits", async () => {
  const {load, searchCache} = harness(async (url,init) => responseFor("exa",init),{BRAVE_API_KEY:"", FIRECRAWL_API_KEY:""});
  const {webSearch}=load("web-search");
  await webSearch("example executives",{prospect});
  const entry = searchCache.values().next().value;
  entry.expiresAt = new Date(Date.now() - 1000);
  load("settings").researchSettings.providers.exa.enabled=false;
  const hits=await webSearch("example executives",{prospect});
  assert.equal(hits[0].olderResults,true);
  assert.equal(hits[0].url,sample.url);
  await assert.rejects(webSearch("example executives",{prospect:{...prospect,website:"another.org"}}),/unavailable/);
  assert.ok(entry.expiresAt < new Date());
});

test("Firecrawl page cache survives a query change, expires and labels older results",async () => {
  let calls=0,down=false;
  const {load,searchCache}=harness(async (url,init)=>{
    calls++;
    return down ? new Response(null,{status:402}) : responseFor("firecrawl",init);
  },{EXA_API_KEY:"", BRAVE_API_KEY:""});
  const {webSearch}=load("web-search");
  await webSearch("leadership",{task:"target", prospect,sitePaths:["/team"]});
  await webSearch("management",{task:"target", prospect,sitePaths:["/team"]});
  assert.equal(calls,2);
  searchCache.forEach(row => row.expiresAt = new Date(Date.now()-1));
  down=true;
  const stale=await webSearch("new management",{task:"target",prospect,sitePaths:["/team"]});
  assert.equal(stale[0].olderResults,true);
});

test("news fan-out sends date and category to Exa, Brave news and Tavily",async () => {
  const requests = {};
  const {load}=harness(async (url,init)=>{
    const address=new URL(url);
    const provider=names.find(n=>address.host.includes(n));
    requests[provider] = init.body ? JSON.parse(init.body) : address;
    return responseFor(provider,init);
  },keys);
  const result=await load("web-search").webSearch("Example Robotics funding",{task:"news",recencyDays:30});
  assert.equal(result.length,1);
  assert.equal(requests.exa.category,"news");
  assert.ok(requests.exa.startPublishedDate);
  assert.match(requests.brave.pathname,/news\/search/);
  assert.ok(requests.brave.searchParams.has("freshness"));
  assert.equal(requests.tavily.topic,"news");
});

test("discovery search queries every enabled provider instead of stopping at the first", async () => {
  const called = new Set();
  const { load } = harness(async (url, init) => {
    const address = new URL(url);
    const provider = names.find(name => address.host.includes(name));
    called.add(provider);
    return responseFor(provider, init);
  }, keys);
  const hits = await load("web-search").webSearch("dental clinics Texas hiring 2026", { task: "discovery" });
  assert.ok(hits.length);
  assert.deepEqual([...called].sort(), ["brave", "exa", "tavily"]);
});

test("discovery starts the company-site scrape in the same wave as search providers", async () => {
  let releaseGate;
  const gate = new Promise(resolve => { releaseGate = resolve; });
  let searchProvidersSettled = false;
  let firecrawlStartedConcurrently = null;
  const { load } = harness(async (url, init) => {
    const address = new URL(url);
    const provider = names.find(name => address.host.includes(name));
    if (provider === "firecrawl") {
      if (firecrawlStartedConcurrently === null) firecrawlStartedConcurrently = !searchProvidersSettled;
      releaseGate();
      return responseFor(provider, init);
    }
    // Sequential waves would only start Firecrawl after these settle.
    await Promise.race([gate, delay(150)]);
    searchProvidersSettled = true;
    return responseFor(provider, init);
  }, keys);
  const hits = await load("web-search").webSearch("dental clinics Texas hiring", {
    task: "discovery", prospect: { ...prospect, website: "https://example.com" },
  });
  assert.ok(hits.length);
  assert.equal(firecrawlStartedConcurrently, true);
});

test("discovery search caps its total wait even when a provider hangs", async () => {
  const { load } = harness(async (url, init) => {
    const address = new URL(url);
    const provider = names.find(name => address.host.includes(name));
    if (provider === "exa" || provider === "firecrawl") return new Promise(() => {});
    return responseFor(provider, init);
  }, { ...keys, RESEARCH_DISCOVERY_TIMEOUT_MS: "60" });
  const timer = setTimeout(() => {}, 1500);
  try {
    const started = Date.now();
    const hits = await load("web-search").webSearch("dental clinics Texas hiring", {
      task: "discovery", prospect: { ...prospect, website: "https://example.com" },
    });
    assert.equal(hits[0]?.url, sample.url);
    assert.ok(Date.now() - started < 1_000);
    assert.equal(hits[0].usingBackup, true);
  } finally { clearTimeout(timer); }
});

test("a slow provider cannot suppress a healthy search or hold the worker",async () => {
  const {load} = harness(async (url,init)=>new URL(url).hostname.includes("exa") ? new Promise(()=>{}) : responseFor("brave",init));
  load("settings").researchSettings.timeoutMs = 50;
  // Keep the test process alive while the unref'ed AbortSignal timer fires.
  const timer = setTimeout(()=>{},1500);
  try {
    const hits = await load("web-search").webSearch("Example Robotics");
    assert.equal(hits[0].url,sample.url);
    assert.ok(hits[0].usingBackup);
  } finally { clearTimeout(timer); }
});

test("contact reveal skips a depleted Lusha key, then accepts only a matching PDL person",async () => {
  const calls = [];
  let found = true;
  const {load} = harness(async (url)=>{
    calls.push(new URL(url).hostname);
    if (String(url).includes("lusha")) return new Response(null,{status:402});
    return found ? Response.json({ data:{full_name:prospect.name,job_company_name:prospect.company,mobile_phone:"+12025550120"} }) :
      new Response(null,{status:404});
  },{PDL_API_KEY:"example"});
  const {backupPhone}=load("../search/contacts");
  assert.equal((await backupPhone(prospect,"test","u1")).provider,"pdl");
  assert.deepEqual(calls,["api.lusha.com","api.peopledatalabs.com"]);
  found=false;
  assert.equal(await backupPhone(prospect,null,"u1"),null);
});

test("a 503 retries once and a dated headline without a snippet is still usable", async () => {
  let calls = 0;
  const {load,logs} = harness(async () => {
    if (++calls === 1) return Response.json({error:{code:"upstream_busy"}},{status:503});
    return Response.json({results:[{title: "Example Robotics announces funding", url: sample.url, publishedDate:new Date().toISOString()}]});
  },{BRAVE_API_KEY:"", FIRECRAWL_API_KEY:""});
  const hits=await load("web-search").webSearch("Example Robotics funding",{task:"news",recencyDays:30});
  assert.equal(calls,2);
  assert.equal(hits[0].name,"Example Robotics announces funding");
  assert.equal(logs[0].status,503);
  assert.equal(logs[1].attempt,2);
  assert.match(logs[0].outcome,/upstream_busy/);
});

test("an opted-out number cannot be recovered from the next contact provider", async () => {
  const calls = [];
  const {load}=harness(async url => {
    calls.push(new URL(url).hostname);
    return Response.json({results:[{fullName:prospect.name,company:{name:prospect.company},
      phones:[{number:"+12125550110",doNotCall:true}]}]});
  },{PDL_API_KEY:"example"});
  const result=await load("../search/contacts").backupPhone(prospect,"example","owner");
  assert.equal(result,null);
  assert.deepEqual(calls,["api.lusha.com"]);
});
