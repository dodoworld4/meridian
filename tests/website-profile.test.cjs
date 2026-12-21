const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const input = fs.readFileSync(path.join(__dirname, "../src/lib/website-profile.ts"), "utf8");
const js = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);

test("builds an editable website draft from published offer and customer wording", () => {
  const profile = mod.exports.websiteProfileFromText([{ url: "https://example.com", text:
    "We provide scheduling software for hospitals and clinics. Our platform helps healthcare teams manage appointments. Privacy policy." }]);
  assert.match(profile.productSummary, /scheduling software/);
  assert.deepEqual(profile.targetIndustries, ["Healthcare"]);
  assert.deepEqual(profile.targetRegions, []);
  assert.equal(profile.companySize, "");
});

test("does not invent an offer for an unreadable page", () => {
  assert.equal(mod.exports.websiteProfileFromText([{ url: "https://example.com", text: "Sign in. Privacy policy. Accept cookies." }]), null);
});

test("suggests roles only when customer wording supports them", () => {
  const profile = mod.exports.websiteProfileFromText([{ url: "https://example.com", text:
    "We build workflow software for sales teams. Our platform provides reporting for sales leaders." }]);
  assert.ok(profile.targetTitles.includes("VP of Sales"));
  assert.deepEqual(profile.targetIndustries, []);
});
