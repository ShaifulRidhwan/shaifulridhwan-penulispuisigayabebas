"use strict";
// Adapt the Fetch API request, not the legacy Lambda Blobs environment.
async function requestEvent(request,maxBytes=131072){
 const headers=Object.fromEntries(request.headers.entries());
 const length=Number(headers["content-length"]);
 if(Number.isFinite(length)&&length>maxBytes)return null;
 let body="";
 if(!["GET","HEAD"].includes(request.method)){
  const reader=request.body?.getReader();
  if(reader){
   const chunks=[];let total=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();return null;}chunks.push(Buffer.from(value));}}
   finally{reader.releaseLock();}
   body=Buffer.concat(chunks).toString("utf8");
  }
 }
 return {httpMethod:request.method,headers,body,isBase64Encoded:false,signal:request.signal,queryStringParameters:Object.fromEntries(new URL(request.url).searchParams)};
}
function responseOf(r){return new Response(r.body||null,{status:r.statusCode,headers:r.headers});}
module.exports={requestEvent,responseOf};
