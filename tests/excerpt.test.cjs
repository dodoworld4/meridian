const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const source = fs.readFileSync(path.join(__dirname, "../src/lib/research/excerpt.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);

test("markdown headings, emphasis and links become plain prose", () => {
  assert.equal(
    mod.exports.presentExcerpt("# Jennifer Smith\n\n**VP of Sales** at [Zscaler](https://zscaler.com) — leading *enterprise* teams."),
    "Jennifer Smith VP of Sales at Zscaler — leading enterprise teams.",
  );
});

test("long snippets end at a word boundary with an ellipsis", () => {
  const snippet = "Jennifer Smith is the VP of Sales at Zscaler, where she leads enterprise field teams across EMEA and has spent a decade building outbound programs.";
  const excerpt = mod.exports.presentExcerpt(snippet, 80);
  assert.ok(excerpt.endsWith("…"));
  assert.ok(excerpt.length <= 81);
  assert.ok(!/\s…$/.test(excerpt));
  assert.ok(snippet.startsWith(excerpt.slice(0, -1)));
});

test("short snippets are returned unchanged apart from whitespace", () => {
  assert.equal(mod.exports.presentExcerpt("  Short\n\nsnippet  "), "Short snippet");
});
