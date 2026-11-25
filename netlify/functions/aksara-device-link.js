"use strict";
const {getStore,connectLambda}=require("@netlify/blobs");
const {makeLink,config}=require("./lib/aksara-device-link");
const response=(statusCode,data)=>({statusCode,headers:{"content-type":"application/json","cache-control":"no-store"},body:JSON.stringify(data)});
exports.handler=async event=>{
 if(!config(process.env).enabled)return response(503,{error:"Device Link disabled"});
 if(event.httpMethod!=="POST")return response(405,{error:"POST required"});
 if(event.isBase64Encoded||typeof event.body!=="string"||Buffer.byteLength(event.body)>18000)return response(400,{error:"Invalid body"});
 try{
  let body;try{body=JSON.parse(event.body);}catch(_){return response(400,{error:"Invalid JSON"});}
  connectLambda(event);
  const result=await makeLink({store:getStore({name:"aksara-device-link-v1",consistency:"strong"})}).android(body);
  return response(result.status,result);
 }catch(_){return response(503,{error:"Device Link unavailable"});}
};
exports.config={rateLimit:{windowLimit:60,windowSize:60,aggregateBy:["ip","domain"]}};
