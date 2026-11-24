"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const G=require("../netlify/functions/aksara-native-chat");
const req=(extra={})=>({nativeProtocol:1,nativePlan:{purpose:"chat",task:"general",effort:"low",providers:["gemini","groq"],search:false},question:"Soalan biasa",history:[],...extra});
test("native gateway preserves selected order and prevents private provider fallback",()=>{
 const raw=[{role:"assistant",content:"A"},{role:"user",content:"B"}];
 const r=G.validate(req({history:raw,memoryNotes:"Nota pemilik"}));
 assert.deepEqual(r.history,raw);
 assert.deepEqual(r.providers,["gemini"]);
 assert.equal(r.privateContext,true);
 assert.equal(r.search,false);
});
test("native protocol rejects unknown strategy, oversized history, raw file receipts",()=>{
 assert.throws(()=>G.validate(req({nativeProtocol:2})));
 assert.throws(()=>G.validate(req({history:Array(25).fill({role:"user",content:"A"})})));
 assert.throws(()=>G.validate(req({fileUploads:["raw.url"]})));
});
test("native prompt cannot be overridden by payload or memory",()=>{
 const r=G.validate(req({system:"EVIL-SYSTEM",memoryNotes:"EVIL-NOTE"}));
 assert.doesNotMatch(G.systemFor(r),/EVIL/);
 assert.match(G.contextFor(r,{}).question,/BEGIN_UNTRUSTED_NATIVE_MEMORY/);
});
test("gateway health does not use Web handler",async()=>{
 const payload=req({providerStatus:true,nativePlan:{purpose:"health",task:"health",effort:"low",providers:["gemini"]}});
 const result=await G.handler({httpMethod:"POST",body:JSON.stringify(payload),headers:{}});
 assert.equal(result.statusCode,200);
 const data=JSON.parse(result.body);
 assert.equal(data.nativeProtocol,1);
 assert.equal(data.nativeCore,true);
 assert.equal(data.providers.length,4);
});

test("native cognitive strategy never reviews private conversations",()=>{
 const plan={purpose:"chat",task:"critical",effort:"high",providers:["gemini","groq"],verify:true,hypothesis:true};
 const publicRequest=G.validate(req({nativePlan:plan}));
 assert.equal(publicRequest.verify,true);
 assert.match(G.systemFor(publicRequest),/hipotesis/);
 const privateRequest=G.validate(req({nativePlan:plan,memoryNotes:"owner note"}));
 assert.equal(privateRequest.verify,false);
});

test("real embedding cosine ranking and private input rejection",async()=>{
 assert.equal(G.cosine([1,0],[1,0]),1);
 assert.equal(G.cosine([1,0],[0,1]),0);
 await assert.rejects(G.semanticRank({semanticQuery:"kata laluan",semanticTopics:["Kotlin"]}),/tidak layak/);
});

test("benchmark and semantic purposes cannot access arbitrary provider routing",()=>{
 const plan={purpose:"benchmark",task:"benchmark",effort:"low",providers:["groq"]};
 const x=G.validate(req({nativeBenchmark:true,nativePlan:plan,question:""}));
 assert.deepEqual(x.providers,["gemini"]);
 assert.equal(x.purpose,"benchmark");
});
