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
  const env = { EXA_API_KEY: "test", OPENAI_API_KEY: "test", VERCEL: "1", CRON_SECRET: "testing" };
  db ??= {};
  if (!db.providerHealth) {
    db.providerHealth = { async findMany() { return []; }, async upsert() { return { consecutive: 0 }; } };
    db.providerUsage = { async updateMany() { return { count: 1 }; } };
    db.webSearchCache ??= { async findUnique() {}, async upsert() {}, async deleteMany() {} };
    db.$queryRaw ??= async () => [{ calls: 1 }];
  }
  const stubs = {
    "server-only": {}, "@/lib/db": { db }, "./db": { db },
    "@vercel/queue": { send: async (topic, job) => messages.push(job.id), handleCallback: handler => handler },
  };
  function load(file) {
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);
    const input = fs.readFileSync(file, "utf8");
    const js = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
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
  env.AI_GATEWAY_FALLBACK_MODELS = "";
  const { complete } = load("lib/ai/index");
  for (const key of ["", "test"]) {
    env.AI_GATEWAY_API_KEY = key;
    const value = await complete("system", "user", { task: "test" });
    assert.deepEqual(JSON.parse(value), buyer);
  }
  assert.deepEqual(calls, ["api.openai.com", "ai-gateway.vercel.sh", "api.openai.com"]);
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
  delete env.OPENAI_API_KEY;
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
  let failOne = false;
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
    assert.ok(url.includes("openai.com"));
    if (body.messages[0].content.includes("Extract public B2B")) return Response.json({choices:[{message:{content:'{"accounts":[],"people":[]}'}}]});
    if (failOne && body.messages[1].content.includes("Name: Broken Lead")) return Response.json({}, { status: 400 });
    // Return valid first-call and detail payloads so parallel calls do not trip the invalid-response breaker.
    const payload = body.messages[0].content.includes("Complete the supporting research")
      ? {accountFacts:["Acme launched software. [S1]"],nextSteps:["Ask about billing"],emailDraft:{subject:"Billing",body:"Who handles invoices?"},linkedinDraft:"Could we connect?"}
      : {score:60,scoreReasoning:"Fit",pitchAngle:"Review billing",callOpeners:[{type:"direct",text:"I saw the Acme news. [S1]"}],
          questionsToAsk:["Who manages invoices?"],objections:[{objection:"We have an ERP.",response:"How do you manage exceptions?"}]};
    return Response.json({choices:[{message:{content:JSON.stringify(payload)}}]});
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
  delete env.OPENAI_API_KEY;
  const fallback = await jobs.startJob(id, user.id, { phase: "research", ids: [watched.id], force: true });
  await jobs.runStep(fallback.id, headers);
  assert.equal((await jobs.jobStatus(id)).preliminary, 1);
  assert.equal((await db.accountUsage.findFirst()).briefs, 100);
  const pending = await jobs.jobStatus(id);
  assert.equal(pending.items[0].status, "retrying");
  assert.ok(pending.nextRunAt > new Date());
  env.OPENAI_API_KEY = "test";
  await jobs.retryItem(id, user.id, pending.id, watched.id);
  await jobs.runStep(fallback.id, headers);
  assert.equal((await jobs.jobStatus(id)).items[0].status, "done");
  assert.equal((await db.accountUsage.findFirst()).briefs, 101);
  const stop = await jobs.startJob(id, user.id, { phase: "research" });
  await db.campaignJob.update({ where: { id: stop.id }, data: { status: "cancelled" } });
  assert.equal(await jobs.runStep(stop.id, headers), false);
  assert.equal((await db.accountUsage.findFirst()).briefs, 101);
  await t.test("ten CSV leads finish independently, retry pending briefs five times and charge once on recovery", async () => {
    const { parseLeadText, rowsToImport } = load("lib/lead-import");
    const csv = await parseLeadText("Name,Company\n" +
      Array.from({length:10}, (_,i) => (i === 0 ? "Broken Lead" : "CSV Lead " + i) + ",Acme").join("\n"));
    const data = rowsToImport(csv.rows,csv.mapping).map(p => ({ ...p, campaignId: id, source: "csv" }));
    const leads = await db.prospect.createManyAndReturn({ data });
    failOne = true;
    const run = await jobs.startJob(id, user.id, { phase: "research", ids: leads.map(l => l.id) });
    assert.equal(run.items.length, 10);
    await jobs.runStep(run.id, headers);
    assert.equal((await jobs.jobStatus(id)).items.filter(i => i.attempts).length,6);
    await jobs.runStep(run.id, headers);
    let current = await jobs.jobStatus(id);
    assert.equal(current.saved, 9);
    const item = current.items.find(i => i.pending);
    assert.ok(item);
    const evidence = JSON.parse((await db.prospect.findUnique({where:{id:item.id}})).briefJson);
    assert.equal(evidence.generationMode, "evidence-only");
    assert.ok(evidence.sources.length);
    assert.equal((await db.prospect.findUnique({where:{id:item.id}})).briefPending,true);
    const before = requests;
    for(let attempt = 2; attempt <= 5; attempt++) {
      const row = current.items.find(i => i.pending);
      assert.ok(row.retryAt > Date.now());
      row.retryAt = 0;
      await db.campaignJob.update({where:{id:run.id},data:{items:current.items,nextRunAt:null}});
      await jobs.runStep(run.id, headers);
      current = await jobs.jobStatus(id);
      assert.equal(current.items.find(i => i.pending).attempts,attempt);
    }
    assert.equal(requests,before);
    assert.equal(current.status,"completed");
    assert.equal(current.failed,1);
    assert.equal(current.cursor,10);
    assert.equal(current.items.find(i => i.pending).status,"needs attention");
    assert.equal((await db.accountUsage.findFirst()).briefs,110);
    failOne = false;
    await db.providerHealth.updateMany({data:{blockedUntil:null}});
    await jobs.retryItem(id,user.id,run.id,item.id);
    await jobs.runStep(run.id,headers);
    assert.equal((await jobs.jobStatus(id)).saved,10);
    assert.equal((await db.prospect.findUnique({where:{id:item.id}})).briefPending,false);
    assert.equal((await db.accountUsage.findFirst()).briefs,111);
    await assert.rejects(jobs.retryItem(id,user.id,run.id,item.id));
  });

  await t.test("a database rejection rolls back just that row and its charge", async () => {
    const rows = await db.prospect.createManyAndReturn({ data: ["Good Row", "Rejected Row"].map(name => ({
      campaignId: id, name, company: "Acme"
    })) });
    await db.$executeRaw`ALTER TABLE "Prospect" ADD CONSTRAINT reject_test_row
      CHECK (name <> 'Rejected Row' OR "briefJson" IS NULL)`;
    const run = await jobs.startJob(id, user.id, { phase:"research", ids:rows.map(p => p.id) });
    await jobs.runStep(run.id, headers);
    const current = await jobs.jobStatus(id);
    assert.equal(current.saved, 1);
    assert.equal(current.items.find(i => i.label === "Good Row").status, "done");
    const failed = current.items.find(i => i.label === "Rejected Row");
    assert.equal(failed.status, "retrying");
    assert.equal((await db.accountUsage.findFirst()).briefs,112);
    await jobs.failJob(run.id, "Delivery interrupted");
    const stopped = await jobs.jobStatus(id);
    assert.equal(stopped.items.find(i => i.id === failed.id).status, "needs attention");
    assert.equal(stopped.items.find(i => i.label === "Good Row").status, "done");
    await db.$executeRaw`ALTER TABLE "Prospect" DROP CONSTRAINT reject_test_row`;
    await jobs.retryItem(id, user.id, run.id, failed.id);
    await jobs.runStep(run.id, headers);
    assert.equal((await jobs.jobStatus(id)).saved, 2);
    assert.equal((await db.accountUsage.findFirst()).briefs,113);
  });

  await t.test("shared breaker, reserve threshold, alerts and probe recovery", async () => {
    let calls = 0, status = 401;
    const mails = [];
    const isolated = harness(db, async (url, init) => {
      if (url.includes('resend.com')) { mails.push(JSON.parse(init.body).text); return Response.json({}); }
      calls++;
      return Response.json({}, { status });
    });
    Object.assign(isolated.env,{OWNER_EMAILS:"owner@example.org", RESEND_API_KEY:"example", PROVIDER_ALERT_FROM:"admin@example.org"});
    const {providerRequest} = isolated.load("lib/reliability");
    const call = (provider,probe=false) => providerRequest({provider, task:"check",probe}, "https://example.org", {}, data=>data);
    for(let i=0;i<3;i++) await assert.rejects(call("bad-key"),/401/);
    await assert.rejects(call("bad-key"), /Circuit open/);
    assert.equal(calls,3);
    assert.ok(mails.some(s=>s.includes("repeated")));
    const health = await db.providerHealth.findUnique({where:{id:"bad-key"}});
    assert.ok(health.blockedUntil.getTime()-Date.now()>590000);
    status=200;
    await call("bad-key",true);
    await call("bad-key");
    isolated.env.LIMITED_DAILY_LIMIT="20";
    for(let i=0;i<19;i++) await call("limited");
    await assert.rejects(call("limited"), /Near daily limit/);
    assert.ok(mails.some(s=>s.includes("4 of 20")));
    assert.ok(mails.some(s=>s.includes("16 of 20")));
    assert.equal((await db.providerUsage.findFirst({where:{id:"bad-key"}})).failures,3);
  });
  await t.test("authenticated health check tests every configured model, alerts on failure and never exposes keys", async () => {
    const calls=[], mails=[];
    const isolated=harness(db, async (url,init) => {
      if(url.includes("resend.com")) {mails.push(init.body);return Response.json({});}
      if(url.includes("/credits")) return Response.json({balance:"24.2"});
      if(url.includes("jina.ai")) return Response.json({data:{content:"test"}});
      if(url.includes("exa.ai")) return Response.json({results:[{title:"Example",url:"https://example.org",highlights:["A page"]}]});
      const model=JSON.parse(init.body).model;
      calls.push(model);
      return model==="a/b" ? Response.json({},{status:400}) : Response.json({choices:[{message:{content:'{"ok":true}'}}]});
    });
    Object.assign(isolated.env,{OWNER_EMAILS:"owner@example.org",RESEND_API_KEY:"secret",PROVIDER_ALERT_FROM:"admin@example.org",
      AI_GATEWAY_API_KEY:"very-secret",AI_GATEWAY_MODEL:"a/b",AI_GATEWAY_FALLBACK_MODELS:"c/d"});
    const cron=isolated.load("app/api/cron/provider-health/route");
    assert.equal((await cron.GET(new Request("http://localhost"))).status,401);
    assert.equal(calls.length,0);
    const response=await cron.GET(new Request("http://localhost",{headers:{authorization:"Bearer testing"}}));
    assert.deepEqual((await response.json()).failed,["gateway:a/b"]);
    assert.deepEqual(calls.sort(),["a/b","c/d","gpt-4.1-mini"]);
    assert.equal(mails.length,1);
    const rows=await isolated.load("lib/provider-health").healthRows();
    assert.equal(rows.find(r=>r.name==="gateway").remaining,"24.2 USD");
    const gateway = rows.find(r=>r.name==="gateway");
    assert.equal(gateway.calls, 2);
    assert.equal(gateway.errors, 1);
    isolated.env.AI_GATEWAY_DAILY_LIMIT = "2";
    await assert.rejects(isolated.load("lib/reliability").providerRequest(
      {provider:"gateway:a/different-model",task:"test"}, "https://example.org", {}, x => x), /Near daily limit/);
    assert.equal(calls.length, 3);
    assert.doesNotMatch(JSON.stringify({mails,rows}),/very-secret/);
  });

  await t.test("a throttled campaign waits before processing the rest and recovers two at a time", async () => {
    let limited=true;
    const batch=harness(db,async url=>{
      if(url.includes("exa.ai")) return Response.json({results:[{title:"Acme",url:"https://acme.com/news",highlights:["Acme is growing"]}]});
      if(limited)return Response.json({error:{code:"rate_limit_exceeded"}},{status:429,headers:{"Retry-After":"95"}});
      return Response.json({choices:[{message:{content:JSON.stringify({score:65,scoreReasoning:"Fit",pitchAngle:"Billing",
        callOpeners:[{type:"direct",text:"Acme is growing. [S1]"}],questionsToAsk:["Who manages billing?"],objections:[{objection:"Cost",response:"What is the budget?"}],
        accountFacts:["Acme is growing. [S1]"],nextSteps:["Ask"],emailDraft:{body:"Hello",subject:"Billing"},linkedinDraft:"Hello"})}}]});
    });
    Object.assign(batch.env,{AI_GATEWAY_API_KEY:"test",AI_GATEWAY_MODEL:"queue/test",AI_GATEWAY_FALLBACK_MODELS:"",OPENAI_API_KEY:""});
    const worker=batch.load("lib/research/jobs");
    const rows=await db.prospect.createManyAndReturn({data:Array.from({length:8},(_,i)=>({campaignId:id,name:"Recovery "+i,company:"Acme"}))});
    const before=(await db.accountUsage.findFirst()).briefs;
    const run=await worker.startJob(id,user.id,{phase:"research",ids:rows.map(r=>r.id)});
    await worker.runStep(run.id,headers);
    const paused=await worker.jobStatus(id);
    assert.equal(paused.preliminary,6);
    assert.ok(await worker.nextDelay(run.id)>80);
    assert.equal(paused.items.filter(row=>row.attempts===0).length,2);
    assert.equal((await db.accountUsage.findFirst()).briefs,before);
    limited=false;
    await db.providerHealth.updateMany({where:{id:"gateway:queue/test"},data:{blockedUntil:null}});
    await db.campaignJob.update({where:{id:run.id},data:{nextRunAt:null,items:paused.items.map(row=>({...row,retryAt:0}))}});
    await worker.runStep(run.id,headers);
    assert.equal((await worker.jobStatus(id)).saved,2);
    for(let i=0;i<3;i++)await worker.runStep(run.id,headers);
    assert.equal((await worker.jobStatus(id)).saved,8);
    assert.equal((await db.accountUsage.findFirst()).briefs,before+8);
  });

  await t.test("a gateway rate limit persists the provider retry time", async () => {
    const throttled = harness(db, async () => Response.json({error:{code:"rate_limit_exceeded"}},
      {status:429,headers:{"Retry-After":"90"}}));
    const request=()=>throttled.load("lib/reliability").providerRequest(
      {provider:"gateway:limited/model",task:"brief-call"},"https://example.org",{},x=>x);
    await assert.rejects(request(),e=>e.status===429 && e.retryAfter===90000);
    await assert.rejects(request(),e=>e.status===429 && e.retryAfter>80000 && e.retryAfter<=90000);
  });
});

test("a rate limited main model retries once and fails over before the direct provider", async () => {
  const calls = [];
  const {env,load}=harness(null,async (url,init) => {
    const model=JSON.parse(init.body).model;
    calls.push(model);
    return model==="main/model" ? new Response(null,{status:429}) : Response.json({choices:[{message:{content:'{"ok":true}'}}]});
  });
  Object.assign(env,{AI_GATEWAY_API_KEY:"key",AI_GATEWAY_MODEL:"main/model",AI_GATEWAY_FALLBACK_MODELS:"backup/model"});
  assert.equal(await load("lib/ai/index").complete("JSON","hello",{task:"test"}),'{"ok":true}');
  assert.deepEqual(calls,["main/model","main/model","backup/model"]);
});

test("a reasoning fallback model gets thinking headroom and low effort for capped JSON", async () => {
  const bodies = [];
  const { env, load } = harness(null, async (url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    return body.model === "openai/gpt-4.1-mini" ? new Response(null, { status: 400 })
      : Response.json({ choices: [{ message: { content: '{"ok":true}' }, finish_reason: "stop" }] });
  });
  delete env.OPENAI_API_KEY;
  Object.assign(env, { AI_GATEWAY_API_KEY: "key", AI_GATEWAY_MODEL: "openai/gpt-4.1-mini",
    AI_GATEWAY_FALLBACK_MODELS: "google/gemini-2.5-flash" });
  const { complete } = load("lib/ai/index");
  assert.equal(await complete("JSON", "hello", { task: "discovery", maxTokens: 3000, timeoutMs: 30000 }), '{"ok":true}');
  assert.equal(bodies[0].max_completion_tokens, 3000);
  assert.equal(bodies[0].reasoning_effort, undefined);
  assert.equal(bodies[1].model, "google/gemini-2.5-flash");
  assert.equal(bodies[1].max_completion_tokens, 9000);
  assert.equal(bodies[1].reasoning_effort, "low");
  assert.equal(bodies[1].response_format.type, "json_object");
});

test("website with every provider offline returns editable partial input",async () => {
  const {env,load}=harness({websiteIcpCache:{findUnique:async()=>null}}, async()=>new Response(null,{status:402}));
  delete env.EXA_API_KEY;
  delete env.OPENAI_API_KEY;
  const icp=await load("lib/campaign-intelligence-server").websiteIcp("https://example.org",new Headers());
  assert.equal(icp.analysisMode,"partial");
  assert.equal(icp.website,"https://example.org");
  assert.equal(icp.productSummary,"");
});

test("discovery returns unverified evidence without inventing a lead during an AI outage",async () => {
  const {env,load}=harness({webSearchCache:{findUnique:async()=>null,upsert:async()=>{},deleteMany:async()=>{}},
    $queryRaw:async()=>[{slot:1}],researchProviderSlot:{deleteMany:async()=>{}}},
    async()=>Response.json({results:[{title:"Taylor Lee, CFO at Acme",url:"https://acme.com/team",highlights:["Taylor Lee is CFO at Acme."]}]}));
  delete env.OPENAI_API_KEY;
  let raw=[];
  const found=await load("lib/campaign-leads").sourceCampaignLeads(buyer,5,new Set(),new Headers(),"",0,hits=>raw.push(...hits));
  assert.equal(found.length,0);
  assert.equal(raw[0].url,"https://acme.com/team");
});

test("a sourced call is published before details, stays consistent, and survives a failed second pass", async () => {
  const { load } = harness();
  const { progressiveBrief, validPhase } = load("lib/research/progressive");
  const evidence = [{ title: "Example Co offices", url: "https://example.org/news",
    snippet: "Example Co has offices in Pune.", publishedAt: null, providers: ["exa"] }];
  const call = { score: 68, scoreReasoning: "Finance leader", urgency: "low",
    followUps:{friction:"Which invoice misses the cutoff?",covered:"Book a meeting?",referral:"Who owns billing? [S3]"},
    pitchAngle: "Explore billing work across offices.", questionsToAsk: ["Who tracks invoices?"],
    objections: [{ objection: "We use an ERP.", response: "How do you manage exceptions?" }],
    callOpeners: [{type:"direct",text:"I saw the Pune office. [S1] Can I ask about billing?"}] };
  for (const fail of [false, true]) {
    let preview;
    const result = await progressiveBrief({ name: "Alex", company: "Example Co" }, buyer.productSummary, evidence,
      async (phase, system, input) => {
        assert.ok(input.includes(buyer.productSummary));
        if (phase === "call") {
          assert.equal(validPhase("call", JSON.stringify(call)), true);
          return JSON.stringify(call);
        }
        assert.equal(preview.detailStatus, "building");
        assert.equal(preview.emailDraft.body, "");
        assert.equal(preview.claimCitations["callOpeners.0"][0].sourceUrls[0], evidence[0].url);
        if (fail) throw new Error("Provider timeout");
        return JSON.stringify({score: 99, pitchAngle: "Do not overwrite", nextSteps: ["Confirm process"],
          emailDraft: {subject:"Billing", body:"How are invoices handled?"}, linkedinDraft:"Hello",
          accountFacts: ["Offices in Pune. [S1]", "Unknown fact. [S99]"]});
      }, async value => { preview = value; });
    assert.equal(result.detailStatus, fail ? "unavailable" : undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(preview.followUps)),{friction:"Which invoice misses the cutoff?"});
    assert.deepEqual(result.followUps,preview.followUps);
    assert.deepEqual(result.callOpeners, preview.callOpeners);
    assert.equal(result.score, preview.score);
    assert.equal(result.pitchAngle, call.pitchAngle);
    assert.deepEqual(result.accountFacts, fail ? [] : ["Offices in Pune."]);
  }
});

test("seller knowledge stays scoped and supplies the meeting goal and approved reply", async () => {
  const rows = [];
  const {load} = harness({memoryEntry:{findMany:async ({where}) =>
    rows.filter(row=>where.id.in.includes(row.id))}});
  const {sellerSchema,blankSeller,playbookGuidance,sellerPrompt}=load("lib/seller-knowledge");
  const {sellerKey,loadSeller}=load("lib/seller-knowledge-server");
  const {callPlan}=load("lib/call-plan");
  const base={...blankSeller,offer:"We compare plans.",goal:"compare benefits",minutes:20,
    objection:"Already covered",response:"When do you review benefits?"};
  assert.equal(sellerSchema.safeParse({...base,response:""}).success,false);
  rows.push({id:sellerKey("a"),body:JSON.stringify(base)},
    {id:sellerKey("a","c"),body:JSON.stringify({...base,offer:"Custom offer"})});
  assert.equal((await loadSeller("a","c")).profile.offer,"Custom offer");
  assert.equal((await loadSeller("a","d")).profile.offer,base.offer);
  assert.equal((await loadSeller("b","c")).profile,null);
  assert.ok(sellerPrompt(base,"ICP").includes(base.response));
  const play=callPlan({name:"Sam"},{...playbookGuidance(base),callOpeners:[],objections:[]});
  assert.match(play.meetingAsk,/20 minutes to compare benefits/);
  assert.equal(play.replies[0].response,base.response);
  assert.equal(playbookGuidance(base,"Can we review this?").meetingAsk,"Can we review this?");
});

test("first calls use saved workflow context without repeating claims or implying prior contact", () => {
  const {load}=harness();
  const {callPlan}=load("lib/call-plan");
  const person={name:"Alex Morgan",company:"Northwind Securities Limited",title:"Head of Learning and Development"};
  const brief={pitchAngle:"Turn existing policies and manuals into narrated video courses and reduce course authoring time by 80%.",
    questionsToAsk:["What would you want to improve about your current approach?"],
    meetingAsk:"Compare your current approach with what we discussed?"};
  const play=callPlan(person,brief);
  assert.match(play.opener,/Hi Alex,.*Northwind Securities.*policy.*video/);
  assert.match(play.question,/policy changes/);
  assert.match(play.meetingAsk,/policy.*video/);
  assert.doesNotMatch(play.opener+play.question+play.meetingAsk,/80|current approach|we discussed/);
  const url="https://example.org/source";
  const approvedReply={objection:"No time",response:"Could we start with one module?"};
  const saved=callPlan({...person,callContext:{goal:"review a module",minutes:20,approvedReply}},
    {...brief,sources:[{url}],callOpeners:[{text:"Your training library just launched."}],
      claimCitations:{"callOpeners.0":[{sourceUrls:[url]}]}});
  assert.equal(saved.opener,"Your training library just launched.");
  assert.match(saved.meetingAsk,/20 minutes next week to review a module/);
  assert.equal(saved.replies[0].response,approvedReply.response);
});

test("a passing company mention in a snippet does not establish a timing signal", () => {
  const {load}=harness();
  const {resolveSignal}=load("lib/brief-script");
  const person={name:"Alex Morgan",company:"Northwind Securities Limited"};
  const signal={kind:"hiring",headline:"Healthcare group announces hiring",snippet:"Northwind Securities",url:"https://example.org/jobs",date:new Date().toISOString().slice(0,10)};
  assert.equal(resolveSignal(null,signal,person),null);
  for(const headline of ["Northwind Securities is hiring","Alex Morgan leads hiring"]) {
    assert.equal(resolveSignal(null,{...signal,headline},person)?.headline,headline);
  }
});

test("discovery and follow-ups reflect the role, seller and buyer response",()=>{
  const {load}=harness();
  const {callPlan}=load("lib/call-plan");
  const lead={name:"Jo",company:"Example",title:"Director of Learning",sellerOffer:"Turn policies into video courses"};
  const brief={questionsToAsk:["How are you handling it today?","What is your biggest priority this quarter?"]};
  const director=callPlan(lead,brief);
  assert.match(director.question,/signs off/);
  assert.match(director.followUps.covered,/last-minute change/);
  assert.match(director.followUps.referral,/policy training at Example/);
  assert.match(callPlan({...lead,title:"Compliance officer"},brief).question,/version/);
  const finance=callPlan({...lead,title:"CFO",sellerOffer:"Employee benefits"},brief);
  assert.match(finance.question,/premium invoice/);
  assert.match(finance.followUps.friction,/coverage/);
  const specific=callPlan({...lead,sellerOffer:"Manage supplier invoices"},{
    questionsToAsk:["How do you spend your week?","Who checks supplier invoices?"],
    followUps:{friction:"Which invoice missed the cutoff?"}});
  assert.equal(specific.questionIndex,1);
  assert.equal(specific.followUps.friction,"Which invoice missed the cutoff?");
});

test("brief throttling respects provider delay and moves to backup without duplicating requests",async()=>{
  const calls=[];
  const {env,load}=harness(null,async(url,init)=>{
    const model=JSON.parse(init.body).model;
    calls.push(model);
    return Response.json({error:{code:"rate_limit_exceeded"}},{status:429,headers:{"Retry-After":model==="a/b"?"125":"90"}});
  });
  Object.assign(env,{AI_GATEWAY_API_KEY:"test",OPENAI_API_KEY:"",AI_GATEWAY_MODEL:"a/b",AI_GATEWAY_FALLBACK_MODELS:"c/d"});
  await assert.rejects(load("lib/ai/index").complete("system","test",{task:"brief-call"}),
    e=>e.status===429 && e.retryAfter>80000 && e.retryAfter<=90000);
  assert.deepEqual(calls,["a/b","c/d"]);
  const {rateLimitedRetry,makeItem,begin}=load("lib/research/work-items");
  const row=makeItem("1");
  row.attempts=4;
  rateLimitedRetry(row,Date.now()+90000);
  assert.equal(row.status,"retrying");
  assert.ok(row.retryAt-Date.now()<=240000 && row.retryAt-Date.now()>230000);
  assert.equal(begin([row]).length,0);
  row.attempts=5;
  rateLimitedRetry(row,Date.now()+90000);
  assert.equal(row.status,"needs attention");
  assert.doesNotMatch(row.message,/automatically/);
});
