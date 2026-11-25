"use strict";
const {makeHandler}=require("./lib/aksara-telegram-gateway");
const blobs=require("@netlify/blobs");
const {openStore}=require("./lib/aksara-blob-store");
const native=require("./lib/aksara-agent-native-inference");
const agent=require("./lib/aksara-agent-runtime");
const link=require("./lib/aksara-device-link");
const delivery=require("./lib/aksara-agent-notify");
exports.handler=async event=>{
 const store=name=>openStore(blobs,event,name);
 return makeHandler({
  storeFactory:()=>store("aksara-telegram-v1"),
  infer:async({question,history,memoryNotes})=>native.infer({question,history,memoryNotes,signal:event.signal,ip:event.headers?.["x-nf-client-connection-ip"]||"telegram"}),
  linkCommand:text=>link.makeLink({store:store("aksara-device-link-v1")}).telegram(text),
  sharedNotes:()=>link.config(process.env).enabled?link.makeLink({store:store("aksara-device-link-v1")}).sharedNotes():"",
  agentCommand:text=>{
   const runtime=agent.makeRuntime({store:store("aksara-agent-v1"),infer:native.infer,research:native.research,notify:delivery.notifier()});
   return runtime.command(text);
  }
 })(event);
};
