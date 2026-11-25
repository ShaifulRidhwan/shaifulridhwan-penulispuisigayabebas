"use strict";
const {createHmac,randomBytes,createCipheriv,createDecipheriv}=require("node:crypto");
const {PRIVATE}=require("./aksara-agent-policy");
const TTL=86400000;
function key(env,id){const raw=env.AKSARA_TELEGRAM_MEMORY_KEY||"";return /^[a-fA-F0-9]{64}$/.test(raw)?createHmac("sha256",Buffer.from(raw,"hex")).update("public-memory-v1:"+id).digest():null;}
function seal(history,key,id){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(Buffer.from("public-memory-v1:"+id));return {iv:iv.toString("base64"),tag:null,data:null,...(()=>{const data=Buffer.concat([c.update(JSON.stringify(history)),c.final()]);return {tag:c.getAuthTag().toString("base64"),data:data.toString("base64")};})()};}
function unseal(value,key,id){if(!value)return [];const d=createDecipheriv("aes-256-gcm",key,Buffer.from(value.iv,"base64"));d.setAAD(Buffer.from("public-memory-v1:"+id));d.setAuthTag(Buffer.from(value.tag,"base64"));const h=JSON.parse(Buffer.concat([d.update(Buffer.from(value.data,"base64")),d.final()]).toString());if(!Array.isArray(h)||h.length>6||h.some(x=>!["user","assistant"].includes(x?.role)||typeof x.content!=="string"||x.content.length>1800))throw Error("Invalid history");return h;}
const slot=id=>"user/"+id;
const newer=(u,r)=>!r||u.date>r.date||u.date===r.date&&u.id>r.id;
async function read(store,id,now){const row=await store.getWithMetadata(slot(id),{type:"json",consistency:"strong"});const active=row?.data?.enabled===true&&row.data.expires>now;return {row,active};}
async function toggle(store,id,update,enabled,now){
 for(let k=0;k<5;k++){const {row,active}=await read(store,id,now);if(!newer(update,row?.data))return false;
  const value={...update,enabled,expires:enabled?now+TTL:0,history:enabled&&active?row.data.history:null};
  if((await store.setJSON(slot(id),value,row?{onlyIfMatch:row.etag}:{onlyIfNew:true}))?.modified)return true;
 }return false;
}
async function save(store,id,snapshot,update,history,key,now){
 if(!snapshot.active||!newer(update,snapshot.row?.data))return false;
 // Never save sensitive-pattern content and never overwrite a later reset.
 const clean=history.slice(-6).map(m=>({role:m.role,content:m.content.slice(0,1800)}));
 if(clean.some(m=>PRIVATE.test(m.content)))return false;
 const data={...update,enabled:true,expires:now+TTL,history:seal(clean,key,id)};
 return (await store.setJSON(slot(id),data,{onlyIfMatch:snapshot.row.etag}))?.modified===true;
}
module.exports={key,seal,unseal,read,toggle,save};
