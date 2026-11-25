"use strict";
const {createHmac,randomUUID}=require("node:crypto");
const Public=require("./aksara-telegram-public"),Jobs=require("./aksara-telegram-public-jobs"),Auto=require("./aksara-agent-auto");
const CONTROL="owner-sandbox-v1",GEN=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ownerValid=env=>/^[1-9][0-9]{0,15}$/.test(env.AKSARA_TELEGRAM_OWNER_ID||"")&&/^[A-Za-z0-9_-]{32,256}$/.test(env.AKSARA_TELEGRAM_WEBHOOK_SECRET||"");
const personaValid=n=>Number.isInteger(n)&&n>=1&&n<=3;
function virtualId(env,generation,persona){
 if(!ownerValid(env)||!GEN.test(generation)||!personaValid(persona))throw Error("Invalid sandbox identity");
 const hash=createHmac("sha256",env.AKSARA_TELEGRAM_WEBHOOK_SECRET).update("sandbox-v1:"+env.AKSARA_TELEGRAM_OWNER_ID+":"+generation).digest();
 const base=Number(hash.readBigUInt64BE(0)%9000000000000n)+1000000000000;
 let id=String(base)+String(persona);
 if(id===env.AKSARA_TELEGRAM_OWNER_ID)id=String(base+10000000000000)+String(persona);
 return id;
}
const getControl=store=>store.getWithMetadata(CONTROL,{type:"json",consistency:"strong"});
const newer=(u,s)=>!s||u.date>s.date||u.date===s.date&&u.id>s.id;
const prefix=n=>"[PUBLIC SANDBOX · USER "+n+"]\n";
function validState(s){return s&&GEN.test(s.generation)&&personaValid(s.persona)&&typeof s.active==="boolean";}
async function claim(store,update,verb,arg){
 for(let k=0;k<6;k++){
  const row=await getControl(store),old=row?.data;
  if(old&&!validState(old))throw Error("Sandbox state invalid");
  if(old&&!newer(update,old))return {duplicate:true};
  if(!verb&&!old?.active)return {owner:true};
  const next={...(old||{active:false,generation:randomUUID(),persona:1}),...update};
  if(verb==="on")next.active=true;
  if(verb==="off")next.active=false;
  if(verb==="reset"){next.generation=randomUUID();next.persona=1;}
  if(verb==="user")next.persona=arg;
  const saved=await store.setJSON(CONTROL,next,row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
  if(saved?.modified)return {state:next};
 }
 throw Error("Sandbox state busy");
}
function makeContext({env=process.env,store,bot,infer,research,studio,generation,persona,now=Date.now,fetcher=fetch}){
 const raw=virtualId(env,generation,persona),owner=env.AKSARA_TELEGRAM_OWNER_ID;
 const control=store("aksara-telegram-sandbox-control-v1");
 async function ensure(){
  const s=(await getControl(control))?.data;
  if(!validState(s)||s.generation!==generation)throw Error("Sandbox generation retired");
 }
 // Both budget and content stores are entirely separate from production.
 // All personas in the generation share sandbox quota only.
 const scoped=(kind)=>{
  const s=store("aksara-telegram-sandbox-"+kind+"-v1"),key=k=>generation+"/"+k;
  return {getWithMetadata:async(k,o)=>{await ensure();return s.getWithMetadata(key(k),o);},setJSON:async(k,v,o)=>{await ensure();return s.setJSON(key(k),v,o);}};
 };
 const checkChat=chat=>{if(String(chat)!==raw)throw Error("Invalid sandbox delivery target");};
 const wrappedBot=bot?{
  typing:async chat=>{checkChat(chat);await ensure();return bot.typing?.(owner);},
  publicMenu:async chat=>{checkChat(chat);await ensure();return bot.publicMenu(owner);},
  media:async(m,max)=>{await ensure();return bot.media(m,max);},
  send:async(chat,text)=>{checkChat(chat);await ensure();return bot.send(owner,prefix(persona)+String(text));},
  photo:async(chat,bytes,mime,caption)=>{checkChat(chat);await ensure();return bot.photo(owner,bytes,mime,prefix(persona)+caption);},
  document:async(chat,bytes,name)=>{checkChat(chat);await ensure();return bot.document(owner,bytes,"sandbox-"+persona+"-"+name);}
 }:null;
 const guardedInfer=async x=>{await ensure();return infer(x);},guardedResearch=async x=>{await ensure();return research(x);};
 const guardedStudio=studio?async x=>{await ensure();return studio(x);}:undefined;
 const cfg=Public.config(env);
 const jobStore=()=>scoped("jobs"),budgetStore=()=>scoped("budget"),memoryFactory=()=>scoped("memory");
 async function kick(chat,job){
  checkChat(chat);await ensure();
  const body=JSON.stringify({chat:raw,job,at:now(),sandbox:{generation,persona}});
  try{const r=await fetcher(Auto.ORIGIN+"/.netlify/functions/aksara-public-run-background",{method:"POST",redirect:"error",headers:{"content-type":"application/json","x-aksara-public-signature":Jobs.sign(body,env)},body,signal:AbortSignal.timeout(4500)});return r.status===202;}catch(_){return false;}
 }
 const jobs=Jobs.makeJobs({env,jobStore,budgetStore,cfg,infer:guardedInfer,research:guardedResearch,bot:wrappedBot,studio:guardedStudio,now,kick});
 const handler=Public.makePublic({env,storeFactory:budgetStore,memoryFactory,infer:guardedInfer,research:guardedResearch,bot:wrappedBot,jobs,now});
 async function run(message,update){
  if(String(message?.from?.id)!==owner||String(message?.chat?.id)!==owner||message.chat.type!=="private"||message.from.is_bot!==false)throw Error("Sandbox owner required");
  const m={...message,from:{id:Number(raw),is_bot:false},chat:{id:Number(raw),type:"private"}};
  const answer=await handler({message:m,update});
  if(typeof answer==="string")return prefix(persona)+answer;
  if(answer&&typeof answer.text==="string")return {...answer,text:prefix(persona)+answer.text};
  return answer;
 }
 return {raw,run,jobs,ensure};
}
function status(s,env){
 const on=k=>env[k]==="true"?"ON":"OFF";
 return "AKSARA Public Sandbox: "+(s.active?"ON":"OFF")+"\nIdentiti ujian: USER "+s.persona+"/3\nPublic: "+on("AKSARA_TELEGRAM_PUBLIC_ENABLED")+" · Agent: "+on("AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED")+" · Studio: "+on("AKSARA_TELEGRAM_PUBLIC_STUDIO_ENABLED")+" · Media: "+on("AKSARA_TELEGRAM_PUBLIC_MEDIA_ENABLED")+"\nMemori, kuota dan job sandbox terasing. Provider dan bajet Studio sebenar masih dikongsi.\n/publictest user 1|2|3 · /publictest reset · /publictest audit · /publictest off";
}
function makeSandbox({env=process.env,store,bot,infer,research,now=Date.now,fetcher=fetch}){
 return async({message,update})=>{
  if(!ownerValid(env)||String(message?.from?.id)!==env.AKSARA_TELEGRAM_OWNER_ID||String(message?.chat?.id)!==env.AKSARA_TELEGRAM_OWNER_ID||message?.chat?.type!=="private"||message?.from?.is_bot!==false)return null;
  const text=typeof message.text==="string"?message.text.trim():"",isControl=/^\/publictest(?:\s|$)/.test(text);
  const m=text.match(/^\/publictest(?:\s+(on|off|reset|status|audit|user)(?:\s+([123]))?)?$/);
  if(isControl&&(!m||m[1]==="user"&&!m[2]||m[1]!=="user"&&m[2]))return {answer:"Format: /publictest on | off | status | reset | audit | user 1|2|3"};
  const verb=isControl?(m[1]||"status"):null;
  const c=await claim(store("aksara-telegram-sandbox-control-v1"),update,verb,Number(m?.[2]));
  if(c.owner)return null;
  if(c.duplicate)return {answer:null};
  const s=c.state;
  const ctx=()=>makeContext({env,store,bot,infer,research,generation:s.generation,persona:s.persona,now,fetcher});
  if(verb==="off"){if(bot)try{await bot.menu(env.AKSARA_TELEGRAM_OWNER_ID);}catch(_){}return {answer:{text:"OWNER MODE · AKSARA\nSandbox OFF. Memori dan job pemilik asal tidak diubah. Tugasan sandbox yang sudah dihantar boleh selesai dengan label.",replyMarkup:{remove_keyboard:true}}};}
  if(verb==="on"){
   if(env.AKSARA_TELEGRAM_PUBLIC_ENABLED!=="true")return {answer:"Sandbox ON, tetapi Public Gateway OFF dalam environment. /publictest off untuk kembali."};
   const a=await ctx().run({...message,text:"/start"},update);return {answer:a||status(s,env)};
  }
  if(verb==="reset")return {answer:"Sandbox namespace direset. Semua tiga identiti bermula baharu; job lama tidak boleh menghantar hasil atau mengambil checkpoint baharu. Rekod lama mungkin masih berada dalam storan tersulit. Owner Mode dan kuota awam sebenar kekal.\n"+status(s,env)};
  if(verb==="user")return {answer:status(s,env)};
  if(verb==="status")return {answer:status(s,env)};
  if(verb==="audit"){
   const ids=[1,2,3].map(n=>virtualId(env,s.generation,n)),isolated=new Set(ids).size===3&&!ids.includes(env.AKSARA_TELEGRAM_OWNER_ID);
   if(env.AKSARA_TELEGRAM_PUBLIC_ENABLED!=="true")return {answer:"Audit konfigurasi: "+(isolated?"identiti simulasi berasingan.":"identiti tidak sah.")+" Public Gateway OFF; ujian command tidak dijalankan."};
   const v=ctx(),checks=[];
   for(const command of ["/pair","/remote monitor","/shared list","/publicstats","/publicpause","/step"]){const answer=await v.run({...message,text:command},update);checks.push(command+": "+(typeof answer==="string"&&answer.includes("tidak tersedia")?"BLOCKED":"UNCONFIRMED"));}
   return {answer:"SANDBOX AUDIT\nIdentiti berasingan: "+(isolated?"PASS":"FAIL")+"\n"+checks.join("\n")+"\nStoran: namespace sandbox berasingan.\nAudit laluan simulasi, bukan pengesahan akaun Telegram luar."};
  }
  if(!s.active)return null;
  if(env.AKSARA_TELEGRAM_PUBLIC_ENABLED!=="true")return {answer:"Public Gateway OFF. /publictest off untuk kembali."};
  return {answer:await ctx().run(message,update)};
 };
}
async function resolveBackground({payload,env=process.env,store,bot,infer,research,studio,now=Date.now}){
 const s=payload?.sandbox;
 if(!s||!GEN.test(s.generation)||!personaValid(s.persona)||payload.chat!==virtualId(env,s.generation,s.persona))return null;
 const current=(await getControl(store("aksara-telegram-sandbox-control-v1")))?.data;
 if(!validState(current)||current.generation!==s.generation)return null;
 return makeContext({env,store,bot,infer,research,studio,generation:s.generation,persona:s.persona,now});
}
module.exports={makeSandbox,resolveBackground,virtualId,makeContext};
