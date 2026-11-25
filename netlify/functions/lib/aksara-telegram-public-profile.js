"use strict";
const Memory=require("./aksara-telegram-public-memory");
const DEFAULT={session:"default",sessions:["default"],language:"auto",style:"normal",length:"normal",feedback:{up:0,down:0}};
const slot=id=>"profile/"+id;
async function read(store,id){const row=await store.getWithMetadata(slot(id),{type:"json",consistency:"strong"});return {row,value:row?{...DEFAULT,...row.data}:structuredClone(DEFAULT)};}
async function change(store,id,fn){for(let k=0;k<5;k++){const {row,value}=await read(store,id),next=fn(value);if(!next)return false;if((await store.setJSON(slot(id),next,row?{onlyIfMatch:row.etag}:{onlyIfNew:true}))?.modified)return true;}return false;}
const memoryId=(id,session)=>session==="default"?id:id+"/"+session;
async function command({text,store,id,update,now,bot,chat,env}){
 const [verb,...args]=text.split(/\s+/),arg=args.join(" ");
 if(!["/sessions","/session","/settings","/language","/style","/length","/feedback","/export","/forgetall","/sessiondelete"].includes(verb))return null;
 const {value:v}=await read(store,id);
 if(verb==="/sessions")return "Sesi: "+v.sessions.join(", ")+"\nAktif: "+v.session+"\n/session nama (maksimum 4). Setiap sesi perlu /memory on sendiri.";
 if(verb==="/settings")return "Bahasa: "+v.language+"\nGaya: "+v.style+"\nPanjang: "+v.length+"\n/language auto|ms|en\n/style normal|formal|casual\n/length short|normal|long";
 if(verb==="/session"){
  if(!/^[a-z0-9_-]{1,16}$/.test(arg))return "Format /session nama (a-z, 0-9, maksimum 16 aksara).";
  const ok=await change(store,id,x=>x.sessions.includes(arg)||x.sessions.length<4?{...x,session:arg,sessions:[...new Set([...x.sessions,arg])]}:null);
  return ok?"Sesi aktif: "+arg+". /memory untuk status.":"Had empat sesi atau storan sibuk.";
 }
 if(verb==="/sessiondelete"){
  if(arg==="default"||!v.sessions.includes(arg))return "Pilih sesi bukan default yang wujud.";
  if(!await Memory.toggle(store,memoryId(id,arg),update,false,now))return "Memori sesi belum dapat dikosongkan.";
  const ok=await change(store,id,x=>({...x,session:x.session===arg?"default":x.session,sessions:x.sessions.filter(s=>s!==arg)}));return ok?"Sesi "+arg+" dikosongkan.":"Senarai sesi belum dikemas kini.";
 }
 if(verb==="/forgetall"){
  let all=true;for(const name of v.sessions){const mid=memoryId(id,name),s=await Memory.read(store,mid,now);if(s.row&&!await Memory.toggle(store,mid,update,false,now))all=false;}
  if(!all)return "Sebahagian rekod sesi belum dapat dikosongkan. Cuba semula.";
  const ok=await change(store,id,()=>structuredClone(DEFAULT));return ok?"Rekod sesi aktif dikosongkan.":"Tetapan belum disahkan.";
 }
 if(verb==="/export"){
  const mid=memoryId(id,v.session),key=Memory.key(env,mid),s=await Memory.read(store,mid,now);
  if(!key||!s.active||!s.row.data.history||!bot)return "Eksport memerlukan sesi memori aktif dengan sejarah.";
  const h=Memory.unseal(s.row.data.history,key,mid);
  await bot.document(chat,Buffer.from(h.map(x=>x.role+":\n"+x.content).join("\n\n")),"aksara-chat.txt");return "Eksport sesi dihantar.";
 }
 if(verb==="/feedback"){
  if(!["up","down"].includes(arg))return "Format: /feedback up atau /feedback down.";
  const ok=await change(store,id,x=>({...x,feedback:{...x.feedback,[arg]:Math.min(100000,(x.feedback?.[arg]||0)+1)}}));return ok?"Maklum balas direkodkan tanpa teks perbualan.":"Maklum balas belum disimpan.";
 }
 const field=verb.slice(1),allowed={language:["auto","ms","en"],style:["normal","formal","casual"],length:["short","normal","long"]}[field];
 if(!allowed?.includes(arg))return "Pilihan: /"+field+" "+allowed?.join("|");
 return await change(store,id,x=>({...x,[field]:arg}))?"Tetapan "+field+": "+arg:"Tetapan belum disimpan.";
}
function apply(prompt,v){const language={ms:"Bahasa Melayu",en:"English"}[v.language],style={formal:"formal",casual:"santai"}[v.style];return [language?"Bahasa jawapan: "+language:null,style?"Gaya: "+style:null,v.length!=="normal"?"Panjang jawapan: "+v.length:null,prompt].filter(Boolean).join("\n");}
module.exports={read,command,memoryId,apply};
