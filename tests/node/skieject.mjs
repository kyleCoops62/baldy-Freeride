// v72 skis come off in a hard wipeout (61b_ski_eject). MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/skieject.mjs
// A hard tumbling crash at 16-18 m/s (several tries: release is random) loses at least one ski; ejected skis never sink under the snow,
// slide downhill and stop, and are back on your feet (drawn) once you're up. A slow sit-down crash keeps them on.
export default async G=>{const S=G.S,CB=G.CB,EV=globalThis.__EV,THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
 const SKE=EV('SKE'), prim=v=>v==null||typeof v!=='object', S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k]; const p0=S.pos.clone();
 const n0=G.normalAt(p0.x,p0.z,new THREE.Vector3()), fl=Math.atan2(n0.x,n0.z);
 const run=(sp,why,spin)=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; CB.on=false; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false; EV('ejectReturn()');
   S.pos.set(p0.x,G.H(p0.x,p0.z),p0.z); S.psi=fl; S.safe.pos.copy(S.pos); S.vel.set(Math.sin(fl)*sp,0,Math.cos(fl)*sp); S.ground=true; S.crashed=0; S.airT=0;
   if(spin){S.ground=false; S.airT=0.5; S.spinV=spin; S.pos.y+=1.2; S.vel.y=-4;} G.crash(why);
   let maxN=0, under=0, moved=0, t=0, back=null; const st=[]; const sys=EV("SYS.get('skieject')"); while(t<12){G.loopStep(1/60); sys.update(1/60); t+=1/60; if(process.env.TRACE&&t<1)console.log('  t',t.toFixed(2),'v',CB.v.length().toFixed(1),'w',CB.w.length().toFixed(1),'on',CB.on,'ct',(CB.t||0).toFixed(2)); maxN=Math.max(maxN,SKE.n);
     for(const s of SKE.skis)if(s){const p=s.m.position; under=Math.max(under,G.H(p.x,p.z)-p.y); if(!st.length)st.push(p.clone()); moved=Math.max(moved,p.distanceTo(st[0]));}
     if(!S.crashed&&!CB.on){back={n:SKE.n,vis:EV('rider.skis').every(m=>m.visible)}; break;}}
   return {maxN,under,moved,back};};
 let best=null; for(let i=0;i<6&&!(best&&best.maxN>0);i++){const r=run(18,'Landed too hard',7); if(!best||r.maxN>best.maxN)best=r;}
 say(best.maxN>=1,`hard spinning crash at 18 m/s: ${best.maxN} ski(s) came off`);
 say(best.under<0.05,`ejected skis stay on the snow (deepest ${(best.under*100).toFixed(1)} cm under)`);
 say(best.moved>1,`they slide off on their own (${best.moved.toFixed(1)} m)`);
 say(best.back&&best.back.n===0&&best.back.vis,`back on your feet with both skis on when you get up`);
 let any=0; for(let i=0;i<4;i++){const r=run(4,'Sat down',0); any+=r.maxN;} say(any===0,`slow sit-down crashes keep the skis on (${any} released in 4)`);
 EV('ejectReturn()'); console.log(ok?'PASS ski eject':'FAIL ski eject'); return ok;};
