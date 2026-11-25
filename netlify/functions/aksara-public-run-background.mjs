import {getStore} from "@netlify/blobs";
import sandbox from "./lib/aksara-telegram-public-sandbox.js";
import jobs from "./lib/aksara-telegram-public-jobs.js";
import gateway from "./lib/aksara-telegram-public.js";
import native from "./lib/aksara-agent-native-inference.js";
import experience from "./lib/aksara-telegram-experience.js";
import transport from "./lib/aksara-function-request.js";
import studioCore from "./lib/studio-image-handler.js";
import studioQuota from "./lib/studio-quota.js";
export default async function(request){
 if(request.method!=="POST")return;
 const event=await transport.requestEvent(request,1024);
 const payload=event&&jobs.verify(event.body,event.headers["x-aksara-public-signature"],process.env);
 const bot=experience.botApi();if(!payload||!bot)return;
 const store=name=>getStore({name,consistency:"strong"});
 const studio=studioCore.createHandler({reserve:(e,c,k)=>studioQuota.reserve(e,c,k,{store:store("studio-antara-quota-v2")})});
 const generate=async({prompt,ip})=>{
  const result=await studio({httpMethod:"POST",headers:{"x-nf-client-connection-ip":ip,"content-type":"application/json",host:"native-gateway--shaifulridhwan-penulispuisigayabebas.netlify.app",origin:"https://native-gateway--shaifulridhwan-penulispuisigayabebas.netlify.app"},body:JSON.stringify({prompt,model:"schnell",style:"none",ratio:"1:1",quality:"fast"})});
  if(result.statusCode!==200)throw Error("Studio failed");
  return JSON.parse(result.body);
 };
 if(Object.hasOwn(payload,"sandbox")){
  const ctx=await sandbox.resolveBackground({payload,store,bot,infer:native.infer,research:native.research,studio:generate});
  if(!ctx)return;
  console.info("AKSARA_SANDBOX_JOB",await ctx.jobs.execute(payload));return;
 }
 const runner=jobs.makeJobs({jobStore:()=>store("aksara-public-jobs-v4"),budgetStore:()=>store("aksara-telegram-public-v1"),cfg:gateway.config(),infer:native.infer,research:native.research,bot,studio:generate});
 console.info("AKSARA_PUBLIC_JOB",await runner.execute(payload));
}
