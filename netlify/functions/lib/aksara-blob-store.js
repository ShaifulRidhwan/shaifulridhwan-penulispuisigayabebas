"use strict";
// Netlify injects Blobs context automatically in modern functions.
// Legacy Lambda events may carry event.blobs; connect only when that field exists.
function openStore(sdk,event,name){
 if(event&&typeof event.blobs==="string"&&event.blobs.length>0)sdk.connectLambda(event);
 return sdk.getStore({name,consistency:"strong"});
}
function safeError(err){
 const name=typeof err?.name==="string"&&/^[A-Za-z][A-Za-z0-9_]{0,70}$/.test(err.name)?err.name:"Error";
 const status=Number.isInteger(err?.status)&&err.status>=400&&err.status<=599?err.status:null;
 return {name,status};
}
module.exports={openStore,safeError};
