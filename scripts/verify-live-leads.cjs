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

const {generateProspects}=require("../src/lib/ai.ts");
const http=global.fetch;
global.fetch=async (url,...rest)=>{
 const address=new URL(url);
 try {const response=await http(url,...rest);console.info("Live lead provider",{host:address.hostname,status:response.status});return response;}
 catch(error){console.info("Live lead provider transport",{host:address.hostname,error:error.name});throw error;}
};
const icp={
 productSummary:"Sales coaching software for US B2B SaaS teams",
 marketSummary:"B2B software",
 targetIndustries:["B2B SaaS"],targetTitles:["Chief Revenue Officer"],targetRegions:["United States"],companySize:"",
 buyingSignals:[],painPoints:[],pitchAngle:"Improve sales coaching",discoveryQuestions:[],
 searchQueries:["United States SaaS chief revenue officer appointments leadership", "Chief Revenue Officer B2B software team executive"]
};
(async()=>{
 const results=await generateProspects(icp,3,new Set(),new Headers());
 assert.ok(results.length>0&&results.length<=3,"Expected named and sourced prospects");
 assert.ok(results.every(r=>r.name.trim().split(/ +/).length>=2&&r.company&&r.title&&r.sourceUrl&&new URL(r.sourceUrl).protocol==="https:"));
 console.log("LIVE AI LEAD DISCOVERY PASSED", {count:results.length,role:results[0].title,sourceDomain:new URL(results[0].sourceUrl).hostname});
})().catch(error=>{console.error("Lead discovery probe failed",{name:error.name,status:error.status, detail:error instanceof require("node:assert").AssertionError ? error.message : undefined});process.exitCode=1;});
