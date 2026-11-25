import {getStore} from "@netlify/blobs";
import gateway from "./lib/aksara-telegram-gateway.js";
import native from "./lib/aksara-agent-native-inference.js";
import agent from "./lib/aksara-agent-runtime.js";
import link from "./lib/aksara-device-link.js";
import delivery from "./lib/aksara-agent-notify.js";
import transport from "./lib/aksara-function-request.js";
export default async function(request,context){
 const event=await transport.requestEvent(request,32768);
 if(!event)return new Response("Invalid request",{status:413});
 const store=name=>getStore({name,consistency:"strong"});
 const result=await gateway.makeHandler({
  storeFactory:()=>store("aksara-telegram-v1"),
  infer:async({question,history,memoryNotes,publicMode})=>native.infer({question,history,memoryNotes,publicMode,signal:request.signal,ip:context.ip||"telegram"}),
  providerStatus:()=>native.health({signal:request.signal,ip:context.ip||"telegram"}),
  linkCommand:text=>link.makeLink({store:store("aksara-device-link-v1")}).telegram(text),
  sharedNotes:()=>link.config(process.env).enabled?link.makeLink({store:store("aksara-device-link-v1")}).sharedNotes():"",
  agentCommand:text=>agent.makeRuntime({store:store("aksara-agent-v1"),infer:native.infer,research:native.research,notify:delivery.notifier()}).command(text)
 })(event);
 return transport.responseOf(result);
}
