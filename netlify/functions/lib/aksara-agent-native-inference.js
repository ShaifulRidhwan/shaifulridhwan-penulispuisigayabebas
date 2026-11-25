"use strict";
const native=require("../aksara-native-chat");
const providers=["gemini","groq","workers_ai","openrouter"];
// Reject obviously sensitive input on the explicitly stateless public route.
const PRIVATE=/\b(password|kata laluan|secret|api key|token|medical|kesihatan|diagnosis|alamat|nombor telefon|peribadi|bank|credential|private key|kad pengenalan|nric|passport|pasport|otp|pin number|access key|authorization|bearer)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{6,}\b/i;
function failure(r,data){
 const status=Number(r.statusCode)||503;
 const attempts=(Array.isArray(data?.attempts)?data.attempts:[]).filter(a=>providers.includes(a?.provider)&&Number.isInteger(a.status)&&a.status>=400&&a.status<=599).slice(0,4);
 const retryAfterSeconds=Number(data?.retryAfterSeconds);
 const message=typeof data?.error==="string"?data.error:"";
 const category=/kawalan kuota|had atau kawalan/i.test(message)?"QUOTA_GUARD":/penyelenggaraan/i.test(message)?"MAINTENANCE":status===400?"REQUEST_INVALID":status===429?"RATE_LIMIT":attempts.length?"PROVIDER_FAILURE":/cooldown|tidak dikonfigurasi/i.test(message)?"PROVIDER_UNAVAILABLE":"NATIVE_UNAVAILABLE";
 return Object.assign(Error("Native inference unavailable"),{status,category,attempts,retryAfterSeconds:Number.isFinite(retryAfterSeconds)?Math.max(0,Math.min(3600,Math.round(retryAfterSeconds))):0});
}
async function call(body,signal,ip){
 const r=await native.handler({httpMethod:"POST",headers:{"x-nf-client-connection-ip":ip||"aksara-agent-owner"},body:JSON.stringify(body),signal});
 let data;try{data=JSON.parse(r.body);}catch(_){throw failure(r,{});}
 if(r.statusCode!==200)throw failure(r,data);
 return data;
}
function route({question,history=[],memoryNotes="",publicMode=false,routing="auto",media=[]}){
 const sensitive=PRIVATE.test(question)||history.some(m=>PRIVATE.test(m.content))||!!memoryNotes||media.length>0;
 const contextFallback=!sensitive&&routing==="context"&&history.length>0;
 const stateless=publicMode||(!sensitive&&routing!=="private"&&!history.length);
 return {sensitive,contextFallback,stateless,providers:stateless||contextFallback?providers:["gemini"]};
}
async function infer({question,history=[],memoryNotes="",signal,ip="aksara-agent-owner",effort="low",publicMode=false,routing="private",media=[],outputBudget=1200}){
 if(publicMode&&PRIVATE.test(question))throw Object.assign(Error("Public query rejected"),{status:400,category:"PUBLIC_QUERY_REJECTED"});
 const policy=route({question,history,memoryNotes,publicMode,routing,media});
 const body={nativeProtocol:1,question,history:publicMode?[]:history,memoryNotes:publicMode?"":memoryNotes.slice(0,8000),media:publicMode?[]:media,contextFallback:policy.contextFallback,nativePlan:{purpose:"chat",task:"general",effort,providers:policy.providers,private:!policy.stateless,contextFallback:policy.contextFallback,search:false,url:false,verify:false,outputBudget:Math.max(600,Math.min(2500,Number(outputBudget)||1200))}};
 let data,contextOmitted=false;
 try{data=await call(body,signal,ip);}catch(err){
  // In auto mode only, retry with current nonsensitive question, never previous messages/notes/media.
  if(routing!=="auto"||publicMode||policy.sensitive||!history.length||!["PROVIDER_FAILURE","PROVIDER_UNAVAILABLE","RATE_LIMIT"].includes(err.category)||signal?.aborted)throw err;
  contextOmitted=true;
  data=await call({...body,history:[],memoryNotes:"",contextFallback:false,nativePlan:{...body.nativePlan,private:false,providers,contextFallback:false}},signal,ip);
 }
 if(typeof data.reply!=="string"||!data.reply.trim())throw Object.assign(Error("Empty inference"),{status:502,category:"EMPTY_REPLY"});
 return {reply:data.reply.slice(0,12000),truncated:data.reply.length>12000,provider:String(data.provider||"unknown").slice(0,40),model:String(data.model||"unknown").slice(0,100),contextOmitted};
}
async function research({query,signal}){
 const body={nativeProtocol:1,question:"cari sumber awam: "+query,history:[],nativePlan:{purpose:"chat",task:"research",effort:"low",providers,private:false,search:true,publicQuery:query,url:false,verify:false,outputBudget:1200}};
 const data=await call(body,signal);
 return {sources:data.sources||[],status:data.researchStatus,reply:data.reply};
}
async function health({signal,ip}={}){
 const data=await call({nativeProtocol:1,providerStatus:true,nativePlan:{purpose:"health",task:"health",effort:"low",providers:["gemini"],private:true}},signal,ip);
 const rows=(data.providers||[]).filter(p=>providers.includes(p.id)).map(p=>p.id+": "+(["online","ready","off","offline","degraded"].includes(p.status)?p.status:"unknown")+(Number.isInteger(p.http)?" · HTTP "+p.http:"")+(Number.isInteger(p.retryAfterSeconds)?" · cooldown "+p.retryAfterSeconds+"s":"")+(p.id==="gemini"&&Array.isArray(p.pool)?" · "+p.pool.length+" slot configured":""));
 return "Native Gateway provider status (konfigurasi/telemetri, bukan ujian inference baharu)\n"+rows.join("\n")+"\nRouting: /routing auto | context | private. Nota bersama dan media kekal Gemini sahaja.";
}
module.exports={infer,research,health,failure,route};
