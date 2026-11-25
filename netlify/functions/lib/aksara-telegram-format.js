"use strict";
// Plain text transport: never treat model output as trusted HTML or MarkdownV2.
function inline(s){
 return s.replace(/<br\s*\/?>/gi,"\n").replace(/\*\*([^*\n]+)\*\*/g,"$1").replace(/__([^_\n]+)__/g,"$1").replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:!?])/g,"$1$2").replace(/<[/]?(?:b|i|strong|em|p|div|span|ul|ol|li|table|tr|td|th)(?:\s[^>]*)?>/gi,"");
}
function cells(line){return line.trim().replace(/^\|/,"").replace(/\|$/,"").split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,"|"));}
function format(value){
 const lines=String(value??"").replace(/\r\n?/g,"\n").split("\n"),out=[];let code=false;
 for(let k=0;k<lines.length;k++){
  const line=lines[k];if(/^\s*[\x60]{3}/.test(line)){code=!code;out.push(line);continue;}
  if(code){out.push(line);continue;}
  if(line.includes("|")&&k+1<lines.length&&/^\s*\|?[\s:|-]+\|?\s*$/.test(lines[k+1])&&/-{3}/.test(lines[k+1])){
   const heads=cells(line);if(heads.length>1&&cells(lines[k+1]).length===heads.length){
    k++;while(k+1<lines.length&&lines[k+1].includes("|")&&cells(lines[k+1]).length===heads.length){
     const row=cells(lines[++k]);out.push("\n◆ "+inline(row[0]));
     for(let col=1;col<heads.length;col++)out.push("• "+inline(heads[col])+": "+inline(row[col]).replace(/\n/g,"\n  "));
    }continue;
   }
  }
  out.push(inline(line.replace(/^#{1,6}\s+/,"").replace(/^\s*[-*]\s+/,"• ")));
 }
 return out.join("\n").replace(/\n{4,}/g,"\n\n\n").trim();
}
function split(text,limit=3400){
 const parts=[];let rest=String(text??"");if(!rest)return [""];
 while(rest.length>limit){
  let end=rest.lastIndexOf("\n",limit);if(end<limit*.55)end=rest.lastIndexOf(" ",limit);if(end<limit*.55)end=limit;
  if(/[\uD800-\uDBFF]/.test(rest[end-1]))end--;
  if(end<=0)end=limit;
  parts.push(rest.slice(0,end));rest=rest.slice(end);
 }
 if(rest)parts.push(rest);return parts;
}
async function sendAll(send,chat,text){
 const parts=split(format(text));for(let k=0;k<parts.length;k++)await send(chat,(parts.length>1?"["+ (k+1)+"/"+parts.length+"]\n":"")+parts[k]);return parts.length;
}
module.exports={format,split,sendAll};
