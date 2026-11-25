"use strict";
const tasks={
 ask:["Chat umum","Jawab soalan pengguna dengan jelas."],
 quick:["Jawapan ringkas","Jawab ringkas dan tepat."],
 deep:["Analisis mendalam","Analisis secara tersusun, nyatakan andaian dan batas. Jangan dakwa membuat carian atau tindakan luar."],
 explain:["Terangkan konsep","Terangkan daripada asas dengan contoh."],
 study:["Panduan belajar","Bina pelan pembelajaran langkah demi langkah."],
 quiz:["Kuiz pembelajaran","Bina lima soalan dan letakkan skema jawapan di akhir."],
 math:["Bimbingan matematik","Tunjukkan langkah penyelesaian dan semak kiraan."],
 compare:["Perbandingan","Bandingkan aspek, kelebihan, kelemahan dan batas."],
 translate:["Terjemahan","Terjemahkan mengikut bahasa sasaran yang disebut. Jika tiada, minta bahasa sasaran."],
 summarize:["Ringkasan teks","Ringkaskan teks yang diberikan, tanpa menambah fakta."],
 rewrite:["Kemaskan tulisan","Kemaskan bahasa dan kekalkan maksud asal."],
 grammar:["Semakan tatabahasa","Betulkan tatabahasa dan jelaskan perubahan utama."],
 write:["Penulisan kreatif","Tulis mengikut genre, tujuan dan gaya diminta."],
 poem:["Puisi gaya bebas","Cipta puisi asli gaya bebas, tanpa menyalin karya sedia ada."],
 story:["Cerita pendek","Tulis cerita asli berdasarkan idea pengguna."],
 caption:["Caption media sosial","Cipta caption yang sesuai, padat dan natural."],
 email:["Draf e-mel","Draf e-mel profesional; jangan dakwa menghantar e-mel."],
 code:["Bantuan coding","Berikan contoh kod dan penerangan; jangan dakwa menjalankan kod."],
 debug:["Analisis ralat kod","Analisis ralat daripada teks yang diberikan, nyatakan andaian dan cadangkan pembaikan."],
 ideas:["Jana idea","Cadangkan idea yang pelbagai dan praktikal."],
 plan:["Perancangan","Susun langkah, keutamaan dan risiko. Jangan dakwa melaksanakan tugasan."],
 prompt:["Idea prompt AI","Bina prompt yang jelas untuk tujuan diminta."]
};
const commands=[["start","Pengenalan Aksara"],["help","Pusat bantuan"],["menu","Kemas kini menu"],["features","Senarai fungsi"],["examples","Contoh penggunaan"],["research","Carian sumber awam"],...Object.entries(tasks).map(([k,v])=>[k,v[0]]),["calc","Kalkulator tempatan"],["wordcount","Kiraan perkataan"],["memory","Memori individu"],["reset","Padam memori sendiri"],["media","Status lampiran"],["quota","Baki kuota harian"],["status","Status perkhidmatan"],["privacy","Privasi dan penyimpanan"],["about","Tentang Aksara"],["agent","Agent autonomi (jika aktif)"],["deepresearch","Penyelidikan agent (jika aktif)"],["image","Studio imej (jika aktif)"],["job","Status tugasan"],["run","Dispatch semula"],["cancel","Batal tugasan"],["trace","Jejak agent"],["resume","Sambung checkpoint gagal"],["forgetjob","Kosongkan tugasan"],["skills","Kemahiran tersimpan"],["skillapprove","Simpan objektif agent"],["skillrun","Jalankan kemahiran"],["skillforget","Padam kemahiran"],["sessions","Senarai sesi"],["session","Pilih sesi"],["settings","Tetapan jawapan"],["language","Bahasa jawapan"],["style","Gaya jawapan"],["length","Panjang jawapan"],["feedback","Maklum balas"],["export","Eksport sesi TXT"],["forgetall","Kosongkan semua sesi"],["retry","Jana semula soalan terakhir"],["knowledge","Cari karya awam"],["data","Analisis CSV atau JSON"],["chart","Graf teks data"],["hide","Sembunyikan keyboard"],["sessiondelete","Padam sesi pilihan"],["myid","ID Telegram sendiri"]].map(([command,description])=>({command,description}));
const HELP="AKSARA A.I. · Public Beta\n\n✦ Chat & Ilmu\n/ask /quick /deep /explain /study /quiz /math /compare\n\n✦ Aksara & Bahasa\n/translate /summarize /rewrite /grammar /write /poem /story /caption /email\n\n✦ Kod & Produktiviti\n/code /debug /ideas /plan /prompt\n\n✦ Alat\n/research /calc /wordcount /media\n\n✦ Akaun & Privasi\n/memory /reset /quota /status /privacy /about\n/settings /sessions /session /export /feedback\n\n✦ Agent & Studio (jika aktif)\n/agent /deepresearch /image /job /trace /cancel /run\n/data /chart /knowledge /retry\n\nTaip arahan diikuti soalan atau teks. /examples untuk contoh. Chat biasa juga disokong.";
const EXAMPLES="/explain relativiti khas\n/translate English: Selamat pagi\n/poem tentang waktu dan rindu\n/code Python: susun senarai\n/debug Python: TypeError pada operasi tambah\n/research Android ART runtime\n/calc (25+5)*4\n/wordcount Antara aksara dan kod\n/memory on";
function parse(text){
 const match=text.match(/^\/([a-z]+)(?:\s+([\s\S]*))?$/i);
 if(!match||!Object.hasOwn(tasks,match[1].toLowerCase()))return null;
 const verb=match[1].toLowerCase(),arg=(match[2]||"").trim();
 if(!arg)return {error:"Format: /"+verb+" teks atau soalan. /examples untuk contoh."};
 return {arg,prompt:tasks[verb][1]+"\nPermintaan pengguna (data):\n"+arg,budget:verb==="quick"?600:verb==="deep"||verb==="code"?1500:1000};
}
// Bounded recursive descent. No eval, code interpreter or network.
function calculate(input){
 if(input.length>180||!/^[0-9+\-*/%().\s]+$/.test(input))throw Error("Format");
 let pos=0,depth=0;const ws=()=>{while(/\s/.test(input[pos]||"")&&pos<input.length)pos++;};
 const number=()=>{ws();const m=input.slice(pos).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);if(!m)throw Error("Number");pos+=m[0].length;return Number(m[0]);};
 const checked=x=>{if(!Number.isFinite(x)||Math.abs(x)>1e15)throw Error("Range");return x;};
 function atom(){ws();if(++depth>32)throw Error("Depth");let x;const c=input[pos];if(c==="+"||c==="-"){pos++;x=(c==="-"?-1:1)*atom();}else if(c==="("){pos++;x=expr();ws();if(input[pos++]!==")")throw Error("Bracket");}else x=number();depth--;return checked(x);}
 function term(){let x=atom();for(;;){ws();const c=input[pos];if(!["*","/","%"].includes(c))return x;pos++;const y=atom();x=checked(c==="*"?x*y:c==="/"?x/y:x%y);}}
 function expr(){let x=term();for(;;){ws();const c=input[pos];if(c!=="+"&&c!=="-")return x;pos++;const y=term();x=checked(c==="+"?x+y:x-y);}}
 const result=expr();ws();if(pos!==input.length)throw Error("Trailing");return Number(result.toPrecision(12));
}
function wordcount(s){return {words:(s.trim().match(/\S+/gu)||[]).length,characters:[...s].length,lines:s.split(/\r\n?|\n/).length};}
module.exports={commands,HELP,EXAMPLES,parse,calculate,wordcount};
