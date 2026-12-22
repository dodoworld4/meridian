const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../src/lib/research/queue-view.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { buildQueueView, retrySeconds } = mod.exports;

const item = (id, status, extra = {}) => ({ id, label: id, status, attempts: 1, ...extra });

test("running research queue groups items by state and numbers the waiting line", () => {
  const view = buildQueueView({
    phase: "research",
    status: "running",
    total: 5,
    saved: 1,
    items: [
      item("A", "done"),
      item("B", "running"),
      item("C", "queued"),
      item("D", "retrying", { attempts: 2, retryAt: 2000 }),
      item("E", "needs attention", { message: "No matching public evidence. Check the lead details." }),
    ],
  });
  assert.equal(view.active, true);
  assert.equal(view.outcome, "active");
  assert.deepEqual(view.counts, { saved: 1, running: 1, waiting: 1, retrying: 1, attention: 1, stopped: 0 });
  assert.deepEqual(view.now.map((row) => row.id), ["B"]);
  assert.deepEqual(view.next.map((row) => [row.id, row.position]), [["C", 1], ["D", null]]);
  assert.deepEqual(view.blocked.map((row) => row.id), ["E"]);
  assert.deepEqual(view.done.map((row) => row.id), ["A"]);
  assert.equal(view.blocked[0].message, "No matching public evidence. Check the lead details.");
  assert.equal(view.headline, "Researching leads");
  assert.equal(view.detail, "1 of 5 briefs saved · 1 in progress · 2 waiting · 1 needs attention");
  assert.equal(view.percent, 20);
});

test("cancelled research moves unfinished leads to stopped and keeps saved briefs", () => {
  const view = buildQueueView({
    phase: "research",
    status: "cancelled",
    total: 3,
    saved: 1,
    items: [item("A", "done"), item("B", "running"), item("C", "needs attention")],
  });
  assert.equal(view.active, false);
  assert.equal(view.outcome, "cancelled");
  assert.deepEqual(view.stopped.map((row) => row.id), ["B", "C"]);
  assert.equal(view.blocked.length, 0);
  assert.deepEqual(view.done.map((row) => row.id), ["A"]);
  assert.equal(view.headline, "Research stopped");
  assert.equal(view.detail, "Saved 1 of 3 briefs before stopping.");
});

test("finished research reports gaps and saved briefs without marking them as failures", () => {
  const view = buildQueueView({
    phase: "research",
    status: "completed",
    total: 4,
    saved: 3,
    failed: 1,
    items: [item("A", "done"), item("B", "done"), item("C", "done"), item("D", "needs attention")],
  });
  assert.equal(view.outcome, "completed");
  assert.equal(view.headline, "Research finished with gaps");
  assert.equal(view.detail, "3 of 4 briefs saved · 1 needs attention.");
  assert.equal(view.percent, 75);
  assert.equal(view.counts.attention, 1);
});

test("search runs describe the round and contacts found", () => {
  const running = buildQueueView({
    phase: "search",
    status: "queued",
    requested: 25,
    found: 12,
    round: 2,
    total: 1,
    items: [item("search", "queued")],
  });
  assert.equal(running.headline, "Finding leads");
  assert.equal(running.detail, "Round 3 of 8 · 12 of 25 contacts found");

  const done = buildQueueView({
    phase: "search",
    status: "completed",
    requested: 25,
    found: 25,
    round: 4,
    total: 1,
    items: [item("search", "done")],
  });
  assert.equal(done.headline, "Lead search complete");
  assert.equal(done.detail, "25 of 25 contacts found.");

  const capped = buildQueueView({
    phase: "search",
    status: "running",
    requested: 10,
    found: 4,
    round: 8,
    total: 1,
    items: [item("search", "running")],
  });
  assert.equal(capped.detail, "Round 8 of 8 · 4 of 10 contacts found");
});

test("search that exhausted retries is reported as a gap with retry copy", () => {
  const view = buildQueueView({
    phase: "search",
    status: "completed",
    requested: 25,
    found: 0,
    failed: 1,
    round: 1,
    total: 1,
    items: [item("search", "needs attention", { attempts: 5, message: "Web search is unavailable. Check search provider access and retry." })],
  });
  assert.equal(view.headline, "Lead search finished with gaps");
  assert.equal(view.detail, "0 of 25 contacts found · retry to keep searching.");
  assert.deepEqual(view.blocked.map((row) => row.id), ["search"]);
});

test("missing items fall back to saved and total counters", () => {
  const view = buildQueueView({ phase: "research", status: "running", total: 10, saved: 4, items: [] });
  assert.equal(view.total, 10);
  assert.equal(view.saved, 4);
  assert.equal(view.counts.saved, 4);
  assert.equal(view.percent, 40);
  assert.equal(view.detail, "4 of 10 briefs saved");
});

test("retry countdown rounds up and never goes negative", () => {
  assert.equal(retrySeconds(12_500, 10_000), 3);
  assert.equal(retrySeconds(10_000, 12_000), 0);
  assert.equal(retrySeconds(null, 12_000), 0);
  assert.equal(retrySeconds(12_000, 0), 0);
});
