"use strict";
// Queue-only adapter. Never submit session history, never wait inside chat streaming.
// Studio integration must explicitly opt in and enforce its own request quota.
const BASE="https://aihorde.net/api/v2";
const configured=(env=process.env)=>Boolean(env.AIHORDE_API_KEY);
function headers(env){if(!configured(env))throw Object.assign(Error("AI Horde not configured"),{status:503});return {apikey:env.AIHORDE_API_KEY,"Client-Agent":"AksaraAI:1.0:Native","Content-Type":"application/json"};}
async function request(path,{env=process.env,fetchFn=fetch,signal,method="GET",body}={}){
 const res=await fetchFn(BASE+path,{method,headers:headers(env),signal,...(body?{body:JSON.stringify(body)}:{})});
 if(!res.ok)throw Object.assign(Error("AI Horde HTTP "+res.status),{status:res.status});
 return res.json();
}
async function probe(options={}){
 const start=Date.now();
 try{await request("/find_user",options);return {id:"ai_horde",status:"ready",reason:"key_verified",http:200,latencyMs:Date.now()-start,checkedAt:Date.now()};}
 catch(e){return {id:"ai_horde",status:e.status?"offline":"ready",reason:e.status?"metadata_rejected":"metadata_inconclusive",...(e.status?{http:e.status}:{}),latencyMs:Date.now()-start,checkedAt:Date.now()};}
}
function idPath(id){if(!/^[a-f0-9-]{36}$/i.test(String(id)))throw Error("Invalid job id");return encodeURIComponent(id);}
async function submitImage(prompt,options={}){
 if(typeof prompt!=="string"||!prompt.trim()||prompt.length>2000)throw Error("Invalid prompt");
 const data=await request("/generate/async",{...options,method:"POST",body:{prompt,params:{n:1,width:512,height:512,steps:20},nsfw:false,censor_nsfw:true,shared:false,r2:true}});
 idPath(data.id);return {id:data.id};
}
const status=(id,options)=>request("/generate/status/"+idPath(id),options);
const cancel=(id,options)=>request("/generate/status/"+idPath(id),{...options,method:"DELETE"});
module.exports={configured,probe,submitImage,status,cancel};
