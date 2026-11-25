import {getStore} from "@netlify/blobs";
import link from "./lib/aksara-device-link.js";
import diagnostics from "./lib/aksara-blob-store.js";
import transport from "./lib/aksara-function-request.js";
const response=(status,data)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});
export default async function(request){
 if(!link.config(process.env).enabled)return response(503,{error:"Device Link disabled"});
 if(request.method!=="POST")return response(405,{error:"POST required"});
 try{
  const event=await transport.requestEvent(request,18000);
  if(!event)return response(413,{error:"Invalid body"});
  let body;try{body=JSON.parse(event.body);}catch(_){return response(400,{error:"Invalid JSON"});}
  const result=await link.makeLink({store:getStore({name:"aksara-device-link-v1",consistency:"strong"})}).android(body);
  return response(result.status,result);
 }catch(err){console.warn("AKSARA_DEVICE_LINK",diagnostics.safeError(err));return response(503,{error:"Device Link unavailable"});}
}
export const config={rateLimit:{windowLimit:60,windowSize:60,aggregateBy:["ip","domain"]}};
