"use strict";
function natural(text){
 const q=text.trim().replace(/[?!.]+$/,"");
 if(/^(?:android|telefon|phone) aku (?:online|bersambung|connected)(?: tak| ke)?$/i.test(q))return "/devicestatus";
 if(/^(?:berapa|semak|check) (?:baki |status )?(?:ram|bateri|storan)(?: telefon aku| peranti aku| aku)?(?: tinggal)?$/i.test(q))return "/remote monitor";
 if(/^(?:semak|check) (?:status )?(?:gcc dan python|python dan gcc)(?: aku| dalam linux)?$/i.test(q))return "/remote linux gcc,python";
 const research=q.match(/^(?:buat penyelidikan|buat kajian|deep research)\s+(.{4,180})$/i);
 if(research)return "/research "+research[1];
 const remember=q.match(/^ingat nota ([a-z][a-z0-9_-]{0,31})\s*:\s*(.{1,500})$/i);
 if(remember)return "/remember "+remember[1].toLowerCase()+" "+remember[2];
 const generate=q.match(/^(?:jana|janakan) (?:gambar|imej) (.{1,240})$/i);
 if(generate)return "/remote generate "+generate[1];
 return text;
}
const tidy=require("./aksara-telegram-format").format;
const PUBLIC=require("./aksara-telegram-public-tools").commands;
const COMMANDS=[["start","Pengenalan Aksara"],["status","Status gateway"],["providerstatus","Status provider"],["routing","Polisi fallback"],["memory","Memori Telegram"],["agent","Tugasan agent"],["research","Penyelidikan awam"],["job","Status tugasan"],["run","Sambung auto agent"],["step","Jalankan satu checkpoint"],["trace","Jejak pelaksanaan"],["cancel","Batalkan tugasan"],["pair","Pair Android"],["devicestatus","Status Android"],["remote","Arahan Native Bridge"],["remoteresult","Hasil remote"],["shared","Nota bersama"],["publicstats","Statistik pengguna awam"],["publicpause","Jeda akses awam"],["publicresume","Sambung akses awam"],["publicmenu","Terbitkan menu awam"],["publictest","Sandbox ujian awam"],["publicusers","Pengguna aktif harian"],["publicblock","Sekat akaun awam"],["publicunblock","Buka sekatan akaun"],["publiclimit","Kuota khas pengguna"],["help","Semua arahan"]].map(([command,description])=>({command,description}));
function botApi(env=process.env,fetcher=fetch){
 const token=env.AKSARA_TELEGRAM_BOT_TOKEN||"";
 if(!/^[0-9]+:[A-Za-z0-9_-]{20,}$/.test(token))return null;
 async function call(method,body){
  const r=await fetcher("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(4500)});
  if(!r.ok)throw Error("Telegram API unavailable");const d=await r.json();if(d.ok!==true)throw Error("Telegram API rejected");return d.result;
 }
 async function upload(chat,bytes,name,method,field,caption){
  if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>4800000)throw Error("Invalid upload");
  const data=new FormData();data.set("chat_id",String(chat));data.set(field,new Blob([bytes]),name);if(caption)data.set("caption",caption);
  const r=await fetcher("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",body:data,redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!r.ok||!(await r.json()).ok)throw Error("Delivery unconfirmed");
 }
 async function media(message,maxBytes=3000000){
  const photo=Array.isArray(message.photo)?message.photo.filter(x=>x&&x.file_id&&(!x.file_size||x.file_size<=maxBytes)).at(-1):null;
  const obj=photo||message.voice||message.audio||message.document;
  if(!obj||typeof obj.file_id!=="string"||obj.file_id.length>512||Number(obj.file_size)>maxBytes)throw Error("Media size or type unsupported");
  const mime=photo?"image/jpeg":message.voice?"audio/ogg":obj.mime_type;
  if(!["image/jpeg","image/png","image/webp","application/pdf","audio/ogg","audio/mpeg","audio/wav","audio/mp4"].includes(mime))throw Error("Unsupported media");
  const info=await call("getFile",{file_id:obj.file_id});
  if(typeof info?.file_path!=="string"||!/^[-A-Za-z0-9_./]+$/.test(info.file_path)||info.file_path.split("/").includes("..")||Number(info.file_size)>maxBytes)throw Error("Media receipt invalid");
  const r=await fetcher("https://api.telegram.org/file/bot"+token+"/"+info.file_path,{redirect:"error",signal:AbortSignal.timeout(6500)});
  if(!r.ok||Number(r.headers.get("content-length"))>maxBytes||!r.body)throw Error("Media download failed");
  const reader=r.body.getReader(),chunks=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw Error("Media too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  if(!total)throw Error("Empty media");return [{mimeType:mime,data:Buffer.concat(chunks).toString("base64")}];
 }
 return {photo:(chat,bytes,mime,caption)=>upload(chat,bytes,mime==="image/png"?"aksara.png":"aksara.jpg","sendPhoto","photo",caption),document:(chat,bytes,name)=>upload(chat,bytes,name,"sendDocument","document"),typing:chat=>call("sendChatAction",{chat_id:chat,action:"typing"}),menu:chat=>call("setMyCommands",{scope:{type:"chat",chat_id:chat},commands:COMMANDS}),publicMenu:chat=>call("setMyCommands",{scope:chat?{type:"chat",chat_id:chat}:{type:"all_private_chats"},commands:PUBLIC}),send:(chat,text)=>call("sendMessage",{chat_id:chat,text,link_preview_options:{is_disabled:true}}),media};
}
module.exports={natural,tidy,botApi,COMMANDS};
