"use strict";
const {createHmac,timingSafeEqual,randomUUID}=require("node:crypto");
const Core=require("./aksara-agent-runtime"),Auto=require("./aksara-agent-auto"),Budget=require("./aksara-telegram-public-budget"),Policy=require("./aksara-agent-policy"),Format=require("./aksara-telegram-format");
const ID=/^[1-9][0-9]{0,15}$/,UUID=/^[0-9a-f-]{36}$/,TTL=420000;
const KEY=env=>/^[a-f0-9]{64}$/i.test(env.AKSARA_AGENT_STATE_KEY||"")?Buffer.from(env.AKSARA_AGENT_STATE_KEY,"hex"):null;
const pid=(raw,env)=>createHmac("sha256",env.AKSARA_TELEGRAM_WEBHOOK_SECRET||"").update("aksara-public-v1:"+raw).digest("hex").slice(0,40);
const derive=(env,id)=>createHmac("sha256",KEY(env)).update("public-job-v4:"+id).digest();
const slot=id=>"dispatch/"+id;
const enabled=(env,kind)=>env.AKSARA_TELEGRAM_PUBLIC_ENABLED==="true"&&!!KEY(env)&&(kind==="image"?env.AKSARA_TELEGRAM_PUBLIC_STUDIO_ENABLED==="true":env.AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED==="true");
function sign(body,env){return createHmac("sha256",KEY(env)).update("public-dispatch-v4\n"+body).digest("hex");}
function verify(body,sig,env,now=Date.now()){
 if(!KEY(env)||typeof sig!=="string"||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sig,"hex"),Buffer.from(sign(body,env),"hex")))return null;
 let x;try{x=JSON.parse(body);}catch(_){return null;}
 return ID.test(x?.chat||"")&&x.chat!==env.AKSARA_TELEGRAM_OWNER_ID&&UUID.test(x.job||"")&&Number.isSafeInteger(x.at)&&Math.abs(now-x.at)<=300000?x:null;
}
async function launch(chat,job,env,fetcher=fetch){
 const body=JSON.stringify({chat,job,at:Date.now()});
 try{const r=await fetcher(Auto.ORIGIN+"/.netlify/functions/aksara-public-run-background",{method:"POST",redirect:"error",headers:{"content-type":"application/json","x-aksara-public-signature":sign(body,env)},body,signal:AbortSignal.timeout(4500)});return r.status===202;}catch(_){return false;}
}
const read=(store,id)=>store.getWithMetadata(slot(id),{type:"json",consistency:"strong"});
const write=(store,id,row,data)=>store.setJSON(slot(id),data,row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
function runtime({store,env,chat,id,infer,research,now}){
 const scoped={getWithMetadata:(k,o)=>store.getWithMetadata("agent/"+id+"/"+k,o),setJSON:(k,v,o)=>store.setJSON("agent/"+id+"/"+k,v,o)};
 return Core.makeRuntime({store:scoped,env:{...env,AKSARA_AGENT_ENABLED:"true",AKSARA_TELEGRAM_OWNER_ID:chat,AKSARA_AGENT_STATE_KEY:derive(env,id).toString("hex")},infer:x=>infer({...x,ip:"tg-public-agent-"+id}),research,now});
}
function makeJobs({env=process.env,jobStore,budgetStore,cfg,infer,research,bot,studio,now=Date.now,kick=launch}){
 return {
 async command({raw,id,text,update}){
  const [verb]=text.split(/\s+/),arg=text.slice(verb.length).trim();
  if(!["/agent","/deepresearch","/image","/job","/trace","/run","/cancel","/forgetjob","/resume","/skills","/skillapprove","/skillrun","/skillforget"].includes(verb))return null;
  const kind=verb==="/image"?"image":"agent";
  if(!enabled(env,kind)&&!enabled(env,"agent")&&!enabled(env,"image"))return "Arahan tidak tersedia dalam Public Beta. Guna /help.";
  if(id!==pid(raw,env)||raw===env.AKSARA_TELEGRAM_OWNER_ID)return null;
  const store=await jobStore(),bs=await budgetStore(),r=runtime({store,env,chat:raw,id,infer,research,now});
  let row=await read(store,id),q=row?.data;
  const active=q&&["queued","running"].includes(q.state)&&q.expires>now();
  if(verb==="/job"||verb==="/trace")return q?.kind==="image"?"Studio · "+q.state.toUpperCase()+"\n"+(q.note||"Imej dihantar apabila siap."):(await r.command(verb))+(q?.note?"\nDispatch: "+q.note:"");
  if(verb==="/skills"||verb==="/skillapprove"||verb==="/skillforget")return enabled(env,"agent")?r.command(text):"Agent awam belum diaktifkan.";
  if(verb==="/cancel"||verb==="/forgetjob"){
   if(q&&active){if(!(await write(store,id,row,{...q,state:"cancelled",payload:null,note:"Dibatalkan oleh pengguna."}))?.modified)return "Tugasan sedang berubah. Cuba semula.";if(q.state==="queued")await Budget.finish(bs,q.claim,{now:now()});}
   if(verb==="/forgetjob"&&q&&!active){if(!(await write(store,id,row,{state:"deleted",job:q.job,kind:q.kind,expires:0,payload:null}))?.modified)return "Rekod sedang berubah. Cuba semula.";}
   await r.command(verb);
   return verb==="/cancel"?"Tugasan dibatalkan; panggilan yang sedang berjalan mungkin masih selesai.":"Rekod tugasan aktif dikosongkan.";
  }
  if(verb==="/run"){
   if(!active||q.state!=="queued")return "Tiada tugasan menunggu dispatch. /job untuk status.";
   if(!await Budget.valid(bs,q.claim,now()))return "Tempahan kuota luput atau perkhidmatan dijeda. /cancel sebelum tugasan baharu.";
   return await kick(raw,q.job,env)?"Dispatch diterima. /job untuk status.":"Dispatch belum disahkan. Cuba /run.";
  }
  if(!enabled(env,kind))return "Fungsi ini belum diaktifkan untuk pengguna awam.";
  if(!bot)return "Penghantaran bot belum dikonfigurasi.";
  if(active)return "Satu tugasan aktif setiap pengguna. /job atau /cancel.";
  if(verb!=="/resume"&&verb!=="/skillrun"&&(!arg||arg.length>(verb==="/deepresearch"?180:verb==="/image"?1200:1800)||Policy.PRIVATE.test(arg)))return "Masukkan objektif awam yang sesuai selepas "+verb+". Jangan hantar maklumat sulit.";
  const claim=await Budget.reserve(bs,{id,update,now:now(),cfg,units:kind==="image"?4:12,leaseMs:TTL});
  if(!claim.ok)return claim.reason==="duplicate"?null:claim.reason==="blocked"?"Akses A.I. awam akaun ini disekat.":"Tugasan belum diterima: kuota, kapasiti atau penyelenggaraan. /quota untuk semak.";
  let attached=false;
  try{
   let job,payload=null;
   if(kind==="image"){job=randomUUID();payload=Core.encrypt({prompt:arg},derive(env,id),id);}
   else{
    const cmd=verb==="/deepresearch"?"/research "+arg:verb==="/agent"?"/agent public: "+arg:text;
    const receipt=await r.command(cmd);
    if(!/^(Tugasan dimasukkan ke queue|Checkpoint disambung|Objektif kemahiran dihantar)/.test(receipt||""))return receipt;
    const s=await r.inspect();if(!s||!Auto.ACTIVE.has(s.phase))return "Tugasan tidak dapat disahkan.";job=s.id;
   }
   const next={job,kind,state:"queued",claim,expires:now()+TTL,payload};
   if(!(await write(store,id,row,next))?.modified){if(kind==="agent")await r.command("/cancel");return "Dispatch sedang sibuk. Cuba semula.";}
   attached=true;
   const accepted=await kick(raw,job,env);
   return "Tugasan "+job.slice(0,8)+" diterima · "+(kind==="image"?4:12)+" unit kuota ditempah.\n"+(accepted?"Background dispatch diterima. Hasil akan dihantar automatik.":"Dispatch belum disahkan. Guna /run.")+"\n/job · /cancel";
  }finally{if(!attached)await Budget.finish(bs,claim,{now:now()});}
 },
 async execute({chat,job}){
  if(!ID.test(chat)||chat===env.AKSARA_TELEGRAM_OWNER_ID)return "invalid";
  const id=pid(chat,env),store=await jobStore(),bs=await budgetStore();
  let row=await read(store,id),q=row?.data;
  if(!q||q.job!==job||q.state!=="queued"||q.expires<=now()||!enabled(env,q.kind))return "ignored";
  if(!await Budget.valid(bs,q.claim,now()))return "budget_unavailable";
  if(!(await write(store,id,row,{...q,state:"running"}))?.modified)return "leased";
  const alive=async()=>{const x=(await read(store,id))?.data;return x?.job===job&&x.state==="running"&&enabled(env,q.kind)&&await Budget.valid(bs,q.claim,now());};
  let ok=false,note="Tugasan gagal.",state="failed";
  try{
   if(q.kind==="image"){
    if(!studio||!await alive())return "paused";
    const {prompt}=Core.decrypt(q.payload,derive(env,id),id);
    const result=await studio({prompt,ip:"tg-public-"+id});
    if(!result?.image)throw Error("Studio unavailable");
    if(!await alive())return "cancelled";
    await bot.photo(chat,Buffer.from(result.image,"base64"),result.mime||"image/jpeg","Studio Antara · "+String(result.modelName||"FLUX").slice(0,60));ok=true;state="done";note="Imej dihantar.";
   }else{
    const r=runtime({store,env,chat,id,infer,research,now});
    await Auto.run({...r,tick:async expected=>await alive()?r.tick(expected):"disabled"},job,{progress:async phase=>{if(await alive())await bot.send(chat,"Agent "+job.slice(0,8)+" · "+phase.toUpperCase());}});
    const s=await r.inspect();if(s?.id!==job||!await alive())return "cancelled";
    if(s.phase==="done"||s.phase==="failed"){ok=s.phase==="done";state=ok?"done":"failed";note=ok?"Hasil tersedia.":"Semak /job untuk kegagalan.";await Format.sendAll(bot.send,chat,await r.command("/job"));}
    else{state="paused";note="Checkpoint terhenti. /cancel atau /resume jika gagal.";await bot.send(chat,note);}
   }
   return state;
  }catch(_){try{if(await alive())await bot.send(chat,"Tugasan tidak dapat diselesaikan atau penghantaran belum disahkan. /job untuk status.");}catch(_){}return "failed";}
  finally{
   try{row=await read(store,id);if(row?.data?.job===job&&row.data.state==="running")await write(store,id,row,{...row.data,state,note,payload:null});}catch(_){}
   try{await Budget.finish(bs,q.claim,{now:now(),ok,provider:q.kind==="image"?"workers_ai":"agent",trip:false});}catch(_){}
  }
 }
 };
}
module.exports={makeJobs,sign,verify,pid,enabled};
