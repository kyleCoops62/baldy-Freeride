// The heli map's bake worker (MAPD.worker): close-up tile pixels + vectors in a Web Worker. Node has no Web Worker, so this runs the very
// source the game would hand to one (mdWk builds it from mdPixels/mdVectors) in a worker_threads thread behind a small Worker-shaped shim.
// Checks: same pixels as the main-thread bake, sharp sooner at the real frame pace, and every failure falls back to the main thread.
// usage (repo root, after tools/build.py): node --max-old-space-size=8000 tests/node/run.mjs tests/node/mapworker.mjs
import { Worker as TW } from 'worker_threads';
const shim=(mode)=>(url,src)=>{ if(mode==='throw')throw new Error('blocked by the page (test)');
  const code=`const {parentPort}=require('worker_threads'); globalThis.postMessage=(m,tr)=>parentPort.postMessage(m,tr); parentPort.on('message',d=>{ if(${mode==='mute'})return; globalThis.onmessage({data:d});});\n`+src;
  const w=new TW(code,{eval:true}), o={onmessage:null,onerror:null,postMessage:(m,tr)=>w.postMessage(m,tr),terminate:()=>w.terminate()};
  w.on('message',d=>o.onmessage&&o.onmessage({data:d})); w.on('error',e=>o.onerror&&o.onerror(e)); return o;};
export default async function(G){
  const ev=globalThis.__X.ev; let fails=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<150&&!ev('typeof mapImg!=="undefined"&&mapImg');i++)await new Promise(r=>setTimeout(r,200));
  ev('buildHeli3D(); MAPD.fade=0; MAPD.prefetch=0;');
  const c=ev('starts.summit'), fly=(p,d)=>ev(`H3.tx=${p[0]};H3.tz=${p[1]};H3.d=${d};H3.el=0.72;H3.az=0.75;h3Cam.aspect=1400/900;h3Cam.near=Math.max(2,Math.min(20,H3.d*0.05));h3Cam.updateProjectionMatrix();h3CamPos();h3Cam.updateMatrixWorld();`);
  const busy=()=>ev('MD.want.length>0||!!MD.job||MD.park.length>0');
  const use=(mode)=>{ globalThis.__mdWorker=mode?shim(mode):undefined; ev(`try{MD.wk&&MD.wk.terminate();}catch(e){} MD.wk=${mode?'undefined':'null'}; MD.wkDead=undefined; mdClearTiles();`);};
  // stream at the real pace: one mdFrame per 16.7 ms of wall time, the rest of the frame left to the event loop (the worker's answers arrive there)
  const run=async(maxF=600)=>{ const fms=[]; let n=0; for(;n<maxF;n++){ const t0=performance.now(); ev('mdFrame()'); fms.push(performance.now()-t0); if(!busy())break;
      const left=16.7-(performance.now()-t0); await new Promise(r=>setTimeout(r,Math.max(0,left)));}
    const srt=fms.slice(3).sort((a,b)=>a-b); return {n:n+1,p95:srt[Math.floor(srt.length*0.95)]||0,max:Math.max(...fms.slice(3),0)};};
  // 1. same pixels
  ev('MD.keepImg=true; MAPD.ms=60000;'); use(null); fly(c,700); await run(); const A=ev('Object.fromEntries([...MD.tiles.values()].filter(t=>t.ok).map(t=>[t.k,Array.from(t.img)]))');
  use('ok'); fly(c,700); await run(); const B=ev('Object.fromEntries([...MD.tiles.values()].filter(t=>t.ok).map(t=>[t.k,Array.from(t.img)]))'), wn=ev('MD.wkN');
  let same=0,diff=0,miss=0; for(const k in A){ if(!B[k]){miss++; continue;} let d=0; for(let i=0;i<A[k].length;i++)if(A[k][i]!==B[k][i])d++; d?diff++:same++;}
  check(wn>0&&same>30&&diff===0,`worker tiles match the main-thread bake pixel for pixel (${same} compared, ${diff} differ, ${wn} from the worker; ${miss} only baked in one run: the coarse-first order depends on timing)`);
  ev('MD.keepImg=false; MAPD.ms=MAPD_DEF.ms;');
  // 2. sharp sooner at 60 fps
  use(null); fly(c,700); const r0=await run(); use('ok'); fly(c,700); const r1=await run();
  console.log(`fresh summit d=700 at ${ev('MAPD.ms')} ms a frame: sharp after ${r0.n} frames (${(r0.n/60).toFixed(2)} s) on the main thread, ${r1.n} (${(r1.n/60).toFixed(2)} s) with the worker; main-thread frame p95 ${r0.p95.toFixed(1)} -> ${r1.p95.toFixed(1)} ms, slowest ${r0.max.toFixed(1)} -> ${r1.max.toFixed(1)} ms`);
  check(r1.n<r0.n*0.75,'the worker gets the close-up sharp clearly sooner');
  check(r1.p95<=ev('MAPD.ms')+4,`main-thread frames stay inside the budget with the worker (p95 ${r1.p95.toFixed(1)} ms)`);
  check(ev('!MD.wkDead'),'the worker stayed on');
  // 3. failures fall back to the main thread and the map still finishes
  use('throw'); fly(c,700); const r2=await run(); check(!busy()&&ev('MD.drawn.size')>20&&ev('MD.wk===null'),`a page that blocks workers: baked here instead (${ev('MD.drawn.size')} tiles drawn)`);
  ev('MD.wkTimeout=300;'); use('mute'); fly(c,700); const r3=await run(900); check(!busy()&&ev('MD.drawn.size')>20&&!!ev('MD.wkDead'),`a worker that never answers: off after ${ev('MD.wkTimeout')} ms (${ev('MD.wkDead')}), tiles finished here (${ev('MD.drawn.size')} drawn)`);
  ev('MD.wkTimeout=4000;'); use(null);
  console.log(fails?`${fails} FAILED`:'ALL PASS'); return !fails;
}
