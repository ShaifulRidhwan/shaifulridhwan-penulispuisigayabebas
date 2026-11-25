"use strict";
const {createHmac,timingSafeEqual}=require("node:crypto");
const ORIGIN="https://native-gateway--shaifulridhwan-penulispuisigayabebas.netlify.app";
const ACTIVE=new Set(["research","plan","work","review"]);
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function key(env){const k=env.AKSARA_AGENT_STATE_KEY||"";return /^[a-fA-F0-9]{64}$/.test(k)?Buffer.from(k,"hex"):null;}
function sign(body,env=process.env){const k=key(env);if(!k)throw Error("Agent key missing");return createHmac("sha256",k).update("aksara-agent-auto-v1\n").update(body).digest("hex");}
function verify(body,signature,env=process.env,now=Date.now()){
 if(!key(env)||typeof signature!=="string"||!/^[a-f0-9]{64}$/.test(signature)||!timingSafeEqual(Buffer.from(signature,"hex"),Buffer.from(sign(body,env),"hex")))return null;
 let data;try{data=JSON.parse(body);}catch(_){return null;}
 return idPattern.test(data?.id||"")&&Number.isSafeInteger(data?.at)&&Math.abs(now-data.at)<=300000?data.id:null;
}
async function launch(id,env=process.env,fetcher=fetch){
 if(!idPattern.test(id)||!key(env)||env.AKSARA_AGENT_ENABLED!=="true")return false;
 const body=JSON.stringify({id,at:Date.now()});
 try{const res=await fetcher(ORIGIN+"/.netlify/functions/aksara-agent-run-background",{method:"POST",headers:{"content-type":"application/json","x-aksara-agent-signature":sign(body,env)},body,redirect:"error",signal:AbortSignal.timeout(4500)});return res.status===202;}catch(_){return false;}
}
async function run(runtime,id,{progress=async()=>{},sleep=ms=>new Promise(r=>setTimeout(r,ms)),clock=Date.now}={}){
 const start=clock();let previous="";
 for(let k=0;k<14&&clock()-start<360000;k++){
  const state=await runtime.inspect();
  if(!state||state.id!==id||state.phase==="cancelled")return "cancelled_or_superseded";
  if(!ACTIVE.has(state.phase)){
   if(["done","failed"].includes(state.phase))return runtime.tick(id);
   return state.phase;
  }
  const result=await runtime.tick(id);
  if(["leased","race","cancelled_or_superseded","disabled","idle"].includes(result))return result;
  const current=await runtime.inspect();
  if(!current||current.id!==id||current.phase==="cancelled")return "cancelled_or_superseded";
  if(["done","failed"].includes(current.phase))return runtime.tick(id);
  if(current.phase!==state.phase&&current.phase!==previous){previous=current.phase;try{await progress(current.phase,id);}catch(_){}}
  else if(current.phase===state.phase){const wait=Math.max(16000,(current.retryAfter||0)*1000);if(clock()-start+wait>=360000)return "checkpoint_paused";await sleep(wait);}
 }
 return "checkpoint_paused";
}
module.exports={launch,sign,verify,run,ACTIVE,ORIGIN};
