const {test}=require("node:test");
const assert=require("node:assert/strict");
const {makeHandler,seal,unseal}=require("../netlify/functions/lib/aksara-telegram-gateway");
const env={AKSARA_TELEGRAM_ENABLED:"true",AKSARA_TELEGRAM_WEBHOOK_SECRET:"x".repeat(32),AKSARA_TELEGRAM_OWNER_ID:"123",AKSARA_TELEGRAM_MEMORY_KEY:"ab".repeat(32)};
function fixture(overrides={}){
 let row=null,etag=0,calls=[];
 const store={async getWithMetadata(){return row?{data:structuredClone(row),etag:String(etag)}:null;},async setJSON(k,v,o){if(o.onlyIfNew&&row||o.onlyIfMatch&&o.onlyIfMatch!==String(etag))return {modified:false};row=structuredClone(v);etag++;return {modified:true};}};
 const handler=makeHandler({env:{...env,...overrides},storeFactory:async()=>store,now:()=>1000000,infer:async x=>{calls.push(x);return {reply:"jawapan",provider:"gemini",model:"test"};}});
 const event=(id=1,text="hai",sender=123,secret=env.AKSARA_TELEGRAM_WEBHOOK_SECRET,type="private")=>({httpMethod:"POST",headers:{"X-Telegram-Bot-Api-Secret-Token":secret},body:JSON.stringify({update_id:id,message:{date:1000,chat:{id:sender,type},from:{id:sender,is_bot:false},text}})});
 return {handler,event,calls,state:()=>row};
}
test("disabled by default; rejects forged webhook",async()=>{let f=fixture({AKSARA_TELEGRAM_ENABLED:"false"});assert.equal((await f.handler(f.event())).statusCode,503);f=fixture();assert.equal((await f.handler(f.event(1,"hai",123,"wrong"))).statusCode,403);assert.equal(f.calls.length,0);});
test("non-owner and group are ignored; duplicate does not infer twice",async()=>{const f=fixture();await f.handler(f.event(1,"hai",456));await f.handler(f.event(2,"hai",123,env.AKSARA_TELEGRAM_WEBHOOK_SECRET,"group"));const res=await f.handler(f.event(3));assert.equal(JSON.parse(res.body).method,"sendMessage");await f.handler(f.event(3));assert.equal(f.calls.length,1);assert.equal(f.state().history,null);});
test("opt-in encryption, history continuity, erase",async()=>{const f=fixture();await f.handler(f.event(1,"/memory on"));await f.handler(f.event(2,"private phrase"));assert.ok(!JSON.stringify(f.state()).includes("private phrase"));await f.handler(f.event(3,"next"));assert.equal(f.calls[1].history[0].content,"private phrase");await f.handler(f.event(4,"/reset"));assert.equal(f.state().history,null);assert.equal(f.state().memory,false);});
test("unknown commands cannot execute or invoke provider",async()=>{const f=fixture();const r=await f.handler(f.event(1,"/shell ls"));assert.match(JSON.parse(r.body).text,/tidak disokong/);assert.equal(f.calls.length,0);});
test("ciphertext is authenticated and owner scoped",()=>{const key=Buffer.from(env.AKSARA_TELEGRAM_MEMORY_KEY,"hex");const h=[{role:"user",content:"hai"}];const s=seal(h,key,"123");assert.deepEqual(unseal(s,key,"123"),h);assert.throws(()=>unseal(s,key,"456"));});
test("memory requires a configured key",async()=>{const f=fixture({AKSARA_TELEGRAM_MEMORY_KEY:""});const r=await f.handler(f.event(1,"/memory on"));assert.match(JSON.parse(r.body).text,/belum dikonfigurasi/);assert.equal(f.state().memory,false);});

test("modern injected context does not call legacy connectLambda",()=>{
 const {openStore}=require("../netlify/functions/lib/aksara-blob-store");let count=0;
 const sdk={connectLambda(){count++;},getStore(o){return o;}};
 assert.equal(openStore(sdk,{},"test").name,"test");assert.equal(count,0);
 openStore(sdk,{blobs:"legacy"},"test");assert.equal(count,1);
});
test("authenticated help works without storage; status diagnoses unavailable storage",async()=>{
 const handler=makeHandler({env,now:()=>1000000,storeFactory:()=>{throw Error("private information");},infer:()=>{throw Error("unexpected");}});
 const f=fixture();let r=await handler(f.event(1,"/start"));assert.match(JSON.parse(r.body).text,/identiti pemilik disahkan/);
 r=await handler(f.event(2,"/status"));assert.match(JSON.parse(r.body).text,/STORE_OPEN/);assert.doesNotMatch(r.body,/private information/);
 assert.equal((await handler(f.event(3,"/start",456))).statusCode,200);assert.equal(JSON.parse((await handler(f.event(3,"/start",456))).body).method,undefined);
});

test("Fetch transport preserves authentication header and rejects oversized body",async()=>{
 const {requestEvent,responseOf}=require("../netlify/functions/lib/aksara-function-request");
 const body=JSON.stringify({message:"aksara"});
 const request=new Request("https://example.org/.netlify/functions/aksara-telegram",{method:"POST",headers:{"x-telegram-bot-api-secret-token":"secret"},body});
 const event=await requestEvent(request,1000);assert.equal(event.body,body);assert.equal(event.headers["x-telegram-bot-api-secret-token"],"secret");assert.equal(event.httpMethod,"POST");
 assert.equal(await requestEvent(new Request("https://example.org",{method:"POST",body:"123456"}),5),null);
 assert.equal(await responseOf({statusCode:200,body:"hello"}).text(),"hello");
});
test("gateway endpoints use modern Fetch functions and never connect legacy Lambda context",()=>{
 const fs=require("node:fs");const path=require("node:path");
 for(const name of ["aksara-telegram","aksara-device-link","aksara-whatsapp"]){
  const base=path.join(__dirname,"../netlify/functions",name);
  assert.equal(fs.existsSync(base+".js"),false);
  const code=fs.readFileSync(base+".mjs","utf8");
  assert.match(code,/export default async function/);assert.match(code,/consistency:"strong"/);assert.doesNotMatch(code,/connectLambda|openStore/);
 }
});

test("memory status command works without inference",async()=>{const f=fixture();assert.match(JSON.parse((await f.handler(f.event(1,"/memory"))).body).text,/OFF/);await f.handler(f.event(2,"/memory on"));assert.match(JSON.parse((await f.handler(f.event(3,"/memory"))).body).text,/ON/);assert.equal(f.calls.length,0);});
test("explicit public request has no history, notes or memory write",async()=>{const f=fixture();await f.handler(f.event(1,"/memory on"));await f.handler(f.event(2,"private note"));const before=f.state().history;await f.handler(f.event(3,"/public what is Linux?"));assert.deepEqual(f.calls[1].history,[]);assert.equal(f.calls[1].publicMode,true);assert.equal(f.calls[1].memoryNotes,"");assert.deepEqual(f.state().history,before);});
test("inference failure preserves safe upstream status only",async()=>{const f=fixture();const store={getWithMetadata:async()=>null,setJSON:async()=>({modified:true})};const handler=makeHandler({env,now:()=>1000000,storeFactory:()=>store,infer:async()=>{throw Object.assign(Error("secret text"),{status:503,category:"PROVIDER_FAILURE",attempts:[{provider:"gemini",status:403}]});}});const r=await handler(f.event());assert.match(r.body,/gemini HTTP 403/);assert.doesNotMatch(r.body,/secret text/);});

test("routing consent persists without erasing history",async()=>{const f=fixture();await f.handler(f.event(1,"/memory on"));await f.handler(f.event(2,"hello"));const h=f.state().history;await f.handler(f.event(3,"/routing context"));assert.deepEqual(f.state().history,h);await f.handler(f.event(4,"another"));assert.equal(f.calls.at(-1).routing,"context");await f.handler(f.event(5,"/routing private"));assert.equal(f.state().routing,"private");});
test("natural router matches only narrow explicit commands",()=>{const {natural}=require("../netlify/functions/lib/aksara-telegram-experience");assert.equal(natural("Berapa RAM telefon aku tinggal?"),"/remote monitor");assert.equal(natural("Semak GCC dan Python aku"),"/remote linux gcc,python");assert.equal(natural("Bagaimana nak padam fail?"),"Bagaimana nak padam fail?");assert.equal(natural("Janakan gambar bulan"),"/remote generate bulan");});
test("media is owner-only, never persisted as chat history",async()=>{const f=fixture(),calls=[];const store={getWithMetadata:async()=>null,setJSON:async()=>({modified:true})};const handler=makeHandler({env,now:()=>1000000,storeFactory:()=>store,bot:{typing:async()=>{},media:async()=>{calls.push("download");return [{mimeType:"image/jpeg",data:"abcd"}]}},infer:async x=>{calls.push(x);return {reply:"ok",provider:"gemini",model:"test"}}});const e=f.event();const u=JSON.parse(e.body);delete u.message.text;u.message.photo=[{file_id:"test"}];e.body=JSON.stringify(u);await handler({...e,headers:{}});assert.equal(calls.length,0);await handler(e);assert.equal(calls[0],"download");assert.equal(calls[1].media[0].mimeType,"image/jpeg");});

test("Telegram formatter turns tables into blocks and preserves code",()=>{
 const {format,split}=require("../netlify/functions/lib/aksara-telegram-format");
 const input="| Aspek | Python | Go |\n|---|---|---|\n| **Memori** | GC<br>automatik | GC |\n";
 const s=format(input);assert.match(s,/◆ Memori/);assert.match(s,/Python: GC\n  automatik/);assert.doesNotMatch(s,/<br>|\*\*|\|---/);
 const code="\x60\x60\x60js\nconst x = a ** b;\n\x60\x60\x60";assert.equal(format(code),code);
 const long=("x".repeat(3380)+"😀\n").repeat(4);const parts=split(long);assert.equal(parts.join(""),long);assert.ok(parts.every(p=>p.length<=3400));
});
test("agent output is split without silent clipping",async()=>{
 const {sendAll}=require("../netlify/functions/lib/aksara-telegram-format");const sent=[];const x="A".repeat(10000);await sendAll(async(_,s)=>sent.push(s),123,x);assert.ok(sent.length>1);assert.equal(sent.map(s=>s.replace(/^\[\d+\/\d+\]\n/,"")).join(""),x);
});

test("public beta is opt-in, and nonowner never invokes owner services",async()=>{
 const {makePublic}=require("../netlify/functions/lib/aksara-telegram-public");
 let rows=new Map(),seq=0,calls=0,ownerCalls=0;
 const store={getWithMetadata:async k=>rows.has(k)?structuredClone(rows.get(k)):null,setJSON:async(k,data,o)=>{const row=rows.get(k);if(o.onlyIfNew&&row||o.onlyIfMatch&&o.onlyIfMatch!==row?.etag)return {modified:false};rows.set(k,{data:structuredClone(data),etag:String(++seq)});return {modified:true};}};
 const opts={env:{...env,AKSARA_TELEGRAM_PUBLIC_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_USER_DAILY:"2"},now:()=>1000000,storeFactory:()=>store,infer:async x=>{calls++;assert.deepEqual(x.history,[]);assert.equal(x.memoryNotes,"");assert.equal(x.publicMode,true);return {reply:"public answer",provider:"groq",model:"test"};}};
 const make=fixture();
 const handler=makeHandler({env,now:()=>1000000,storeFactory:()=>{ownerCalls++;throw Error("owner");},linkCommand:()=>{ownerCalls++;},agentCommand:()=>{ownerCalls++;},publicHandler:makePublic(opts)});
 const read=async (id,text,user=456)=>JSON.parse((await handler(make.event(id,text,user))).body);
 assert.match((await read(1,"/start")).text,/Public Beta/);assert.ok((await read(1,"/start")).reply_markup.keyboard);
 for(const c of ["/pair","/remote monitor","/shared list","/agent x","/remember x y","/run","/forgetjob","/routing context"])assert.match((await read(2,c)).text,/tidak tersedia/);
 assert.match((await read(3,"hello")).text,/public answer/);assert.equal((await read(3,"hello")).method,undefined);
 assert.match((await read(4,"another")).text,/public answer/);assert.match((await read(5,"more")).text,/Kuota harian/);
 assert.equal(calls,2);assert.equal(ownerCalls,0);assert.doesNotMatch(JSON.stringify([...rows.values()]),/hello|another/);
 const closed=makeHandler({env,now:()=>1000000,publicHandler:makePublic({...opts,env})});assert.equal(JSON.parse((await closed(make.event(1,"hello",456))).body).method,undefined);
 assert.equal(JSON.parse((await handler(make.event(9,"hello",456,"wrong"))).body).error,"Forbidden");
});
test("public global cap is shared across users and does not store text",async()=>{
 const {reserve}=require("../netlify/functions/lib/aksara-telegram-public");const rows=new Map();
 const store={getWithMetadata:async k=>rows.get(k)||null,setJSON:async(k,data)=>{rows.set(k,{data,etag:"x"});return {modified:true};}};
 const cfg={daily:1,perUser:5,perMinute:2};
 assert.equal((await reserve(store,{id:"userA",update:{id:1,date:1},now:1000,cfg})).ok,true);
 assert.equal((await reserve(store,{id:"userB",update:{id:2,date:1},now:1000,cfg})).reason,"global");
 assert.equal((await reserve(store,{id:"userB",update:{id:3,date:86401},now:86401000,cfg})).ok,true);
 assert.equal(rows.get("public-global-v2").data.day,1);assert.equal(rows.get("public-global-v2").data.used,1);
});

function budgetStore(){let seq=0;const rows=new Map();return {rows,getWithMetadata:async k=>rows.has(k)?structuredClone(rows.get(k)):null,setJSON:async(k,data,o)=>{const row=rows.get(k);if(o.onlyIfNew&&row||o.onlyIfMatch&&o.onlyIfMatch!==row?.etag)return {modified:false};rows.set(k,{data:structuredClone(data),etag:String(++seq)});return {modified:true};}};}
test("public capacity accepts requested 10000/1000 and distributes user state",async()=>{
 const {config}=require("../netlify/functions/lib/aksara-telegram-public"),b=require("../netlify/functions/lib/aksara-telegram-public-budget");
 const cfg=config({AKSARA_TELEGRAM_PUBLIC_DAILY:"10000",AKSARA_TELEGRAM_PUBLIC_USER_DAILY:"1000"});assert.equal(cfg.daily,10000);assert.equal(cfg.perUser,1000);
 const store=budgetStore();let now=1000000;for(let k=0;k<1000;k++){now+=60000;const day=Math.floor(now/86400000);assert.equal(day,0);const c=await b.reserve(store,{id:"one",update:{id:k+1,date:Math.floor(now/1000)},now,cfg});assert.ok(c.ok);await b.finish(store,c,{now,ok:true,provider:"groq"});}
 assert.equal((await b.reserve(store,{id:"one",update:{id:1001,date:Math.floor(now/1000)},now,cfg})).reason,"user");assert.equal(store.rows.get("public-global-v2").data.used,1000);
});
test("public concurrency, circuit and emergency pause preserve owner controls",async()=>{
 const b=require("../netlify/functions/lib/aksara-telegram-public-budget"),store=budgetStore(),cfg={enabled:true,daily:100,perUser:10,perMinute:2,globalMinute:30,concurrent:1};const now=1000000;
 const reserve=(id,k)=>b.reserve(store,{id,update:{id:k,date:1000},now,cfg});
 const first=await reserve("a",1);assert.ok(first.ok);assert.equal((await reserve("b",2)).reason,"busy");await b.finish(store,first,{now,trip:true});
 for(let k=0;k<4;k++){const c=await reserve("user"+k,k+3);assert.ok(c.ok);await b.finish(store,c,{now,trip:true});}
 assert.equal((await reserve("c",10)).reason,"circuit");await b.setPaused(store,true);assert.equal((await reserve("d",11)).reason,"paused");await b.setPaused(store,false);assert.match(await b.stats(store,cfg,now),/Circuit breaker: OPEN/);
});
test("v1 quota migrates into bounded v2 counter without clearing daily usage",async()=>{
 const b=require("../netlify/functions/lib/aksara-telegram-public-budget"),store=budgetStore();const cfg={daily:10,perUser:5,perMinute:2,globalMinute:30,concurrent:4};
 await store.setJSON("public-budget-v1",{day:0,used:3,users:{u:{used:2,minute:0,count:1,last:2,date:10}}},{onlyIfNew:true});
 const c=await b.reserve(store,{id:"u",update:{id:3,date:100},now:100000,cfg});assert.equal(c.remaining,2);assert.equal(store.rows.get("public-global-v2").data.used,4);
});

test("public utility and task commands are bounded and do not run code",()=>{const t=require("../netlify/functions/lib/aksara-telegram-public-tools");assert.equal(t.calculate("(25+5)*4"),120);assert.throws(()=>t.calculate("1/0"));assert.throws(()=>t.calculate("process.exit()"));assert.equal(t.wordcount("dua kata").words,2);assert.match(t.parse("/poem waktu").prompt,/puisi asli/);assert.equal(t.parse("/remote monitor"),null);assert.ok(t.commands.every(x=>/^[a-z_]{1,32}$/.test(x.command)));});
test("public memory encrypted and reset cannot be overwritten by stale inference",async()=>{
 const m=require("../netlify/functions/lib/aksara-telegram-public-memory"),store=budgetStore(),key=m.key(env,"a");assert.notDeepEqual(key,m.key(env,"b"));
 await m.toggle(store,"a",{id:1,date:1},true,1000);const s=await m.read(store,"a",1000);
 assert.ok(await m.save(store,"a",s,{id:2,date:2},[{role:"user",content:"hello world"}],key,2000));
 const latest=await m.read(store,"a",2000);assert.deepEqual(m.unseal(latest.row.data.history,key,"a"),[{role:"user",content:"hello world"}]);assert.doesNotMatch(JSON.stringify(latest.row),/hello world/);
 assert.throws(()=>m.unseal(latest.row.data.history,m.key(env,"b"),"b"));await m.toggle(store,"a",{id:3,date:3},false,3000);
 assert.equal(await m.save(store,"a",latest,{id:4,date:4},[{role:"user",content:"stale"}],key,4000),false);
 assert.equal((await m.read(store,"a",4000)).active,false);assert.equal((await m.read(store,"a",4000)).row.data.history,null);
});
test("public memory logically expires after 24 hours",async()=>{const m=require("../netlify/functions/lib/aksara-telegram-public-memory"),store=budgetStore();await m.toggle(store,"a",{id:1,date:1},true,0);assert.equal((await m.read(store,"a",86400001)).active,false);});

test("V4 public queue signature scope and weighted admission",async()=>{
 const j=require("../netlify/functions/lib/aksara-telegram-public-jobs"),b=require("../netlify/functions/lib/aksara-telegram-public-budget"),store=budgetStore();
 const e={...env,AKSARA_AGENT_STATE_KEY:"cd".repeat(32),AKSARA_TELEGRAM_PUBLIC_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED:"true"};
 const body=JSON.stringify({chat:"456",job:"01234567-1234-1234-1234-123456789012",at:1000}),sig=j.sign(body,e);assert.equal(j.verify(body,sig,e,1000).chat,"456");assert.equal(j.verify(body+" ",sig,e,1000),null);
 const cfg={daily:20,perUser:20,perMinute:2,globalMinute:30,concurrent:4};const c=await b.reserve(store,{id:"x",update:{id:1,date:1},now:1000,cfg,units:12,leaseMs:420000});assert.equal(c.remaining,8);assert.ok(await b.valid(store,c,1000));assert.equal((await b.reserve(store,{id:"y",update:{id:2,date:1},now:1000,cfg,units:12})).reason,"global");
});
test("public session preferences and local data tools",async()=>{
 const p=require("../netlify/functions/lib/aksara-telegram-public-profile"),x=require("../netlify/functions/lib/aksara-telegram-public-extras"),store=budgetStore();assert.match(await p.command({text:"/session coding",store,id:"user"}),/coding/);assert.equal((await p.read(store,"user")).value.session,"coding");assert.equal((await p.read(store,"other")).value.session,"default");assert.match(x.local("/data a,b\n1,2\n3,4"),/purata 2/);assert.equal(x.natural("ringkaskan ayat ini"),"/summarize ayat ini");
});

test("public agent jobs are isolated, signed dispatch runs once, and results reach correct chat",async()=>{
 const j=require("../netlify/functions/lib/aksara-telegram-public-jobs"),store=budgetStore(),bs=budgetStore(),sent=[];
 const e={...env,AKSARA_AGENT_STATE_KEY:"cd".repeat(32),AKSARA_TELEGRAM_PUBLIC_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED:"true"};
 const kicked=[];const r=j.makeJobs({env:e,jobStore:()=>store,budgetStore:()=>bs,cfg:{daily:100,perUser:30,perMinute:2,globalMinute:30,concurrent:4},now:()=>1000000,kick:async(chat,job)=>{kicked.push({chat,job});return true;},infer:async x=>({reply:x.question.includes("alpha")?"alpha analysis":"beta analysis",provider:"groq",model:"test"}),research:async()=>({sources:[]}),bot:{send:async(chat,text)=>sent.push({chat,text})}});
 const cmd=(raw,text,k)=>r.command({raw,id:j.pid(raw,e),text,update:{id:k,date:1000}});
 assert.match(await cmd("456","/agent alpha",1),/diterima/);assert.match(await cmd("789","/agent beta",2),/diterima/);
 assert.equal(await r.execute({chat:"789",job:kicked[0].job}),"ignored");
 assert.equal(await r.execute(kicked[0]),"done");assert.equal(await r.execute(kicked[0]),"ignored");
 assert.equal(await r.execute(kicked[1]),"done");
 assert.match(await cmd("456","/job",3),/alpha analysis/);assert.doesNotMatch(await cmd("456","/job",4),/beta analysis/);
 assert.ok(sent.some(x=>x.chat==="456"&&x.text.includes("alpha analysis")));assert.ok(sent.some(x=>x.chat==="789"&&x.text.includes("beta analysis")));
});
test("public account blocks and quota overrides persist across pause and enforce admission",async()=>{
 const b=require("../netlify/functions/lib/aksara-telegram-public-budget"),store=budgetStore(),cfg={daily:100,perUser:10,perMinute:2,concurrent:4,globalMinute:30};
 await b.userControl(store,"a","limit",1);await b.userControl(store,"b","block");await b.setPaused(store,true);await b.setPaused(store,false);
 assert.equal((await b.reserve(store,{id:"b",update:{id:1,date:1},now:1000,cfg})).reason,"blocked");
 const c=await b.reserve(store,{id:"a",update:{id:2,date:1},now:1000,cfg});assert.ok(c.ok);assert.equal(c.remaining,0);
 assert.equal((await b.reserve(store,{id:"a",update:{id:3,date:1},now:1000,cfg})).reason,"user");await b.userControl(store,"a","block");assert.equal(await b.valid(store,c,1000),false);
});

test("owner sandbox routes only authenticated owner into real public handler with isolated personas",async()=>{
 const S=require("../netlify/functions/lib/aksara-telegram-public-sandbox"),stores=new Map(),calls=[],ownerCalls=[],menus=[];
 const store=name=>{if(!stores.has(name))stores.set(name,budgetStore());return stores.get(name);};
 const e={...env,AKSARA_AGENT_STATE_KEY:"cd".repeat(32),AKSARA_TELEGRAM_PUBLIC_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED:"true"};
 const bot={publicMenu:async c=>menus.push(["public",String(c)]),menu:async c=>menus.push(["owner",String(c)]),typing:async()=>{},send:async()=>{}};
 const sb=S.makeSandbox({env:e,store,bot,now:()=>1000000,infer:async x=>{calls.push(x);return {reply:"sandbox answer",provider:"groq",model:"test"};},research:async()=>({sources:[]})});
 const handler=makeHandler({env:e,now:()=>1000000,sandboxHandler:sb,storeFactory:()=>store("real-owner"),infer:async x=>{ownerCalls.push(x);return {reply:"owner answer",provider:"gemini",model:"test"};},linkCommand:async()=>{throw Error("Owner device path reached");}});
 const make=fixture(),read=async(id,text,sender=123)=>JSON.parse((await handler(make.event(id,text,sender))).body);
 assert.equal((await read(1,"/publictest on",456)).method,undefined);
 const on=await read(2,"/publictest on");assert.match(on.text,/SANDBOX · USER 1/);assert.ok(on.reply_markup.keyboard);
 assert.match((await read(3,"/memory on")).text,/Memory ON/);assert.match((await read(4,"alpha context")).text,/sandbox answer/);
 assert.match((await read(5,"/publictest user 2")).text,/USER 2/);assert.match((await read(6,"beta context")).text,/sandbox answer/);assert.deepEqual(calls[1].history,[]);
 assert.match((await read(7,"/publictest user 1")).text,/USER 1/);await read(8,"recall");assert.equal(calls[2].history[0].content,"alpha context");
 assert.match((await read(9,"/pair")).text,/tidak tersedia/);assert.match((await read(10,"/publictest audit")).text,/\/publicstats: BLOCKED/);
 assert.equal(ownerCalls.length,0);assert.equal(stores.has("real-owner"),false);
 const off=await read(11,"/publictest off");assert.match(off.text,/OWNER MODE/);assert.ok(off.reply_markup.remove_keyboard);assert.equal((await read(9,"/pair")).method,undefined);
 assert.match((await read(12,"normal chat")).text,/owner answer/);assert.equal(ownerCalls.length,1);assert.ok(menus.every(x=>x[1]==="123"));
 assert.match((await read(13,"/publictest reset")).text,/namespace direset/);
 await read(14,"/publictest on");assert.match((await read(15,"/memory")).text,/Memory: OFF/);
});
test("sandbox signed jobs deliver only to owner and reset retires prior dispatch",async()=>{
 const S=require("../netlify/functions/lib/aksara-telegram-public-sandbox"),J=require("../netlify/functions/lib/aksara-telegram-public-jobs"),stores=new Map(),sent=[],dispatch=[];
 const store=name=>{if(!stores.has(name))stores.set(name,budgetStore());return stores.get(name);};
 const e={...env,AKSARA_AGENT_STATE_KEY:"cd".repeat(32),AKSARA_TELEGRAM_PUBLIC_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_AGENT_ENABLED:"true",AKSARA_TELEGRAM_PUBLIC_USER_DAILY:"1000"};
 const bot={publicMenu:async()=>{},send:async(chat,text)=>sent.push({chat,text}),typing:async()=>{}};
 const infer=async()=>({reply:"sandbox analysis",provider:"groq",model:"test"}),research=async()=>({sources:[]}),now=()=>1000000;
 const sb=S.makeSandbox({env:e,store,bot,infer,research,now,fetcher:async(url,o)=>{dispatch.push(J.verify(o.body,o.headers["x-aksara-public-signature"],e,now()));return {status:202};}});
 const call=(id,text)=>sb({message:{from:{id:123,is_bot:false},chat:{id:123,type:"private"},text},update:{id,date:1000}});
 await call(1,"/publictest on");assert.match((await call(2,"/agent compare Linux")).answer,/Background dispatch diterima/);
 const ctx=await S.resolveBackground({payload:dispatch[0],env:e,store,bot,infer,research,now});assert.ok(ctx);assert.equal(await ctx.jobs.execute(dispatch[0]),"done");assert.ok(sent.length&&sent.every(x=>x.chat==="123"&&x.text.includes("PUBLIC SANDBOX · USER 1")));
 assert.equal(stores.has("aksara-public-jobs-v4"),false);assert.equal(stores.has("aksara-telegram-public-v1"),false);
 await call(3,"/publictest reset");assert.equal(await S.resolveBackground({payload:dispatch[0],env:e,store,bot,infer,research,now}),null);
 assert.equal(await S.resolveBackground({payload:{...dispatch[0],chat:"456"},env:e,store,bot,infer,research,now}),null);
});
