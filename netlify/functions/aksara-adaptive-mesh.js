"use strict";
// No extra model call: classify a turn locally, retain explicit deep requests.
const CHAT_PROVIDERS=Object.freeze(["gemini","groq","workers_ai","nvidia","openrouter","zai","typhoon","sealion","crowllm"]);
const NEW_PROVIDERS=Object.freeze([
 {id:"zai",key:"ZAI_API_KEY",allow:null,url:"https://api.z.ai/api/paas/v4/chat/completions",model:"glm-4.7-flash"},
 {id:"typhoon",key:"TYPHOON_API_KEY",allow:null,url:"https://api.opentyphoon.ai/v1/chat/completions",model:"typhoon-v2.5-30b-a3b-instruct"},
 {id:"sealion",key:"SEALION_API_KEY",allow:null,url:"https://api.sea-lion.ai/v1/chat/completions",model:"aisingapore/Llama-SEA-LION-v3.5-70B-R"},
 {id:"crowllm",key:"CROWLLM_API_KEY",allow:null,url:"https://crowllm.com/v1/chat/completions",model:"mimo-v2.6-flash:free"}
]);
function effort(q,n={},purpose="chat"){
 if(purpose!=="chat")return n.effort||"low";
 q=String(q||"").trim();
 if(/^\/agent\b/i.test(q)||/\b(audit|debug|root cause|analisis mendalam|deep research|prove|buktikan|hipotesis|trade.?off)\b/i.test(q)||["critical","research"].includes(n.task)&&n.depth==="deep")return "high";
 if(n.task==="research"||n.task==="technical"||n.task==="critical"||n.depth==="deep"||q.length>220||/\b(kenapa|mengapa|bagaimana|macam mana|bandingkan|jelaskan|explain|why|how)\b/i.test(q))return "medium";
 return "low";
}
function budget(level,format="default",requested){
 const cap=level==="high"?4400:level==="medium"?2500:1600;
 const limit=["one_sentence","two_sentences","three_sentences","concise"].includes(format)?Math.min(1000,cap):cap;
 return Number.isInteger(requested)?Math.max(400,Math.min(limit,requested)):limit;
}
function applyBody(id,body,level){
 if(id==="zai")body.thinking={type:level==="high"?"enabled":"disabled"};
 if(id==="sealion")body.chat_template_kwargs={thinking_mode:level==="high"?"on":"off"};
 return body;
}
function prior(id,level,task){
 const table=level==="high"?["gemini","zai","groq","nvidia","workers_ai","sealion","typhoon","crowllm","openrouter"]:level==="medium"?["gemini","groq","zai","typhoon","sealion","nvidia","workers_ai","crowllm","openrouter"]:["groq","typhoon","gemini","sealion","zai","workers_ai","nvidia","crowllm","openrouter"];
 const i=table.indexOf(id);return (i<0?table.length:i)*4+(task==="technical"&&id==="typhoon"?5:0);
}
module.exports={CHAT_PROVIDERS,NEW_PROVIDERS,effort,budget,applyBody,prior};
