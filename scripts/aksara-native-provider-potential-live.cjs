"use strict";
// Owner-run, bounded synthetic live test. Uses deployed account quota.
const ids=["gemini","groq","workers_ai","nvidia","openrouter"];
const args=process.argv.slice(2);
const selected=args.find(x=>x.startsWith("--provider="))?.split("=")[1];
const url=process.env.AKSARA_NATIVE_BENCHMARK_URL;
if(!args.includes("--confirm-quota")||!url||!/^https:\/\//.test(url)||selected&&!ids.includes(selected)){
 console.error("Set AKSARA_NATIVE_BENCHMARK_URL to the HTTPS native chat function endpoint; run with --confirm-quota [--provider=gemini] [--tools].");
 process.exit(2);
}
const cases=[
 {name:"reasoning_exact",q:"Jawab hanya nombor: 37 darab 24.",check:d=>String(d.reply).trim()==="888"},
 {name:"json",q:"Balas objek JSON sahaja dengan ok bernilai true dan count bernilai 3.",format:"json",check:d=>{try{const o=JSON.parse(d.reply);return o.ok===true&&o.count===3;}catch(_){return false;}}}
];
async function call(provider,c){
 const payload={nativeProtocol:1,question:c.q,history:[],nativePlan:{purpose:"chat",task:c.task||"technical",effort:"high",providers:[provider],search:!!c.search,format:c.format||"default"}};
 const start=Date.now();
 try{
  const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000),redirect:"error"});
  const data=await response.json();
  const pass=response.ok&&data.provider===provider&&c.check(data);
  return {provider,case:c.name,pass,http:response.status,model:data.model||null,tools:data.toolsUsed||[],elapsedMs:Date.now()-start};
 }catch(_){return {provider,case:c.name,pass:false,http:null,elapsedMs:Date.now()-start};}
}
(async()=>{
 const results=[];
 for(const provider of selected?[selected]:ids){
  const tests=[...cases];
  if(args.includes("--tools")){
   if(["gemini","groq"].includes(provider))tests.push({name:"code_execution",q:"Jalankan Python untuk kira 37*24 dan jawab hasilnya.",check:d=>d.toolsUsed?.some(x=>["code_execution","code_interpreter"].includes(x))&&/\b888\b/.test(d.reply)});
   if(provider!=="nvidia")tests.push({name:"function_call",q:"guna function calling: kira 37*24",check:d=>d.toolsUsed?.includes("native_function_calculator")&&/\b888\b/.test(d.reply)});
   tests.push({name:"public_page",q:"Baca https://shaifulridhwan-penulispuisigayabebas.netlify.app/ dan terangkan identiti laman.",task:"research",check:d=>d.evidenceProfile?.pageReadConfirmed===true&&d.sources?.length>0});
  }
  for(const c of tests){const row=await call(provider,c);results.push(row);console.log(JSON.stringify(row));}
 }
 console.log(JSON.stringify({scope:"synthetic_live_contract_not_general_intelligence",passed:results.filter(x=>x.pass).length,total:results.length}));
 if(results.some(x=>!x.pass))process.exitCode=1;
})();
