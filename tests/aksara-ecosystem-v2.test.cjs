"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {analyzeIntent}=require("../netlify/functions/antara-intelligence");
const Evidence=require("../netlify/functions/aksara-evidence-audit");
const Registry=require("../netlify/functions/aksara-model-registry");
const Documents=require("../netlify/functions/aksara-document-intelligence");

test("explicit deep research gets high-depth web intent",()=>{
 const intent=analyzeIntent("Buat deep research mengenai tenaga suria",false);
 assert.equal(intent.search,true);
 assert.equal(intent.depth,"high");
 assert.equal(intent.task,"research");
});
test("explicit no web overrides topical recency keywords",()=>{
 assert.equal(analyzeIntent("Jangan cari web, terangkan berita terkini secara umum",false).search,false);
});
test("evidence domains are counted but not deemed claim verification",()=>{
 const audit=Evidence.summarize({sources:[{url:"https://www.example.org/a"},{url:"https://example.org/b"},{url:"https://another.example/c"},{url:"http://bad.example"}],toolsUsed:["tavily_search"]});
 assert.equal(audit.sourceCount,3);
 assert.equal(audit.sourceHostCount,2);
 assert.equal(audit.crossSourceCandidate,true);
 assert.equal(audit.claimAccuracyVerified,false);
 assert.equal(audit.level,"search_excerpt");
});
test("registry still excludes unsupported vision providers",()=>{
 const result=Registry.select([{id:"groq"},{id:"workers_ai"},{id:"openrouter"}],{images:true});
 assert.deepEqual(result.map(x=>x.id),["openrouter"]);
});
test("document guidance distinguishes parsing from actual execution",()=>{
 assert.match(Documents.guidance({documentName:"run.log",documentText:"error"}),/jangan reka kiraan/);
 assert.equal(Documents.guidance({}),"");
});
