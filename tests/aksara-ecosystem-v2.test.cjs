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

const V8=require("../netlify/functions/aksara-intelligence-v8");
const RSS=require("../netlify/functions/aksara-public-news-rss");
test("V8 resolves actual owner comparison and preserves mentioned order",()=>{
 const answer=V8.answer("Apa beza Aksara Explorer dengan Aksara Linux?");
 assert.ok(answer);
 assert.match(answer,/pengurus fail native/);
 assert.match(answer,/Aksara Kali Linux.*ARM64.*PRoot/);
 assert.match(answer,/APT\/DPKG/);
 assert.match(answer,/Native System Bridge/);
 assert.doesNotMatch(answer,/terminal Alpine ARM64|apk add/i);
 assert.ok(answer.indexOf("**Aksara Explorer**")<answer.indexOf("**Aksara Linux**"));
 assert.equal(V8.answer("Bagaimana cara pasang Aksara Linux?"),null);
 assert.equal(V8.answer("Status Aksara Linux sekarang?"),null);
 assert.match(V8.guidance("Apa fungsi Aksara Explorer?"),/REGISTRI PROJEK RASMI/);
});
test("V8 uses Malaysia calendar rollover instead of a frozen test date",()=>{
 const now=new Date("2026-11-24T16:05:00Z");
 assert.match(V8.clockAnswer("Apa tarikh hari ini?",now),/25 November 2026/);
 assert.match(V8.clockAnswer("Pukul berapa sekarang?",now),/00:05/);
 assert.match(V8.failedNews("timeout",now),/25 November 2026/);
 assert.doesNotMatch(V8.failedNews("timeout",now),/2 November 2026/);
 assert.equal(V8.clockAnswer("Pukul berapa di Tokyo?",now),null);
});
test("RSS fallback admits generic technology news but keeps AI-specific filter",()=>{
 assert.equal(RSS.eligible({question:"Apakah berita teknologi terkini? Sertakan sumber sebenar.",search:true},{}),true);
 assert.equal(RSS.eligible({question:"Berita teknologi terkini",search:true,privateContext:true},{}),false);
 assert.equal(RSS.category("Berita AI terkini"),"ai");
 assert.equal(RSS.relevantHeadline("New phone hardware reviewed"),false);
});
