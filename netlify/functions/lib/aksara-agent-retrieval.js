"use strict";
const Policy=require("./aksara-agent-policy");
const LIVE=/\b(terkini|hari ini|semalam|sekarang|breaking|latest|today|current|live|harga semasa|berita)\b/i;
const statusOf=x=>typeof x==="string"&&/^[a-z][a-z0-9-]{0,60}$/.test(x)?x:"unknown";
function receipts(sources){
 const seen=new Set(),out=[];
 for(const s of Array.isArray(sources)?sources:[]){
  let u;try{u=new URL(s.url);}catch(_){continue;}
  if(u.protocol!=="https:"||u.username||u.password||!u.hostname.includes(".")||seen.has(u.href)||/[?&](?:token|key|auth|password|secret)=/i.test(u.search))continue;
  const title=typeof s.title==="string"?s.title.trim().slice(0,150):"",extract=typeof s.extract==="string"?s.extract.trim().slice(0,900):"";
  if(!title||!extract)continue;seen.add(u.href);out.push({title,url:u.href.slice(0,700),extract,kind:statusOf(s.kind)});
  if(out.length>=4)break;
 }
 return out;
}
function makeRetrieval({search,encyclopedia,env=process.env}){
 return async function({query,signal}){
  if(typeof query!=="string"||query.trim().length<4||query.length>180||Policy.PRIVATE.test(query)||/https?:\/\/|@|[\r\n\\]|\b(?:rahsia|private)\b/i.test(query))throw Object.assign(Error("Research not eligible"),{category:"RESEARCH_INELIGIBLE"});
  const q=query.trim();
  if(env.AKSARA_RESEARCH_ENABLED==="false")throw Object.assign(Error("Research disabled"),{category:"RESEARCH_DISABLED"});
  let r;
  try{r=await search(q,{search:true,hasLink:false,sensitive:false},{signal});}catch(err){if(signal?.aborted)throw err;r={status:"search-unavailable",sources:[]};}
  if(signal?.aborted)throw Object.assign(Error("Aborted"),{name:"AbortError"});
  const sources=receipts(r?.sources),status=statusOf(r?.status);
  if(sources.length)return {sources,status,reply:"Petikan daripada retrieval sebenar. Bukan pengesahan fakta atau bacaan penuh halaman."};
  if(!LIVE.test(q)&&env.ENABLE_FREE_WIKIMEDIA!=="false"&&q.length<=100){
   const wiki=await encyclopedia("wikipedia "+q,{search:true,hasLink:false,sensitive:false},false,false);
   if(signal?.aborted)throw Object.assign(Error("Aborted"),{name:"AbortError"});
   const found=receipts(wiki).filter(s=>/^https:\/\/(?:en|ms)\.wikipedia\.org\/wiki\//.test(s.url));
   if(found.length)return {sources:found,status:"encyclopedia-fallback",reply:"Carian web umum tidak menghasilkan petikan; sumber alternatif ialah ringkasan ensiklopedia, bukan bukti berita langsung. Status carian: "+status};
  }
  throw Object.assign(Error("No retrieved evidence"),{category:"RESEARCH_NO_SOURCES",searchStatus:status});
 };
}
module.exports={makeRetrieval,receipts};
