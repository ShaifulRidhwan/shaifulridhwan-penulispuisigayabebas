"use strict";
// Explicit Gemini-only diagnostics. Synthetic data only. Never print credentials or raw upstream bodies.
const base="https://native-gateway--shaifulridhwan-penulispuisigayabebas.netlify.app";
const origin="https://shaifulridhwan-penulispuisigayabebas.netlify.app";
const plan={purpose:"chat",task:"general",effort:"low",providers:["gemini"],search:false,url:false,private:false};
const payload={nativeProtocol:1,nativePlan:plan,question:"Balas tepat dengan teks AKSARA_GEMINI_OK sahaja.",history:[],memoryNotes:"",summary:"",contextFallback:false,thoughtMode:"cahaya"};
const safeId=x=>typeof x==="string"&&/^[a-zA-Z0-9_.:-]{1,100}$/.test(x)?x:undefined;
const safeAttempts=x=>Array.isArray(x)?x.slice(0,5).map(a=>({provider:safeId(a.provider),status:Number(a.status)||0,reason:safeId(a.reason),quotaKinds:Array.isArray(a.quotaKinds)?a.quotaKinds.filter(x=>["daily","minute","second","unspecified"].includes(x)):undefined,retryAfterSeconds:Number(a.retryAfterSeconds)||undefined})):[];
async function test(path,stream){
 const started=Date.now();
 try{
  const res=await fetch(base+"/.netlify/functions/"+path,{method:"POST",headers:{"Content-Type":"application/json","Origin":origin},body:JSON.stringify(payload),signal:AbortSignal.timeout(34000),redirect:"error"});
  const raw=await res.text();
  const ndjson=stream&&/application\/x-ndjson/i.test(res.headers.get("content-type")||"");
  const frames=ndjson?raw.trim().split(/\r?\n/).filter(Boolean).map(JSON.parse):[];
  const data=ndjson?(frames.find(f=>f.type==="error")||frames.find(f=>f.type==="done")||{}):JSON.parse(raw);
  const pass=res.ok&&data.nativeProtocol===1&&data.provider==="gemini"&&typeof data.model==="string"&&data.model.length>0&&/AKSARA_GEMINI_OK/i.test(data.reply||"")&&(!stream||ndjson&&frames[0]?.type==="start"&&frames.filter(f=>f.type==="done").length===1&&!frames.some(f=>f.type==="error"));
  console.log(JSON.stringify({path,pass,http:res.status,upstreamHttp:Number(data.status)||undefined,code:safeId(data.code),provider:safeId(data.provider),model:safeId(data.model),attempts:safeAttempts(data.attempts||data.routing?.attempts),deltaFrames:frames.filter(f=>f.type==="delta").length,elapsedMs:Date.now()-started}));
  return pass;
 }catch(e){console.log(JSON.stringify({path,pass:false,error:safeId(e.name),transportCode:safeId(e.cause?.code),elapsedMs:Date.now()-started}));return false;}
}
async function verifyDeployment(){
 const expected=process.env.AKSARA_EXPECT_NATIVE_PATCH;
 if(!expected)return;
 for(let i=0;i<8;i++){
  try{
   const res=await fetch(base+"/.netlify/functions/aksara-native-chat",{method:"POST",headers:{"Content-Type":"application/json","Origin":origin},body:JSON.stringify({nativeProtocol:1,providerStatus:true,nativePlan:{purpose:"health",task:"health",effort:"low",providers:["gemini"]}}),signal:AbortSignal.timeout(8000)});
   const data=await res.json();
   if(res.ok&&data.nativePatch===expected){console.log("Deployment revision confirmed: "+expected);return;}
  }catch(_){}
  if(i<7)await new Promise(resolve=>setTimeout(resolve,10000));
 }
 throw Error("Expected gateway revision not deployed; no inference test performed.");
}
(async()=>{await verifyDeployment();const json=await test("aksara-native-chat",false);const stream=await test("aksara-native-stream",true);if(!json||!stream)process.exitCode=1;})().catch(e=>{console.error(e.message);process.exitCode=1;});
