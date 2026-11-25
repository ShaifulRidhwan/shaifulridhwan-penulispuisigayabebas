"use strict";
const {createHash,randomUUID}=require("node:crypto");
const DAY=86400000,GLOBAL="public-global-v2",LEGACY="public-budget-v1",CONTROL="public-control-v2";
const SHARDS=32;
const read=(store,k)=>store.getWithMetadata(k,{type:"json",consistency:"strong"});
const write=(store,k,row,data)=>store.setJSON(k,data,row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
const shard=id=>createHash("sha256").update(id).digest()[0]%SHARDS;
const emptyUser=()=>({used:0,minute:-1,count:0,last:-1,date:0});
async function legacy(store,day){const row=(await read(store,LEGACY))?.data;return row?.day===day?row:null;}
async function control(store){return (await read(store,CONTROL))?.data||{paused:false};}
async function editControl(store,fn){
 for(let k=0;k<6;k++){const row=await read(store,CONTROL),next=fn(row?.data||{paused:false});if(!next)return false;if((await write(store,CONTROL,row,next))?.modified)return true;}return false;
}
async function setPaused(store,paused){return editControl(store,c=>({...c,paused}));}
async function userControl(store,id,action,limit){
 return editControl(store,c=>{
  const users={...(c.users||{})},prior=users[id]||{};
  if(action==="block")users[id]={...prior,blocked:true};
  if(action==="unblock"){if(!Object.hasOwn(users,id))return c;users[id]={...prior,blocked:false};}
  if(action==="limit")users[id]={...prior,limit};
  if(!users[id]?.blocked&&!users[id]?.limit)delete users[id];
  if(Object.keys(users).length>1000)return null;
  return {...c,users};
 });
}
function userLimit(c,id,cfg){const x=c.users?.[id]?.limit;return Number.isInteger(x)&&x>=1&&x<=1000?x:cfg.perUser;}
function globalState(data,day,old,now){
 const x=data?.day===day?data:{day,used:Math.max(0,Number(old?.used)||0),success:0,failed:0,providers:{},minute:-1,minuteCount:0,leases:{},failures:[],openUntil:0};
 return {...x,leases:Object.fromEntries(Object.entries(x.leases||{}).filter(([,until])=>until>now)),failures:(x.failures||[]).filter(t=>now-t<60000)};
}
async function reserve(store,{id,update,now,cfg,units=1,leaseMs=90000}){
 if(!Number.isInteger(units)||units<1||units>12||leaseMs<90000||leaseMs>420000)throw Error("Invalid reservation");
 const day=Math.floor(now/DAY),minute=Math.floor(now/60000);
 const c0=await control(store);if(c0.paused)return {reason:"paused"};if(c0.users?.[id]?.blocked)return {reason:"blocked"};
 const limit=userLimit(c0,id,cfg);
 const old=await legacy(store,day);
 // Check global capacity before touching the user shard. The definitive
 // global claim below is atomic; simultaneous losers may consume a user slot.
 const pre=globalState((await read(store,GLOBAL))?.data,day,old,now);
 const globalBlock=g=>g.openUntil>now?"circuit":g.used+units>cfg.daily?"global":g.minute===minute&&g.minuteCount>=(cfg.globalMinute||30)?"global-rate":Object.keys(g.leases).length>=(cfg.concurrent||4)?"busy":null;
 const block=globalBlock(pre);if(block)return {reason:block};
 const key="public-users-v2-"+shard(id);let remaining,claimed=false;
 for(let k=0;k<8;k++){
  const row=await read(store,key);
  const data=row?.data?.day===day?row.data:{day,users:Object.fromEntries(Object.entries(old?.users||{}).filter(([x])=>shard(x)===shard(id)))};
  const u=Object.hasOwn(data.users,id)?data.users[id]:emptyUser();
  if(update.date<u.date||update.date===u.date&&update.id<=u.last)return {reason:"duplicate"};
  if(u.used+units>limit)return {reason:"user"};
  if(u.minute===minute&&u.count>=cfg.perMinute)return {reason:"rate"};
  if(!Object.hasOwn(data.users,id)&&Object.keys(data.users).length>=2048)return {reason:"busy"};
  const next={...u,used:u.used+units,minute,count:u.minute===minute?u.count+1:1,last:update.id,date:update.date};
  if((await write(store,key,row,{day,users:{...data.users,[id]:next}}))?.modified){claimed=true;remaining=limit-next.used;break;}
 }
 if(!claimed)return {reason:"busy"};
 const lease=randomUUID();
 for(let k=0;k<8;k++){
  const current=await control(store);if(current.paused)return {reason:"paused"};if(current.users?.[id]?.blocked)return {reason:"blocked"};if(userLimit(current,id,cfg)<limit&&limit-remaining>userLimit(current,id,cfg))return {reason:"user"};
  const row=await read(store,GLOBAL),g=globalState(row?.data,day,old,now),blocked=globalBlock(g);
  if(blocked)return {reason:blocked};
  const next={...g,used:g.used+units,minute,minuteCount:g.minute===minute?g.minuteCount+1:1,leases:{...g.leases,[lease]:now+leaseMs}};
  if((await write(store,GLOBAL,row,next))?.modified)return {ok:true,remaining,lease,day,units,id};
 }
 return {reason:"busy"};
}
async function finish(store,claim,{now=Date.now(),ok=false,provider="",trip=false}={}){
 if(!claim?.lease)return false;
 for(let k=0;k<8;k++){
  const row=await read(store,GLOBAL),g=row?.data;
  if(g?.day!==claim.day||!Object.hasOwn(g.leases||{},claim.lease))return false;
  const leases={...g.leases};delete leases[claim.lease];
  const next={...g,leases,success:g.success+(ok?1:0),failed:g.failed+(ok?0:1),failures:(g.failures||[]).filter(t=>now-t<60000)};
  if(ok){const name=["gemini","groq","workers_ai","openrouter","aksara_local","retrieval","agent"].includes(provider)?provider:"other";next.providers={...g.providers,[name]:(g.providers?.[name]||0)+1};}
  if(trip){next.failures.push(now);if(next.failures.length>=5)next.openUntil=Math.max(g.openUntil||0,now+60000);}
  if((await write(store,GLOBAL,row,next))?.modified)return true;
 }
 return false;
}
async function stats(store,cfg,now=Date.now()){
 const day=Math.floor(now/DAY),g=globalState((await read(store,GLOBAL))?.data,day,await legacy(store,day),now),c=await control(store);
 return ["AKSARA Public Gateway · Owner Stats","Public: "+(cfg.enabled?(c.paused?"PAUSED":"ON"):"OFF"),"Unit kuota UTC: "+g.used+"/"+cfg.daily,"Berjaya: "+g.success+" · gagal: "+g.failed,"Sedang berjalan (lease): "+Object.keys(g.leases).length+"/"+cfg.concurrent,"Had pengguna: "+cfg.perUser+"/hari · "+cfg.perMinute+"/minit","Had global seminit: "+cfg.globalMinute,"Circuit breaker: "+(g.openUntil>now?"OPEN":"CLOSED"),"Provider: "+(Object.entries(g.providers).map(([k,v])=>k+" "+v).join(" · ")||"belum ada"),"Kiraan logik, bukan bil API. Data V1 mungkin hanya termasuk jumlah."].join("\n");
}
async function remaining(store,id,cfg,now=Date.now()){
 const day=Math.floor(now/DAY),row=(await read(store,"public-users-v2-"+shard(id)))?.data;
 const u=row?.day===day?row.users?.[id]:(await legacy(store,day))?.users?.[id];
 return Math.max(0,userLimit(await control(store),id,cfg)-(u?.used||0));
}
async function valid(store,claim,now=Date.now()){
 const g=(await read(store,GLOBAL))?.data,c=await control(store);
 return !c.paused&&!c.users?.[claim?.id]?.blocked&&g?.day===claim?.day&&(g.leases?.[claim.lease]||0)>now;
}
async function usersSummary(store,now=Date.now()){
 const day=Math.floor(now/DAY),old=await legacy(store,day),ids=new Set(Object.keys(old?.users||{}));
 const rows=await Promise.all(Array.from({length:SHARDS},(_,i)=>read(store,"public-users-v2-"+i)));
 for(const r of rows)if(r?.data?.day===day)for(const id of Object.keys(r.data.users||{}))ids.add(id);
 const c=await control(store),v=Object.values(c.users||{});
 return "Pengguna dengan tempahan kuota hari UTC ini: "+ids.size+"\nAkaun disekat: "+v.filter(x=>x.blocked).length+"\nKuota khas: "+v.filter(x=>x.limit).length+"\nBukan jumlah pengguna sepanjang hayat; tiada teks perbualan.";
}
module.exports={reserve,finish,stats,setPaused,control,shard,remaining,valid,userControl,usersSummary};
