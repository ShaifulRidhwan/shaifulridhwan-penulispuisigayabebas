import {getStore} from "@netlify/blobs";
import core from "./lib/aksara-agent-runtime.js";
import native from "./lib/aksara-agent-native-inference.js";
import delivery from "./lib/aksara-agent-notify.js";
import auto from "./lib/aksara-agent-auto.js";
import transport from "./lib/aksara-function-request.js";
export default async function(request){
 if(request.method!=="POST"||!core.config(process.env).enabled)return;
 const event=await transport.requestEvent(request,1024);
 if(!event)return;
 const id=auto.verify(event.body,event.headers["x-aksara-agent-signature"]);
 if(!id)return;
 const notify=delivery.notifier();
 const runtime=core.makeRuntime({store:getStore({name:"aksara-agent-v1",consistency:"strong"}),infer:native.infer,research:native.research,notify});
 const result=await auto.run(runtime,id,{progress:async(phase,job)=>{
  if(!notify)return;
  const s=await runtime.inspect();
  if(s?.id===job&&s.notify&&s.phase===phase){
   const labels={plan:"Sumber dikumpulkan · sedang merancang",work:"Pelan siap · 2 worker sedang menganalisis",review:"Analisis siap · sedang menyemak dan menyusun"};
   if(labels[phase])await notify("AKSARA Agent "+job.slice(0,8)+"\n"+labels[phase]);
  }
 }});
 console.info("AKSARA_AGENT_BACKGROUND",result);
}
