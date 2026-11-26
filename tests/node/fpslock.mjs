// fpslock: the same run, ridden with the same inputs, must come out the same at any frame rate. Runs the frame loop the game runs
// (physics steps, then the drawn body) at 30, 60, 90, 144 and 240 fps from one start with one scripted input track (turns, a pop, a
// tuck), and compares where you end up, your speed and the jump. Pass: every frame rate within FPSTOL m (default 0.08, about one physics step of travel: the drawn position is a blend between steps) of the 240 fps run
// after 10 s and the same crash/no-crash. MAP=test node tests/node/run.mjs tests/node/fpslock.mjs  (env RATES=30,60 SECS=10 TRACE=1)
export default async G=>{const S=G.S,I=G.input; G.start('park'); globalThis.__hold=true; let crashes=0; G.BUS.on('crash',()=>crashes++);
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
  const p0=S.pos.clone(), psi0=S.psi, secs=+(process.env.SECS||10), tol=+(process.env.FPSTOL||0.08);
  const rates=(process.env.RATES||'240,144,90,60,30').split(',').map(Number);
  // input track: carve turns, a crouch from 3.5 s and pop at 4 s, a tuck, then shorter turns. Every input changes only on a half second, which
  // every tested frame rate lands on exactly, so each rate feeds the physics the very same input on every step: any difference is the physics
  const LEAN=[0.3,0.8,0.8,-0.6,-0.8,0.5,0.9,0,0,0,0,-0.7,0.7,-0.7,0.7,-0.7,0.7,0,-0.5,0.5];
  const track=t=>{const k=Math.floor(t*2+1e-6); return {lean:LEAN[k]??0, fore:k>=12&&k<14?0.6:0, crouch:k>=7&&k<8, grab:false};};
  const run=fps=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; S.pos.copy(p0); S.psi=psi0; S.vel.set(Math.sin(psi0)*6,0,Math.cos(psi0)*6);
    S.ground=true; S.crashed=0; S.spin=S.flip=S.spinV=S.flipV=S.yawRate=0; crashes=0; let t=0, air=0, maxAir=0, top=0, fi=0; const dt=1/fps, dd=[], lp=S.pos.clone();
    while(t<secs-1e-9){const k=track(t); Object.assign(I,k); I.analog=true; G.loopStep(dt); t=++fi/fps; if(t>1&&t<3.5)dd.push(S.pos.distanceTo(lp)/dt); lp.copy(S.pos); if(!S.ground){air+=dt; maxAir=Math.max(maxAir,air);} else air=0; top=Math.max(top,S.vel.length());}
    const m=dd.reduce((a,b)=>a+b,0)/Math.max(1,dd.length), jud=Math.max(...dd.map(v=>Math.abs(v-m)))/Math.max(1e-6,m); return {fps,jud,x:S.pos.x,y:S.pos.y,z:S.pos.z,v:S.vel.length(),maxAir,top,crashes};};
  const R=rates.map(run), ref=R[0]; let ok=true;
  for(const r of R){const d=Math.hypot(r.x-ref.x,r.z-ref.z), good=d<=tol&&r.crashes===ref.crashes&&Math.abs(r.maxAir-ref.maxAir)<0.08; if(!good)ok=false;
    console.log(`${String(r.fps).padStart(4)} fps  off by ${d.toFixed(3)} m  speed ${r.v.toFixed(2)} (top ${r.top.toFixed(1)})  air ${r.maxAir.toFixed(2)} s  crashes ${r.crashes}  ${good?'ok':'DIFFERENT'}`);}
  // drawn motion: frame to frame the rider should move a steady distance, not 1-then-2 physics steps (judder) on a screen faster or slower than the physics
  const j=R.find(r=>r.fps===144)||R[0]; const jok=j.jud<0.12; if(!jok)ok=false; console.log(`${jok?'PASS':'FAIL'} drawn motion at ${j.fps} fps is steady: speed from frame to frame within ${(j.jud*100).toFixed(1)}% of its mean`);
  console.log(ok?'PASS same run at every frame rate':'FAIL the run depends on the frame rate'); return ok;};
