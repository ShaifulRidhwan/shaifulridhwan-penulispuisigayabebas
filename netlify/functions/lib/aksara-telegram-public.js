"use strict";
const {createHmac}=require("node:crypto");
const {PRIVATE}=require("./aksara-agent-policy");
const {format,split}=require("./aksara-telegram-format");
const Budget=require("./aksara-telegram-public-budget");
const Tools=require("./aksara-telegram-public-tools");
const Memory=require("./aksara-telegram-public-memory");
const Profile=require("./aksara-telegram-public-profile");
const Extras=require("./aksara-telegram-public-extras");
function cap(value,fallback,min,max){const n=Number(value);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:fallback;}
function config(env=process.env){
 return {enabled:env.AKSARA_TELEGRAM_PUBLIC_ENABLED==="true",daily:cap(env.AKSARA_TELEGRAM_PUBLIC_DAILY,100,1,10000),perUser:cap(env.AKSARA_TELEGRAM_PUBLIC_USER_DAILY,10,1,1000),perMinute:cap(env.AKSARA_TELEGRAM_PUBLIC_USER_MINUTE,2,1,20),globalMinute:cap(env.AKSARA_TELEGRAM_PUBLIC_GLOBAL_MINUTE,30,1,120),concurrent:cap(env.AKSARA_TELEGRAM_PUBLIC_CONCURRENT,4,1,12),media:env.AKSARA_TELEGRAM_PUBLIC_MEDIA_ENABLED==="true",secret:env.AKSARA_TELEGRAM_WEBHOOK_SECRET||""};
}
function pseudonym(id,secret){return createHmac("sha256",secret).update("aksara-public-v1:"+id).digest("hex").slice(0,40);}
const reserve=Budget.reserve;
const WELCOME="Selamat datang ke AKSARA A.I. · Public Beta\nAntara Aksara dan Kod.\nChat, penulisan, pembelajaran, coding, carian dan utiliti.\n/menu untuk menu · /features untuk fungsi · /examples untuk contoh.\nMemori OFF secara asal. Jangan hantar maklumat sulit; jawapan A.I. boleh silap. /privacy untuk butiran.";
const PRIVACY="Tetapan sesi, bahasa dan maklum balas disimpan secara berpseudonim. Agent dan Studio jika aktif menyimpan tugasan disulitkan untuk pemprosesan; /forgetjob untuk kosongkan rekod aktif. Memori awam OFF secara asal. /memory on memberi izin menyimpan sehingga enam mesej secara disulitkan dan menghantar konteks biasa kepada provider alternatif. Konteks luput secara logik selepas 24 jam tanpa kemas kini; ciphertext lama boleh kekal sehingga rekod ditulis semula. /memory off atau /reset mengosongkan rekod aktif. Lampiran tidak disimpan sebagai memori. Teks pertanyaan dihantar kepada provider A.I. atau perkhidmatan carian yang sesuai; polisi penyimpanan mereka dan Telegram mungkin berbeza. Pengecam berpseudonim dan kiraan kuota disimpan dalam rekod harian, diganti secara berperingkat apabila shard menerima permintaan pada hari UTC berikutnya. Tiada akses memori pemilik, Android atau Linux. Telegram bot bukan chat disulitkan hujung-ke-hujung.";
function makePublic({env=process.env,storeFactory,memoryFactory,infer,research,bot,jobs,now=Date.now}){
 const cfg=config(env);
 return async function({message,update}){
  if(!cfg.enabled)return null;
  // Defense in depth: reject non-private, bot, mismatched sender and the owner.
  const raw=String(message?.from?.id||"");
  if(!/^[1-9][0-9]{0,15}$/.test(raw)||raw===String(env.AKSARA_TELEGRAM_OWNER_ID||"")||String(message?.chat?.id)!==raw||message?.chat?.type!=="private"||message?.from?.is_bot!==false)return null;
  const attachment=!!(message.photo||message.voice||message.audio||message.document);
  if(attachment&&(!cfg.media||!bot))return "Lampiran awam belum diaktifkan. /media untuk status.";
  let text=attachment?(typeof message.caption==="string"&&message.caption.trim()?message.caption.trim():message.voice||message.audio?"Transkripsikan audio ini.":"Analisis lampiran ini."):typeof message.text==="string"?message.text.trim():"";
  if(!text)return null;
  const id=pseudonym(raw,cfg.secret);
  let profile={session:"default",language:"auto",style:"normal",length:"normal"},memId=id;
  if(memoryFactory)try{profile=(await Profile.read(await memoryFactory(),id)).value;memId=Profile.memoryId(id,profile.session);}catch(_){}
  const key=Memory.key(env,memId);
  if(!attachment){
  if(text==="/start"||text==="/menu"){if(bot)try{await bot.publicMenu(message.chat.id);}catch(_){}return {text:text==="/start"?WELCOME:Tools.HELP,replyMarkup:Extras.keyboard};}
  if(text==="/hide")return {text:"Keyboard disembunyikan. /menu untuk buka.",replyMarkup:{remove_keyboard:true}};
  if(text==="/help"||text==="/features")return Tools.HELP;
  if(jobs){try{const a=await jobs.command({raw,id,text,update});if(a!==null)return a;}catch(_){return "Tugasan belum dapat diproses. /job untuk semak.";} }
  const local=Extras.local(text);if(local!==null)return local;
  if(memoryFactory)try{const answer=await Profile.command({text,store:await memoryFactory(),id,update,now:now(),bot,chat:message.chat.id,env});if(answer!==null)return answer;}catch(_){return "Tetapan atau eksport belum tersedia.";}
  if(text==="/examples")return Tools.EXAMPLES;
  if(text==="/myid")return "Telegram ID kau: "+raw+"\nKongsi hanya dengan pentadbir jika diperlukan.";
  if(text==="/about")return "AKSARA A.I. · Public Beta\nDibangunkan oleh Shaiful Ridhwan · The Coder Poet.\nMulti A.I. dengan fallback provider. Fungsi awam terasing daripada peranti dan agent pemilik.";
  if(text==="/media")return cfg.media?"Lampiran awam: ON. Gambar, suara atau PDF sehingga 1 MB. Diproses melalui Gemini, tidak disimpan dalam memori. Jangan hantar kandungan sulit.":"Lampiran awam: OFF.";
  if(text==="/quota"){try{return "Baki kuota: "+await Budget.remaining(await storeFactory(),id,cfg,now())+" unit hari UTC.";}catch(_){return "Kuota belum dapat diperiksa.";}}
  if(["/memory","/memory on","/memory off","/reset"].includes(text)){
   if(!key||!memoryFactory)return "Memori pengguna belum dikonfigurasi.";
   try{const store=await memoryFactory();if(text==="/memory"){const s=await Memory.read(store,memId,now());return "Memory: "+(s.active?"ON":"OFF")+"\n/memory on membenarkan konteks biasa dihantar ke provider alternatif. /memory off atau /reset mengosongkan rekod aktif.";}
    const on=text==="/memory on";if(!await Memory.toggle(store,memId,update,on,now()))return "Tetapan belum berubah. Cuba semula.";return on?"Memory ON · maksimum enam mesej, 24 jam selepas kemas kini terakhir. Konteks biasa boleh dihantar ke provider alternatif. /memory off untuk padam.":"Memory OFF · rekod sejarah aktif dikosongkan.";}catch(_){return "Memori belum dapat dikemas kini.";}
  }
  if(text.startsWith("/calc ")){try{return "Hasil: "+Tools.calculate(text.slice(6).trim());}catch(_){return "Format kalkulator: /calc (25+5)*4. Operator + - * / % dan kurungan.";}}
  if(text.startsWith("/wordcount ")){const arg=text.slice(11);if(arg.length>3500)return "Teks terlalu panjang.";const c=Tools.wordcount(arg);return "Perkataan: "+c.words+"\nAksara: "+c.characters+"\nBaris: "+c.lines;}
  if(text==="/calc"||text==="/wordcount")return "Masukkan ungkapan atau teks selepas arahan.";
  if(text==="/privacy")return PRIVACY;
  if(text==="/status")return "Aksara Public Beta\nMulti A.I. · memori pilihan\nHad: "+cfg.perUser+" permintaan sehari, "+cfg.perMinute+" seminit. Kuota keseluruhan dikongsi. Reset kuota mengikut UTC.";
  if(text==="/retry"){if(!key||!memoryFactory)return "Aktifkan memori dahulu.";const s=await Memory.read(await memoryFactory(),memId,now());const h=s.active?Memory.unseal(s.row.data.history,key,memId):[];const last=h.filter(x=>x.role==="user").at(-1);if(!last)return "Tiada soalan terakhir dalam sesi.";text=last.content;}
  text=Extras.natural(text);
  }
  const isResearch=!attachment&&text.startsWith("/research ");
  const task=!attachment?Tools.parse(text):null;if(task?.error)return task.error;
  if(!attachment&&text==="/research")return "Format: /research kata kunci awam (4–180 aksara).";
  // No owner slash commands or natural-language native intent conversion here.
  if(!attachment&&text.startsWith("/")&&!isResearch&&!task)return "Arahan tidak tersedia dalam Public Beta. Guna /help.";
  const question=isResearch?text.slice(10).trim():task?task.arg:text;
  const prompt=Profile.apply(task?task.prompt:question,profile);
  if(question.length>(isResearch?180:1800)||question.length<(isResearch?4:1))return "Pertanyaan terlalu panjang atau tidak lengkap.";
  if(PRIVATE.test(question)||/\b(?:rahsia|private key)\b/i.test(question))return "Jangan hantar maklumat sulit. Cuba soalan umum tanpa maklumat peribadi.";
  if(isResearch&&/https?:\/\/|@|[\r\n\\]|\bprivate\b/i.test(question))return "Carian awam hanya menerima kata kunci, bukan pautan atau data peribadi.";
  let store,claim,ok=false,provider="",trip=false;
  try{
   store=await storeFactory();claim=await reserve(store,{id,update,now:now(),cfg});
   if(!claim.ok){
    if(claim.reason==="duplicate")return null;
    if(claim.reason==="blocked")return "Akses A.I. awam akaun ini disekat.";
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
   let snapshot=null,memStore=null,history=[],media=[];
   if(!attachment&&key&&memoryFactory){memStore=await memoryFactory();snapshot=await Memory.read(memStore,memId,now());if(snapshot.active)history=Memory.unseal(snapshot.row.data.history,key,memId);}
   if(bot)try{await bot.typing(message.chat.id);}catch(_){}
   if(attachment){
    const file=Array.isArray(message.photo)?message.photo.at(-1):message.voice||message.audio||message.document;
    if(!file||!Number.isFinite(file.file_size)||file.file_size>1000000)return "Had lampiran awam: 1 MB.";
    media=await bot.media(message,1000000);
   }
   const result=await infer({question:prompt,history,memoryNotes:"",media,publicMode:!attachment&&!history.length,routing:attachment?"private":"context",outputBudget:profile.length==="short"?600:profile.length==="long"?1800:task?.budget||1000,providerOrder:parseInt(id.slice(0,2),16)%2?["groq","gemini","workers_ai","openrouter"]:["gemini","groq","openrouter","workers_ai"],ip:"tg-public-"+id});
   if(typeof result?.reply!=="string"||!result.reply.trim())throw Error("No response");
   provider=String(result.provider||"unknown").slice(0,40);ok=true;const model=String(result.model||"unknown").slice(0,80);
   let note="";
   if(snapshot?.active){try{if(!await Memory.save(memStore,memId,snapshot,update,[...history,{role:"user",content:question},{role:"assistant",content:result.reply}],key,now()))note="\nMemori tidak dikemas kini.";}catch(_){note="\nMemori tidak dikemas kini.";}}
   const formatted=format(result.reply),parts=split(formatted,3000);
   if(parts.length>1&&bot)try{for(let k=0;k<parts.length-1;k++)await bot.send(message.chat.id,"["+(k+1)+"/"+parts.length+"]\n"+parts[k]);return "["+parts.length+"/"+parts.length+"]\n"+parts.at(-1)+"\n\n✦ "+provider+" · "+model+footer+note;}catch(_){return "Penghantaran jawapan panjang tidak dapat disahkan. Cuba semula.";}
   return parts[0]+(parts.length>1?"\n[Jawapan dipendekkan]":"")+"\n\n✦ "+provider+" · "+model+footer+(snapshot?.active?" · Memory ON":"")+note;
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
 if(text==="/publicusers")return Budget.usersSummary(store);
 const m=text.match(/^\/(publicblock|publicunblock|publiclimit) ([1-9][0-9]{0,15})(?: (\d{1,4}))?$/);
 if(m){if(m[2]===env.AKSARA_TELEGRAM_OWNER_ID)return "Akaun pemilik tidak boleh diubah.";const action={publicblock:"block",publicunblock:"unblock",publiclimit:"limit"}[m[1]],n=Number(m[3]);if(action==="limit"&&(!Number.isInteger(n)||n<1||n>1000)||action!=="limit"&&m[3])return "Format /publiclimit ID 1-1000 atau /publicblock ID /publicunblock ID.";return await Budget.userControl(store,pseudonym(m[2],config(env).secret),action,n)?"Kawalan pengguna disimpan.":"Kawalan belum disimpan atau had senarai dicapai.";}
 if(text==="/publicpause"||text==="/publicresume")return await Budget.setPaused(store,text==="/publicpause")?(text==="/publicpause"?"Public Beta PAUSED. Permintaan sedang berjalan mungkin selesai.":"Public Beta RESUMED (tertakluk kepada environment flag)."):"Tetapan belum disimpan. Cuba semula.";
 return null;
}
module.exports={makePublic,config,reserve,pseudonym,admin};
