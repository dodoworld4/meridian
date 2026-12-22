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
  const requireModule = name => {
    if (name === "@/lib/search/page") return {};
    if (name in mocks) return mocks[name];
    if (name === "@/lib/research/merge-hits") return load("src/lib/research/merge-hits.ts");
    if (name === "@/lib/research/excerpt") return load("src/lib/research/excerpt.ts");
    if (name === '@/lib/campaign-intelligence' || name === '@/lib/campaign-intelligence-server') return {};
    return require(name);
  };
  vm.runInNewContext(code, { module, exports: module.exports, require: requireModule, process: { env }, console, URL, Buffer, setTimeout, clearTimeout });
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

function preview(hits, result, qualification = {verified:true,sources:[]}, user = null) {
  return load('src/app/api/research-preview/route.ts', {
    '@/lib/ai': { verifyCompanyConstraints: async () => qualification, discoveryQueries: () => ["test"], discoveryJson: async () => result },
    '@/lib/auth': { getSessionUser: async () => user },
    '@/lib/plans': { isPaidPlan: plan => plan === 'pro' || plan === 'scale' },
    '@/lib/db': { db: { $transaction: async fn => fn({ $executeRaw: async () => 1 }) } },
    '@/lib/research/settings': { hasWebSearch: () => true },
    '@/lib/research/web-search': { webSearch: async () => hits },
    '@/lib/rate-limit': { guard: () => null, clientIp: () => 'test' },
    '@/lib/research-handoff-server': load('src/lib/research-handoff-server.ts'),
    '@/lib/validation': { parseBody: async (req, schema) => { const value = schema.safeParse(await req.json()); return value.success ? { ok: true, data: value.data } : { ok: false }; } },
  }, { SESSION_SECRET: 'local-test-only' });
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

test('sample intake saves a valid brief once and rejects conflicting retries', async () => {
  let saved;
  const api = load('src/app/api/managed-research/route.ts', {
    '@/lib/db': { db: { managedResearchOrder: {
      createMany: async ({ data }) => { if (saved) return { count: 0 }; saved = data[0]; return { count: 1 }; },
      findUnique: async () => saved,
    } } },
    '@/lib/rate-limit': { guard: () => null },
    '@/lib/validation': { parseBody: async (req, schema) => { const r = schema.safeParse(await req.json()); return r.success ? { ok: true, data: r.data } : { ok: false, error: 'Invalid brief' }; } },
  }, { MANAGED_RESEARCH_OPERATOR_ID: 'test-only' });
  const body = { id: '48ad8a19-6f47-4f6f-8ef0-298ad93fd359', offer: 'sample', email: 'qa@example.com', company: 'Example', product: 'Group health services', audience: brief };
  const send = payload => api.POST({ json: async () => payload });
  assert.equal((await send({})).status, 400);
  assert.equal((await send(body)).status, 201);
  assert.equal(saved.audience, brief);
  assert.equal((await send(body)).status, 200);
  assert.equal((await send({ ...body, audience: 'A different target buyer' })).status, 409);
});

test('signed-in campaign handoff stores person, evidence, source and suggested opener', async () => {
  let stored;
  const handoff = load('src/lib/research-handoff-server.ts');
  const result = { kind: 'prospect', name: 'Test Person', role: 'HR Head', company: 'Example India', fit: 'Matches role', opener: 'How are benefits reviewed?', excerpt: 'Test Person is HR Head at Example India.', source: { title: 'Team', url: 'https://example.com/team' } };
  const signed = handoff.issueResearchHandoff(brief, result, 'test-only');
  const api = load('src/app/api/campaigns/from-preview/route.ts', {
    '@/lib/auth': { getSessionUser: async () => ({ id: 'test-owner', plan: 'pro' }) },
    '@/lib/account': { accountForUser: async () => ({ role: 'ADMIN', account: { id: 'test-account' }, plan: 'pro', limits: { campaigns: 10 } }) },
    '@/lib/db': { db: { $transaction: async fn => fn({ $queryRaw: async () => [], campaign: { findFirst: async () => null, count: async () => 0, create: async ({ data }) => { stored = data; return { id: data.id }; } } }) } },
    '@/lib/plans': { getPlan: () => ({ campaigns: 10 }) },
    '@/lib/rate-limit': { guard: () => null },
    '@/lib/validation': { parseBody: async req => ({ ok: true, data: await req.json() }) },
    '@/lib/research-handoff-server': handoff,
    '@/lib/audit': { logAudit: async () => {}, AUDIT: { CAMPAIGN_CREATED: 'created' } },
  }, { SESSION_SECRET: 'test-only' });
  assert.equal((await api.POST({ json: async () => ({ token: signed.token }) })).status, 200);
  assert.equal(stored.userId, 'test-owner');
  assert.equal(stored.prospects.create[0].evidence, result.excerpt);
  assert.equal(stored.prospects.create[0].sourceUrl, result.source.url);
  assert.ok(stored.prospects.create[0].notes.includes(result.opener));
  assert.equal(JSON.parse(stored.previewEvidenceJson).source.url, result.source.url);
});

test('provider failure is distinct from no match', async () => {
  const api = preview([{ url: 'https://example.com/team', name: 'Team', snippet: 'A leadership profile with enough context to evaluate a named person.' }], null);
  const result = await (await api.POST(request())).json();
  assert.equal(result.kind, "source");
  assert.match(result.explanation, /no named prospect was confirmed/i);
});

test('campaign keeps a sourced person when one query fails and drops invented names', async () => {
  const sourceUrl = 'https://example.com/team';
  const person = {name:'Test Person', title:'HR Head', company:'Example India', sourceUrl, email:'test.person@example.com'};
  const ai = load('src/lib/ai.ts', { '@/lib/filters': load('src/lib/filters.ts'), '@/lib/research/web-search': { webSearch: async q => { if (q === 'bad') throw Error(); return [{name:'Example India', snippet:'Test Person HR Head test.person@example.com', url:sourceUrl, host:'example.com'}]; } }, '@/lib/ai/index': {
    complete: async () => JSON.stringify({prospects:[{...person,name:'Fake Person'},person]}),
  }});
  const people = await ai.generateProspects({searchQueries:['bad','good'],targetTitles:['HR Head'],targetIndustries:[],targetRegions:['India'],buyingSignals:[],productSummary:""},2,new Set(),{});
  assert.equal(people.length,1); assert.equal(people[0].name,person.name); assert.equal(people[0].sourceUrl,sourceUrl);
});
test('automatic sample returns three distinct people and signs all three', async () => {
  const prospects = ['First','Second','Third','Fourth'].map((n,index) => ({index,name:n+' Person',role:'HR Head',company:'Example India',quote:n+' Person is HR Head at Example India, a company hiring 300 employees.',fit:'Matches HR role in India',opener:'How are benefits reviewed?'}));
  const hits = prospects.map(p => ({url:'https://example.com/'+p.index,name:p.company,snippet:p.quote}));
  const data = await (await preview(hits,{prospects:[prospects[0],...prospects]}).POST(request())).json();
  const saved = load('src/lib/research-handoff-server.ts').verifyResearchHandoff(data.token,'local-test-only');
  assert.deepEqual([saved.result,...saved.result.additional].map(p=>p.name),prospects.slice(0,3).map(p=>p.name));
});

test('company qualification requires both sourced size and recent hiring', async () => {
  const size = 'Example India employs 500 people worldwide.';
  const hiring = 'Example India is hiring engineers for its Mumbai office.';
  const date = new Date().toISOString().slice(0,10);
  let missing = false;
  const ai = load('src/lib/ai.ts', {'@/lib/filters':load('src/lib/filters.ts'), '@/lib/research/web-search': { webSearch: async () => [{name:'Example India workforce',snippet:size,url:'https://example.com/about',date},{name:'Example India careers',snippet:hiring,url:'https://example.com/jobs',date}] }, '@/lib/ai/index': {
    complete: async () => JSON.stringify({size:{index:0,quote:size,min:500,max:500},...(missing?{}:{hiring:{index:1,quote:hiring,date}})})
  }});
  const brief = 'Find companies with 200 to 1000 employees actively hiring';
  assert.equal((await ai.verifyCompanyConstraints('Example India',brief,new Headers())).verified,true);
  missing = true;
  assert.equal((await ai.verifyCompanyConstraints('Example India',brief,new Headers())).verified,false);
});

test('discovery uses short role and location searches for constrained briefs', () => {
  const ai = load('src/lib/ai.ts', {'@/lib/filters':load('src/lib/filters.ts'), '@/lib/ai/index':{}, '@/lib/research/web-search':{}});
  const queries = ai.discoveryQueries(brief);
  assert.ok(queries.length >= 3);
  assert.ok(queries.every(q => q.includes('India') && q.length < 120));
  assert.ok(queries.some(q => /chief human resources officer/i.test(q)));
  assert.ok(queries.some(q => /hiring careers/i.test(q)));
});

test('failed company checks explain empty results without returning an unverified prospect', async () => {
  const quote = 'Test Person is HR Head at Example India, leading the human resources team.';
  const person = {index:0,name:'Test Person',role:'HR Head',company:'Example India',quote,fit:'HR leader in India',opener:'How do you review employee benefits?'};
  const api = preview([{url:'https://example.com/team',name:'Team',snippet:quote}], {prospects:[person]}, {verified:false,sources:[],reasons:['Recent hiring could not be verified with dated evidence.']});
  const data = await (await api.POST(request())).json();
  assert.equal(data.kind,'candidate');
  assert.match(data.explanation,/Recent hiring/);
  assert.equal(data.name,'Test Person');
  assert.match(data.missing.join(' '),/Recent hiring/);
});
test('editable targeting replaces original constraints in the signed handoff', async () => {
  const api = preview([], {prospects:[]});
  const response = await api.POST({json:async()=>({brief,targeting:{role:'CTO',location:'Canada',industry:'software',size:'any',hiring:false}})});
  const data = await response.json();
  const saved = load('src/lib/research-handoff-server.ts').verifyResearchHandoff(data.token,'local-test-only');
  assert.match(saved.brief,/CTO.*Canada/);
  assert.doesNotMatch(saved.brief,/India|hiring|1000/);
});
test('invalid targeting is rejected before research', async () => {
  const response = await preview([],null).POST({json:async()=>({brief,targeting:{role:'',location:'Canada',industry:'',size:'any',hiring:false}})});
  assert.equal(response.status,400);
});

test('paid preview bypasses the daily research budget', async () => {
  const api = preview([], {prospects:[]}, {verified:true,sources:[]}, {id:'paid-test',plan:'pro'});
  const data = await (await api.POST(request())).json();
  assert.equal(data.kind,'empty');
});

test("buyer searches expand executive titles without confusing 'us' for a country", () => {
  const ai = load('src/lib/ai.ts', {'@/lib/filters':load('src/lib/filters.ts'), '@/lib/ai/index':{}, '@/lib/research/web-search':{}});
  const queries = ai.discoveryQueries("We sell software for CFOs at software companies in the U.S.");
  assert.ok(queries.every(q => q.includes("United States")));
  assert.ok(queries.some(q => q.includes("chief financial officer")));
  assert.ok(ai.discoveryQueries("Find us CFOs at companies in Canada").every(q => q.includes("Canada")));
});
