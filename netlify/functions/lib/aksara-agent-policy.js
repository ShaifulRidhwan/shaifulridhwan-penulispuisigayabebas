"use strict";
// Mirrors the Native Gateway protected-context matcher. A positive result does not prove that data is secret.
const PRIVATE=/\b(password|kata laluan|secret|api key|token|medical|kesihatan|diagnosis|alamat|nombor telefon|peribadi|bank|credential|private key|kad pengenalan|nric|passport|pasport|otp|pin number|access key|authorization|bearer)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{6,}\b/i;
const PROVIDERS=["gemini","groq","workers_ai","openrouter"];
function errorInfo(err){
 const category=["QUOTA_GUARD","MAINTENANCE","REQUEST_INVALID","RATE_LIMIT","PROVIDER_FAILURE","PROVIDER_UNAVAILABLE","NATIVE_UNAVAILABLE","EMPTY_REPLY","PUBLIC_QUERY_REJECTED","RESEARCH_NO_SOURCES","RESEARCH_DISABLED","RESEARCH_INELIGIBLE"].includes(err?.category)?err.category:err?.name==="AbortError"?"TIMEOUT_OR_CANCELLED":"INFERENCE_FAILED";
 const status=Number.isInteger(err?.status)&&err.status>=400&&err.status<=599?err.status:null;
 const attempts=(Array.isArray(err?.attempts)?err.attempts:[]).filter(a=>PROVIDERS.includes(a?.provider)&&Number.isInteger(a.status)&&a.status>=400&&a.status<=599).slice(0,4).map(a=>a.provider+" HTTP "+a.status);
 const delay=Number(err?.retryAfterSeconds)||0;
 const searchStatus=typeof err?.searchStatus==="string"&&/^[a-z][a-z0-9-]{0,60}$/.test(err.searchStatus)?" · search: "+err.searchStatus:"";
 return {label:category+searchStatus+(status?" HTTP "+status:"")+(attempts.length?" ("+attempts.join(", ")+")":""),retryAfter:Math.max(0,Math.min(3600,delay))};
}
function workerInput(common,plan,role,publicMode){
 const original=common+"\nPelan (data): "+JSON.stringify(plan)+"\nPeranan: "+role;
 // Generated plan may contain protected strings. Do not send it to another provider;
 // public worker can independently analyze the explicit public goal instead.
 if(publicMode&&PRIVATE.test(original)&&!PRIVATE.test(common))return {prompt:common+"\nPeranan: "+role+"\nBina analisis bebas daripada objektif.",planOmitted:true};
 return {prompt:original,planOmitted:false};
}
module.exports={PRIVATE,PROVIDERS,errorInfo,workerInput};
