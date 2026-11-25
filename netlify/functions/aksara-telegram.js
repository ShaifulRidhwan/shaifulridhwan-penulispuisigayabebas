"use strict";
const { makeHandler }=require("./lib/aksara-telegram-gateway");
const { getStore, connectLambda }=require("@netlify/blobs");
const native=require("./aksara-native-chat");
exports.handler=async function(event){
 const handler=makeHandler({
  storeFactory:()=>{connectLambda(event);return getStore({name:"aksara-telegram-v1",consistency:"strong"});},
  infer:async({question,history})=>{
   // Treat all Telegram messages as private; no cross-provider fallback or device tools.
   const body={nativeProtocol:1,question,history,nativePlan:{purpose:"chat",task:"general",effort:"low",providers:["gemini"],private:true,search:false,url:false,verify:false,outputBudget:1200}};
   const response=await native.handler({httpMethod:"POST",headers:{"x-nf-client-connection-ip":event.headers?.["x-nf-client-connection-ip"]||"telegram"},body:JSON.stringify(body),signal:event.signal});
   if(response.statusCode!==200)return null;
   return JSON.parse(response.body);
  }
 });
 return handler(event);
};
