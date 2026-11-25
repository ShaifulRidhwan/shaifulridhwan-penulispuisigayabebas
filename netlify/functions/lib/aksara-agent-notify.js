"use strict";
function notifier(env=process.env,fetcher=fetch){
 const {sendAll}=require("./aksara-telegram-format");
 const token=env.AKSARA_TELEGRAM_BOT_TOKEN||"",owner=env.AKSARA_TELEGRAM_OWNER_ID||"";
 if(env.AKSARA_AGENT_NOTIFICATIONS!=="true"||!/^[0-9]+:[A-Za-z0-9_-]{20,}$/.test(token)||!/^[1-9][0-9]{0,15}$/.test(owner))return undefined;
 return async text=>sendAll(async(chat,part)=>{
  const r=await fetcher("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:part,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(5000)});
  if(!r.ok||!(await r.json()).ok)throw Error("Delivery unconfirmed");
 },owner,text);
}
module.exports={notifier};
