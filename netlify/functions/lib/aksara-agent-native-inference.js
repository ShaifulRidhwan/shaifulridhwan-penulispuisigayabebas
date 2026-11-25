"use strict";
const native=require("../aksara-native-chat");
async function infer({question,history=[],signal,ip="aksara-agent-owner",effort="low"}){
 const body={nativeProtocol:1,question,history,nativePlan:{purpose:"chat",task:"general",effort,providers:["gemini"],private:true,search:false,url:false,verify:false,outputBudget:1200}};
 const r=await native.handler({httpMethod:"POST",headers:{"x-nf-client-connection-ip":ip},body:JSON.stringify(body),signal});
 if(r.statusCode!==200)throw Object.assign(Error("Native inference unavailable"),{status:r.statusCode});
 const data=JSON.parse(r.body);
 if(typeof data.reply!=="string"||!data.reply.trim())throw Error("Empty inference");
 return {reply:data.reply.slice(0,4500),provider:String(data.provider||"unknown").slice(0,40),model:String(data.model||"unknown").slice(0,100)};
}
module.exports={infer};
