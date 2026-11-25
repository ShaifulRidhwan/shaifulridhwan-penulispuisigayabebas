const {test}=require("node:test");const assert=require("node:assert/strict");const {createHmac}=require("node:crypto");
const {makeRuntime}=require("../netlify/functions/lib/aksara-agent-runtime");
const {makeHandler}=require("../netlify/functions/lib/aksara-whatsapp-adapter");
function storage(){let row=null,seq=0;return {getWithMetadata:async()=>row?structuredClone(row):null,setJSON:async(k,data,o)=>{if(o.onlyIfNew&&row||o.onlyIfMatch&&o.onlyIfMatch!==row?.etag)return {modified:false};row={data:structuredClone(data),etag:String(++seq)};return {modified:true};},raw:()=>row};}
const env={AKSARA_AGENT_ENABLED:"true",AKSARA_AGENT_STATE_KEY:"ab".repeat(32),AKSARA_TELEGRAM_OWNER_ID:"123"};
function fixture(fn,extra={}){const store=storage(),calls=[];let t=1000000;const runtime=makeRuntime({store,env:{...env,...extra},now:()=>t,infer:async x=>{calls.push(x);return fn?fn(x):{reply:"analysis "+calls.length,provider:"gemini",model:"test"};}});return {runtime,store,calls,advance:n=>t+=n};}
test("persistent plan, parallel workers, review, encrypted checkpoint",async()=>{const f=fixture();assert.match(await f.runtime.command("/agent private objective"),/queue/);assert.ok(!JSON.stringify(f.store.raw()).includes("private objective"));assert.equal(await f.runtime.tick(),"work");assert.equal(await f.runtime.tick(),"review");assert.equal(await f.runtime.tick(),"done");assert.equal(f.calls.length,4);assert.match(await f.runtime.command("/job"),/DONE/);assert.match(await f.runtime.command("/job"),/bukan pengesahan fakta/);});
test("disabled by default, cancel and erase",async()=>{const f=fixture();assert.match(await f.runtime.command("/agent x"),/queue/);await f.runtime.command("/cancel");assert.equal(await f.runtime.tick(),"idle");assert.equal(f.calls.length,0);await f.runtime.command("/forgetjob");assert.match(await f.runtime.command("/job"),/Tiada tugasan/);const disabled=fixture(undefined,{AKSARA_AGENT_ENABLED:"false"});assert.match(await disabled.runtime.command("/agent x"),/belum diaktifkan/);});
test("retry bounded and explicit resume",async()=>{const f=fixture(()=>{throw Error("upstream");});await f.runtime.command("/agent x");assert.equal(await f.runtime.tick(),"plan");assert.equal(await f.runtime.tick(),"failed");assert.equal(f.calls.length,2);assert.match(await f.runtime.command("/resume"),/disambung/);assert.equal(await f.runtime.tick(),"plan");assert.equal(await f.runtime.tick(),"failed");assert.match(await f.runtime.command("/resume"),/Tiada/);});
test("schedule minimum, opt-in, cancellation",async()=>{const f=fixture();assert.match(await f.runtime.command("/schedule 1 x"),/Format/);await f.runtime.command("/schedule 60 x");assert.equal(await f.runtime.tick(),"idle");f.advance(3600000);assert.equal(await f.runtime.tick(),"work");await f.runtime.command("/cancel");f.advance(3600000);assert.equal(await f.runtime.tick(),"idle");});
test("concurrent ticks do not duplicate claim",async()=>{let release;const gate=new Promise(r=>release=r);const f=fixture(async()=>{await gate;return {reply:"plan"};});await f.runtime.command("/agent x");const first=f.runtime.tick();while(!f.calls.length)await new Promise(r=>setImmediate(r));assert.equal(await f.runtime.tick(),"leased");release();assert.equal(await first,"work");assert.equal(f.calls.length,1);});
test("cancel invalidates in-flight checkpoint",async()=>{let release;const gate=new Promise(r=>release=r);const f=fixture(async()=>{await gate;return {reply:"plan"};});await f.runtime.command("/agent x");const first=f.runtime.tick();while(!f.calls.length)await new Promise(r=>setImmediate(r));await f.runtime.command("/cancel");release();assert.equal(await first,"cancelled_or_superseded");assert.match(await f.runtime.command("/job"),/CANCELLED/);});
test("WhatsApp disabled, verification and owner-only signed utility",async()=>{const store=storage(),sent=[];const env={AKSARA_WHATSAPP_UTILITY_ENABLED:"true",AKSARA_WHATSAPP_APPROVED_USE:"true",AKSARA_WHATSAPP_APP_SECRET:"secret",AKSARA_WHATSAPP_VERIFY_TOKEN:"verify",AKSARA_WHATSAPP_OWNER:"60123456789",AKSARA_WHATSAPP_PHONE_ID:"12345"};const handler=makeHandler({env,storeFactory:async()=>store,send:async(...a)=>sent.push(a),now:()=>1000000});const make=(from,text,id="wamid.1")=>{const body=JSON.stringify({object:"whatsapp_business_account",entry:[{changes:[{field:"messages",value:{metadata:{phone_number_id:"12345"},messages:[{from,type:"text",text:{body:text},id,timestamp:"1000"}]}}]}]});return {httpMethod:"POST",body,headers:{"x-hub-signature-256":"sha256="+createHmac("sha256","secret").update(body).digest("hex")}};};assert.equal((await handler({httpMethod:"GET",queryStringParameters:{"hub.mode":"subscribe","hub.verify_token":"verify","hub.challenge":"123"}})).body,"123");const e=make(env.AKSARA_WHATSAPP_OWNER,"/status");assert.equal((await handler({...e,headers:{}})).statusCode,403);await handler(make("60111111111","/status"));await handler(make(env.AKSARA_WHATSAPP_OWNER,"tell me anything"));await handler(e);await handler(e);assert.equal(sent.length,1);assert.match(sent[0][1],/tidak disemak/);assert.equal((await makeHandler({env:{}})(e)).statusCode,503);});

test("public research requires explicit query and uses source receipt before planning",async()=>{
 const store=storage(),queries=[];const a=makeRuntime({store,env,now:()=>1000000,infer:async()=>({reply:"analysis"}),research:async x=>{queries.push(x.query);return {sources:[{title:"Example source",url:"https://example.org/"}],status:"search-snippets",reply:"summary"};}});assert.match(await a.command("/research token rahsia"),/kata kunci awam/);assert.match(await a.command("/research quantum computing"),/queue/);assert.equal(await a.tick(),"plan");assert.deepEqual(queries,["quantum computing"]);await a.tick();await a.tick();await a.tick();assert.match(await a.command("/job"),/https:\/\/example.org/);
});
test("skill approval is explicit, bounded and rollback works",async()=>{const f=fixture();assert.match(await f.runtime.command("/skillapprove test"),/Selesaikan/);await f.runtime.command("/agent goal one");await f.runtime.tick();await f.runtime.tick();await f.runtime.tick();assert.match(await f.runtime.command("/skillapprove test"),/disimpan/);assert.match(await f.runtime.command("/skills"),/v1/);await f.runtime.command("/agent goal two");await f.runtime.tick();await f.runtime.tick();await f.runtime.tick();await f.runtime.command("/skillapprove test");assert.match(await f.runtime.command("/skills"),/v2/);await f.runtime.command("/skillrollback test");assert.match(await f.runtime.command("/skills"),/v1/);await f.runtime.command("/skillrun test");assert.match(await f.runtime.command("/job"),/PLAN/);await f.runtime.command("/skillforget test");assert.match(await f.runtime.command("/skills"),/Tiada/);});

test("auto runner completes all phases and never executes a different job",async()=>{
 const {run}=require("../netlify/functions/lib/aksara-agent-auto");
 const f=fixture();await f.runtime.command("/agent x");const id=(await f.runtime.inspect()).id;
 assert.equal(await run(f.runtime,"other"),"cancelled_or_superseded");assert.equal(f.calls.length,0);
 await run(f.runtime,id,{sleep:async()=>{}});assert.equal((await f.runtime.inspect()).phase,"done");assert.equal(f.calls.length,4);assert.match(await f.runtime.command("/trace"),/gemini \/ test/);
});
test("signed auto request expires, rejects tampering",()=>{
 const {sign,verify}=require("../netlify/functions/lib/aksara-agent-auto");
 const body=JSON.stringify({id:"01234567-1234-1234-1234-123456789012",at:1000});const sig=sign(body,env);
 assert.equal(verify(body,sig,env,1000),"01234567-1234-1234-1234-123456789012");
 assert.equal(verify(body,sig,env,301001),null);assert.equal(verify(body+" ",sig,env,1000),null);
});
test("targeted tick cannot start a new scheduled job",async()=>{const f=fixture();await f.runtime.command("/schedule 60 x");f.advance(3600000);assert.equal(await f.runtime.tick("old"),"cancelled_or_superseded");assert.equal(f.calls.length,0);});

test("worker partial success is persisted and only failed worker is retried",async()=>{
 let failed=false;const f=fixture(x=>{if(x.question.includes("Analisis bebas:")&&!failed){failed=true;throw Object.assign(Error("private raw error"),{status:503,category:"PROVIDER_FAILURE",attempts:[{provider:"groq",status:503}]});}return {reply:"analysis",provider:"groq",model:"test"};});
 await f.runtime.command("/agent public: compare operating systems");assert.equal(await f.runtime.tick(),"work");assert.equal(await f.runtime.tick(),"work");assert.match(await f.runtime.command("/trace"),/groq HTTP 503/);assert.doesNotMatch(await f.runtime.command("/trace"),/private raw error/);assert.equal(await f.runtime.tick(),"review");assert.equal(await f.runtime.tick(),"done");assert.equal(f.calls.length,5);assert.equal(f.calls.filter(x=>x.question.includes("Analisis utama")).length,1);
});
test("worker plan with protected marker uses independent public goal",()=>{
 const {workerInput}=require("../netlify/functions/lib/aksara-agent-policy");const x=workerInput("Objektif: Linux","token dan 123456","analisis",true);assert.equal(x.planOmitted,true);assert.doesNotMatch(x.prompt,/token|123456/);
});
test("review failure preserves worker findings explicitly as partial",async()=>{
 const f=fixture(x=>{if(x.question.includes("Semak analisis worker"))throw Error("upstream");return {reply:"observed analysis",provider:"gemini",model:"test"};});await f.runtime.command("/agent x");await f.runtime.tick();await f.runtime.tick();await f.runtime.tick();assert.equal(await f.runtime.tick(),"done");assert.match(await f.runtime.command("/job"),/Hasil separa/);
});
test("public objective containing protected pattern is not queued",async()=>{const f=fixture();assert.match(await f.runtime.command("/agent public: token rahsia"),/corak sensitif/);assert.equal(await f.runtime.inspect(),null);});

test("research retrieval is independent of model inference, preserves snippets",async()=>{
 const {makeRetrieval}=require("../netlify/functions/lib/aksara-agent-retrieval");let calls=0;
 const retrieve=makeRetrieval({env:{},search:async q=>{calls++;assert.equal(q,"Android ART");return {status:"search-snippets",sources:[{title:"ART",url:"https://source.android.com/docs/core/runtime",extract:"ART runs Android applications",kind:"search-snippet"}]};},encyclopedia:async()=>{throw Error("unexpected");}});
 const r=await retrieve({query:"Android ART"});assert.equal(calls,1);assert.equal(r.sources[0].extract,"ART runs Android applications");
});
test("no search evidence fails explicitly; encyclopedia fallback is labeled and not used for live query",async()=>{
 const {makeRetrieval}=require("../netlify/functions/lib/aksara-agent-retrieval");let wiki=0;
 const retrieve=makeRetrieval({env:{},search:async()=>({status:"not-configured-or-ineligible",sources:[]}),encyclopedia:async()=>{wiki++;return [{title:"Android",url:"https://en.wikipedia.org/wiki/Android_(operating_system)",extract:"Android is an operating system",kind:"Wikipedia"}];}});
 assert.equal((await retrieve({query:"Android ART"})).status,"encyclopedia-fallback");
 await assert.rejects(retrieve({query:"berita Android terkini"}),e=>e.category==="RESEARCH_NO_SOURCES"&&e.searchStatus==="not-configured-or-ineligible");assert.equal(wiki,1);
 await assert.rejects(retrieve({query:"token rahsia"}),e=>e.category==="RESEARCH_INELIGIBLE");
});
