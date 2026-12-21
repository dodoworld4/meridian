const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const source = fs.readFileSync(path.join(__dirname, "../src/lib/research/quick-brief.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);

test("source-only briefs cite matching headlines without inventing a score or trigger", () => {
  const brief = JSON.parse(mod.exports.quickBrief({ name: "Jane Smith", company: "Acme" }, [
    { title: "Acme opens a new office", snippet: "Acme news", url: "https://acme.com/news" },
    { title: "Unrelated company", snippet: "Other news", url: "https://other.com" },
  ]));
  assert.equal(brief.score, 0);
  assert.deepEqual(brief.triggerEvents, []);
  assert.deepEqual(brief.accountFacts, ["Source headline: Acme opens a new office [S1]"]);
  assert.equal(brief.urgency, "low");
});
