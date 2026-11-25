import {getStore} from "@netlify/blobs";
import sandbox from "./lib/aksara-telegram-public-sandbox.js";
import publicJobs from "./lib/aksara-telegram-public-jobs.js";
import publicGateway from "./lib/aksara-telegram-public.js";
import gateway from "./lib/aksara-telegram-gateway.js";
import native from "./lib/aksara-agent-native-inference.js";
import agent from "./lib/aksara-agent-runtime.js";
import link from "./lib/aksara-device-link.js";
import delivery from "./lib/aksara-agent-notify.js";
import experience from "./lib/aksara-telegram-experience.js";
import auto from "./lib/aksara-agent-auto.js";
import transport from "./lib/aksara-function-request.js";
export default async function(request,context){
 const event=await transport.requestEvent(request,32768);
 if(!event)return new Response("Invalid request",{status:413});
 const store=name=>getStore({name,consistency:"strong"});
 const runtime=()=>agent.makeRuntime({store:store("aksara-agent-v1"),infer:native.infer,research:native.research,notify:delivery.notifier()});
 const bot=experience.botApi();
 const jobs=publicJobs.makeJobs({jobStore:()=>store("aksara-public-jobs-v4"),budgetStore:()=>store("aksara-telegram-public-v1"),cfg:publicGateway.config(),infer:native.infer,research:native.research,bot});
 const result=await gateway.makeHandler({
  bot,
  sandboxHandler:sandbox.makeSandbox({store,bot,infer:x=>native.infer({...x,signal:request.signal}),research:x=>native.research({...x,signal:request.signal})}),
  publicHandler:publicGateway.makePublic({jobs,bot,memoryFactory:()=>store("aksara-telegram-public-memory-v1"),storeFactory:()=>store("aksara-telegram-public-v1"),infer:x=>native.infer({...x,signal:request.signal}),research:x=>native.research({...x,signal:request.signal})}),
  stepAgent:async()=>{const a=runtime();const state=await a.tick();return "Checkpoint: "+state+"\n"+await a.command("/job");},
  storeFactory:()=>store("aksara-telegram-v1"),
  infer:async({question,history,memoryNotes,publicMode,routing,media})=>native.infer({question,history,memoryNotes,publicMode,routing,media,signal:request.signal,ip:context.ip||"telegram"}),
  providerStatus:()=>native.health({signal:request.signal,ip:context.ip||"telegram"}),
  linkCommand:text=>link.makeLink({store:store("aksara-device-link-v1")}).telegram(text),
  sharedNotes:()=>link.config(process.env).enabled?link.makeLink({store:store("aksara-device-link-v1")}).sharedNotes():"",
  agentCommand:async text=>{
   if(text==="/publicmenu"){if(!bot)return "Bot API belum dikonfigurasi.";await bot.publicMenu();return "Menu awam diterbitkan untuk chat peribadi; /menu untuk menu pemilik.";}
   if(/^\/(?:publicstats|publicpause|publicresume|publicusers|publicblock|publicunblock|publiclimit)(?:\s|$)/.test(text))return publicGateway.admin(text,store("aksara-telegram-public-v1"));
   const r=runtime();
   const verb=text.trim().split(/\s+/)[0];
   const manual=verb==="/run";
   const answer=manual?"Sambung auto-run.":await r.command(text);
   const accepted=manual||typeof answer==="string"&&(/^(Tugasan dimasukkan ke queue|Objektif kemahiran dihantar|Checkpoint disambung)/.test(answer));
   if(!accepted)return answer;
   const s=await r.inspect();
   if(!s||!auto.ACTIVE.has(s.phase))return manual?"Tiada tugasan aktif. /job untuk status.":answer;
   const kicked=await auto.launch(s.id);
   return answer+"\n"+(kicked?"Auto-run diterima · Agent "+s.id.slice(0,8)+"\n/job untuk status · /cancel untuk henti. Hasil dihantar jika notifikasi ON.":"Auto-run belum disahkan. /run untuk cuba semula atau /step sebagai pemulihan.");
  }
 })(event);
 return transport.responseOf(result);
}
