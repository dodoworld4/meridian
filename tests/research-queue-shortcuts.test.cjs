const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../src/lib/research/queue-shortcuts.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { resolveQueueShortcut } = mod.exports;

const active = { hasRows: true, canClear: true, canOpen: true, canRetry: true, canStart: true, canStop: true };
const key = (value, extra = {}) => resolveQueueShortcut({ key: value, ...extra }, active);

test("navigation keys move through queue rows", () => {
  assert.equal(key("j"), "next");
  assert.equal(key("J"), "next");
  assert.equal(key("ArrowDown"), "next");
  assert.equal(key("k"), "prev");
  assert.equal(key("ArrowUp"), "prev");
  assert.equal(key("j", { repeat: true }), "next");
  assert.equal(resolveQueueShortcut({ key: "j" }, { ...active, hasRows: false }), null);
});

test("Enter opens the selected brief but leaves focused buttons alone", () => {
  assert.equal(key("Enter"), "open");
  assert.equal(key("o"), "open");
  assert.equal(key("O"), "open");
  assert.equal(key("Enter", { nativeActivator: true }), null);
  assert.equal(key("Enter", { repeat: true }), null);
  assert.equal(resolveQueueShortcut({ key: "o" }, { ...active, canOpen: false }), null);
});

test("action keys respect availability", () => {
  assert.equal(key("r"), "retry");
  assert.equal(key("s"), "start");
  assert.equal(key("x"), "stop");
  assert.equal(key("Escape"), "clear");
  assert.equal(key("?"), "help");

  assert.equal(resolveQueueShortcut({ key: "r" }, { ...active, canRetry: false }), null);
  assert.equal(resolveQueueShortcut({ key: "s" }, { ...active, canStart: false }), null);
  assert.equal(resolveQueueShortcut({ key: "x" }, { ...active, canStop: false }), null);
  assert.equal(resolveQueueShortcut({ key: "Escape" }, { ...active, canClear: false }), null);
});

test("modifiers, typing, IME composition and open overlays disable shortcuts", () => {
  assert.equal(key("s", { modifier: true }), null);
  assert.equal(key("?", { editing: true }), null);
  assert.equal(key("j", { editing: true }), null);
  assert.equal(key("j", { overlayOpen: true }), null);
  assert.equal(key("x", { composing: true }), null);
  assert.equal(key("x", { repeat: true }), null);
  assert.equal(key("F5"), null);
});
