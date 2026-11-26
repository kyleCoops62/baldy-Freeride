// Every heli-map shader as the GPU gets it: builds the 3D map, streams close-up tiles, turns the far-relief mask on, compiles the whole
// map scene through a real THREE.WebGLRenderer on a recording context, writes the sources to $SHADERS (json) for tools/glsl_check.py.
// usage: node tests/node/run.mjs tests/node/mapshaders.mjs && xvfb-run -a python3 tools/glsl_check.py /tmp/mapshaders.json
import fs from 'fs'; import { recordingGL } from './glrecord.mjs';
export default async function(G){
  const ev=globalThis.__X.ev, OUT=process.env.SHADERS||'/tmp/mapshaders.json';
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<150&&!ev('typeof mapImg!=="undefined"&&mapImg');i++)await new Promise(r=>setTimeout(r,200));
  ev('MAPD.ms=60000; MAPD.prefetch=0; buildHeli3D(); const c=starts.summit; H3.tx=c[0];H3.tz=c[1];H3.d=700;H3.el=0.72;H3.az=0.75; h3Cam.aspect=1.5; h3Cam.updateProjectionMatrix(); h3CamPos(); h3Cam.updateMatrixWorld();');
  for(let n=0;n<300;n++){ev('mdFrame()'); if(!ev('MD.want.length')&&!ev('MD.job'))break;} ev('mdFrame()');
  for(const m of ['sat','topo']){ // both drapes
    ev(`H3.mode='${m}'; h3Base.material.map=h3Tex[H3.mode]; h3Base.material.needsUpdate=true;`);}
  const R=recordingGL(); globalThis.__rec=R;
  ev(`(()=>{ const r=new THREE_.WebGLRenderer({canvas:globalThis.__rec.canvas,context:globalThis.__rec.gl}); r.outputColorSpace=THREE_.SRGBColorSpace;
    MD.uOn.value=1; for(const t of MD.drawn)t.mesh.visible=true; r.compile(h3S,h3Cam); })()`);
  const L=R.list(), masked=L.filter(p=>p.fs.includes('mdMask')).length, faded=L.filter(p=>p.fs.includes('mdFade')).length;
  fs.writeFileSync(OUT,JSON.stringify(L.map((p,i)=>({name:'map program '+i,...p}))));
  console.log(`${L.length} programs (${masked} with the far-relief mask, ${faded} with the tile dissolve) -> ${OUT}`);
  // the safety net: a shader error drops the mask, and the next compile has no masked program left
  const R2=recordingGL(); globalThis.__rec=R2;
  ev(`(()=>{ const r=new THREE_.WebGLRenderer({canvas:globalThis.__rec.canvas,context:globalThis.__rec.gl}); mdMaskGuard(r); r.debug.onShaderError(globalThis.__rec.gl,{},{},{}); r.compile(h3S,h3Cam); })()`);
  const L2=R2.list(), left=L2.filter(p=>p.fs.includes('mdMask')||p.fs.includes('mdFade')).length, ok2=ev('MD.maskBad===true')&&left===0&&L2.length>0;
  console.log((ok2?'PASS':'FAIL')+` shader-error fallback: mask dropped, ${L2.length} programs rebuilt, ${left} still masked or dissolving`);
  ev('MD.maskBad=false');
  return L.length>0&&masked>0&&faded>0&&ok2;
}
