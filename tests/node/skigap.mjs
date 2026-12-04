// skigap (v94): both skis on the snow while carving. The root eases to its tilt (40 slerp) and the feet used to be levelled for the target tilt,
// so through each edge change one ski floated 10-14 cm (p90 10.2 cm on the blue lane) and the other dug in. Rides bang-bang carves on the
// blue (3) and black (7) test lanes and measures each ski's lowest point vs the snow (H) on carving frames.
// Checks: the higher ski's low point p90 <= 3 cm, the lower ski p10 >= -4 cm (no deep dig), median of both within +-2 cm.
// MAP=test node tests/node/run.mjs tests/node/skigap.mjs
export default async G=>{const X=globalThis.__X, S=G.S, I=G.input; G.start('park'); globalThis.__hold=true; const V=new G.THREE.Vector3(); let ok=true;
 const low=m=>{let w=9; const a=m.geometry.attributes.position; for(let i=0;i<a.count;i++){V.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld); const d=V.y-G.H(V.x,V.z); if(d<w)w=d;} return w;};
 for(const lane of [3,7]){X.tmGo(lane); S.vel.set(0,0,0); S.crashed=0; I.lean=0;I.fore=0; const dt=1/120; let t=0; const rows=[];
  for(let i=0;i<120*12;i++){t+=dt; I.lean=Math.sin(t*2.2)>0?1:-1; G.step(dt); G.upd(dt); G.skier.updateMatrixWorld(true);
   if(t>3&&S.ground&&Math.abs(S.lean)>0.6&&S.carving){const [a,b]=X.skis.map(low); rows.push([Math.min(a,b),Math.max(a,b)]);}}
  const q=(k,p)=>{const xs=rows.map(r=>r[k]).sort((x,y)=>x-y); return xs[Math.floor(p*(xs.length-1))];};
  const good=rows.length>100&&q(1,0.9)<=0.03&&q(0,0.1)>=-0.04&&Math.abs(q(0,0.5))<=0.02&&Math.abs(q(1,0.5))<=0.02; if(!good)ok=false;
  console.log(`${good?'PASS':'FAIL'} lane ${lane}: ${rows.length} carving frames; lower ski low point p10/p50 ${(q(0,.1)*100).toFixed(1)}/${(q(0,.5)*100).toFixed(1)} cm, higher ski p50/p90 ${(q(1,.5)*100).toFixed(1)}/${(q(1,.9)*100).toFixed(1)} cm`);}
 return ok;};
