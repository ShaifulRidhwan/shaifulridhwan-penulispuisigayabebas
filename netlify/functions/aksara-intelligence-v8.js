"use strict";
// Same trusted, versioned project data as the Android bundle. No client-supplied
// system instructions, no private memory, no claims of runtime health.
const registry=require("../../android-native/app/src/main/assets/aksara_local_knowledge_v2.json");
const ids=new Set(["linux","explorer","monitor","research","media","today","voice","studio","chat","providers","privacy","design","chess","intelligence","native_core","bridge","memory","learning","runtime","hub","release","offline"]);
const entries=registry.entries.filter(e=>ids.has(e.id));
function normalize(value){return String(value||"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();}
function matching(question){
 const q=" "+normalize(question)+" ";
 return entries.filter(e=>[e.title, ...(["monitor","research","media"].includes(e.id)?[e.title.replace(/^Aksara /,"")]:[]),...(e.id==="studio"?["Studio Antara"]:e.id==="voice"?["Gemini Live Voice"]:[])].some(n=>q.includes(" "+normalize(n)+" "))).sort((a,b)=>{const pos=e=>{const i=q.indexOf(normalize(e.title));return i>=0?i:q.indexOf(normalize(e.title.replace(/^Aksara /,"")));};return pos(a)-pos(b);});
}
function answer(question){
 const q=String(question||"").trim();
 if(q.length>220||! /^(?:apa (?:itu|fungsi|beza|perbezaan|maksud)|apakah (?:fungsi|perbezaan)|bezakan|bandingkan|terangkan|jelaskan|kenalkan|what is|difference between)\b/i.test(q)||
 /\b(?:terkini|sekarang|status|versi|harga|ujian|benchmark|prestasi|kenapa|mengapa|bagaimana|cara|tutorial|kod|skrip|bina|buat|reka|lakonan|puisi|cerita|terjemah|sumber|web|internet|berapa|adakah|bolehkah|kelemahan|risiko|cadang|optimum|install|pasang)\b/i.test(q)||/https?:/i.test(q))return null;
 const hits=matching(q);
 const compare=/\b(?:beza|perbezaan|bezakan|bandingkan|difference)\b/i.test(q);
 if(!hits.length||hits.length>3||(compare&&hits.length<2))return null;
 let rest=normalize(q);
 for(const e of hits){rest=rest.replace(normalize(e.title)," ");if(["monitor","research","media"].includes(e.id))rest=rest.replace(normalize(e.title.replace(/^Aksara /,""))," ");if(e.id==="studio")rest=rest.replace("studio antara"," ");if(e.id==="voice")rest=rest.replace("gemini live voice"," ");}
 const allowed=new Set("apa apakah itu fungsi beza perbezaan maksud bezakan bandingkan terangkan jelaskan kenalkan what is difference between and dengan dan antara vs versus secara ringkas detail lebih sikit sebenarnya tu ni ini tentang the dalam app aplikasi aksara kau".split(" "));
 if(rest.trim().split(/\s+/).some(w=>w&&!allowed.has(w)))return null;
 return (compare?"Bezanya terletak pada peranan masing-masing dalam ekosistem Aksara Android.\n\n":"")+hits.map(e=>"**"+e.title+"**\n"+e.facts.join(" ")).join("\n\n")+"\n\nFakta ini daripada registri projek, bukan ukuran status langsung. ⚙️📚";
}
function temporal(now=new Date()){
 return new Intl.DateTimeFormat("ms-MY",{timeZone:"Asia/Kuala_Lumpur",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(now)+" MYT (Asia/Kuala_Lumpur)";
}
function guidance(question,now=new Date(),history=[]){
 const prior=Array.isArray(history)?history.slice(-4).map(m=>m.content||"").join(" "):"";
 const hits=matching(question);
 const followUp=/^(?:yang|itu|tu|dia|kenapa|mengapa|macam mana|bagaimana|jelaskan lagi|terangkan lagi|lagi|sambung)\b/i.test(String(question||"").trim());
 const related=hits.length?hits:followUp?matching(prior):[];
 const own=/\b(?:aksara|bilik antara)\b/i.test(question);
 const selected=own&&!related.length?entries:related;
 const needsClock=own||selected.length>0||/\b(?:hari ini|hari ni|esok|semalam|sekarang|terkini|terbaru|tarikh|masa|pukul|jam|berita|news|research|kajian|cuaca|waktu|latest|today|tomorrow|current|web|internet)\b/i.test(question);
 return (needsClock?"\nMASA SERVER SEMASA: "+temporal(now)+". Gunakan masa ini untuk tafsiran hari ini/esok; tarikh sumber tidak sama dengan tarikh semakan. Jangan reka maklumat live.\n":"")+
 (selected.length?"REGISTRI PROJEK RASMI (fakta reka bentuk Android, bukan bukti pemasangan atau runtime):\n"+selected.map(e=>e.title+": "+e.facts.join(" ")).join("\n")+"\nJangan menafikan modul tersenarai atau menganggap projek pihak luar. Bezakan web daripada APK Android. Jika diminta status hidup, perlukan metadata sebenar.":"");
}
function clockAnswer(question,now=new Date()){
 const q=String(question||"").toLowerCase().trim().replace(/[?!.]+$/,"");
 const date=/^(?:apa tarikh hari (?:ini|ni)|tarikh hari (?:ini|ni)|hari (?:ini|ni) (?:hari|tarikh) apa|hari apa sekarang|sekarang hari apa|what is today's date)$/.test(q);
 const time=/^(?:pukul berapa sekarang|jam berapa sekarang|sekarang pukul berapa|sekarang jam berapa|what time is it)$/.test(q);
 if(!date&&!time)return null;
 const options=date?{weekday:"long",day:"numeric",month:"long",year:"numeric"}:{hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
 const value=new Intl.DateTimeFormat("ms-MY",{timeZone:"Asia/Kuala_Lumpur",...options}).format(now);
 return date?"Hari ini "+value+" (waktu Malaysia). 📅🕒":"Sekarang pukul "+value+" MYT (waktu Malaysia). 🕒📍";
}
function failedNews(diagnostic,now=new Date()){
 return "Aku belum mendapat sumber berita yang dapat disahkan; tiada hasil Browser Search yang sah. Status Groq: "+diagnostic+". Tarikh semakan: "+temporal(now)+". Carian semasa gagal; aku tak akan mereka tajuk atau pautan.";
}
module.exports={entries,matching,answer,temporal,clockAnswer,guidance,failedNews};
