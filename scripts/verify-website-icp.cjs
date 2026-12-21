const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const oldResolve = Module._resolveFilename;
const oldLoad = Module._load;
const src = path.resolve("src");
let lastWrite;
Module._load = function (id, ...rest) {
  if (id === "server-only") return {};
  if (id === "@/lib/db") return {db:{websiteIcpCache:{
    findUnique: async () => null,
    upsert: async (args) => { lastWrite = args; }
  }}};
  return oldLoad.call(this, id, ...rest);
};
Module._resolveFilename = function (id, ...rest) {
  return oldResolve.call(this, id.startsWith("@/") ? path.join(src, id.slice(2)) : id, ...rest);
};
require.extensions[".ts"] = (mod, filename) => {
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS, esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText, filename);
};
const fetchProvider = global.fetch;
let phase = "before";
global.fetch = async (address, ...rest) => {
  const u = new URL(address);
  try {
    const response = await fetchProvider(address, ...rest);
    console.info("Website ICP probe provider", {phase, host:u.hostname, endpoint:u.pathname, status:response.status});
    return response;
  } catch (error) {
    console.warn("Website ICP probe provider", {phase, host:u.hostname, endpoint:u.pathname, error:error.name});
    throw error;
  }
};
const website = "https://www.getwhitewhale.com";
async function run() {
  try { await require("./previous-website-icp.ts").websiteIcp(website, new Headers()); console.info("Previous website ICP succeeded"); }
  catch (error) { console.info("Previous website ICP failed", {name:error.name, status:error.status}); }
  phase = "after";
  const result = await require("../src/lib/campaign-intelligence-server.ts").websiteIcp(website, new Headers());
  assert.match(result.productSummary, /signal|intelligence|prospect|sales|go.to.market/i);
  assert.ok(result.targetTitles.length > 0 && result.sources.length > 0);
  assert.ok(result.sources.every((source) => new URL(source).hostname.replace(/^www\./, "") === "getwhitewhale.com"));
  assert.deepEqual(lastWrite.create.result, result);
  console.info("LIVE WHITEWHALE ICP PASSED", {offer:result.productSummary, buyerTitles:result.targetTitles, sourceCount:result.sources.length});
}
run().catch((error) => { console.error("WhiteWhale probe failed", {name:error.name,status:error.status}); process.exitCode=1; });
