// Headless physics harness for clouds with no browser (v28). The game module runs in Node with DOM/WebGL stubbed (env.mjs): physics,
// editor objects and the drawn skier's pose all work; nothing renders. Any map (v28b: env.mjs decodes the DEM/detail PNGs for real; Baldy + Dollar need node --max-old-space-size=8000).
// setup once: npm pack three@0.160.0 && tar xf three-0.160.0.tgz, then link it: mkdir -p tests/node/node_modules && ln -s <abs path>/package tests/node/node_modules/three
// usage (repo root, after tools/build.py): MAP=test node tests/node/run.mjs tests/node/kicklanding.mjs  (no MAP = Baldy + Dollar)
import fs from 'fs'; import path from 'path'; import {pathToFileURL,fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)); process.env.ROOT=process.env.ROOT||path.resolve(here,'../..');
const {mock}=await import('./env.mjs');
const html=fs.readFileSync(process.env.ROOT+'/baldy.html','utf8');
let m=[...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(x=>x[1]).sort((a,b)=>b.length-a.length)[0];
m=m.replace("import * as THREE from 'three';","import * as THREE_ from 'three'; const THREE=Object.assign({},THREE_,{WebGLRenderer:function(){return globalThis.__mock();}});");
m=m.replace(/from 'three\/addons\/([^']+)'/g,"from 'three/examples/jsm/$1'");
m+="\nglobalThis.__X={FEEL,tmGo,skier,get skis(){return skis;},S,get DL(){return typeof DL!=='undefined'?DL:null;},get lonlat(){return typeof lonlat!=='undefined'?lonlat:null;},get kickSweet(){return kickSweet;},get edDims(){return edDims;},get edRebuildAll(){return edRebuildAll;},get loadMixamo(){return loadMixamo;},get MIX(){return typeof MIX!=='undefined'?MIX:null;},get TRK(){return typeof TRK!=='undefined'?TRK:null;},get GRABT(){return GRABT;},ev:s=>eval(s)};"; // extra handles for tests (module scope)
m+="\nglobalThis.__EV=s=>eval(s);"; // tests can read/drive any module binding (tests/node/entities.mjs)
globalThis.__mock=mock;
const out=path.join(here,process.env.GEN_TAG?`game.gen.${process.env.GEN_TAG}.mjs`:'game.gen.mjs'); /* GEN_TAG: own copy per process, so tools/loop.py can run tests in parallel */ fs.writeFileSync(out,m);
const t0=Date.now(); await import(pathToFileURL(out).href);
for(let i=0;i<600&&!globalThis.__game;i++)await new Promise(r=>setTimeout(r,100));
if(!globalThis.__game){console.log('no __game after',Date.now()-t0,'ms');process.exit(1);}
console.error('loaded in',Date.now()-t0,'ms (an OutputPass precompile error above is harmless: no GPU)');
const t=await import(pathToFileURL(path.resolve(process.argv[2])).href); const ok=await t.default(globalThis.__game); process.exit(ok===false?1:0);
