// How fast the 3D map's close-up gets sharp, at the game's real per-frame bake budget (MAPD.ms), frame by frame:
// coverage first (every square on screen gets a tile of its own quickly), then refinement; the dissolve swaps tiles with no hole;
// prefetch fills nearby squares once the screen is done, and never pushes out what is on screen.
// usage (repo root, after tools/build.py): node --max-old-space-size=8000 tests/node/run.mjs tests/node/mapstream.mjs
export default async function(G){
  const ev=globalThis.__X.ev; let fails=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<150&&!ev('typeof mapImg!=="undefined"&&mapImg');i++)await new Promise(r=>setTimeout(r,200));
  ev('buildHeli3D(); MAPD.fade=0; MAPD.prefetch=0;');
  const fly=(c,d)=>ev(`H3.tx=${c[0]};H3.tz=${c[1]};H3.d=${d};H3.el=0.72;H3.az=0.75;h3Cam.aspect=1400/900;h3Cam.near=Math.max(2,Math.min(20,H3.d*0.05));h3Cam.updateProjectionMatrix();h3CamPos();h3Cam.updateMatrixWorld();`);
  // share of the on-screen ground squares (128 m) that have a tile of their own, sampled on a grid of screen rays
  const cover=()=>ev(`(()=>{ let n=0,c=0; const rc=new THREE.Raycaster(), v=new THREE.Vector2(); for(let y=-0.85;y<=0.86;y+=0.17)for(let x=-0.9;x<=0.91;x+=0.18){ v.set(x,y); rc.setFromCamera(v,h3Cam);
      const o=rc.ray.origin,dv=rc.ray.direction; let t=0,hit=null; for(let k=0;k<400;k++){t+=Math.max(4,H3.d*0.01); const px=o.x+dv.x*t,pz=o.z+dv.z*t; if(o.y+dv.y*t<H(px,pz)){hit=[px,pz];break;}}
      if(!hit||!inB(hit[0],hit[1]))continue; n++; for(const T of MD.drawn)if(hit[0]>=T.x0&&hit[0]<T.x0+T.s&&hit[1]>=T.z0&&hit[1]<T.z0+T.s){c++;break;}} return n?c/n:1;})()`);
  const frame=()=>{ev('mdFrame()');};
  const c=ev('starts.summit'), FR=1000/60;
  // a fresh spot at the real budget: frames until most of the screen has map, until all of it, until nothing is left to bake
  ev('mdClearTiles(); MAPD.ms=MAPD_DEF.ms;'); /* the shipped budget (the main 3D view is not drawn while the map is open) */ fly(c,700); let f80=-1,f100=-1,fdone=-1, ms=0; const fms=[];
  for(let n=1;n<=900;n++){ const t0=performance.now(); frame(); fms.push(performance.now()-t0); if(n>3)ms=Math.max(ms,fms[n-1]); const cv=cover();
    if(f80<0&&cv>=0.8)f80=n; if(f100<0&&cv>=0.999)f100=n; if(!ev('MD.want.length')&&!ev('MD.job')){fdone=n; break;}}
  const st=ev('MD.stat'); console.log('slowest frames',fms.map((v,i)=>[i+1,+v.toFixed(1)]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x.join(':')).join(' ')); console.log(`fresh summit d=700 at ${ev('MAPD.ms')} ms a frame: 80% of the screen at frame ${f80} (${(f80*FR/1000).toFixed(2)} s at 60 fps), all of it at ${f100} (${(f100*FR/1000).toFixed(2)} s), sharp at ${fdone} (${(fdone*FR/1000).toFixed(2)} s); ${st.drawn} tiles, longest mdFrame ${ms.toFixed(1)} ms`);
  check(f100>0&&fdone>0&&f100<fdone*0.6,'the whole screen has map well before it is fully sharp (coarse first)');
  const srt=fms.slice(3).sort((a,b)=>a-b), p95=srt[Math.floor(srt.length*0.95)]; // the first frames are the JIT warming up
  check(p95<ev('MAPD.ms')+4,`frames stay near the bake budget while tiles stream (95% under ${p95.toFixed(1)} ms, slowest ${ms.toFixed(1)} ms: a GC pause or JIT)`);
  // zoom in from there: the parents stand in, so the screen never loses its map while the close tiles come in
  fly(c,250); let minCv=1; for(let n=0;n<900;n++){frame(); minCv=Math.min(minCv,cover()); if(!ev('MD.want.length')&&!ev('MD.job'))break;}
  check(minCv>=0.999,`zooming in keeps map on every square of the screen (lowest ${(minCv*100).toFixed(1)}%)`);
  // the dissolve: a newly shown tile comes in over the one it replaces, which stays until it is solid; nothing is ever uncovered
  ev('MAPD.fade=220;'); fly(c,700); frame(); fly(c,250); frame();
  const s1=ev('({f:MD.fading,l:MD.linger.size,u:[...MD.drawn].filter(t=>t.uF&&t.uF.value<1).length})');
  check(s1.f>0&&s1.l>0,`a swap fades: ${s1.f} tiles dissolving in over ${s1.l} they replace`);
  const ovl=ev(`(()=>{ const on=mdMaskOn(), fade=[...MD.drawn].filter(t=>t.uF&&t.uF.value<1); return fade.every(f=>!on.includes(f));})()`);
  check(ovl,'tiles still dissolving do not hide the far map (it shows through their gaps)');
  const keep=ev(`(()=>{ for(const L of MD.linger){ if(!MD.tiles.has(L.k)||!L.mesh||!L.mesh.visible)return false;} return true;})()`); check(keep,'replaced tiles stay drawn and cached until the new ones are solid');
  await new Promise(r=>setTimeout(r,260)); frame();
  const s2=ev('({f:MD.fading,l:MD.linger.size})'); check(s2.f===0&&s2.l===0,`after the fade everything is solid and nothing lingers (${s2.f} fading, ${s2.l} lingering)`);
  // the default memory budget (MAPD.memMB): prefetch fills only what is left of it, so a busy view prefetches little or nothing; the cache never holds
  // more than the budget, or than the view itself draws when that is more (Fix list 1.6.6)
  ev('mdClearTiles(); MAPD.prefetch=1; MAPD.fade=0; MAPD.cache=90; MAPD.memMB=MAPD_DEF.memMB; MAPD.ms=60000;'); fly(c,700); for(let n=0;n<300;n++){frame(); if(n>=2&&!ev('MD.want.length')&&!ev('MD.job'))break;}
  const bud=ev('({n:MD.tiles.size,cap:mdCap(),drawn:MD.drawn.size})'); check(bud.n<=Math.max(bud.cap,bud.drawn),`at the default ${ev('MAPD.memMB')} MB budget the cache keeps to ${Math.max(bud.cap,bud.drawn)} tiles (${bud.n} cached, ${bud.drawn} drawn, budget ${bud.cap})`);
  // prefetch with room to spare (a bigger budget, as Settings allows): once the screen is done, nearby squares bake, the cache never goes over its size, and what is on screen stays
  ev('mdClearTiles(); MAPD.prefetch=1; MAPD.fade=0; MAPD.cache=90; MAPD.memMB=256; MAPD.ms=60000;'); fly(c,700); for(let n=0;n<300;n++){frame(); if(!ev('MD.want.length')&&!ev('MD.job'))break;}
  const before=ev('[...MD.drawn].map(t=>t.k)'), t0=ev('MD.tiles.size'); for(let n=0;n<300;n++){frame(); if(!ev('MD.want.length')&&!ev('MD.job'))break;}
  const t1=ev('MD.tiles.size'), still=ev(`${JSON.stringify(before)}.every(k=>MD.tiles.has(k))`);
  check(t1>t0&&t1<=ev('mdCap()')&&still,`prefetch baked ${t1-t0} nearby tiles (cache ${t1}/${ev('mdCap()')}, what fits in MAPD.memMB), on-screen tiles kept`);
  // a small pan after prefetch: fewer tiles left to bake than from cold
  const pan=[c[0]+260,c[1]+180]; ev('MAPD.ms=0;'); fly(pan,700); frame(); const warm=ev('MD.want.length');
  ev('mdClearTiles(); MAPD.prefetch=0; MAPD.ms=60000;'); fly(c,700); for(let n=0;n<300;n++){frame(); if(!ev('MD.want.length')&&!ev('MD.job'))break;} ev('MAPD.ms=0;'); fly(pan,700); frame(); const cold=ev('MD.want.length');
  check(warm<cold,`after a pan, ${warm} tiles left to bake with prefetch vs ${cold} without`);
  ev('MAPD.memMB=MAPD_DEF.memMB;');
  console.log(fails?`${fails} FAILED`:'ALL PASS'); return !fails;
}
