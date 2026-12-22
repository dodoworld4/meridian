const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function load(file, mocks = {}) {
  const input = fs.readFileSync(path.join(__dirname, "../src/lib", file + ".ts"), "utf8");
  const js = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const localRequire = name => name === "./research/merge-hits" ? load("research/merge-hits") : name in mocks ? mocks[name] : require(name);
  new Function("require", "module", "exports", js)(localRequire, module, module.exports);
  return module.exports;
}

const urls = load("research/urls");
const evidence = load("lead-evidence", { "./research/urls": urls });
const icp = {
  productSummary: "Sales intelligence software", targetIndustries: ["SaaS"], targetRegions: ["United States"],
  targetTitles: ["VP Sales"], companySize: "50-200 employees", buyingSignals: ["hiring"],
};
const accountHit = { name: "Acme leadership", snippet: "Acme is a software company.", url: "https://acme.com/about", host: "acme.com", date: "" };
const personHit = { name: "Jane Smith, VP Sales at Acme", snippet: "Jane Smith is VP Sales at Acme.", url: "https://acme.com/team", host: "acme.com", date: "" };

test("discovers an account then finds an evidenced contact without requiring size or hiring proof", async () => {
  let calls = 0;
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async query => query.includes('"Acme"') ? [personHit] : [accountHit] },
    "./ai": { verifyPublicEmail: async () => null, discoveryJson: async () => ++calls === 1
      ? { accounts: [{ company: "Acme", refs: [0] }], people: [] }
      : { accounts: [], people: [{ name: "Jane Smith", title: "VP Sales", company: "Acme", refs: [0], reason: "Relevant sales leader", fit: "uncertain" }] } },
  });
  const result = await leads.sourceCampaignLeads(icp, 10, new Set(), new Headers());
  assert.equal(result.length, 1);
  assert.equal(result[0].sourceUrl, personHit.url);
  assert.match(result[0].whyMatch, /unverified/);
  assert.notDeepEqual(leads.leadSearchQueries(icp), leads.leadSearchQueries(icp, 12));
});

test("rejects invented and duplicate contacts", async () => {
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async () => [personHit] },
    "./ai": { verifyPublicEmail: async () => null, discoveryJson: async () => ({ accounts: [], people: [
      { name: "Invented Person", title: "VP Sales", company: "Acme", refs: [0], reason: "Fit", fit: "supported" },
      { name: "Jane Smith", title: "VP Sales", company: "Acme", refs: [0], reason: "Fit", fit: "supported" },
    ] }) },
  });
  assert.equal((await leads.sourceCampaignLeads(icp, 10, new Set(["jane smith|acme"]), new Headers())).length, 0);
});

test("uses explicit appointment evidence when all AI providers fail", async () => {
  const hit = { name: "Convoso Appoints Jeff Ducharme as VP of Sales to Accelerate Growth | Convoso",
    snippet: "Convoso announced the appointment.", url: "https://convoso.com/news/jeff", host: "convoso.com", date: "" };
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async () => [hit] },
    "./ai": { verifyPublicEmail: async () => null, discoveryJson: async () => null },
  });
  const result = await leads.sourceCampaignLeads(icp, 10, new Set(), new Headers());
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Jeff Ducharme");
  assert.equal(result[0].title, "VP of Sales");
  assert.equal(result[0].company, "Convoso");
  assert.equal(result[0].sourceUrl, hit.url);
});

test("attaches a publicly verified email once and checks the page where the person was found", async () => {
  const hits = [
    { name: "Jane Smith, VP Sales at Acme", snippet: "Jane Smith is VP Sales at Acme.", url: "https://acme.com/team", host: "acme.com", date: "" },
    { name: "John Doe, VP Sales at Acme", snippet: "John Doe is VP Sales at Acme.", url: "https://acme.com/leadership", host: "acme.com", date: "" },
  ];
  const checks = [];
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async () => hits },
    "./ai": {
      discoveryJson: async () => ({ accounts: [], people: [
        { name: "Jane Smith", title: "VP Sales", company: "Acme", refs: [0], reason: "Fit", fit: "supported" },
        { name: "John Doe", title: "VP Sales", company: "Acme", refs: [1], reason: "Fit", fit: "supported" },
      ] }),
      verifyPublicEmail: async (prospect, extraUrls, maxPages, deadline) => {
        checks.push({ prospect, extraUrls, maxPages, deadline });
        return { email: "jane.smith@acme.com", source: "acme.com" };
      },
    },
  });
  const result = await leads.sourceCampaignLeads(icp, 10, new Set(), new Headers());
  assert.equal(result.length, 2);
  // Discovery returns immediately; email verification is a separate step.
  assert.equal(checks.length, 0);
  await leads.enrichPublicEmails(result);
  assert.deepEqual(checks.map(c => c.extraUrls[0]).sort(), ["https://acme.com/leadership", "https://acme.com/team"]);
  assert.equal(result.filter(r => r.email === "jane.smith@acme.com").length, 1);
  assert.equal(result.find(r => r.email)?.emailSource, "acme.com");
  assert.equal(result.filter(r => !r.email).length, 1);
});

test("extraction asks only for the leads still needed", async () => {
  const prompts = [];
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async () => [personHit] },
    "./ai": {
      verifyPublicEmail: async () => null,
      discoveryJson: async (system) => { prompts.push(system); return { accounts: [], people: [] }; },
    },
  });
  await leads.sourceCampaignLeads({ ...icp, targetTitles: ["VP Sales"] }, 50, new Set(), new Headers());
  assert.ok(prompts.length >= 1);
  assert.match(prompts[0], /Return up to /);
  const match = prompts[0].match(/Return up to (\d+) accounts and (\d+) people/);
  // Never ask the model to draft more leads than the 12-per-round cap.
  assert.ok(match && Number(match[2]) <= 12);
});

test("does not infer an employer from an unrelated publisher", () => {
  const result = evidence.evidenceLeads([{ name: "With Jane Smith as VP of Sales | News Daily",
    snippet: "An interview about sales leadership.", url: "https://newsdaily.com/article", host: "newsdaily.com", date: "" }], icp);
  assert.equal(result.people.length, 0);
});

test("discovery queries use the buyer's offer, signals, pains and recent activity", () => {
  const leads = load("campaign-leads", { "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": {}, "./ai": {} });
  const buyer = { ...icp, targetIndustries: ["dental clinics"], targetRegions: ["Texas"], targetTitles: ["Office Manager"],
    buyingSignals: ["Opened a second location (press release)"], painPoints: ["No-shows waste 20% of chair time"],
    productSummary: "Automated patient recall software" };
  const queries = leads.leadSearchQueries(buyer);
  assert.ok(queries.length >= 4);
  assert.ok(queries.some(q => /dental clinics/i.test(q)));
  assert.ok(queries.some(q => /office manager/i.test(q)));
  assert.ok(queries.some(q => /second location|no-shows|patient recall/i.test(q)));
  assert.ok(queries.some(q => q.includes(String(new Date().getUTCFullYear()))));
  assert.ok(queries.every(q => q.length <= 300));
});

test("discovery searches recent activity sources but leaves role pages undated", async () => {
  const seen = [];
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async (query, options) => { seen.push({ query, options }); return []; } },
    "./ai": { verifyPublicEmail: async () => null, discoveryJson: async () => null },
  });
  await leads.sourceCampaignLeads(icp, 10, new Set(), new Headers());
  assert.ok(seen.length >= 4);
  assert.ok(seen.some(entry => entry.options.recencyDays === 240));
  assert.ok(seen.some(entry => !entry.options.recencyDays));
  assert.ok(seen.every(entry => entry.options.prospect?.icp));
});

test("ranks recent, well-supported leads ahead of stale or uncertain ones", async () => {
  const hits = [
    { name: "Northwind Labs team", snippet: "Northwind Labs' VP Sales Jordan Blake manages the revenue team.",
      url: "https://northwindlabs.com/team", host: "northwindlabs.com", date: "2021-01-05" },
    { name: "Brightline Robotics news", snippet: "Brightline Robotics' VP Sales Casey Reed is building an outbound team after a Series A.",
      url: "https://brightlinerobotics.com/news", host: "brightlinerobotics.com", date: new Date(Date.now() - 5 * 86400000).toISOString() },
  ];
  const leads = load("campaign-leads", {
    "server-only": {}, "./research/urls": urls, "./lead-evidence": evidence,
    "./research/web-search": { webSearch: async () => hits },
    "./ai": { verifyPublicEmail: async () => null, discoveryJson: async () => ({ accounts: [], people: [
      { name: "Jordan Blake", title: "VP Sales", company: "Northwind Labs", refs: [0], reason: "Fits", fit: "uncertain" },
      { name: "Casey Reed", title: "VP Sales", company: "Brightline Robotics", refs: [1], reason: "Recently hired AEs", fit: "supported" },
    ] }) },
  });
  const result = await leads.sourceCampaignLeads(icp, 10, new Set(), new Headers());
  assert.deepEqual(result.map(row => row.name), ["Casey Reed", "Jordan Blake"]);
  assert.match(result[0].whyMatch, /Recent public source/);
});

test("website campaign descriptions retain the reviewed ICP and do not duplicate it on edits", () => {
  const intelligence = load("campaign-intelligence");
  const { campaignDescription } = load("campaign-description", { "./campaign-intelligence": intelligence });
  const buyer = { website: "https://seller.com", sources: [], productSummary: "Sales intelligence software",
    targetIndustries: ["SaaS"], targetRegions: ["United States"], targetTitles: ["VP Sales"],
    companySize: "50-200 employees", painPoints: ["Manual research"], buyingSignals: ["Hiring"] };
  const brief = campaignDescription("Our launch", buyer);
  assert.match(brief, /Buyer titles: VP Sales/);
  assert.match(brief, /Offer: Sales intelligence software/);
  assert.equal(campaignDescription(brief, buyer), brief);
});
