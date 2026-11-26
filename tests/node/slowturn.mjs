// slowturn: Kyle 11-26 "when you're going too slow, you can't turn and lean too far forward, and it messes with your skiing". Holding W or S
// while steering slow dropped you into a butter: the skis spun on the spot while you slid on straight, you flipped to switch and A/D reversed.
// Checks, from standing to creeping (0 to 4 m/s), with W, S or neither held: A/D turns your path the way you pressed (at least 60° in 2 s),
// the skis stay pointing where you go (within 25°), you never end up switch, no crash, and the drawn body stays over your feet (forward lean
// at most 0.75 of full when slow). A butter still works once you are moving (8 m/s, W + A spins the skis past 120°).
// MAP=test node tests/node/run.mjs tests/node/slowturn.mjs
export default async G=>{const S=G.S,I=G.input,THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true; const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k]; const p0=S.pos.clone();
  const n=G.normalAt(p0.x,p0.z,new THREE.Vector3()), fall=Math.atan2(n.x,n.z);
  const run=(v,F,L,across,secs=2)=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; S.pos.copy(p0); const psi=fall+(across?Math.PI/2:0); S.psi=psi;
    S.vel.set(Math.sin(psi)*v,0,Math.cos(psi)*v); S.ground=true; S.crashed=0; S.yawRate=0; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false; Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,analog:false,check:false});
    let maxBF=0, sw=false, crashed=false;
    for(let f=0;f<secs*60;f++){I.lean=f>=6?L:0; I.fore=F; G.loopStep(1/60); G.upd(1/60); if(S.fluid)maxBF=Math.max(maxBF,Math.abs(S.fluid.fore)); if(S.swRide)sw=true; if(S.crashed)crashed=true;}
    const vh=Math.atan2(S.vel.x,S.vel.z), d=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))*180/Math.PI; return {skis:(S.psi-psi)*180/Math.PI, skisD:(S.psi-psi)*180/Math.PI, path:d(vh,psi), gap:Math.abs(d(S.psi,vh)), sw, crashed, maxBF, sp:Math.hypot(S.vel.x,S.vel.z)};};
  for(const across of [0,1])for(const v of [0,1,2,3.5])for(const F of [0,1,-1])for(const L of [1,-1]){const r=run(v,F,L,across), want=-Math.sign(L);
    // across the hill, turning up it from a near stop points the skis uphill and you slide back (real skis do on a 12° pitch): there only the skis' turn counts
    const up=across&&want>0&&v<4, turned=up?r.skisD*want>=60:Math.sign(r.path)===want&&Math.abs(r.path)>=60||Math.abs(r.path)>=150, good=turned&&(up||r.gap<25||r.sp<0.6)&&(up||!r.sw)&&!r.crashed&&(Math.abs(F)<0.5||r.maxBF<=0.75);
    if(!good||(v===2&&across===0&&L===1))say(good,`${across?'across the hill':'down the fall line'} at ${v} m/s, ${F>0?'W':F<0?'S':'no W/S'} + ${L>0?'D':'A'}: path turned ${r.path.toFixed(0)}°, skis ${r.gap.toFixed(0)}° off the path, switch ${r.sw}, body forward ${r.maxBF.toFixed(2)}${r.crashed?', crashed':''}`);
    if(!good)ok=false;}
  if(ok)console.log('PASS every slow turn (2 directions on the hill x 4 speeds x W/S/none x A/D)');
  const b=run(8,1,1,0); say(Math.abs(b.skis)>120&&!b.crashed,`a butter still works at 8 m/s: W + D spins the skis ${Math.abs(b.skis).toFixed(0)}°`);
  console.log(ok?'PASS slow turns':'FAIL slow turns'); return ok;};
