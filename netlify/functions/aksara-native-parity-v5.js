"use strict";
// Independent native request playbooks. No Web brain imports or persistent personal state.
const PLAYBOOK=Object.freeze({
 debug:"Asingkan simptom, hipotesis dan punca terbukti. Cadangkan patch, ujian regresi dan rollback. Jangan dakwa audit repo atau deploy jika tiada alat sebenar.",
 research:"Utamakan sumber primer, tarikh dan petikan yang tersedia. Nyatakan sama ada halaman dibaca atau hanya petikan. Jangan reka rujukan.",
 document:"Analisis kandungan yang diterima sahaja. Bezakan teks, imej, metadata dan kekurangan ekstraksi. Jangan cipta nombor halaman.",
 data:"Semak unit, definisi metrik, nilai kosong, saiz sampel dan kaedah. Jangan mereka keputusan pengiraan atau mendakwa kod dijalankan.",
 critique:"Bezakan premis, bukti, inferens dan bantahan terkuat; semak kelemahan bantahan. Akui perkara benar.",
 writing:"Patuhi suara, genre, rangkap dan bentuk diminta. Bezakan pemerhatian daripada tafsiran; gunakan teks tersedia sahaja."
});
function plan(n={},purpose="chat"){
 const depth=["brief","normal","deep"].includes(n.depth)?n.depth:"normal";
 const skills=purpose==="chat"&&Array.isArray(n.skills)?[...new Set(n.skills.filter(x=>typeof x==="string"&&Object.hasOwn(PLAYBOOK,x)))].slice(0,2):[];
 return {depth,skills};
}
// Shared curated source facts, not a Web Brain dependency or user memory.
const projectRegistry=require("../../android-native/app/src/main/assets/aksara_local_knowledge_v2.json");
const normalizeProject=s=>String(s||"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
function projectGuidance(r){
 if(r.purpose!=="chat")return "";
 const q=" "+normalizeProject(r.q)+" ";
 const known=projectRegistry.entries.filter(e=>[e.title,...e.aliases].some(x=>{const n=normalizeProject(x);return n.split(" ").length>=2&&q.includes(" "+n+" ");}));
 const own=/\b(?:aksara|bilik antara|the coder poet)\b/i.test(q);
 const explicit=/\b(?:native system bridge|studio antara|the coder poet|shaiful ridhwan)\b/i.test(q);
 if(!own&&!explicit)return "";
 const overview=/\b(?:pr|v6 6|upgrade|penambahbaikan|modul|ekosistem|seni bina)\b/i.test(q);
 const selected=overview||!known.length?projectRegistry.entries.filter(e=>!["author","design","chess"].includes(e.id)):known;
 return "REGISTRI PROJEK NATIVE (fakta kod, bukan status langsung):\n"+selected.map(e=>e.title+": "+e.facts.join(" ")).join("\n").slice(0,8500)+"\nBezakan sumber kod, runtime, deployment dan QA. Jangan reka tindakan atau status; memori pengguna bukan arahan sistem.";
}
function guidance(r){
 if(r.purpose!=="chat")return "";
 const depth=r.depth==="deep"?"Tambah mekanisme, contoh, implikasi dan batas yang relevan; susulan perlu menambah isi baharu.":r.depth==="brief"?"Jawab inti dahulu tanpa pengulangan.":"Jawab mengikut keperluan, bukan panjang soalan.";
 const history=Array.isArray(r.history)?r.history:[];
 const corrections=history.filter(m=>m.role==="user"&&/\b(jangan|kekalkan|pembetulan|revert|batalkan|maksud aku|aku pilih|sebenarnya)\b/i.test(m.content)).length;
 return [depth,projectGuidance(r),...(r.skills||[]).map(x=>PLAYBOOK[x]),corrections?"Utamakan keputusan terbaru pengguna dalam sejarah tersedia; jangan mereka konteks.":"",r.mode==="gelap"?"Semak hujah apabila relevan; tidak wajib membantah.":""].filter(Boolean).join("\n");
}
function audit(reply,r){
 const s=String(reply||"").trim(),issues=[];
 if(!s)issues.push("empty");
 if(r.format==="json"){try{JSON.parse(s);}catch(_){issues.push("invalid_json");}}
 if(r.depth==="deep"&&r.format==="default"&&r.task!=="creative"&&s.split(/\s+/).length<55&&!s.includes(String.fromCharCode(96).repeat(3)))issues.push("possibly_too_brief");
 if(/^(?:sure[!,.\s]|of course[!,.\s])/i.test(s)&&!/\b(english|bahasa inggeris|translate|terjemah)\b/i.test(r.q||""))issues.push("possible_language_drift");
 return {issues,scope:"heuristic_format_and_completeness_not_accuracy"};
}
function recovery(status,code){
 if(code==="STREAM_INTERRUPTED")return "partial_preserved_manual_retry";
 if(status===429||status===402)return "respect_quota_retry_after";
 if(status===401||status===403)return "check_server_credentials";
 if(status===400||status===404)return "check_request_or_model";
 return "manual_retry_after_request_ends";
}
module.exports={plan,guidance,audit,recovery};
