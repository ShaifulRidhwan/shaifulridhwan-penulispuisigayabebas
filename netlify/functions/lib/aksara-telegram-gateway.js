"use strict";
const { timingSafeEqual, randomBytes, createCipheriv, createDecipheriv } = require("node:crypto");
const {safeError}=require("./aksara-blob-store");
const UX=require("./aksara-telegram-experience");
const Formatter=require("./aksara-telegram-format");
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
function send(chat,text,markup){return reply(200,{method:"sendMessage",chat_id:chat,text:String(text).slice(0,MAX_TEXT),link_preview_options:{is_disabled:true},...(markup?{reply_markup:markup}:{})});}
function fresh(state,update){return !state||update.date>state.date||update.date===state.date&&update.id>state.id;}
function makeHandler({env=process.env,storeFactory,infer,agentCommand,linkCommand,sharedNotes,providerStatus,bot,stepAgent,publicHandler,sandboxHandler,now=Date.now}){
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
   !Number.isSafeInteger(m?.from?.id)||m.from.id<=0||m?.chat?.id!==m.from.id||
   !Number.isSafeInteger(m?.date)||Math.abs(Math.floor(now()/1000)-m.date)>MAX_AGE||
   (typeof m?.text!=="string"&&!m?.photo&&!m?.voice&&!m?.audio&&!m?.document))return ack();
  if(String(m.from.id)!==cfg.owner){
   if(!publicHandler)return ack();
   try{const answer=await publicHandler({message:m,update:{id:u.update_id,date:m.date}});return typeof answer==="string"&&answer?send(m.chat.id,answer):answer&&typeof answer.text==="string"?send(m.chat.id,answer.text,answer.replyMarkup):ack();}catch(_){return ack();}
  }
  if(sandboxHandler){
   try{const result=await sandboxHandler({message:m,update:{id:u.update_id,date:m.date}});if(result!==null&&result!==undefined){const a=result.answer;return typeof a==="string"&&a?send(m.chat.id,a):a&&typeof a.text==="string"?send(m.chat.id,a.text,a.replyMarkup):ack();}}
   catch(_){return send(m.chat.id,"Sandbox state belum dapat diperiksa. Owner commands tidak dijalankan. Cuba /publictest off.");}
  }
  const attachment=!!(m.photo||m.voice||m.audio||m.document);
  const original=typeof m.text==="string"?m.text.trim():typeof m.caption==="string"?m.caption.trim():m.voice||m.audio?"Transkripsikan audio ini dan tandakan bahagian yang tidak jelas.":"Analisis lampiran ini berdasarkan kandungannya.";
  const text=attachment?original:UX.natural(original),chat=m.chat.id,update={id:u.update_id,date:m.date};
  if(!text||text.length>MAX_TEXT)return ack();
  const stateKey="owner/"+cfg.owner;
  async function formatted(value){
   const text=Formatter.format(value),parts=Formatter.split(text);
   if(parts.length===1)return send(chat,parts[0]);
   if(!bot)return send(chat,parts[0]+"\n[Output panjang; penghantaran berbilang belum tersedia]");
   try{for(let k=0;k<parts.length-1;k++)await bot.send(chat,"["+(k+1)+"/"+parts.length+"]\n"+parts[k]);return send(chat,"["+parts.length+"/"+parts.length+"]\n"+parts.at(-1));}
   catch(_){return send(chat,"Penghantaran sebahagian tidak dapat disahkan. Gunakan /job untuk hasil agent atau ulang soalan chat.");}
  }
  let phase="STORE_OPEN";
  try{
   // Read-only help is safe after owner authentication, even when persistence is down.
   if(!attachment&&(text==="/start"||text==="/help"))return send(chat,"Aksara A.I. · Telegram Gateway\nWebhook dan identiti pemilik disahkan.\n/status · /providerstatus · /routing · /menu · /publictest · /publicmenu · /publicstats · /publicpause · /publicresume · /publicusers · /publicblock ID · /publicunblock ID · /publiclimit ID n · /public soalan · /memory on · /memory off · /reset\n/agent objektif · /research kata kunci awam · /job · /run · /step · /trace · /cancel · /resume · /schedule · /unschedule · /notify · /forgetjob · /agentstatus\n/skillapprove nama · /skills · /skillrun nama · /skillrollback nama · /skillforget nama\n/pair · /devicestatus · /remote · /remoteresult · /remotecancel · /unlink\n/shared on · /remember · /forget · /shared list\n/status menguji storan. Telegram bukan chat hujung-ke-hujung.");
   phase="STORE_OPEN";
   const store=await storeFactory();
   let entry,next,claimed=false;
   for(let i=0;i<5;i++){
    phase="STORE_READ";
    entry=await store.getWithMetadata(stateKey,{type:"json",consistency:"strong"});
    const old=entry?.data;
    if(!fresh(old,update))return ack();
    next={...update,memory:old?.memory===true,history:old?.history||null,routing:["auto","context","private"].includes(old?.routing)?old.routing:"auto",lastProvider:old?.lastProvider||"",lastModel:old?.lastModel||""};
    phase="STORE_WRITE";
    const write=await store.setJSON(stateKey,next,entry?{onlyIfMatch:entry.etag}:{onlyIfNew:true});
    if(write?.modified){claimed=true;break;}
   }
   if(!claimed)return reply(503,{error:"Busy"});
   async function save(memory,history,extra={}){
    const current=await store.getWithMetadata(stateKey,{type:"json",consistency:"strong"});
    if(current?.data?.id!==update.id||current?.data?.date!==update.date)return false;
    const saved=await store.setJSON(stateKey,{...current.data,...extra,...update,memory,history}, {onlyIfMatch:current.etag});
    return saved?.modified===true;
   }
   phase="COMMAND";
   if(!attachment&&text==="/status")return send(chat,"Telegram Gateway: authenticated · storage OK\nMemory: "+(next.memory&&cfg.key?"ON (Telegram sahaja)":"OFF")+"\nRouting: "+next.routing+"\nAndroid: gunakan /devicestatus.\nProvider terakhir: "+(next.lastProvider?next.lastProvider+" · "+next.lastModel:"belum ada"));
   if(!attachment&&text==="/routing")return send(chat,"Routing: "+next.routing+"\n/routing auto: Multi A.I. untuk soalan umum; sejarah boleh ditinggalkan jika Gemini gagal.\n/routing context: izin sejarah biasa dihantar ke provider lain. Nota bersama, media dan konteks sensitif kekal Gemini.\n/routing private: Gemini sahaja.");
   if(!attachment&&/^\/routing (auto|context|private)$/.test(text)){const routing=text.split(" ")[1];if(!await save(next.memory,next.history,{routing}))return send(chat,"Routing belum disimpan.");return send(chat,"Routing: "+routing.toUpperCase()+(routing==="context"?" · sejarah biasa boleh dihantar ke Groq, OpenRouter atau Workers AI.":""));}
   if(!attachment&&text==="/menu"&&bot){await bot.menu(chat);return send(chat,"Menu arahan Telegram dikemas kini.");}
   if(!attachment&&text==="/step"&&stepAgent){phase="AGENT_STEP";if(bot)try{await bot.typing(chat);}catch(_){}return formatted(await stepAgent());}
   if(!attachment&&text==="/memory")return send(chat,"Memory: "+(next.memory&&cfg.key?"ON":"OFF")+"\n/memory on atau /memory off");
   if(!attachment&&text==="/providerstatus"&&providerStatus){phase="PROVIDER_STATUS";return send(chat,await providerStatus());}
   if(!attachment&&(text==="/memory off"||text==="/reset")){
    if(!await save(false,null))return send(chat,"Memori belum dapat dipadam. Cuba semula.");
    return send(chat,"Memori Telegram dipadam dan dimatikan. Untuk nota bersama gunakan /shared off. Memori Android tidak berubah.");
   }
   if(!attachment&&text==="/memory on"){
    if(!cfg.key)return send(chat,"Kunci penyulitan memori belum dikonfigurasi.");
    if(!await save(true,next.history))return send(chat,"Memori belum dapat diaktifkan.");
    return send(chat,"Memori Telegram diaktifkan. Sehingga 8 mesej disimpan secara disulitkan, berasingan daripada Android.");
   }
   if(!attachment&&text.startsWith("/")&&linkCommand){const answer=await linkCommand(text);if(answer!==null)return formatted(answer);}
   if(!attachment&&text.startsWith("/")&&agentCommand){const answer=await agentCommand(text);if(answer!==null)return formatted(answer);}
   const publicMode=!attachment&&text.startsWith("/public ");
   if(!attachment&&text==="/public")return send(chat,"Format: /public soalan awam. Tiada memori, sejarah atau nota dihantar; provider boleh bertukar.");
   if(!attachment&&text.startsWith("/")&&!publicMode)return send(chat,"Arahan tidak disokong. Guna /help.");
   const question=publicMode?text.slice(8).trim():text;
   const history=!publicMode&&next.memory&&cfg.key?unseal(next.history,cfg.key,cfg.owner):[];
   let memoryNotes="";
   if(!publicMode&&sharedNotes){try{memoryNotes=await sharedNotes();}catch(_){return send(chat,"Nota bersama tidak dapat diperiksa. Cuba semula.");}}
   let media=[];
   if(bot)try{await bot.typing(chat);}catch(_){}
   if(attachment){if(!bot)return send(chat,"Media belum dikonfigurasi.");phase="MEDIA_DOWNLOAD";media=await bot.media(m);}
   phase="INFERENCE";
   const result=await infer({question,history,memoryNotes,publicMode,routing:next.routing,media});
   if(!result||typeof result.reply!=="string"||!result.reply.trim())return send(chat,"Native Gateway belum berjaya menjawab. Cuba semula.");
   const fullAnswer=String(result.reply).slice(0,12000);
   const answer=fullAnswer.slice(0,MAX_TEXT-300);
   let warning="";
   if(!publicMode&&!attachment&&next.memory&&cfg.key){
    try{
     const saved=await save(true,seal([...history,{role:"user",content:original},{role:"assistant",content:answer}].slice(-MAX_HISTORY),cfg.key,cfg.owner),{lastProvider:result.provider,lastModel:result.model});
     if(!saved)warning="\nMemori tidak dikemas kini.";
    }catch(_){warning="\nMemori tidak dikemas kini.";}
   }
   const provider=typeof result.provider==="string"?result.provider.slice(0,40):"unknown";
   const model=typeof result.model==="string"?result.model.slice(0,80):"unknown";
   const footer="\n\n✦ "+provider+" · "+model+(publicMode?"\nMode awam: tiada memori disimpan.":attachment?"\nLampiran tidak disimpan dalam memori.":"\nMemory "+(next.memory&&cfg.key?"ON":"OFF"))+(result.contextOmitted?"\nFallback tanpa sejarah; jawapan mungkin tidak merujuk mesej terdahulu.":"")+(result.truncated?"\n[Had keluaran model dicapai]":"")+warning;
   if(!publicMode&&(!next.memory||attachment))try{await save(next.memory,next.history,{lastProvider:provider,lastModel:model});}catch(_){}
   return formatted(fullAnswer+footer);
  }catch(err){
   const safe=safeError(err);
   const category=["QUOTA_GUARD","MAINTENANCE","REQUEST_INVALID","RATE_LIMIT","PROVIDER_FAILURE","PROVIDER_UNAVAILABLE","NATIVE_UNAVAILABLE","EMPTY_REPLY","PUBLIC_QUERY_REJECTED"].includes(err?.category)?err.category:"";
   const attempts=(Array.isArray(err?.attempts)?err.attempts:[]).filter(a=>["gemini","groq","workers_ai","openrouter"].includes(a.provider)&&Number.isInteger(a.status)&&a.status>=400&&a.status<=599).map(a=>a.provider+" HTTP "+a.status).slice(0,4).join(", ");
   console.warn("AKSARA_TELEGRAM",phase,{...safe,category,attempts});
   return send(chat,"Gateway gagal ["+phase+"/"+(category||safe.name)+(safe.status?" HTTP "+safe.status:"")+"]."+(attempts?"\n"+attempts:"")+(err?.retryAfterSeconds>0?"\nCuba lagi selepas "+Math.min(3600,Math.round(err.retryAfterSeconds))+" saat.":"")+(phase==="INFERENCE"?"\n/providerstatus untuk diagnostik. /routing untuk polisi fallback.":""));
  }
 };
}
module.exports={makeHandler,seal,unseal,settings};
