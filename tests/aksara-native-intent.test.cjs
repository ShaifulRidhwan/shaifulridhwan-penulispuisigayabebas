"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const I=require("../netlify/functions/aksara-native-intent");
const G=require("../netlify/functions/aksara-native-chat");
const json=(action,prompt="")=>JSON.stringify({action,prompt});
test("model decisions are restricted to typed actions and bounded prompts",()=>{
 assert.deepEqual(I.parse(json("studio.generate","A graceful woman wearing an elegant gown"),"jana image wanita bergaun ayu"),{action:"studio.generate",prompt:"A graceful woman wearing an elegant gown"});
 for(const bad of [json("shell.exec","rm -rf /"),json("web.search","https://evil.test"),json("studio.generate",""),json("studio.generate","x".repeat(851)),json("studio.generate","x\nx"),'{"action":"chat","prompt":"","shell":"x"}',"not json"])assert.equal(I.parse(bad,"buat gambar bunga"),null,bad);
 for(const question of ["jangan jana gambar","buat prompt imej bunga","cara generate image","ubah imej tadi","cari gambar bunga","don't generate an image"])assert.deepEqual(I.parse(json("studio.generate","flower"),question),{action:"chat",prompt:""});
});
test("semantic provider fallback recovers invalid JSON and failed provider",async()=>{
 const seen=[];
 const decision=await I.choose({question:"Aku nak gambaran bulan",order:["gemini","groq","nvidia"],deadline:15000,now:()=>0,infer:async(provider)=>{
  seen.push(provider);
  if(provider==="gemini")throw Error("429");
  if(provider==="groq")return {reply:"bad JSON"};
  return {reply:json("studio.generate","A moonlit scene"),provider,model:"mock"};
 }});
 assert.deepEqual(seen,["gemini","groq","nvidia"]);
 assert.equal(decision.action,"studio.generate");assert.equal(decision.provider,"nvidia");
 const handoff=G.handoff(decision);assert.deepEqual(handoff.toolsUsed,[]);assert.deepEqual(handoff.sources,[]);assert.equal(handoff.researchStatus,"native_action_pending");assert.equal(handoff.nativeAction.prompt,"A moonlit scene");
});
test("no replay after cancellation or budget exhaustion",async()=>{
 const c=new AbortController();let calls=0;
 const result=await I.choose({question:"buat gambar bunga",order:["gemini","groq"],deadline:10000,now:()=>0,signal:c.signal,infer:async()=>{calls++;c.abort();return {reply:json("studio.generate","flower")};}});
 assert.equal(result,null);assert.equal(calls,1);
 const timed=await I.choose({question:"buat gambar",order:["gemini"],deadline:1000,now:()=>1000,infer:async()=>{throw Error("must not call");}});assert.equal(timed,null);
});
test("refusal recovery only buffers candidates, not actions by keyword",()=>{
 assert.equal(I.recoveryHint("jana image wanita"),true);
 assert.equal(I.refusal("Aku tak boleh jana gambar terus di sini"),true);
 assert.equal(I.refusal("Aku berjaya menjana imej"),false);
 assert.equal(I.recoveryHint("apa itu entropi"),false);
});
test("public web routing respects protected context and refusal",()=>{
 const base={purpose:"chat",episode:"",doc:"",media:[],files:[],privateContext:false};
 assert.equal(I.publicWebAllowed(base,"baca laman",{}),true);
 for(const r of [{...base,privateContext:true},{...base,media:[{}]},{...base,doc:"private"}])assert.equal(I.publicWebAllowed(r,"baca laman",{}),false);
 assert.equal(I.publicWebAllowed({...base,privateContext:true,contextFallback:true},"baca laman",{}),true);
 for(const q of ["jangan guna web","tanpa internet","without web"])assert.equal(I.publicWebAllowed(base,q,{}),false);
});
