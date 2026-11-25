"use strict";
const {createHmac}=require("node:crypto");
const {PRIVATE}=require("./aksara-agent-policy");
const {format,split}=require("./aksara-telegram-format");
const Budget=require("./aksara-telegram-public-budget");
function cap(value,fallback,min,max){const n=Number(value);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:fallback;}
function config(env=process.env){
 return {enabled:env.AKSARA_TELEGRAM_PUBLIC_ENABLED==="true",daily:cap(env.AKSARA_TELEGRAM_PUBLIC_DAILY,100,1,10000),perUser:cap(env.AKSARA_TELEGRAM_PUBLIC_USER_DAILY,10,1,1000),perMinute:cap(env.AKSARA_TELEGRAM_PUBLIC_USER_MINUTE,2,1,20),globalMinute:cap(env.AKSARA_TELEGRAM_PUBLIC_GLOBAL_MINUTE,30,1,120),concurrent:cap(env.AKSARA_TELEGRAM_PUBLIC_CONCURRENT,4,1,12),secret:env.AKSARA_TELEGRAM_WEBHOOK_SECRET||""};
}
function pseudonym(id,secret){return createHmac("sha256",secret).update("aksara-public-v1:"+id).digest("hex").slice(0,40);}
const reserve=Budget.reserve;
const WELCOME="AKSARA A.I. · Public Beta\nPembantu A.I. untuk pembelajaran, penulisan, pengaturcaraan dan pengetahuan umum.\nTaip soalan biasa atau /research kata kunci awam untuk mencari sumber.\n/help · /privacy · /status\nJangan hantar kata laluan, token, dokumen peribadi atau maklumat sulit. Jawapan A.I. boleh silap.";
const PRIVACY="Mode awam tidak menyimpan sejarah chat dalam storan Aksara. Teks pertanyaan dihantar kepada provider A.I. atau perkhidmatan carian yang sesuai; polisi penyimpanan mereka dan Telegram mungkin berbeza. Pengecam berpseudonim dan kiraan kuota disimpan dalam rekod harian, diganti secara berperingkat apabila shard menerima permintaan pada hari UTC berikutnya. Tiada akses memori pemilik, Android atau Linux. Telegram bot bukan chat disulitkan hujung-ke-hujung.";
function makePublic({env=process.env,storeFactory,infer,research,now=Date.now}){
 const cfg=config(env);
 return async function({message,update}){
  if(!cfg.enabled)return null;
  // Defense in depth: reject non-private, bot, mismatched sender and the owner.
  const raw=String(message?.from?.id||"");
  if(!/^[1-9][0-9]{0,15}$/.test(raw)||raw===String(env.AKSARA_TELEGRAM_OWNER_ID||"")||String(message?.chat?.id)!==raw||message?.chat?.type!=="private"||message?.from?.is_bot!==false)return null;
  if(message.photo||message.voice||message.audio||message.document)return "Beta awam menerima teks sahaja buat masa ini.";
  const text=typeof message.text==="string"?message.text.trim():"";
  if(!text)return null;
  if(text==="/start"||text==="/help")return WELCOME;
  if(text==="/privacy")return PRIVACY;
  if(text==="/status")return "Aksara Public Beta\nMulti A.I. · chat tanpa memori\nHad: "+cfg.perUser+" permintaan sehari, "+cfg.perMinute+" seminit. Kuota keseluruhan dikongsi. Reset kuota mengikut UTC.";
  const isResearch=text.startsWith("/research ");
  if(text==="/research")return "Format: /research kata kunci awam (4–180 aksara).";
  // No owner slash commands or natural-language native intent conversion here.
  if(text.startsWith("/")&&!isResearch)return "Arahan tidak tersedia dalam Public Beta. Guna /help.";
  const question=isResearch?text.slice(10).trim():text;
  if(question.length>(isResearch?180:1800)||question.length<(isResearch?4:1))return "Pertanyaan terlalu panjang atau tidak lengkap.";
  if(PRIVATE.test(question)||/\b(?:rahsia|private key)\b/i.test(question))return "Jangan hantar maklumat sulit. Cuba soalan umum tanpa maklumat peribadi.";
  if(isResearch&&/https?:\/\/|@|[\r\n\\]|\bprivate\b/i.test(question))return "Carian awam hanya menerima kata kunci, bukan pautan atau data peribadi.";
  const id=pseudonym(raw,cfg.secret);
  let store,claim,ok=false,provider="",trip=false;
  try{
   store=await storeFactory();claim=await reserve(store,{id,update,now:now(),cfg});
   if(!claim.ok){
    if(claim.reason==="duplicate")return null;
    if(claim.reason==="paused")return "Public Beta sedang dalam penyelenggaraan.";
    if(claim.reason==="circuit")return "Provider sedang tidak stabil. Cuba lagi dalam satu minit.";
    if(claim.reason==="user")return "Kuota harian kau habis. Cuba selepas hari UTC bertukar.";
    if(claim.reason==="global")return "Kuota Public Beta hari ini sudah penuh. Cuba lagi esok (UTC).";
    return "Aksara sedang sibuk atau had seminit dicapai. Cuba sebentar lagi.";
   }
   const footer="\n\nPublic Beta · baki "+claim.remaining+" permintaan hari ini";
   if(isResearch){
    const result=await research({query:question});
    const sources=(Array.isArray(result?.sources)?result.sources:[]).slice(0,4);
    if(!sources.length)return "Carian belum menjumpai sumber. Tiada rujukan direka."+footer;
    const refs=sources.map((s,index)=>(index+1)+". "+s.title+"\n"+String(s.extract||"").slice(0,300)+"\n"+s.url).join("\n\n");
    ok=true;provider="retrieval";
    return split(format("Hasil carian awam · "+result.status+"\nPetikan sumber sahaja, bukan bacaan penuh atau pengesahan fakta.\n\n"+refs+footer),3400)[0];
   }
   // Explicitly stateless. No owner history, shared notes, tools or device link.
   const result=await infer({question,history:[],memoryNotes:"",media:[],publicMode:true,routing:"private",outputBudget:900,ip:"tg-public-"+id});
   if(typeof result?.reply!=="string"||!result.reply.trim())throw Error("No response");
   provider=String(result.provider||"unknown").slice(0,40);ok=true;const model=String(result.model||"unknown").slice(0,80);
   const formatted=format(result.reply),parts=split(formatted,3000);
   return parts[0]+(parts.length>1?"\n[Jawapan dipendekkan untuk Public Beta]":"")+"\n\n✦ "+provider+" · "+model+footer;
  }catch(err){
   trip=["PROVIDER_FAILURE","RATE_LIMIT","QUOTA_GUARD","PROVIDER_UNAVAILABLE","NATIVE_UNAVAILABLE"].includes(err?.category);
   if(err?.category==="RESEARCH_NO_SOURCES")return "Carian awam belum memberikan sumber yang boleh digunakan. Cuba kata kunci lain.";
   if(err?.category==="PUBLIC_QUERY_REJECTED")return "Pertanyaan tidak sesuai untuk laluan awam. Elakkan data sulit.";
   console.warn("AKSARA_TELEGRAM_PUBLIC",["PROVIDER_FAILURE","RATE_LIMIT","QUOTA_GUARD","RESEARCH_DISABLED"].includes(err?.category)?err.category:"UNAVAILABLE");
   return "Aksara tidak dapat menjawab sekarang. Cuba lagi sebentar. Permintaan yang sudah diterima tetap dikira untuk kuota.";
  }finally{if(claim?.ok&&store)try{await Budget.finish(store,claim,{now:now(),ok,provider,trip});}catch(_){console.warn("AKSARA_PUBLIC_SETTLEMENT_UNCONFIRMED");}}
 };
}
async function admin(text,store,env=process.env){
 if(text==="/publicstats")return Budget.stats(store,config(env));
 if(text==="/publicpause"||text==="/publicresume")return await Budget.setPaused(store,text==="/publicpause")?(text==="/publicpause"?"Public Beta PAUSED. Permintaan sedang berjalan mungkin selesai.":"Public Beta RESUMED (tertakluk kepada environment flag)."):"Tetapan belum disimpan. Cuba semula.";
 return null;
}
module.exports={makePublic,config,reserve,pseudonym,admin};
