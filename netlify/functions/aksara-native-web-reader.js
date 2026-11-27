"use strict";
// Public HTTPS only. DNS is resolved once and pinned to a public IPv4 address.
// No credentials, cookies, private context, redirects to another origin, or JS execution.
const https=require("node:https");
const dns=require("node:dns").promises;
const Tavily=require("./aksara-tavily");
const MAX_BYTES=384*1024,MAX_PAGES=4;
function publicIp(ip){
 const a=String(ip).split(".").map(Number);
 if(a.length!==4||a.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
 const [x,y,z]=a;
 return x>0&&x<224&&x!==10&&x!==127&&!(x===100&&y>=64&&y<=127)&&!(x===169&&y===254)&&!(x===172&&y>=16&&y<=31)&&!(x===192&&(y===0||y===168||y===88&&z===99))&&!(x===198&&(y===18||y===19||y===51&&z===100))&&!(x===203&&y===0&&z===113);
}
function safeTarget(value){const safe=Tavily.safeUrl(value);if(!safe)return null;const u=new URL(safe);return u.search?null:u.href;}
function clean(s){return String(s||"").replace(/<!--[\s\S]*?-->|<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ").replace(/<[^>]*>/g," ").replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi,m=>({"&nbsp;":" ","&amp;":"&","&lt;":"<","&gt;":">","&quot;":"\"","&#39;":"'"}[m.toLowerCase()]||" ")).replace(/\s+/g," ").trim();}
function extract(html,url){
 const title=clean(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1])||new URL(url).hostname;
 const body=clean(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1]||html);
 const links=[];const origin=new URL(url).origin;
 for(const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)){
  try{const next=safeTarget(new URL(m[1],url).href);if(next&&new URL(next).origin===origin&&next!==url&&!/\.(?:zip|apk|png|jpe?g|gif|webp|mp4|pdf|css|js)$/i.test(new URL(next).pathname)&&!links.includes(next))links.push(next);}catch(_){}
  if(links.length>=30)break;
 }
 return {title:title.slice(0,140),url,extract:body.slice(0,8500),kind:"native-page",verifiedLive:true,links};
}
async function readPage(value,{signal,lookup=dns.resolve4,request=https.request}={}){
 const target=safeTarget(value);if(!target||signal?.aborted)return null;
 const u=new URL(target);
 let ips;try{ips=await lookup(u.hostname);}catch(_){return null;}
 if(signal?.aborted||!ips.length||ips.some(ip=>!publicIp(ip)))return null;
 const pinned=ips[0];
 return new Promise(resolve=>{
  let finished=false,req,timer;
  const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);resolve(v);};
  const abort=()=>{req?.destroy();finish(null);};
  if(signal?.aborted)return finish(null);
  try{
   req=request(u,{method:"GET",family:4,agent:false,lookup:(_host,opts,cb)=>opts?.all?cb(null,[{address:pinned,family:4}]):cb(null,pinned,4),headers:{"User-Agent":"AksaraWebReader/1.0","Accept":"text/html,text/plain","Accept-Encoding":"identity"}},res=>{
    if(res.statusCode!==200||!/^text\/(?:html|plain)\b/i.test(String(res.headers["content-type"]||""))){res.destroy();return finish(null);}
    let size=0;const chunks=[];
    res.on("data",chunk=>{size+=chunk.length;if(size>MAX_BYTES){res.destroy();return finish(null);}chunks.push(chunk);});
    res.on("error",()=>finish(null));
    res.on("end",()=>{const page=extract(Buffer.concat(chunks).toString("utf8"),target);finish(page.extract.length>=30?page:null);});
   });
   req.on("error",()=>finish(null));timer=setTimeout(abort,4000);signal?.addEventListener("abort",abort,{once:true});req.end();
  }catch(_){finish(null);}
 });
}
async function read(url,{crawl=false,signal,readImpl=readPage}={}){
 const target=safeTarget(url);if(!target)return {status:"unsafe-or-unsupported-url",sources:[]};
 const first=await readImpl(target,{signal});if(!first)return {status:"native-page-unavailable",sources:[]};
 const more=crawl&&!signal?.aborted?await Promise.all(first.links.slice(0,MAX_PAGES-1).map(link=>readImpl(link,{signal}))):[];
 return {status:"page-read",sources:[first,...more.filter(Boolean)].map(({links,...source})=>source)};
}
module.exports={read,readPage,extract,publicIp,safeTarget};
