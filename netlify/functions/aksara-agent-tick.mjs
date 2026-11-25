import {getStore} from "@netlify/blobs";
import runtime from "./lib/aksara-agent-runtime.js";
import native from "./lib/aksara-agent-native-inference.js";
import delivery from "./lib/aksara-agent-notify.js";
export const config={schedule:"* * * * *"};
export default async function(){
 if(!runtime.config(process.env).enabled)return new Response(null,{status:204});
 const store=getStore({name:"aksara-agent-v1",consistency:"strong"});
 const agent=runtime.makeRuntime({store,infer:native.infer,research:native.research,notify:delivery.notifier()});
 await agent.tick();
 return new Response(null,{status:204});
}
