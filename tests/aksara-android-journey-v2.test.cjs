"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const jsonPath = path.join(__dirname, "../android-native/app/src/main/assets/journey.json");
const vmPath = path.join(__dirname, "../android-native/app/src/main/java/my/aksara/nativeapp/feature/chat/ChatViewModel.kt");
const chapterQuestions = [
  "Siapa Aku?",
  "The Coder Poet",
  "Apa Target Shaiful?",
  "Macam Mana Shaiful Mula Coding?",
  "Apa Cerita Twister Kernel?",
  "Kenapa Dia Beralih ke Puisi?",
  "Apa Itu Aksara Moden?",
  "Macam Mana Dia Menulis Puisi?",
  "Kenapa Dia Suka Falsafah?",
  "Macam Mana Cara Dia Berfikir?",
  "Kenapa Dia Bina Bilik Antara?",
  "Aku Ni Dibina Macam Mana?",
  "Lima Provider Native Aku Buat Apa?",
  "Hybrid Router Tu Jalan Macam Mana?",
  "Apa Beza Mod Cahaya dan Gelap?",
  "Code Engine Aku Boleh Buat Apa?",
  "Kenapa SQLite WASM?",
  "Studio Antara Guna Apa?",
  "Apa Cabaran Bina Projek Ni?",
  "Apa Next Untuk Dunia Aksara?",
  "Kenapa Shaiful Tambah Terminal?",
  "Apa Beza Terminal Dengan Code Engine?",
  "Shaiful Optimize Bilik Antara Macam Mana?",
  "Apa Itu Aksara Intelligence V9?",
  "Macam Mana Skill Dipilih?",
  "Aksara Boleh Belajar Skill Baru?",
  "Apa Beza Core Skill Dengan Learned Skill?",
  "Macam Mana Nak Semak 150 Skill?",
  "Skill Linux Boleh Jalan Automatik?",
  "Kenapa Skill Perlu Validation?"
];
const chapterFingerprint = "37264b2c";
const fingerprint = str => {
  let hash = 0x811c9dc5;
  for(let index=0;index<str.length;index++) {
    hash = Math.imul((hash ^ str.charCodeAt(index)) >>> 0, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8,"0");
};

test("Android Journey retains revised V9 30 chapter titles, canonical answers and ten native-only extras", () => {
  const rows = JSON.parse(fs.readFileSync(jsonPath,"utf8"));
  assert.equal(rows.length,40);
  assert.deepEqual(rows.slice(0,30).map(row=>row.question),chapterQuestions);
  assert.equal(fingerprint(JSON.stringify(rows.slice(2,30).map(row=>row.answer))),chapterFingerprint);
  for(const row of rows) assert.ok(typeof row.answer === "string" && row.answer.length > 100, row.question);
  assert.match(rows[0].answer,/Android/);
  assert.match(rows[1].answer,/Twister Kernel/);
  assert.match(rows[23].answer,/100 core playbook/);
  assert.match(rows[29].answer,/Tamat · Kenali Shaiful \(30\/30\)/);
  assert.equal(rows[30].question,"Apa Itu Aksara Local?");
  assert.equal(rows[39].question,"Macam Mana Aksara Ingat Pilihan Lama?");
});

test("The 30-chapter next button ends at chapter 30 without deleting additional Android local answers",() => {
  const vm = fs.readFileSync(vmPath,"utf8");
  assert.match(vm,/nextJourney=i\?\.takeIf \{ it < 29 \}/);
  assert.match(vm,/assets\.open\("journey\.json"\)/);
});
