const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(path, mocks = {}, env = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require: name => name in mocks ? mocks[name] : require(name), process: { env }, console, URL, Buffer, setTimeout, clearTimeout });
  return module.exports;
}
const csv = load('src/lib/csv.ts');
const exportsLib = load('src/lib/research-export.ts');

test('export preserves sources, multiline drafts and escaped spreadsheet formulas', () => {
  const fields = exportsLib.researchExportFields({ evidence: '# Hiring', sourceUrl: 'https://example.com/team', notes: '=IMPORTXML("bad")', briefJson: JSON.stringify({ sources: [{ url: 'https://example.com/team' }, { url: 'javascript:bad' }, null], emailDraft: { subject: 'Hello, there', body: 'Line one\nLine "two"' }, callOpeners: [{ text: 'Question?' }] }) });
  assert.equal(fields[1], 'https://example.com/team');
  assert.equal(fields[3], 'Line one\nLine "two"');
  const parsed = require('papaparse').parse(fields.map(csv.csvEscape).join(',')).data[0];
  assert.equal(parsed[3], fields[3]);
  assert.ok(parsed[5].startsWith("'="));
  assert.equal(exportsLib.researchExportFields({ briefJson: 'broken' }).length, 6);
});

test('evidence renders headings and links, blocks HTML, images and executable URLs', () => {
  const { EvidenceText } = load('src/components/meridian/evidence-text.tsx');
  const html = renderToStaticMarkup(React.createElement(EvidenceText, { children: '## Hiring evidence\n\n**Named role** [Source](https://example.com)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert) ![tracking](https://example.com/pixel)' }));
  assert.ok(html.includes('<h2>Hiring evidence</h2>'));
  assert.ok(html.includes('href="https://example.com/"'));
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('javascript:'));
});

function preview(hits, result) {
  return load('src/app/api/research-preview/route.ts', {
    '@/lib/ai': { chatJson: async () => result },
    '@/lib/auth': { getSessionUser: async () => null },
    '@/lib/db': { db: { $transaction: async fn => fn({ $executeRaw: async () => 1 }) } },
    '@/lib/llm': { tavilySearch: async () => hits },
    '@/lib/rate-limit': { guard: () => null, clientIp: () => 'test' },
    '@/lib/research-handoff-server': load('src/lib/research-handoff-server.ts'),
    '@/lib/validation': { parseBody: async (req, schema) => { const value = schema.safeParse(await req.json()); return value.success ? { ok: true, data: value.data } : { ok: false }; } },
  }, { SESSION_SECRET: 'local-test-only', TAVILY_API_KEY: 'mock-not-a-key' });
}
const brief = 'I sell group health to HR heads at 200 to 1000 employee Indian companies that are hiring.';
const request = () => ({ json: async () => ({ brief }) });
test('generic CHRO article returns no match, never a source disguised as a prospect', async () => {
  const api = preview([{ url: 'https://example.com/chro', name: 'What is a CHRO?', snippet: 'A chief human resources officer is responsible for human resources strategy and leadership.' }], { noMatch: true });
  assert.equal((await (await api.POST(request())).json()).kind, 'empty');
});
test('invented name or quote is rejected', async () => {
  const api = preview([{ url: 'https://example.com/team', name: 'Team', snippet: 'A chief human resources officer is responsible for human resources strategy and leadership.' }], { index: 0, name: 'Test Person', role: 'HR Head', company: 'Example', quote: 'Test Person is HR Head at Example.', fit: 'Matching role and company.', opener: 'How are benefits evaluated?' });
  assert.equal((await (await api.POST(request())).json()).kind, 'empty');
});
test('named evidence-backed match retains its source and opener in signed handoff', async () => {
  const quote = 'Test Person is HR Head at Example India, a 500 employee company hiring engineers.';
  const api = preview([{ url: 'https://example.com/team', name: 'Example India team', snippet: quote }], { index: 0, name: 'Test Person', role: 'HR Head', company: 'Example India', quote, fit: 'HR head at an Indian company with 500 employees and hiring activity.', opener: 'How are you reviewing group benefits as the team grows?' });
  const result = await (await api.POST(request())).json();
  assert.equal(result.kind, 'prospect');
  const saved = load('src/lib/research-handoff-server.ts').verifyResearchHandoff(result.token, 'local-test-only');
  assert.equal(saved.result.source.url, 'https://example.com/team');
  assert.equal(saved.result.opener, result.opener);
});
test('CRM mutations cannot report a simulated success', async () => {
  const api = load('src/app/api/crm/route.ts', { '@/lib/auth': { getSessionUser: async () => ({ id: 'test' }), unauthorized: () => new Response(null, { status: 401 }) } });
  assert.equal((await api.POST({})).status, 501);
  assert.equal((await api.PUT({})).status, 501);
  assert.ok((await (await api.GET({})).json()).syncs.every(s => !s.connected && s.syncedCount === 0));
});
