// townstream (no browser): town tiles stream in without frame spikes. node tests/world/townstream.mjs [src dir] [repo dir]
// from a dir with npm/package (three 0.160). Runs the real 25_towns code on flat stub ground with the real OSM + roof data, drives Hailey -> Ketchum
// in 3000 frames with a 4 ms stream budget, and checks: the worst frame's town time, that tiles within 400 m always have geometry, that a forced
// build (teleport) finishes in one call, that a settings rebuild mid-drive rebuilds every tile it marked, and that the road mask covers every road
// centre line. V8 garbage-collection pause time is taken out of each frame's time (the pause isn't town code; the browser's GC differs). Meshes drop their vertex arrays after each frame as the renderer's upload does. Prints the numbers; exit code 1 on a failed check.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url'; import {PerformanceObserver} from 'perf_hooks';
const HERE=path.dirname(new URL(import.meta.url).pathname), SRC=process.argv[2]||path.join(HERE,'..','..','src'), REPO=process.argv[3]||path.join(HERE,'..','..');
const THREEP=path.resolve('npm/package/build/three.module.js');
const osm=JSON.parse(fs.readFileSync(path.join(REPO,'world','osm.json'),'utf8')); let RF=null; try{RF=JSON.parse(fs.readFileSync(path.join(REPO,'world','roofs.json'),'utf8'));}catch(e){}
if(RF){const R=RF.r||RF; osm.bld.forEach((b,i)=>{if(R[i])b.roof=R[i];});}
const DATA=path.join(os.tmpdir(),'townstream_osm.json'); fs.writeFileSync(DATA,JSON.stringify(osm));
const mod=`import * as THREE from '${pathToFileURL(THREEP).href}'; import fs from 'fs';
const store={}; const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}; const window={};
const WLD={osm:JSON.parse(fs.readFileSync(${JSON.stringify(DATA)},'utf8')),on:true,x0:-30000,x1:30000,z0:-30000,z1:30000}, RV={pieces:[]};
const Hb=()=>1800, RES=()=>0, padGround=(x,z,y)=>y, H=()=>1800, scene={add(){},remove(){}}, ntex=()=>new THREE.Texture(), CAR={};
const document={createElement:()=>({getContext:()=>null})}; class Image{set src(v){}}
function updateWorldTerrain(){} function updateChunks(){} function rvAt(){return 0;}
const STREAM={budget:4,t0:0}; function streamLeft(){return STREAM.budget-(performance.now()-STREAM.t0);}
const DEM={n:512,w:7650.63,h:7795.76,lat0:43.635,lat1:43.705,lon0:-114.45,lon1:-114.355}; const W=DEM.w, Hd=DEM.h;
function lonlat(lat,lon){return [ (lon-DEM.lon0)/(DEM.lon1-DEM.lon0)*W-W/2, (DEM.lat1-lat)/(DEM.lat1-DEM.lat0)*Hd-Hd/2 ];}
${fs.readFileSync(path.join(SRC,'js','25_towns.js'),'utf8')}
townsInit(); export {TT,TOWN,TOWNS,STREAM,updateTowns,lonlat,ttRoadMask,townRebuildNow};`;
const OUT=path.join(os.tmpdir(),'townstream.mjs'); fs.writeFileSync(OUT,mod); const G=await import(pathToFileURL(OUT).href+'?'+Date.now());
let fail=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fail++;};
const [x0,z0]=G.lonlat(...G.TOWNS.hailey.ll), [x1,z1]=G.lonlat(...G.TOWNS.ketchum.ll), TT=G.TT;
let t=performance.now(); G.STREAM.t0=t; G.updateTowns(0.016,x0,z0,true); const forceMs=performance.now()-t;
check(!TT.job,'forced build at Hailey finished in one call ('+forceMs.toFixed(0)+' ms)');
const gcs=[]; const gob=new PerformanceObserver(l=>{for(const e of l.getEntries())gcs.push([e.startTime,e.startTime+e.duration]);}); gob.observe({entryTypes:['gc']}); // V8 pauses aren't town code
const fr=[], fw=[]; let none=0, rebuildAt=1500, marked=0;
for(let f=0;f<3000;f++){ const k=f/3000, x=x0+(x1-x0)*k, z=z0+(z1-z0)*k;
  if(f===rebuildAt){G.TOWN.pitchMin=30; G.townRebuildNow(); marked=[...TT.tiles.values()].filter(q=>q.stale&&(q.near||q.far)).length;}
  G.STREAM.t0=performance.now(); G.updateTowns(0.016,x,z,false); fr.push(performance.now()-G.STREAM.t0); fw.push([G.STREAM.t0,performance.now()]);
  for(const q of TT.tiles.values())for(const m of [...(q.near||[]),...(q.far||[])])for(const k in m.geometry.attributes){const a=m.geometry.attributes[k]; if(a.array)a.onUploadCallback.call(a);} // the renderer's upload drops the arrays, as in the browser
  for(const q of TT.tiles.values()){ if(!q.bld.length)continue; const d=Math.hypot(q.x-x,q.z-z)-TT.tile*0.71; if(d<400&&!q.near&&!q.far)none++;}}
for(let f=0;f<600;f++){G.STREAM.t0=performance.now(); G.updateTowns(0.016,x1,z1,false);} // park in Ketchum: the rebuild should catch up
await new Promise(r=>setTimeout(r,50)); gob.disconnect(); // gc entries arrive async
const gcIn=fw.map(([a,b])=>gcs.reduce((t,[c,d])=>t+Math.max(0,Math.min(b,d)-Math.max(a,c)),0)), s=fr.map((v,i)=>v-gcIn[i]).sort((a,b)=>b-a), nGC=gcIn.filter(v=>v>1).length;
console.log('frames, V8 GC pause time taken out ('+nGC+' frames had over 1 ms): worst',s.slice(0,5).map(v=>v.toFixed(1)).join(' '),'ms, p99',s[30].toFixed(1),'ms, tiles built',TT.built,', longest tile build spread',(TT.jobMax||0).toFixed(0),'ms');
check(s[0]<G.STREAM.budget+G.TOWN.buildMs+6,'worst town frame '+s[0].toFixed(1)+' ms within the stream budget + one step');
check(none===0,'tiles within 400 m always had geometry ('+none+' tile-frames without)');
const left=[...TT.tiles.values()].filter(q=>q.stale&&(q.near||q.far)&&Math.hypot(q.x-x1,q.z-z1)<TT.near).length;
check(marked>0&&left===0,'settings rebuild: '+marked+' tiles marked, '+left+' near Ketchum still stale after parking');
let miss=0, cells=0; for(const q of TT.tiles.values()){ if(!q.roads.length)continue; const m=G.ttRoadMask(q);
  for(const r of q.roads)for(let i=1;i<r.pts.length;i++){const A=r.pts[i-1],B=r.pts[i],L=Math.hypot(B[0]-A[0],B[1]-A[1]); for(let d=0;d<=L;d+=1){const x=A[0]+(B[0]-A[0])*d/(L||1)-m.x0, z=A[1]+(B[1]-A[1])*d/(L||1)-m.z0;
    const I=Math.floor(x),J=Math.floor(z); if(I<0||J<0||I>=m.n||J>=m.n)continue; cells++; if(!m.M[J*m.n+I])miss++;}}}
check(miss===0,'road mask covers every road centre line ('+miss+' of '+cells+' samples missed)');
process.exit(fail?1:0);
