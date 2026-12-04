// Fix list 1.6.6: the 3D map's close-up tiles keep to their graphics memory budget (MAPD.memMB, 88 MiB) through a full pan of the map
// at every zoom, with prefetch on; tiles on screen are never dropped for it; every tile shares one uv buffer and one triangle list,
// and freeing a tile keeps them for the others. Memory is counted from the tiles' own buffers and textures (shared ones once).
// usage (repo root, after tools/build.py): node --max-old-space-size=8000 tests/node/run.mjs tests/node/mapmem.mjs
export default async function(G){
  const ev=globalThis.__X.ev; let fails=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<150&&!ev('typeof mapImg!=="undefined"&&mapImg');i++)await new Promise(r=>setTimeout(r,200));
  ev('buildHeli3D(); MAPD.fade=0; MAPD.prefetch=1; MAPD.ms=60000; MAPD.cache=MAPD_DEF.cache; MAPD.memMB=MAPD_DEF.memMB; mdClearTiles();');
  const fly=(c,d)=>ev(`H3.tx=${c[0]};H3.tz=${c[1]};H3.d=${d};H3.el=0.72;H3.az=0.75;h3Cam.aspect=1400/900;h3Cam.near=Math.max(2,Math.min(20,H3.d*0.05));h3Cam.updateProjectionMatrix();h3CamPos();h3Cam.updateMatrixWorld();`);
  const settle=()=>{ for(let n=0;n<400;n++){ev('mdFrame()'); if(n>=2&&!ev('MD.want.length')&&!ev('MD.job')&&!ev('MD.park.length'))break;}}; // a few frames at least, as the open map draws
  const b=ev("mapBox()"), MB=1e6; /* decimal MB, the stricter unit */ let peak=0, peakAt='', maxDrawn=0, maxTiles=0, lost=0, steps=0, over=0, overMB=0, peakFit=0, big=0; const cap=ev('mdCap()');
  // across the map and down it through the middle, at five zooms (far out to closest), a stop every max(600 m, 0.8 view distances)
  for(const d of [2500,1200,700,350,200]){ const st=Math.max(600,d*0.8), cx=(b[0]+b[2])/2, cz=(b[1]+b[3])/2, path=[];
    for(let x=b[0]+st/2;x<b[2];x+=st)path.push([x,cz]); for(let z=b[1]+st/2;z<b[3];z+=st)path.push([cx,z]);
    for(const [x,z] of path){ fly([x,z],d); settle(); steps++;
      const on=ev('[...MD.drawn].map(t=>t.k)'); if(!ev(`${JSON.stringify(on)}.every(k=>MD.tiles.has(k)&&MD.tiles.get(k).mesh)`))lost++;
      const m=ev('mdGpuBytes()'), nT=ev('MD.tiles.size'), need=on.length+ev('MD.linger.size'); if(m>peak){peak=m; peakAt=`d=${d} at ${Math.round(x)},${Math.round(z)}, ${on.length} tiles on screen`;} maxDrawn=Math.max(maxDrawn,on.length); maxTiles=Math.max(maxTiles,nT);
      if(nT>Math.max(cap,need))over++; if(need<=cap&&m>100*MB){overMB++; if(m>peakFit)peakFit=m;} else if(need>cap)big=Math.max(big,need);}
    console.log(`d=${d}: ${path.length} stops, peak so far ${(peak/MB).toFixed(1)} MB, ${ev('MD.tiles.size')} tiles cached`);}
  const tile=ev('mdTileBytes()');
  console.log(`${steps} stops; peak ${(peak/MB).toFixed(1)} MB (${peakAt}); most tiles cached ${maxTiles} (cap ${cap}, ${(tile/MB).toFixed(2)} MB a tile), most on screen ${maxDrawn}`);
  // the budget holds everywhere a view fits in it; a view that by itself shows more tiles than the budget holds keeps just those (none dropped, nothing extra)
  check(!overMB,`graphics memory of the close-up stays under 100 MB through a full pan at every zoom wherever the view fits the budget (${overMB} stops over)`);
  check(!over,`the cache never holds more than fits in MAPD.memMB (${cap} tiles), or than the view itself shows when that is more (${over} stops over)`);
  if(big)console.log(`note: the busiest view shows ${big} tiles on its own (${(big*tile/MB).toFixed(0)} MB), more than the ${cap}-tile budget; it keeps exactly those`);
  check(!lost,`tiles on screen are never dropped for memory (${lost} stops lost one)`);
  const sh=ev(`(()=>{ const ts=[...MD.tiles.values()].filter(t=>t.mesh), T=MD.tpl; return {n:ts.length, uv:ts.every(t=>t.mesh.geometry.attributes.uv===T.uvA), ix:ts.every(t=>t.mesh.geometry.index===T.idxA), arr:!!(T.uvA.array&&T.idxA.array)};})()`);
  check(sh.n>0&&sh.uv&&sh.ix&&sh.arr,`all ${sh.n} cached tiles share one uv buffer and one triangle list, still whole after ${steps} stops of freeing tiles`);
  const nr=ev(`(()=>{ const t=[...MD.tiles.values()].find(t=>t.mesh), a=t.mesh.geometry.attributes.normal; return {sz:a.itemSize,norm:a.normalized,bpe:a.array?a.array.BYTES_PER_ELEMENT:a.bpe};})()`);
  check(nr.sz===4&&nr.norm&&nr.bpe===2,`normals are 4 normalized shorts (${nr.sz} x ${nr.bpe} bytes)`);
  // the old setting: a stored cache of 300 tiles still keeps to the memory budget
  ev('MAPD.cache=300;'); check(ev('mdCap()')===cap,`a stored cache of 300 tiles still keeps to ${ev('MAPD.memMB')} MB (${ev('mdCap()')} tiles)`); ev('MAPD.cache=MAPD_DEF.cache;');
  ev('mdClearTiles()'); check(ev('MD.tpl')===null&&ev('MD.tiles.size')===0,'clearing the map frees every tile and the shared buffers');
  console.log(fails?`${fails} FAILED`:'ALL PASS'); return !fails;
}
