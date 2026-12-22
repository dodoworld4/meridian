const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

const code = ts.transpileModule(fs.readFileSync("src/lib/rate-limit.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mocks = { "next/server": { NextRequest: class {}, NextResponse: { json: (body, options) => ({ body, options }) } } };
const mod = { exports: {} };
vm.runInNewContext(code, { module: mod, exports: mod.exports, require: n => mocks[n] || require(n), console });
const { rateLimit, rateLimitCheck } = mod.exports;

test("flooding fresh keys does not evict an actively blocked bucket", () => {
  const opts = { max: 1, windowMs: 60_000, blockMs: 60_000 };
  assert.equal(rateLimit("victim", opts).ok, true);
  assert.equal(rateLimit("victim", opts).ok, false);
  for (let i = 0; i < 10_200; i++) {
    assert.equal(rateLimit("flood-" + i, opts).ok, true);
  }
  assert.equal(rateLimitCheck("victim", opts).ok, false);
});
