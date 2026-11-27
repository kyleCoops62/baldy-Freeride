// DOM/WebGL stubs so the game module runs headless in Node (physics only)
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const ROOT=process.env.ROOT;
export function mock(){const store=new Map(); const f=function(){};
  const p=new Proxy(f,{get(t,k){ if(store.has(k))return store.get(k);
      if(k===Symbol.toPrimitive)return h=>h==='number'?0:''; if(k==='then')return undefined; if(k===Symbol.iterator)return function*(){};
      if(k==='length')return 0; if(k==='prototype')return f.prototype; if(typeof k==='symbol')return undefined;
      if(k==='width'||k==='height'||k==='clientWidth'||k==='clientHeight'||k==='innerWidth'||k==='innerHeight')return 640;
      if(k==='devicePixelRatio')return 1; if(k==='value'||k==='textContent'||k==='innerHTML')return '';
      if(k==='checked'||k==='hidden'||k==='disabled')return false;
      const m=mock(); store.set(k,m); return m;},
    set(t,k,v){store.set(k,v);return true;}, apply(){return mock();}, construct(){return mock();}, has(){return true;}});
  return p;}

// Real PNG decode (8-bit, non-interlaced; colour types 0/2/4/6) so the Baldy + Dollar DEMs load headless (v28b).
function png(buf){const b=Buffer.from(buf); let o=8,w,h,ct,id=[];
  while(o<b.length){const n=b.readUInt32BE(o),t=b.toString('latin1',o+4,o+8),d=b.subarray(o+8,o+8+n); o+=12+n;
    if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];} else if(t==='IDAT')id.push(d); else if(t==='IEND')break;}
  const ch={0:1,2:3,4:2,6:4}[ct], raw=zlib.inflateSync(Buffer.concat(id)), st=w*ch, px=new Uint8Array(st*h), out=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++){const f=raw[y*(st+1)],r=raw.subarray(y*(st+1)+1,(y+1)*(st+1)),c=px.subarray(y*st,(y+1)*st),pr=y?px.subarray((y-1)*st,y*st):null;
    for(let i=0;i<st;i++){const a=i>=ch?c[i-ch]:0,u=pr?pr[i]:0,ul=pr&&i>=ch?pr[i-ch]:0; let v=r[i];
      if(f===1)v+=a; else if(f===2)v+=u; else if(f===3)v+=(a+u)>>1; else if(f===4){const q=a+u-ul,pa=Math.abs(q-a),pb=Math.abs(q-u),pc=Math.abs(q-ul);v+=pa<=pb&&pa<=pc?a:pb<=pc?u:ul;}
      c[i]=v&255;}}
  for(let i=0,j=0;i<w*h;i++,j+=ch){const k=i*4; if(ch===1){out[k]=out[k+1]=out[k+2]=px[j];out[k+3]=255;}else if(ch===2){out[k]=out[k+1]=out[k+2]=px[j];out[k+3]=px[j+1];}
    else{out[k]=px[j];out[k+1]=px[j+1];out[k+2]=px[j+2];out[k+3]=ch===4?px[j+3]:255;}}
  return {width:w,height:h,data:out,__png:1};}
function canvas(){const c=mock(); let img=null, W=0,H=0;
  const ctx=new Proxy(mock(),{get(t,k){ if(k==='drawImage')return (b)=>{if(b&&b.__png)img=b;};
      if(k==='getImageData')return (x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4); if(img){for(let r=0;r<h;r++)d.set(img.data.subarray(((y+r)*img.width+x)*4,((y+r)*img.width+x+w)*4),r*w*4);} return {width:w,height:h,data:d};};
      if(k==='createImageData')return (w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
      return t[k];}});
  return new Proxy(c,{get(t,k){if(k==='getContext')return ()=>ctx; if(k==='width')return W||640; if(k==='height')return H||640; return t[k];},
    set(t,k,v){if(k==='width')W=v; else if(k==='height')H=v; else t[k]=v; return true;}});}
const ls=new Map();
globalThis.localStorage={getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,String(v)),removeItem:k=>ls.delete(k),clear:()=>ls.clear(),key:i=>[...ls.keys()][i],get length(){return ls.size}};
globalThis.window=globalThis; globalThis.self=globalThis;
globalThis.location={search:process.env.MAP?'?map='+process.env.MAP:'',href:'http://localhost/baldy.html',hash:'',pathname:'/baldy.html'};
const els=new Map();
globalThis.document=new Proxy({},{get(t,k){
  if(k==='getElementById'||k==='querySelector')return id=>{if(!els.has(id))els.set(id,mock()); return els.get(id);};
  if(k==='querySelectorAll'||k==='getElementsByClassName'||k==='getElementsByTagName')return ()=>[];
  if(k==='createElement'||k==='createElementNS')return (n,m)=>String(m||n).toLowerCase()==='canvas'?canvas():mock();
  if(k==='addEventListener'||k==='removeEventListener')return ()=>{};
  if(k in t)return t[k]; return t[k]=mock();}, set(t,k,v){t[k]=v;return true;}});
globalThis.addEventListener=()=>{}; globalThis.removeEventListener=()=>{};
globalThis.requestAnimationFrame=()=>0; globalThis.cancelAnimationFrame=()=>{};
globalThis.innerWidth=640; globalThis.innerHeight=360; globalThis.devicePixelRatio=1;
try{Object.defineProperty(globalThis,'navigator',{value:{userAgent:'node',getGamepads:()=>[],maxTouchPoints:0,hardwareConcurrency:4},configurable:true});}catch(e){}
globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
globalThis.Image=function(){return mock()}; globalThis.AudioContext=function(){return mock()}; globalThis.webkitAudioContext=globalThis.AudioContext;
globalThis.createImageBitmap=async(b)=>{try{const a=b&&b.arrayBuffer?await b.arrayBuffer():null; if(a&&new Uint8Array(a)[1]===0x50)return png(a);}catch(e){} return mock();};
globalThis.OffscreenCanvas=function(w,h){const c=canvas(); c.width=w; c.height=h; return c;};
globalThis.MediaRecorder=function(){return mock()}; globalThis.ResizeObserver=function(){return mock()};
globalThis.alert=()=>{}; globalThis.getComputedStyle=()=>mock();
// asset loads: relative URLs (rider/*.json, models/, lift/...) come from the repo; GLTF data: buffers decode natively
globalThis.ProgressEvent=globalThis.ProgressEvent||class extends Event{constructor(t,o){super(t);Object.assign(this,o);}};
{const R0=globalThis.Request, F0=globalThis.fetch; globalThis.Request=class extends R0{constructor(u,o){super(typeof u==='string'&&!/^[a-z]+:/i.test(u)?'http://local.repo/'+u.replace(/^\.?\//,''):u,o);}};
 globalThis.fetch=async(u,o)=>{u=typeof u==='string'?u:u.url; if(/^(data|blob):/.test(u))return F0(u,o); u=decodeURIComponent(u.split('?')[0]); const f=path.join(ROOT,u.replace(/^https?:\/\/[^/]+\//,'')); if(!fs.existsSync(f))return new Response('',{status:404}); return new Response(fs.readFileSync(f));};}
