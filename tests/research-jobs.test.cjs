const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const ts = require("typescript");

// Use the real Prisma models, migration chain, provider adapters and job code.
// Replace only network calls and queue delivery. Never use a developer database.
function harness(db, fetch) {
  const modules = new Map();
  const messages = [];
  const env = { EXA_API_KEY: "test", GROQ_API_KEY: "test", VERCEL: "1", CRON_SECRET: "testing" };
  const stubs = {
    "server-only": {}, "@/lib/db": { db },
    "@vercel/queue": { send: async (topic, job) => messages.push(job.id), handleCallback: handler => handler },
  };
  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const input = fs.readFileSync(file, "utf8");
    const js = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const resolve = name => {
      if (name in stubs) return stubs[name];
      if (name.startsWith(".") || name.startsWith("@/")) {
        let abs = name.startsWith("@/") ? path.resolve(__dirname, "../src", name.slice(2)) : path.resolve(path.dirname(file), name);
        return load(fs.existsSync(abs + ".ts") ? abs + ".ts" : path.join(abs, "index.ts"));
      }
      return require(name);
    };
    new Function("module", "exports", "require", "process", "fetch", "console", js)(
      module, module.exports, resolve, { env }, fetch, { ...console, info() {} });
    return module.exports;
  }
  return { env, messages, load: name => load(path.resolve(__dirname, "../src", name + ".ts")) };
}

const buyer = { productSummary: "We help finance teams automate billing.", targetTitles: ["VP of Finance", "CFO"],
  targetIndustries: ["Software"], targetRegions: ["USA"], buyingSignals: ["Hiring"], painPoints: ["Manual invoicing"],
  website: "https://seller.com", sources: [], companySize: "100 to 500 employees" };

test("confirm fills all targeting fields, preserves edits and replaces superseded suggestions", () => {
  const { load } = harness();
  const { buyerTargeting, fillTargeting, effectiveBuyer } = load("lib/buyer-targeting");
  const first = buyerTargeting(buyer);
  assert.deepEqual(first.filters, { industries: ["SaaS & Technology"], geographies: ["United States"],
    seniorities: ["C-Suite (CEO, CTO, CFO, COO, CRO)", "VP / Vice President"], personas: ["Finance Leaders"] });
  assert.match(first.notes, /Manual invoicing/);
  assert.equal(first.signals, "Hiring");
  const next = buyerTargeting({ ...buyer, targetRegions: ["India"], buyingSignals: ["Expansion"] });
  const updated = fillTargeting({ ...first, notes: "Keep this\n" + first.notes, signals: "Funding\nHiring" }, next, first);
  assert.equal(updated.notes, "Keep this\n" + next.notes);
  assert.equal(updated.signals, "Funding\nExpansion");
  assert.deepEqual(updated.filters.geographies, ["India"]);
  assert.deepEqual(effectiveBuyer(buyer, updated).targetRegions, ["India"]);
  assert.deepEqual(fillTargeting(updated, next, next), updated);
});

test("gateway misses and malformed replies fall through to a configured provider", async () => {
  const calls = [];
  const { env, load } = harness(null, async (url, init) => {
    calls.push(new URL(url).hostname);
    assert.ok(init.signal);
    const content = url.includes("gateway") ? "bad" : JSON.stringify(buyer);
    return Response.json({ choices: [{ message: { content } }] });
  });
  const { completeResearchWithGateway } = load("lib/llm");
  for (const key of ["", "test"]) {
    env.AI_GATEWAY_API_KEY = key;
    const value = await completeResearchWithGateway("system", "user", new Headers());
    assert.deepEqual(JSON.parse(value), buyer);
  }
  assert.deepEqual(calls, ["api.groq.com", "ai-gateway.vercel.sh", "api.groq.com"]);
});

test("website ICP survives a search outage and missing AI credentials using the public page", async () => {
  const cache = new Map();
  const { env, load } = harness({ websiteIcpCache: {
    findUnique: async ({ where }) => cache.get(where.url),
    upsert: async ({ create }) => cache.set(create.url, create),
  } }, async url => {
    assert.ok(url.startsWith("https://r.jina.ai/"));
    return Response.json({ data: { url: buyer.website, content: "We build billing software for finance teams at SaaS companies. ".repeat(6) } });
  });
  delete env.EXA_API_KEY;
  delete env.GROQ_API_KEY;
  const { websiteIcp } = load("lib/campaign-intelligence-server");
  const result = await websiteIcp(buyer.website, new Headers());
  assert.equal(result.analysisMode, "website-text");
  assert.ok(result.targetTitles.includes("CFO"));
  assert.deepEqual(result.sources, [buyer.website]);
});

test("campaign jobs on isolated PostgreSQL", { skip: !process.env.TEST_RESEARCH_DB, timeout: 180000 }, async t => {
  const EmbeddedPostgres = (await import("embedded-postgres")).default;
  const { PrismaClient } = require("@prisma/client");
  const port = 20000 + crypto.randomInt(20000);
  const password = crypto.randomBytes(18).toString("hex");
  const databaseDir = fs.mkdtempSync(path.join(os.tmpdir(), "meridian-job-test-"));
  const pg = new EmbeddedPostgres({ databaseDir, port, user: "postgres", password, persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog() {} });
  await pg.initialise();
  await pg.start();
  let client;
  t.after(async () => {
    try { await client?.$disconnect(); } finally {
      try { await pg.stop(); } catch (error) {
        // On Windows the last file handle may briefly outlive the server process.
        if (error.code !== "EBUSY" || path.resolve(error.path) !== path.resolve(databaseDir)) throw error;
        await fs.promises.rm(databaseDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
      }
    }
  });
  const url = "postgresql://postgres:" + password + "@127.0.0.1:" + port + "/postgres";
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, POSTGRES_PRISMA_URL: url, POSTGRES_URL_NON_POOLING: url },
  });
  const db = new PrismaClient({ datasourceUrl: url });
  client = db;
  const account = await db.account.create({ data: { plan: "solo", trialEndsAt: new Date() } });
  const user = await db.user.create({ data: { email: "worker@example.org", passwordHash: "test", accountId: account.id } });
  const campaign = await db.campaign.create({ data: { name: "Billing", buyerIcp: buyer, brief: buyer.productSummary,
    accountId: account.id, userId: user.id, status: "active" } });
  const id = campaign.id;
  let requests = 0;
  const { load, messages, env } = harness(db, async (url, init) => {
    const body = JSON.parse(init.body);
    if (url.includes("exa.ai")) {
      requests++;
      return Response.json({ results: [
        { title: "Jane Smith, CFO at Acme", url: "https://acme.com/team", highlights: ["Jane Smith is CFO at Acme"] },
        { title: "Acme launches new software", url: "https://acme.com/news?utm_source=test", highlights: ["Acme launches new software"], publishedDate: new Date().toISOString() },
        { title: "Acme raised funding", url: "https://acme.com/old", highlights: ["Acme raised funding"], publishedDate: "2020-01-01" },
        { title: "OtherCo hiring", url: "https://otherco.com/news", highlights: ["OtherCo hiring"], publishedDate: new Date().toISOString() },
      ] });
    }
    assert.ok(url.includes("groq.com"));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ score: 60, scoreReasoning: "Fit", questionsToAsk: ["Why now?"] }) } }] });
  });
  const jobs = load("lib/research/jobs");
  const cron = load("app/api/cron/signals/route");
  const headers = new Headers();
  await db.prospect.createMany({ data: Array.from({ length: 99 }, (_, i) => ({
    campaignId: id, name: "Member " + i, company: "Acme",
  })) });
  const search = await jobs.startJob(id, user.id, { phase: "search", requested: 1, researchAfter: true });
  assert.equal(messages.shift(), search.id);
  await assert.rejects(jobs.startJob(id, user.id, { phase: "research" }), /already/);
  assert.equal(await jobs.runStep(search.id, headers), true);
  assert.equal((await jobs.jobStatus(id)).total, 100);
  const race = await Promise.allSettled([jobs.runStep(search.id, headers), jobs.runStep(search.id, headers)]);
  assert.equal(race.filter(r => r.status === "fulfilled").length, 1);
  for (let n = 0; n < 26 && await jobs.runStep(search.id, headers); n++) {}
  const result = await jobs.jobStatus(id);
  assert.equal(result.status, "completed");
  assert.equal(result.saved, 100);
  assert.equal(result.found, 1);
  assert.equal(await jobs.runStep(search.id, headers), false);
  assert.equal((await db.accountUsage.findFirst()).briefs, 100);
  assert.equal(await db.prospect.count({ where: { status: "researched" } }), 100);
  const watched = await db.prospect.findFirst();
  await db.prospect.updateMany({ data: { status: "new" } });
  await db.prospect.update({ where: { id: watched.id }, data: { watchedAt: new Date() } });
  assert.equal((await cron.GET(new Request("http://localhost"))).status, 401);
  const request = new Request("http://localhost", { headers: { authorization: "Bearer testing" } });
  const before = requests;
  assert.equal((await (await cron.GET(request)).json()).queued, 1);
  assert.equal(await jobs.runStep(messages.shift(), headers), false);
  assert.equal(await db.signal.count(), 1);
  assert.equal((await db.signal.findFirst()).headline, "Acme launches new software");
  assert.equal((await (await cron.GET(request)).json()).queued, 0);
  await jobs.startJob(id, user.id, { phase: "signals" });
  await jobs.runStep(messages.shift(), headers);
  assert.equal(await db.signal.count(), 1);
  assert.equal(requests, before + 2);
  await db.prospect.update({ where: { id: watched.id }, data: { briefJson: null } });
  delete env.GROQ_API_KEY;
  const fallback = await jobs.startJob(id, user.id, { phase: "research", ids: [watched.id], force: true });
  await jobs.runStep(fallback.id, headers);
  assert.equal((await jobs.jobStatus(id)).preliminary, 1);
  assert.equal((await db.accountUsage.findFirst()).briefs, 100);
  const stop = await jobs.startJob(id, user.id, { phase: "research" });
  await db.campaignJob.update({ where: { id: stop.id }, data: { status: "cancelled" } });
  assert.equal(await jobs.runStep(stop.id, headers), false);
  assert.equal((await db.accountUsage.findFirst()).briefs, 100);
});
