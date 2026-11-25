"use strict";
const {createHmac,timingSafeEqual}=require("node:crypto");
function eq(a,b){if(typeof a!=="string"||typeof b!=="string")return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
const res=(statusCode,body="")=>({statusCode,headers:{"content-type":"text/plain","cache-control":"no-store"},body});
function makeHandler({env=process.env,storeFactory,send,now=Date.now}){
 return async event=>{
  // Separate approved business utility only. Never forwards messages to an AI model.
  if(env.AKSARA_WHATSAPP_UTILITY_ENABLED!=="true"||env.AKSARA_WHATSAPP_APPROVED_USE!=="true"||!(env.AKSARA_WHATSAPP_APP_SECRET||"")||!(env.AKSARA_WHATSAPP_VERIFY_TOKEN||"")||!/^\d{7,16}$/.test(env.AKSARA_WHATSAPP_OWNER||"")||!/^\d{5,25}$/.test(env.AKSARA_WHATSAPP_PHONE_ID||""))return res(503,"Disabled");
  if(event.httpMethod==="GET"){
   const q=event.queryStringParameters||{};
   return q["hub.mode"]==="subscribe"&&eq(q["hub.verify_token"],env.AKSARA_WHATSAPP_VERIFY_TOKEN)&&/^\d{1,100}$/.test(q["hub.challenge"]||"")?res(200,q["hub.challenge"]):res(403,"Forbidden");
  }
  if(event.httpMethod!=="POST")return res(405);
  const headers=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));
  if(typeof event.body!=="string"||event.body.length>131072)return res(400);
  const raw=Buffer.from(event.body,event.isBase64Encoded?"base64":"utf8");
  if(!eq(headers["x-hub-signature-256"],"sha256="+createHmac("sha256",env.AKSARA_WHATSAPP_APP_SECRET).update(raw).digest("hex")))return res(403);
  let payload;try{payload=JSON.parse(raw.toString("utf8"));}catch(_){return res(400);}
  if(payload.object!=="whatsapp_business_account")return res(200);
  for(const entry of (Array.isArray(payload.entry)?payload.entry:[]).slice(0,5)){
   for(const change of (Array.isArray(entry.changes)?entry.changes:[]).slice(0,5)){
    const value=change.value;
    if(change.field!=="messages"||value?.metadata?.phone_number_id!==env.AKSARA_WHATSAPP_PHONE_ID)continue;
    for(const m of (Array.isArray(value.messages)?value.messages:[]).slice(0,10)){
     if(m?.from!==env.AKSARA_WHATSAPP_OWNER||m.type!=="text"||typeof m.text?.body!=="string"||typeof m.id!=="string"||m.id.length>256||!Number.isFinite(Number(m.timestamp))||Math.abs(now()/1000-Number(m.timestamp))>300)continue;
     const text=m.text.body.trim().toLowerCase();
     if(!["/status","/help"].includes(text))continue;
     try{
      const store=await storeFactory(),key="watermark";
      // A single owner slot bounds storage; older/equal timestamp IDs are rejected.
      const row=await store.getWithMetadata(key,{type:"json",consistency:"strong"});
      const at=Number(m.timestamp);
      if(row&&(at<row.data.at||at===row.data.at&&row.data.ids.includes(m.id)))continue;
      const ids=at===row?.data?.at?[...row.data.ids,m.id]:[m.id];
      if(ids.length>32)continue;
      const claim=await store.setJSON(key,{at,ids},row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
      if(claim?.modified!==true)continue;
      await send(m.from,text==="/status"?"WhatsApp utility webhook diterima. Status Aksara AI tidak disemak.":"Utiliti perniagaan terhad: /status. Pembantu A.I. serba guna tidak tersedia pada saluran ini.");
     }catch(_){return res(503);}
    }
   }
  }
  return res(200,"OK");
 };
}
module.exports={makeHandler};
