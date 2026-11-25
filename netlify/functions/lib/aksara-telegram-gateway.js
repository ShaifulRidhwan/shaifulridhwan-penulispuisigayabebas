"use strict";
const { timingSafeEqual, randomBytes, createCipheriv, createDecipheriv } = require("node:crypto");
const {safeError}=require("./aksara-blob-store");
const MAX_TEXT=3500, MAX_HISTORY=8, MAX_AGE=300;
const reply=(statusCode,body)=>({statusCode,headers:{"content-type":"application/json","cache-control":"no-store"},body:JSON.stringify(body)});
const ack=()=>reply(200,{ok:true});
function equal(a,b){
 if(typeof a!=="string"||typeof b!=="string")return false;
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}
function settings(env){
 const secret=env.AKSARA_TELEGRAM_WEBHOOK_SECRET||"",owner=env.AKSARA_TELEGRAM_OWNER_ID||"";
 const key=env.AKSARA_TELEGRAM_MEMORY_KEY||"";
 return {enabled:env.AKSARA_TELEGRAM_ENABLED==="true"&&/^[A-Za-z0-9_-]{32,256}$/.test(secret)&&/^[1-9][0-9]{0,15}$/.test(owner),secret,owner,key:/^[a-fA-F0-9]{64}$/.test(key)?Buffer.from(key,"hex"):null};
}
function seal(history,key,owner){
 const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);
 cipher.setAAD(Buffer.from("aksara-telegram-v1:"+owner));
 const data=Buffer.concat([cipher.update(JSON.stringify(history),"utf8"),cipher.final()]);
 return {iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),data:data.toString("base64")};
}
function unseal(value,key,owner){
 if(!value||!key)return [];
 const decipher=createDecipheriv("aes-256-gcm",key,Buffer.from(value.iv,"base64"));
 decipher.setAAD(Buffer.from("aksara-telegram-v1:"+owner));
 decipher.setAuthTag(Buffer.from(value.tag,"base64"));
 const history=JSON.parse(Buffer.concat([decipher.update(Buffer.from(value.data,"base64")),decipher.final()]).toString("utf8"));
 if(!Array.isArray(history)||history.length>MAX_HISTORY||history.some(x=>!["user","assistant"].includes(x?.role)||typeof x.content!=="string"||x.content.length>MAX_TEXT))throw Error("Invalid memory");
 return history;
}
function send(chat,text){return reply(200,{method:"sendMessage",chat_id:chat,text:String(text).slice(0,MAX_TEXT),link_preview_options:{is_disabled:true}});}
function fresh(state,update){return !state||update.date>state.date||update.date===state.date&&update.id>state.id;}
function makeHandler({env=process.env,storeFactory,infer,agentCommand,linkCommand,sharedNotes,providerStatus,now=Date.now}){
 return async function(event){
  const cfg=settings(env);
  if(!cfg.enabled)return reply(503,{error:"Gateway disabled"});
  if(event.httpMethod!=="POST")return reply(405,{error:"POST required"});
  const headers=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));
  if(!equal(headers["x-telegram-bot-api-secret-token"],cfg.secret))return reply(403,{error:"Forbidden"});
  if(event.isBase64Encoded||typeof event.body!=="string"||Buffer.byteLength(event.body)>32768)return reply(400,{error:"Invalid update"});
  let u;try{u=JSON.parse(event.body);}catch(_){return reply(400,{error:"Invalid JSON"});}
  const m=u?.message;
  if(!Number.isSafeInteger(u?.update_id)||u.update_id<0||m?.chat?.type!=="private"||m?.from?.is_bot!==false||
   String(m?.from?.id)!==cfg.owner||String(m?.chat?.id)!==cfg.owner||
   !Number.isSafeInteger(m?.date)||Math.abs(Math.floor(now()/1000)-m.date)>MAX_AGE||
   typeof m?.text!=="string")return ack();
  const text=m.text.trim(),chat=m.chat.id,update={id:u.update_id,date:m.date};
  if(!text||text.length>MAX_TEXT)return ack();
  const stateKey="owner/"+cfg.owner;
  let phase="STORE_OPEN";
  try{
   // Read-only help is safe after owner authentication, even when persistence is down.
   if(text==="/start"||text==="/help")return send(chat,"Aksara A.I. · Telegram Gateway\nWebhook dan identiti pemilik disahkan.\n/status · /providerstatus · /public soalan · /memory on · /memory off · /reset\n/agent objektif · /research kata kunci awam · /job · /cancel · /resume · /schedule · /unschedule · /notify · /forgetjob · /agentstatus\n/skillapprove nama · /skills · /skillrun nama · /skillrollback nama · /skillforget nama\n/pair · /devicestatus · /remote · /remoteresult · /remotecancel · /unlink\n/shared on · /remember · /forget · /shared list\n/status menguji storan. Telegram bukan chat hujung-ke-hujung.");
   phase="STORE_OPEN";
   const store=await storeFactory();
   let entry,next,claimed=false;
   for(let i=0;i<5;i++){
    phase="STORE_READ";
    entry=await store.getWithMetadata(stateKey,{type:"json",consistency:"strong"});
    const old=entry?.data;
    if(!fresh(old,update))return ack();
    next={...update,memory:old?.memory===true,history:old?.history||null};
    phase="STORE_WRITE";
    const write=await store.setJSON(stateKey,next,entry?{onlyIfMatch:entry.etag}:{onlyIfNew:true});
    if(write?.modified){claimed=true;break;}
   }
   if(!claimed)return reply(503,{error:"Busy"});
   async function save(memory,history){
    const current=await store.getWithMetadata(stateKey,{type:"json",consistency:"strong"});
    if(current?.data?.id!==update.id||current?.data?.date!==update.date)return false;
    const saved=await store.setJSON(stateKey,{...update,memory,history}, {onlyIfMatch:current.etag});
    return saved?.modified===true;
   }
   phase="COMMAND";
   if(text==="/status")return send(chat,"Telegram Gateway: authenticated · storage OK\nMemory: "+(next.memory&&cfg.key?"ON (Telegram sahaja)":"OFF")+"\nAndroid: gunakan /devicestatus.\nProvider: belum diperiksa.");
   if(text==="/memory")return send(chat,"Memory: "+(next.memory&&cfg.key?"ON":"OFF")+"\n/memory on atau /memory off");
   if(text==="/providerstatus"&&providerStatus){phase="PROVIDER_STATUS";return send(chat,await providerStatus());}
   if(text==="/memory off"||text==="/reset"){
    if(!await save(false,null))return send(chat,"Memori belum dapat dipadam. Cuba semula.");
    return send(chat,"Memori Telegram dipadam dan dimatikan. Untuk nota bersama gunakan /shared off. Memori Android tidak berubah.");
   }
   if(text==="/memory on"){
    if(!cfg.key)return send(chat,"Kunci penyulitan memori belum dikonfigurasi.");
    if(!await save(true,null))return send(chat,"Memori belum dapat diaktifkan.");
    return send(chat,"Memori Telegram diaktifkan. Sehingga 8 mesej disimpan secara disulitkan, berasingan daripada Android.");
   }
   if(text.startsWith("/")&&linkCommand){const answer=await linkCommand(text);if(answer!==null)return send(chat,answer);}
   if(text.startsWith("/")&&agentCommand){const answer=await agentCommand(text);if(answer!==null)return send(chat,answer);}
   const publicMode=text.startsWith("/public ");
   if(text==="/public")return send(chat,"Format: /public soalan awam. Tiada memori, sejarah atau nota dihantar; provider boleh bertukar.");
   if(text.startsWith("/")&&!publicMode)return send(chat,"Arahan tidak disokong. Guna /help.");
   const question=publicMode?text.slice(8).trim():text;
   const history=!publicMode&&next.memory&&cfg.key?unseal(next.history,cfg.key,cfg.owner):[];
   let memoryNotes="";
   if(!publicMode&&sharedNotes){try{memoryNotes=await sharedNotes();}catch(_){return send(chat,"Nota bersama tidak dapat diperiksa. Cuba semula.");}}
   phase="INFERENCE";
   const result=await infer({question,history,memoryNotes,publicMode});
   if(!result||typeof result.reply!=="string"||!result.reply.trim())return send(chat,"Native Gateway belum berjaya menjawab. Cuba semula.");
   const answer=result.reply.trim().slice(0,MAX_TEXT-200);
   let warning="";
   if(!publicMode&&next.memory&&cfg.key){
    try{
     const saved=await save(true,seal([...history,{role:"user",content:text},{role:"assistant",content:answer}].slice(-MAX_HISTORY),cfg.key,cfg.owner));
     if(!saved)warning="\nMemori tidak dikemas kini.";
    }catch(_){warning="\nMemori tidak dikemas kini.";}
   }
   const provider=typeof result.provider==="string"?result.provider.slice(0,40):"unknown";
   const model=typeof result.model==="string"?result.model.slice(0,80):"unknown";
   return send(chat,answer+"\n\n["+provider+" · "+model+"]"+(publicMode?"\nMode awam: tiada memori disimpan.":"")+warning);
  }catch(err){
   const safe=safeError(err);
   const category=["QUOTA_GUARD","MAINTENANCE","REQUEST_INVALID","RATE_LIMIT","PROVIDER_FAILURE","PROVIDER_UNAVAILABLE","NATIVE_UNAVAILABLE","EMPTY_REPLY","PUBLIC_QUERY_REJECTED"].includes(err?.category)?err.category:"";
   const attempts=(Array.isArray(err?.attempts)?err.attempts:[]).filter(a=>["gemini","groq","workers_ai","openrouter"].includes(a.provider)&&Number.isInteger(a.status)&&a.status>=400&&a.status<=599).map(a=>a.provider+" HTTP "+a.status).slice(0,4).join(", ");
   console.warn("AKSARA_TELEGRAM",phase,{...safe,category,attempts});
   return send(chat,"Gateway gagal ["+phase+"/"+(category||safe.name)+(safe.status?" HTTP "+safe.status:"")+"]."+(attempts?"\n"+attempts:"")+(err?.retryAfterSeconds>0?"\nCuba lagi selepas "+Math.min(3600,Math.round(err.retryAfterSeconds))+" saat.":"")+(phase==="INFERENCE"?"\n/providerstatus untuk diagnostik. /public soalan untuk chat awam tanpa memori.":""));
  }
 };
}
module.exports={makeHandler,seal,unseal,settings};
