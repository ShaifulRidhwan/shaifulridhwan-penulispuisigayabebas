(function(root){
"use strict";
const emoji=/\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u;
const segments=typeof Intl.Segmenter==="function"?new Intl.Segmenter("ms",{granularity:"grapheme"}):null;
function glyphs(text){return segments?[...segments.segment(text)].map(x=>x.segment):Array.from(text);}
function count(text){return glyphs(String(text||"")).filter(x=>emoji.test(x)).length;}
// Emoji are optional model content; do not inject, cap or strip them.
function reply(value,options={}){return String(value||"");}
const api={reply,count};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.BilikAntaraChatStyle=api;
})(typeof globalThis!=="undefined"?globalThis:this);
