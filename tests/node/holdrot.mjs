// v66 hold to rotate (Kyle: tricks proportional to how long you hold, no locking onto a 3/1/cork, stall + slower resume, shifties).
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/holdrot.mjs     env KICK=L
// Off one kicker: (1) spin held for 0.2..1.6 s from the wind-up: landed rotation grows with the hold and is not snapped to 180s;
// (2) the best hold for a 360 and a 720 land clean; (3) a flick at the lip is a shifty (springs back, named Shifty, lands);
// (4) hold, let go (stall), hold again: the resumed spin speeds up slower than the first; (5) flips: hold length sets the flip.
export default async G=>{const S=G.S,I=G.input; G.start('park'); globalThis.__hold=true; let why=''; let lastTrick=''; G.BUS.on('crash',e=>why=e.why); G.BUS.on('trick',e=>lastTrick=e.name||'');
 const only=(process.env.KICK||'L').split(',');
 const k=G.ED.objs.find(o=>o.t==='kicker'&&only.some(n=>o.name.endsWith(n)))||G.ED.objs.find(o=>o.t==='kicker'); const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const kk of Object.keys(S))if(prim(S[kk]))S0[kk]=S[kk];
 function ride(plan,ang=0){ for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null; S.hs=null; const u0=-30;
  S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; if(ang){const c=Math.cos(ang),sn=Math.sin(ang), vx=sx*c+cz*sn, vz=cz*c-sx*sn, lx=k.x+sx*K.Lt, lz=k.z+cz*K.Lt; S.vel.set(vx*18,0,vz*18); S.pos.set(lx-vx*24,0,lz-vz*24); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=Math.atan2(vx,vz);} S.ground=true; S.crashed=0; S.spin=0; why=''; lastTrick='';
  let toU=null,air=0,land=false; const dt=1/240, rates=[]; let tilt=0;
  for(let i=0;i<240*10;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt; const t=toU==null?null:air;
    const inp=plan(r,t); if(inp.carve&&toU==null&&r>-1.5){S.carveEng=1; S.carveEdge=inp.carve;} I.crouch=toU==null&&r>-6&&r<-0.3; I.lean=inp.lean||0; I.fore=inp.fore||0;
    const g0=S.ground; G.step(dt); G.upd(dt);
    if(g0&&!S.ground&&toU==null&&u>-3)toU=u;
    if(!S.ground&&toU!=null){air+=dt; rates.push([air,S.spinR||0]); tilt=Math.max(tilt,Math.abs(globalThis.__EV('corkAngle()')));}
    if(!g0&&S.ground&&toU!=null&&air>0.2){land=true; break;}}
  return {deg:Math.abs(S.spin)*57.3, fl:Math.abs(S.flip)*57.3, air, crash:S.crashed>0?(why||'crash'):'', land, rates, trick:lastTrick, shift:(S.hsShift||0)*57.3, tilt:tilt*57.3, offK:S.offK||0};}
 let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
 // 1: proportional
 const holds=[0.2,0.4,0.6,0.8,1.0,1.2,1.4,1.6], degs=[];
 for(const h of holds){const R=ride((r,t)=>({lean:(r>-6&&(t==null?true:t<h-0.0))?-1:0})); degs.push(R); console.log(`  hold ${h.toFixed(1)} s (from the wind-up): ${R.deg.toFixed(0)}° air ${R.air.toFixed(2)} ${R.crash||'landed'} ${R.trick}`);}
 say(degs.every((d,i)=>i===0||d.deg>=degs[i-1].deg-5),'more hold, more rotation');
 const off=degs.map(d=>{const m=d.deg%180; return Math.min(m,180-m);}); say(off.filter(o=>o>25).length>=3,`not snapped to 180s (${off.filter(o=>o>25).length} of ${off.length} land off a 180 step)`);
 // 2: find holds for a clean 360 and 720
 for(const want of [360,720]){let best=null; for(let h=0.1;h<=2.2;h+=0.025){const R=ride((r,t)=>({lean:(r>-6&&(t==null||t<h))?-1:0})); if(!R.crash&&R.land&&Math.abs(R.deg-want)<20){best=[h,R];break;}}
  say(!!best,best?`${want}: hold ${best[0].toFixed(2)} s lands ${best[1].deg.toFixed(0)}° (${best[1].trick})`:`${want}: no hold lands it`);}
 // 3: shifty
 {const R=ride((r,t)=>({lean:r>-3&&(t==null||t<0.08)?-1:0})); /* a flick of the spin key at the lip */ say(R.land&&!R.crash&&R.deg<15&&R.shift>25&&/Shifty/.test(R.trick),`shifty: out ${R.shift.toFixed(0)}° and back to ${R.deg.toFixed(0)}°, "${R.trick}" ${R.crash}`);}
 // 4: stall + resume
 {const R=ride((r,t)=>({lean:(r>-6&&(t==null||t<0.25))||(t!=null&&t>0.55&&t<0.9)?-1:0})); const at=x=>{let b=R.rates[0]; for(const q of R.rates)if(q[0]<=x)b=q; return Math.abs(b[1]);};
  const first=(at(0.25)-at(0.05))/0.2, stall=at(0.5), resumed=(at(0.85)-at(0.6))/0.25; say(stall<at(0.25)*0.4&&resumed<first*0.8&&resumed>0,`stall ${ (stall*57.3).toFixed(0)}°/s, first hold +${(first*57.3).toFixed(0)}°/s², resumed +${(resumed*57.3).toFixed(0)}°/s²`);}
 // 5: flips
 {const a=ride((r,t)=>({fore:t!=null&&t<0.3?-1:0})), b=ride((r,t)=>({fore:t!=null&&t<0.7?-1:0})); say(b.fl>a.fl+60,`flip hold 0.3 s -> ${a.fl.toFixed(0)}°, 0.7 s -> ${b.fl.toFixed(0)}°`);}
 // 6: carved takeoff -> off-axis spin (Kyle: "keep your lateral momentum ... steezy cork threes ... a little off axis")
 {let best=null; for(let h=0.5;h<=1.1;h+=0.025){const R=ride((r,t)=>({lean:(r>-6&&(t==null||t<h))?-1:0,carve:0.7}),0.2); if(process.env.VERBOSE)console.log('   carve h',h.toFixed(2),R.deg.toFixed(0),R.trick,R.crash,R.air.toFixed(2)); if(!R.crash&&R.land&&/Off-axis/.test(R.trick)){best=[h,R];break;}}
  say(!!best,best?`carved takeoff: hold ${best[0].toFixed(2)} s lands "${best[1].trick}", axis tipped up to ${best[1].tilt.toFixed(0)}° (off-axis share ${best[1].offK.toFixed(2)})`:'carved takeoff: no off-axis spin landed');}
 console.log(ok?'PASS hold to rotate':'FAIL hold to rotate'); return ok;};
