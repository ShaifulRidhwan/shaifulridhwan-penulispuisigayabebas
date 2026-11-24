"use strict";
/* Native analysis: deterministic, bounded request-local computations. No inference or storage. */
const STOP=new Set("yang dan atau untuk dalam dengan pada dari kepada ini itu ialah adalah tidak boleh aku kau kerana sebagai juga akan suatu telah lebih mereka the and for with from that this are was were".split(" "));
function terms(text){return new Set((String(text||"").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(x=>!STOP.has(x)).slice(0,1600));}
const MOTIFS={cahaya:/\b(cahaya|sinar|mentari|terang|matahari)\b/giu,gelap:/\b(gelap|kelam|malam|bayang|suram)\b/giu,masa:/\b(masa|waktu|detik|semalam|esok|zaman)\b/giu,cinta:/\b(cinta|kasih|rindu|hati|sayang)\b/giu,akal:/\b(akal|logik|fikiran|fik ir|akal budi|fikir)\b/giu,iman:/\b(iman|tuhan|doa|percaya)\b/giu,kehilangan:/\b(hilang|kehilangan|pergi|sepi|sunyi)\b/giu};
function literary(text){
 const s=String(text||"").slice(0,40000).trim();
 if(!s)return null;
 return {lines:s.split(/\r?\n/).filter(x=>x.trim()).length,stanzas:s.split(/\r?\n\s*\r?\n/).filter(x=>x.trim()).length,
 motifs:Object.entries(MOTIFS).map(([id,re])=>({id,count:(s.match(re)||[]).length})).filter(x=>x.count).sort((a,b)=>b.count-a.count),
 scope:"lexical_motifs_not_literary_judgment"};
}
function document(question,text){
 const s=String(text||"").slice(0,40000),q=terms(question);
 if(!s.trim())return {characters:0,sections:0,selected:[],scope:"supplied_text_only"};
 const chunks=[];
 for(let start=0;start<s.length;start+=1000){
  const value=s.slice(start,start+1200);
  const hits=[...terms(value)].filter(x=>q.has(x)).length;
  chunks.push({start,end:start+value.length,hits});
 }
 const selected=chunks.filter(x=>x.hits>0).sort((a,b)=>b.hits-a.hits||a.start-b.start).slice(0,4);
 return {characters:s.length,sections:chunks.length,selected,scope:"character_offsets_not_page_numbers"};
}
function decisionLedger(history){
 const categories={memory:/\b(memori|memory|privasi)\b/i,routing:/\b(gemini|groq|openrouter|routing|fallback|provider)\b/i,ui:/\b(ui|ikon|header|butang|settings|latar)\b/i,voice:/\b(voice|suara|aoede|mikrofon)\b/i,build:/\b(build|apk|merge|deploy|branch|alpine)\b/i,writing:/\b(puisi|sastera|diksi|rangkap|gaya)\b/i};
 const out=new Map();
 for(const row of (Array.isArray(history)?history:[]).slice(-24)){
  if(row?.role!=="user"||typeof row.content!=="string"||!/\b(jangan|jgn|kekalkan|ubah|tukar|pilih|revert|batalkan|default|maksud aku)\b/i.test(row.content))continue;
  for(const [id,re] of Object.entries(categories))if(re.test(row.content))out.set(id,{topic:id,excerpt:row.content.trim().slice(0,220)});
 }
 return [...out.values()].slice(0,6);
}
function graph(reply,refs){
 const sources=(Array.isArray(refs)?refs:[]).slice(0,6).map((x,i)=>({id:"s"+(i+1),url:x.url,title:x.title,words:terms(x.extract)}));
 const text=String(reply||"").slice(0,14000).replace(/\x60{3}[\s\S]*?\x60{3}/g,"");
 const claims=text.split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(x=>terms(x).size>=5).slice(0,12);
 const nodes=claims.map((claim,i)=>{
  const tokens=terms(claim),matches=sources.map(s=>({source:s.id,overlap:[...tokens].filter(t=>s.words.has(t)).length,linked:claim.includes(s.url)}))
   .filter(x=>x.linked||x.overlap>=3&&x.overlap/tokens.size>=0.45);
  return {id:"c"+(i+1),text:claim.slice(0,240),edges:matches.map(x=>({source:x.source,relation:x.linked?"cited":"lexical_overlap",sharedTerms:x.overlap}))};
 });
 return {sources:sources.map(({id,url,title})=>({id,url,title})),claims:nodes,linkedClaims:nodes.filter(c=>c.edges.length).length,unlinkedClaims:nodes.filter(c=>!c.edges.length).length,scope:"citation_and_text_alignment_not_entailment"};
}
function prompt(parts){
 const raw=parts.filter(x=>typeof x==="string"&&x.trim()),seen=new Set(),unique=[];
 for(const value of raw){const key=value.trim().replace(/\s+/g," ");if(!seen.has(key)){seen.add(key);unique.push(value.trim());}}
 const text=unique.join("\n");
 return {text,stats:{inputSections:raw.length,outputSections:unique.length,duplicates:raw.length-unique.length,characters:text.length}};
}
module.exports={literary,document,decisionLedger,graph,prompt};
