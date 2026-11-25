import {getStore} from "@netlify/blobs";
import gateway from "./lib/aksara-whatsapp-adapter.js";
import transport from "./lib/aksara-function-request.js";
export default async function(request){
 const event=await transport.requestEvent(request);
 if(!event)return new Response("Invalid request",{status:413});
 const env=process.env;
 const result=await gateway.makeHandler({env,storeFactory:()=>getStore({name:"aksara-whatsapp-utility-v1",consistency:"strong"}),send:async(to,body)=>{
  const version=env.AKSARA_WHATSAPP_GRAPH_VERSION||"";
  if(!/^v[0-9]{2}\.0$/.test(version)||!env.AKSARA_WHATSAPP_ACCESS_TOKEN)throw Error("Cloud API not configured");
  const r=await fetch("https://graph.facebook.com/"+version+"/"+env.AKSARA_WHATSAPP_PHONE_ID+"/messages",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+env.AKSARA_WHATSAPP_ACCESS_TOKEN},body:JSON.stringify({messaging_product:"whatsapp",to,type:"text",text:{body}}),signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("Cloud API send failed");
 }})(event);
 return transport.responseOf(result);
}
