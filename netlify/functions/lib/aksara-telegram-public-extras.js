"use strict";
const Data=require("../aksara-data-analysis"),Knowledge=require("../aksara-knowledge-engine");
const CATEGORIES={
 "/chatmenu":"Chat & Ilmu\n/ask /quick /deep /explain /compare /research /agent /deepresearch",
 "/writemenu":"Aksara & Bahasa\n/poem /story /write /rewrite /grammar /translate /summarize /caption /email /knowledge",
 "/codemenu":"Code & Data\n/code /debug /prompt /data /chart /calc",
 "/learnmenu":"Pembelajaran\n/study /quiz /math /ideas /plan",
 "/studiomenu":"Studio & Media\n/image prompt (jika diaktifkan)\n/media · gambar, suara, PDF jika diaktifkan",
 "/accountmenu":"Akaun\n/settings /sessions /session /memory /quota /export /feedback /privacy /forgetall /skills"
};
const keyboard={keyboard:[[{text:"/chatmenu"},{text:"/writemenu"}],[{text:"/codemenu"},{text:"/learnmenu"}],[{text:"/studiomenu"},{text:"/accountmenu"}],[{text:"/help"},{text:"/hide"}]],resize_keyboard:true,is_persistent:false};
function natural(text){const m=text.match(/^(?:tolong\s+)?(terjemahkan|ringkaskan|buat puisi tentang|buat kuiz tentang|bandingkan)\s+(.+)$/i);if(!m)return text;return "/"+({"terjemahkan":"translate","ringkaskan":"summarize","buat puisi tentang":"poem","buat kuiz tentang":"quiz","bandingkan":"compare"}[m[1].toLowerCase()])+" "+m[2];}
function local(text){
 if(Object.hasOwn(CATEGORIES,text))return CATEGORIES[text];
 if(text.startsWith("/knowledge ")){const q=text.slice(11).trim();if(q.length>180)return "Kata kunci terlalu panjang.";const rows=Knowledge.retrieve({question:q,includePublic:true,allowPrivate:false,limit:5});return rows.length?"Indeks karya awam AKSARA\n"+rows.map(x=>"• "+x.title+" · "+x.id).join("\n"):"Tiada karya sepadan.";}
 if(/^\/(?:data|chart)\s/.test(text)){
  try{const input=text.slice(text.indexOf(" ")+1).trim();if(input.length>3500)throw Error("Too large");const d=Data.analyze(input.startsWith("[")||input.startsWith("{")?"input.json":"input.csv",input);
   const out=Object.entries(d.numeric).slice(0,10).map(([k,v])=>k+": n="+v.count+" · purata "+v.mean+" · min "+v.min+" · maks "+v.max+" · jumlah "+v.sum);
   if(text.startsWith("/chart ")){const pairs=Object.entries(d.numeric).slice(0,10),max=Math.max(1,...pairs.map(([,v])=>Math.abs(v.sum)));return "Graf teks jumlah kolum (magnitud; tanda pada nombor)\n"+pairs.map(([k,v])=>k+" "+ "█".repeat(Math.round(Math.abs(v.sum)/max*20))+" "+v.sum).join("\n");}
   return "Analisis data deterministik\n"+d.rows+" baris · "+d.columns.length+" kolum\n"+(out.join("\n")||"Tiada kolum numerik.")+(d.limited?"\nHad baris dicapai.":"");
  }catch(_){return "Format /data CSV atau JSON array objek. /chart untuk graf teks. Maksimum 3500 aksara.";}
 }
 return null;
}
module.exports={keyboard,CATEGORIES,natural,local};
