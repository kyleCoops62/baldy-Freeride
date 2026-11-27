// v63 sim pace (Kyle "feels a little too fast ... more like a simulator"): numbers with SIM.pace 0 (old) vs the default.
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/simpace.mjs
// edge change: time from a full left carve to S.lean past -0.8 after the input flips; speed: 5 -> 15 m/s straight down a groomed lane;
// body: time for the drawn crouch (B) to reach 90% after crouch is pressed; spin: top spin rate off the L kicker with full input.
export default async G=>{const S=G.S,I=G.input,SIM=globalThis.__EV('SIM'),B=()=>globalThis.__EV('B'); const dt=1/240;
 const prim=v=>v==null||typeof v!=='object'; G.start('round'); globalThis.__hold=true; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
 const reset=()=>{for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.crashed=0; I.lean=0;I.fore=0;I.crouch=false;};
 const lane=()=>{G.start('round'); reset(); const fx=Math.sin(S.psi), fz=Math.cos(S.psi); return [fx,fz];};
 function measure(){ const r={};
  {const [fx,fz]=lane(); S.vel.set(fx*14,0,fz*14); I.lean=1; for(let i=0;i<240*1.5;i++){G.step(dt);G.upd(dt);} I.lean=-1; let t=0; while(S.lean>-0.8&&t<5){G.step(dt);G.upd(dt);t+=dt;} r.edge=+t.toFixed(2);}
  {const [fx,fz]=lane(); S.vel.set(fx*5,0,fz*5); let t=0; while(S.vel.length()<15&&t<30){G.step(dt);G.upd(dt);t+=dt;} r.to15=+t.toFixed(2);}
  {const [fx,fz]=lane(); S.vel.set(fx*10,0,fz*10); for(let i=0;i<60;i++){G.step(dt);G.upd(dt);} I.crouch=true; let t=0, b0=null; const cr=()=>S.crouch; while(cr()<0.9&&t<3){G.step(dt);G.upd(dt);t+=dt;} r.crouch=+t.toFixed(2); I.crouch=false;}
  r.cap=+((globalThis.__EV('rotCap(false)'))*57.3).toFixed(0);
  return r;}
 const old=SIM.pace; SIM.pace=0; const a=measure(); SIM.pace=old; const b=measure();
 console.log('pace 0  ',JSON.stringify(a)); console.log('pace',old,JSON.stringify(b));
 const ok=b.edge>a.edge*1.2&&b.to15>=a.to15&&b.cap<a.cap; console.log(ok?'PASS sim pace slows edges, speed build-up and spins':'FAIL sim pace'); return ok;};
