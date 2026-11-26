// DOM/WebGL stubs so the game module runs headless in Node (physics only)
import fs from 'fs'; import path from 'path';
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
const ls=new Map();
globalThis.localStorage={getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,String(v)),removeItem:k=>ls.delete(k),clear:()=>ls.clear(),key:i=>[...ls.keys()][i],get length(){return ls.size}};
globalThis.window=globalThis; globalThis.self=globalThis;
globalThis.location={search:process.env.MAP?'?map='+process.env.MAP:'',href:'http://localhost/baldy.html',hash:'',pathname:'/baldy.html'};
const els=new Map();
globalThis.document=new Proxy({},{get(t,k){
  if(k==='getElementById'||k==='querySelector')return id=>{if(!els.has(id))els.set(id,mock()); return els.get(id);};
  if(k==='querySelectorAll'||k==='getElementsByClassName'||k==='getElementsByTagName')return ()=>[];
  if(k==='createElement'||k==='createElementNS')return ()=>mock();
  if(k==='addEventListener'||k==='removeEventListener')return ()=>{};
  if(k in t)return t[k]; return t[k]=mock();}, set(t,k,v){t[k]=v;return true;}});
globalThis.addEventListener=()=>{}; globalThis.removeEventListener=()=>{};
globalThis.requestAnimationFrame=()=>0; globalThis.cancelAnimationFrame=()=>{};
globalThis.innerWidth=640; globalThis.innerHeight=360; globalThis.devicePixelRatio=1;
try{Object.defineProperty(globalThis,'navigator',{value:{userAgent:'node',getGamepads:()=>[],maxTouchPoints:0,hardwareConcurrency:4},configurable:true});}catch(e){}
globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
globalThis.Image=function(){return mock()}; globalThis.AudioContext=function(){return mock()}; globalThis.webkitAudioContext=globalThis.AudioContext;
globalThis.createImageBitmap=async()=>mock(); globalThis.OffscreenCanvas=function(){return mock()};
globalThis.MediaRecorder=function(){return mock()}; globalThis.ResizeObserver=function(){return mock()};
globalThis.alert=()=>{}; globalThis.getComputedStyle=()=>mock();
globalThis.fetch=async(u)=>{u=String(u).split('?')[0]; const f=path.join(ROOT,u.replace(/^https?:\/\/[^/]+\//,'')); if(!fs.existsSync(f))return new Response('',{status:404}); return new Response(fs.readFileSync(f));};
