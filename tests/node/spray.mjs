// spray: the v33 snow spray (42_spray). Rides the park and checks the snow behaves: carving throws snow off the skis (from within reach of the
// boots) out of the turn, a skid throws more and the way the skis slide, deep powder makes clouds that hang for seconds, a landing and a crash
// burst, nothing ever goes below the snow it settles on or turns NaN, the amount per second is the same at 30 and 144 fps, and a full
// buffer costs little time. MAP=test node tests/node/run.mjs tests/node/spray.mjs
export default async G=>{ /* seeded: cloud lifetimes are random, and unseeded the 2.5 s hang count ran 2-9 between runs (CI red on 3) */
  {let a=0x9e3779b9; Math.random=()=>{a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296;};}
  const S=G.S,I=G.input,SPR=G.SPR,THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k]; const p0=S.pos.clone(), psi0=S.psi;
  const N=G.sprayN();
  const clear=()=>{G.BUS.emit('drop',{x:0,z:0});};
  const reset=sp=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; G.CB.on=false; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false;
    Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,pole:false,analog:true}); S.pos.copy(p0); S.psi=psi0; S.vel.set(Math.sin(psi0)*sp,0,Math.cos(psi0)*sp); S.ground=true; S.crashed=0; clear();};
  const sane=()=>{let bad=0,under=0; for(let i=0;i<N;i++){const [x,y,z,fl,k,L]=G.sprayAt(i); if(!(L>0))continue; if(!Number.isFinite(x+y+z))bad++; if(y<fl-0.01)under++;} return {bad,under};};
  // 1. a carve held for 2 s at 60 fps: snow comes off the skis, near the boots, and mostly out of the turn
  reset(13); let e0=SPR.emitted, near=0, far=0, outS=0, cnt=0;
  for(let f=0;f<120;f++){I.lean=0.8; G.loopStep(1/60); const pi=SPR.emitted; G.spray(1/60);
    const side=Math.sign(-S.lean||1), sx=Math.cos(S.psi)*-1, sz=Math.sin(S.psi); // not used: the outside test below uses the tails
    for(let q=pi;q<SPR.emitted;q++){const i=q%N, [x,y,z]=G.sprayAt(i), d=Math.hypot(x-S.pos.x,z-S.pos.z); if(d<2.5)near++; else far++;}}
  const carveN=SPR.emitted-e0; say(carveN>60&&near>0.95*(near+far),`carving 2 s: ${carveN} bits of snow thrown, ${(100*near/Math.max(1,near+far)).toFixed(0)}% from within 2.5 m of the boots (carving ${!!S.carving})`);
  // direction: a carve throws its snow out of the turn (launch velocity, less the share of your own speed it keeps, points to the outside)
  reset(13); I.lean=0.8; for(let f=0;f<40;f++)G.loopStep(1/60); S.carving=true; S.lean=0.8; S.skid=0.2; S.sink=0; let pi=SPR.emitted; G.spray(1/30);
  {const sv=G.sideV(), side=Math.sign(-S.lean||1); let o=0,m=0; for(let q=pi;q<SPR.emitted;q++){const a=G.sprayAt(q%N); o+=((a[6]-0.45*S.vel.x)*sv.x+(a[8]-0.45*S.vel.z)*sv.z)*side; m++;}
    say(m>0&&o/m>1,`a carve throws ${m} bits a frame, on average ${(o/Math.max(1,m)).toFixed(1)} m/s out of the turn`);}
  // a skid throws its snow the way the skis slide
  reset(10); for(let f=0;f<20;f++)G.loopStep(1/60); S.skid=6; S.carving=false; S.lean=0.3; S.sink=0; {const sv=G.sideV(); S.vel.addScaledVector(sv,4); const vs=Math.sign(S.vel.dot(sv)); pi=SPR.emitted; G.spray(1/30);
    let o=0,m=0; for(let q=pi;q<SPR.emitted;q++){const a=G.sprayAt(q%N); o+=((a[6]-0.25*S.vel.x)*sv.x+(a[8]-0.25*S.vel.z)*sv.z)*vs; m++;}
    say(m>0&&o/m>1,`a skid throws ${m} bits a frame, on average ${(o/Math.max(1,m)).toFixed(1)} m/s the way the skis slide`);}
  // 2. a skid throws far more snow than a carve
  reset(10); for(let f=0;f<20;f++)G.loopStep(1/60); S.skid=6; S.carving=false; S.lean=0.3; S.sink=0; pi=SPR.emitted; for(let f=0;f<30;f++)G.spray(1/60); const skidN=SPR.emitted-pi;
  reset(10); for(let f=0;f<20;f++)G.loopStep(1/60); S.skid=0.3; S.carving=true; S.lean=0.3; S.sink=0; pi=SPR.emitted; for(let f=0;f<30;f++)G.spray(1/60); const lightN=SPR.emitted-pi;
  say(skidN>3*lightN&&skidN>100,`a 0.5 s hockey-stop skid throws ${skidN} bits, an easy carve ${lightN}`);
  // 3. deep powder: clouds, and they hang for seconds
  reset(12); for(let f=0;f<20;f++)G.loopStep(1/60); S.sink=0.3; S.skid=0.5; S.lean=0.3; for(let f=0;f<60;f++)G.spray(1/60); const L1=G.sprayLive();
  S.vel.set(0,0,0); for(let f=0;f<150;f++)G.spray(1/60); const L2=G.sprayLive();
  say(L1.k[2]>8&&L2.k[2]>3,`1 s in deep powder: ${L1.k[2]} clouds, ${L1.k[1]} puffs, ${L1.k[0]} crystals; 2.5 s later ${L2.k[2]} clouds still hang`);
  // 4. a landing burst and a powder landing burst
  reset(10); for(let f=0;f<5;f++)G.loopStep(1/60); S.ground=false; S.puff=1.2; S.sink=0; let b0=SPR.bursts; pi=SPR.emitted; G.spray(1/60); const hardN=SPR.emitted-pi;
  S.puff=2; S.sink=0.3; pi=SPR.emitted; G.spray(1/60); const powN=SPR.emitted-pi, powK=G.sprayLive().k[2];
  say(SPR.bursts-b0===2&&hardN>150&&powN>hardN&&powK>20,`landing burst ${hardN} bits; a powder landing ${powN} bits with ${powK} clouds`);
  // 5. a crash: hits burst and the sliding body ploughs snow
  reset(14); for(let f=0;f<10;f++)G.loopStep(1/60); const c0=SPR.crashN; pi=SPR.emitted; G.crash('Landed 70° sideways'); for(let f=0;f<240&&S.crashed;f++){G.loopStep(1/60); G.spray(1/60);}
  say(SPR.crashN-c0>0&&SPR.emitted-pi>200,`a 14 m/s crash: ${SPR.crashN-c0} bursts, ${SPR.emitted-pi} bits thrown`);
  // 6. same amount per second at any frame rate (a steady skid)
  const rate=fps=>{reset(10); for(let f=0;f<20;f++)G.loopStep(1/60); S.skid=3; S.carving=false; S.lean=0.4; S.sink=0.1; const p=SPR.emitted; for(let f=0;f<fps;f++)G.spray(1/fps); return SPR.emitted-p;};
  const r30=rate(30), r144=rate(144); say(Math.abs(r30-r144)/Math.max(r30,r144)<0.15,`1 s of skidding throws ${r30} bits at 30 fps and ${r144} at 144 fps`);
  // 7. sane: nothing below its snow, no NaN; and a full buffer is cheap to move
  const sn=sane(); say(sn.bad===0&&sn.under===0,`every live bit is above the snow it settles on (${sn.under} under) and finite (${sn.bad} NaN)`);
  reset(12); for(let f=0;f<20;f++)G.loopStep(1/60); S.sink=0.3; S.skid=5; for(let f=0;f<120;f++)G.spray(1/60); const full=G.sprayLive().n;
  const t0=performance.now(); for(let f=0;f<120;f++)G.spray(1/60); const ms=(performance.now()-t0)/120;
  say(ms<2.5,`moving ${full} of ${N} bits costs ${ms.toFixed(2)} ms a frame`);
  console.log(ok?'PASS spray':'FAIL spray'); return ok;};
