"use strict";
const {randomBytes,createHash,timingSafeEqual,randomUUID}=require("node:crypto");
const {encrypt,decrypt}=require("./aksara-agent-runtime");
const SLOT="device-link-v1",PAIR=5*60000,SESSION=8*3600000,JOB=5*60000;
const hash=x=>createHash("sha256").update(x).digest("hex");
const token=()=>randomBytes(32).toString("hex");
const valid=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const match=(a,b)=>valid(a)&&valid(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const basic=new Set(["monitor","linux","registry","commit","crypto","studio"]);
const sensitive=new Set(["weather","forecast","prayer","explorer","research","generate","probe"]);
const keys=/^[a-z][a-z0-9_-]{0,31}$/;
const forbidden=/\b(password|kata laluan|secret|token|api key|otp|private key|credential)\b/i;
function config(env){const raw=env.AKSARA_DEVICE_LINK_KEY||"",owner=env.AKSARA_TELEGRAM_OWNER_ID||"";return {enabled:env.AKSARA_DEVICE_LINK_ENABLED==="true"&&valid(raw.toLowerCase())&&/^[1-9][0-9]{0,15}$/.test(owner),key:valid(raw.toLowerCase())?Buffer.from(raw,"hex"):null,owner};}
function fresh(){return {pair:null,device:null,notes:{},shared:false,job:null};}
function parseTask(input){
 const [tool,...args]=input.trim().split(/\s+/),arg=args.join(" ");
 if(!basic.has(tool)&&!sensitive.has(tool))return null;
 if(["monitor","registry","commit","studio","weather","prayer"].includes(tool)&&arg)return null;
 if(tool==="linux"&&arg&&!/^(?:all:[1-9][0-9]?|[a-z0-9+,-]{1,80})$/.test(arg))return null;
 if(tool==="crypto"&&arg&&!/^(BTC|ETH|SOL)(,(BTC|ETH|SOL)){0,2}$/.test(arg))return null;
 if(tool==="forecast"&&!["","hari","esok","petang","malam","minggu"].includes(arg))return null;
 if(tool==="explorer"&&!["","py","csv"].includes(arg))return null;
 if(tool==="probe"&&!["gcc","python","python3","clang","ffmpeg","tmux"].includes(arg))return null;
 if(["research","generate"].includes(tool)&&(!arg||arg.length>240||forbidden.test(arg)))return null;
 return {tool,arg,approval:sensitive.has(tool)};
}
function makeLink({store,env=process.env,now=Date.now}){
 const cfg=config(env);
 async function read(){const row=await store.getWithMetadata(SLOT,{type:"json",consistency:"strong"});return {row,state:row?decrypt(row.data,cfg.key,cfg.owner+":device-link"):fresh()};}
 async function change(fn){
  for(let i=0;i<5;i++){
   const {row,state}=await read(),out=fn(state,now());
   if(!out.state)return out.value;
   const saved=await store.setJSON(SLOT,encrypt(out.state,cfg.key,cfg.owner+":device-link"),row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
   if(saved?.modified)return out.value;
  }
  throw Error("Conflict");
 }
 const value=(value,state)=>({value,state});
 function note(s,arg){
  const at=arg.indexOf(" "),name=arg.slice(0,at),text=arg.slice(at+1).trim();
  if(at<1||!keys.test(name)||["constructor","prototype","__proto__"].includes(name)||!text||text.length>500||forbidden.test(text)||(!Object.hasOwn(s.notes,name)&&Object.keys(s.notes).length>=16))return null;
  return {...s,notes:{...s.notes,[name]:text}};
 }
 function forget(s,name){const notes={...s.notes};delete notes[name];return {...s,notes};}
 function notes(s){return Object.entries(s.notes).map(([k,v])=>k+": "+v).join("\n").slice(0,8000);}
 function deviceOK(s,t){return !!s.device&&s.device.until>t;}
 function jobOK(j,t){return j&&j.expires>t;}
 async function telegram(text){
  const [cmd,...rest]=text.trim().split(/\s+/),arg=rest.join(" ");
  if(!["/pair","/unlink","/shared","/remember","/forget","/remote","/remoteresult","/remotecancel","/devicestatus"].includes(cmd))return null;
  if(!cfg.enabled)return "Device Link belum diaktifkan.";
  return change((s,t)=>{
   if(cmd==="/pair"){const code=token();return value("Kod pairing 5 minit (sekali guna). Taip dalam Bilik Antara: /link "+code,{...s,pair:{hash:hash(code),until:t+PAIR}});}
   if(cmd==="/unlink")return value("Peranti dinyahpaut; nota bersama dipadam.",fresh());
   if(cmd==="/devicestatus")return value("Device: "+(deviceOK(s,t)?"paired":"offline/unpaired")+" · remote: "+(deviceOK(s,t)&&s.device.remote&&t-s.device.seen<25000?"foreground active":"not receiving")+" · shared: "+(s.shared?"ON":"OFF"));
   if(cmd==="/shared"){
    if(arg==="on")return value("Nota bersama ON. Nota terpilih sahaja.",{...s,shared:true});
    if(arg==="off"||arg==="clear")return value("Nota bersama dipadam dan dimatikan.",{...s,shared:false,notes:{}});
    if(arg==="list")return value(notes(s)||"Tiada nota bersama.");
    return value("/shared on | off | list | clear");
   }
   if(cmd==="/remember"){if(!s.shared)return value("Aktifkan /shared on dahulu.");const n=note(s,arg);return n?value("Nota bersama disimpan.",n):value("Format /remember nama teks (500 aksara, maksimum 16 nota; tiada rahsia).");}
   if(cmd==="/forget"){if(!keys.test(arg)||!Object.hasOwn(s.notes,arg))return value("Nota tidak ditemui.");return value("Nota bersama dipadam.",forget(s,arg));}
   if(cmd==="/remotecancel")return value("Tugasan remote dibatalkan; tindakan yang sudah bermula mungkin tidak dapat ditarik balik.",{...s,job:null});
   if(cmd==="/remoteresult"){
    const j=s.job;if(!jobOK(j,t))return value("Tiada hasil aktif.");
    return value(j.phase==="done"?"Android · "+j.status+"\n"+j.result:"Remote "+j.tool+" · "+j.phase+(j.approval?" · kelulusan Android diperlukan":""));
   }
   if(!deviceOK(s,t)||!s.device.remote||t-s.device.seen>25000)return value("Android tidak dalam sesi remote aktif. Buka aplikasi dan /remote on.");
   const task=parseTask(arg);if(!task)return value("Remote: monitor | linux [gcc,python] | registry | commit | crypto [BTC] | studio | weather | forecast | prayer | explorer | research | generate | probe. Tiada shell bebas.");
   if(jobOK(s.job,t)&&s.job.phase!=="done")return value("Satu tugasan remote aktif. /remoteresult atau /remotecancel.");
   return value("Tugasan Android dihantar. "+(task.approval?"Sahkan dengan /remote approve pada Android. ":"")+"Semak /remoteresult.",{...s,job:{...task,id:randomUUID(),phase:"queued",expires:t+JOB}});
  });
 }
 async function sharedNotes(){if(!cfg.enabled)return "";const {state}=await read();return state.shared?notes(state):"";}
 async function android(body){
  if(!cfg.enabled)return {status:503,error:"Device Link disabled"};
  if(!body||typeof body.op!=="string")return {status:400,error:"Invalid request"};
  return change((s,t)=>{
   const ok=(data,state)=>value({status:200,...data},state),fail=(status,error)=>value({status,error});
   if(body.op==="pair"){
    if(!valid(body.code)||!s.pair||s.pair.until<=t||!match(hash(body.code),s.pair.hash))return fail(403,"Pairing rejected");
    const secret=token();return ok({token:secret,expires:t+SESSION},{...s,pair:null,device:{hash:hash(secret),until:t+SESSION,remote:false,seen:0},job:null});
   }
   if(!valid(body.token)||!deviceOK(s,t)||!match(hash(body.token),s.device.hash))return fail(403,"Device session expired");
   if(body.op==="unlink")return ok({},fresh());
   if(body.op==="shared"){if(!s.shared)return ok({enabled:false,notes:""});return ok({enabled:true,notes:notes(s)});}
   if(body.op==="shared_on")return ok({enabled:true},{...s,shared:true});
   if(body.op==="shared_off")return ok({enabled:false},{...s,shared:false,notes:{}});
   if(body.op==="remember"){if(!s.shared||typeof body.arg!=="string")return fail(409,"Shared notes off");const n=note(s,body.arg);return n?ok({},n):fail(400,"Invalid note");}
   if(body.op==="forget"){if(typeof body.arg!=="string"||!keys.test(body.arg))return fail(400,"Invalid key");return ok({},forget(s,body.arg));}
   if(body.op==="remote_on"||body.op==="remote_off"){const on=body.op==="remote_on";return ok({}, {...s,device:{...s.device,remote:on,seen:on?t:0},job:on?s.job:null});}
   if(body.op==="poll"){
    if(!s.device.remote)return fail(409,"Remote off");
    const j=jobOK(s.job,t)?s.job:null;
    return ok({job:j?.phase==="queued"?{id:j.id,tool:j.tool,arg:j.arg,approval:j.approval}:null},{...s,job:j,device:{...s.device,seen:t}});
   }
   const j=s.job;
   if(!s.device.remote||!jobOK(j,t)||j.id!==body.id)return fail(409,"Task expired or cancelled");
   if(body.op==="claim"&&t-s.device.seen<25000&&j.phase==="queued"&&(!j.approval||body.approved===true))return ok({claimed:true},{...s,job:{...j,phase:"running"}});
   if(body.op==="result"&&j.phase==="running"&&typeof body.result==="string"&&body.result.length<=3000&&["ok","partial","unavailable"].includes(body.resultStatus))return ok({}, {...s,job:{...j,phase:"done",status:body.resultStatus,result:body.result}});
   return fail(409,"Invalid transition");
  });
 }
 return {telegram,android,sharedNotes};
}
module.exports={makeLink,config,parseTask};
