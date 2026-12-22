const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const XLSX = require("xlsx");

const source = ts.transpileModule(fs.readFileSync("src/lib/lead-import.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = { exports: {} };
vm.runInNewContext(source, { module: mod, exports: mod.exports, require });
const { parseLeadText, parseLeadFile, rowsToImport, mapColumn } = mod.exports;
const plain = value => JSON.parse(JSON.stringify(value));

test("CSV handles BOM, title rows, quoted fields and split names", async () => {
  const parsed = await parseLeadText('\uFEFFProspect export\nFirst Name,Last Name,Company Name,Work Email,Job Title\nJane,Cooper,"Acme, Inc",jane@example.com,Director');
  assert.deepEqual(plain(rowsToImport(parsed.rows, parsed.mapping))[0], {
    name: "Jane Cooper", company: "Acme, Inc", title: "Director", email: "jane@example.com",
  });
});
test("pasted tab and semicolon separated data", async () => {
  for (const text of ["Name\tCompany\nJane\tAcme", "Name;Company\nJane;Acme"]) {
    const parsed = await parseLeadText(text);
    assert.equal(rowsToImport(parsed.rows, parsed.mapping)[0].company, "Acme");
  }
});
test("Excel reads a nonempty worksheet with a title row", async () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([]), "Empty");
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ["Sales list"], ["Full Name", "Company", "LinkedIn URL"], ["Jane Cooper", "Acme", "https://example.com/jane"],
  ]), "Leads");
  const buf = XLSX.write(book, { type: "buffer", bookType: "xlsx" });
  const parsed = await parseLeadFile({ name: "leads.xlsx", arrayBuffer: async () => buf });
  assert.equal(rowsToImport(parsed.rows, parsed.mapping)[0].linkedinUrl, "https://example.com/jane");
});
test("duplicate headers remain selectable and empty files fail", async () => {
  const parsed = await parseLeadText("Name,Email,Email\nJane,a@example.com,b@example.com");
  assert.equal(parsed.headers.length, 3);
  assert.notEqual(parsed.headers[1], parsed.headers[2]);
  assert.equal(mapColumn("name", ["Company Name"]), null);
  await assert.rejects(parseLeadText("Name,Company"));
});

test("import API deduplicates and enforces the remaining campaign allowance", async () => {
  const path = "src/app/api/campaigns/[id]/import/route.ts";
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const writes = [];
  const db = {
    campaign: { findUnique: async () => ({ userId: "u", accountId: "a", name: "Campaign", status: "draft" }), update: x => x },
    prospect: {
      findMany: async () => [{ name: "Jane", company: "Acme", email: "j@example.com", source: "csv" }],
      createMany: x => { writes.push(x.data); return x; },
    },
    activityEvent: { createMany: x => x },
    $executeRaw: async () => 1,
    $queryRaw: async () => [],
    $transaction: async (arg) => (typeof arg === "function" ? arg(db) : Promise.all(arg)),
  };
  const mocks = {
    "next/server": { NextResponse: { json: (body, options) => ({ body, options }) } },
    "@/lib/db": { db }, "@/lib/auth": { getSessionUser: async () => ({ id: "u" }) },
    "@/lib/account": { accountForUser: async () => ({ role: "ADMIN", account: { id: "a" }, plan: "trial", limits: { csvLeadsPerCampaign: 2 } }) },
    "@/lib/validation": { parseBody: async req => ({ ok: true, data: req }) },
    "@/lib/rate-limit": { guard: () => null },
    "@/lib/audit": { logAudit: async () => {}, AUDIT: { CAMPAIGN_IMPORTED: "import" } },
  };
  const mod = { exports: {} };
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: n => mocks[n] || require(n), console });
  const response = await mod.exports.POST({ rows: [
    { name: "Jane", company: "Acme" }, { name: "Bob", email: "b@example.com" },
    { name: "Bob", email: "b@example.com" }, { name: "Sam" }, { company: "Missing" },
  ] }, { params: Promise.resolve({ id: "c" }) });
  assert.equal(response.body.inserted, 1);
  assert.equal(response.body.duplicates, 2);
  assert.equal(response.body.truncated, 1);
  assert.equal(response.body.skipped, 1);
  assert.equal(writes[0][0].name, "Bob");
});
