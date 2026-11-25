"use strict";
const {makeHandler}=require("./lib/aksara-telegram-gateway");
const {getStore,connectLambda}=require("@netlify/blobs");
const native=require("./lib/aksara-agent-native-inference");
const agent=require("./lib/aksara-agent-runtime");
const delivery=require("./lib/aksara-agent-notify");
exports.handler=async event=>{
 const store=name=>{connectLambda(event);return getStore({name,consistency:"strong"});};
 return makeHandler({
  storeFactory:()=>store("aksara-telegram-v1"),
  infer:async({question,history})=>native.infer({question,history,signal:event.signal,ip:event.headers?.["x-nf-client-connection-ip"]||"telegram"}),
  agentCommand:text=>{
   const runtime=agent.makeRuntime({store:store("aksara-agent-v1"),infer:native.infer,research:native.research,notify:delivery.notifier()});
   return runtime.command(text);
  }
 })(event);
};
