// Blender wear on the lift and park models (50f_detail_mats): the tower, chair, rail and box materials get patched, and every
// patched shader, as the GPU gets it, is written to $SHADERS for tools/glsl_check.py (Mesa) to compile.
//   node --max-old-space-size=8000 tests/node/run.mjs tests/node/detailmats.mjs && xvfb-run -a python3 tools/glsl_check.py /tmp/detailmats.json
import fs from 'fs'; import { recordingGL } from './glrecord.mjs';
export default async G=>{const E=globalThis.__EV, OUT=process.env.SHADERS||'/tmp/detailmats.json'; let ok=true; const check=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg); if(!c)ok=false;};
  if(!globalThis.ProgressEvent)globalThis.ProgressEvent=class{constructor(t,o){this.type=t; Object.assign(this,o);}};
  const f0=globalThis.fetch; globalThis.fetch=(u,o)=>{u=u&&u.url?u.url:String(u); return u.startsWith('data:')?Promise.resolve(new Response(Buffer.from(u.split(',')[1],'base64'))):f0(u,o);}; // three's FileLoader hands fetch a Request; glTF buffers are data URIs
  const parts=[]; for(const f of ['lift/lift_tower','lift/lift_chair','park/rail_kink_12m','park/box_flat_8m']){ const p=await E('gltfParts')('http://localhost/'+f+'.json'); parts.push(...p.map(x=>({f,x})));}
  const names=parts.map(({f,x})=>f.split('/')[1]+':'+x.mat.name+(x.mat.userData.dmat?'='+x.mat.userData.dmat:''));
  const want=['TowerPaint','Steel','Concrete','SeatPad','RailSteel','LegPaint','BoxTop','BoxSide','BoxEdge'];
  for(const w of want)check(parts.some(({x})=>x.mat.name===w&&x.mat.userData.dmat),w+' gets Blender wear ('+(parts.find(({x})=>x.mat.name===w)?.x.mat.userData.dmat||'none')+')');
  check(parts.some(({x})=>x.mat.name==='Rubber'&&!x.mat.userData.dmat),'Rubber sheave liners left as they are');
  const T=G.THREE, sc=new T.Scene(); sc.add(new T.DirectionalLight(0xffffff,1), new T.HemisphereLight(0xffffff,0x444444,1));
  for(const {x} of parts){const m=new T.InstancedMesh(x.geo,x.mat,2); sc.add(m); const n=new T.Mesh(x.geo,x.mat); sc.add(n);}
  const cam=new T.PerspectiveCamera(50,1.5,0.1,1000); const R=recordingGL(); globalThis.__rec=R; globalThis.__dmS=sc; globalThis.__dmC=cam;
  E(`(()=>{const r=new THREE_.WebGLRenderer({canvas:globalThis.__rec.canvas,context:globalThis.__rec.gl}); r.outputColorSpace=THREE_.SRGBColorSpace; r.compile(globalThis.__dmS,globalThis.__dmC);})()`);
  const L=R.list(), dm=L.filter(p=>p.fs.includes('dWear'));
  check(dm.length>=2,dm.length+' patched programs built (instanced and plain), '+L.length+' in all');
  fs.writeFileSync(OUT,JSON.stringify(dm.map((p,i)=>({name:'detail program '+i,...p})))); console.log('-> '+OUT);
  return ok;};
