// crash: the v31 rigid-body wipeout (61_crash_ragdoll). Crashes the rider several ways on the park and checks that the body behaves:
// no NaN, no part of the body more than 30 cm under the snow, it slides on downhill and comes to rest, you get up where you stopped within
// maxT+1 s, a crash in the air keeps its spin, a tree is bounced off and never passed through, a key gets you up early, and the same crash
// comes out the same (within 10 cm) at 30 and 240 fps. MAP=test node tests/node/run.mjs tests/node/crash.mjs  (env TRACE=1)
export default async G=>{const S=G.S,I=G.input,CB=G.CB,CR=G.CRASH,THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true, ups=[], hits=0;
  G.BUS.on('getup',d=>ups.push(d.where)); G.BUS.on('crash-hit',()=>hits++);
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k]; const p0=S.pos.clone(), psi0=S.psi;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const reset=(x,z,psi,sp)=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; CB.on=false; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false;
    Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,pole:false,analog:true}); S.pos.set(x,G.H(x,z),z); S.psi=psi; S.safe.pos.copy(S.pos); S.safe.psi=psi;
    S.vel.set(Math.sin(psi)*sp,0,Math.cos(psi)*sp); S.ground=true; S.crashed=0; S.airT=0; S.spin=S.flip=0; ups=[]; hits=0;};
  // ride the frame loop until you are back up (or give up); returns what happened
  const ride=(fps,maxS,each)=>{const dt=1/fps; let t=0, bad=false, deep=0, up=-1, minD=1e9; while(t<maxS){each&&each(t); G.loopStep(dt); t+=dt;
      if(!Number.isFinite(S.pos.x+S.pos.y+S.pos.z)||!Number.isFinite(CB.p.x+CB.q.w))bad=true; deep=Math.max(deep,CB.maxPen); if(each&&each.track)minD=Math.min(minD,each.track());
      if(!S.crashed){up=t; break;}} return {bad,deep,up,minD,x:S.pos.x,y:S.pos.y,z:S.pos.z};};
  const fall=(x,z)=>{const n=G.normalAt(x,z,new THREE.Vector3()); return Math.atan2(n.x,n.z);};
  const x0=p0.x, z0=p0.z, fl=fall(x0,z0), N=G.normalAt(x0,z0,new THREE.Vector3()); console.log(`start slope ${(Math.acos(N.y)*180/Math.PI).toFixed(0)}°`);
  // 1. tips dive at 14 m/s down the fall line: tumbles forward, slides on, stops, gets up downhill of the crash
  for(const [why,sp] of [['Tips dove in the deep snow. Sit back a little in powder.',14],['Landed 70° sideways',12],['Landed too hard',16],['Landed 80° off balance',10]]){
    reset(x0,z0,fl,sp); const y0=S.pos.y; G.crash(why); const r=ride(60,CR.maxT+1.5); const d=Math.hypot(r.x-x0,r.z-z0);
    say(!r.bad&&r.deep<0.3&&r.up>0&&r.up<=CR.maxT+1&&r.y<y0+0.5&&ups[0]==='here',`${why.split('.')[0]} at ${sp} m/s: slid ${d.toFixed(1)} m, down ${(y0-r.y).toFixed(1)} m, deepest point ${(r.deep*100).toFixed(0)} cm under the snow, ${hits} hits, up after ${r.up.toFixed(2)} s (${ups[0]||'never'})`);}
  // 2. same crash at 30 and 240 fps
  const end=fps=>{reset(x0,z0,fl,14); G.crash('Landed 70° sideways'); const r=ride(fps,CR.maxT+1.5); return r;};
  const a=end(240), b=end(30), dd=Math.hypot(a.x-b.x,a.z-b.z); say(dd<0.1&&Math.abs(a.up-b.up)<0.05,`same crash at 240 and 30 fps ends ${dd.toFixed(3)} m apart (up after ${a.up.toFixed(2)} s vs ${b.up.toFixed(2)} s)`);
  // 3. a crash in the air keeps its spin: spinning at 6 rad/s about the vertical
  reset(x0,z0,fl,10); S.pos.y+=0.5; S.ground=false; S.airT=0.8; G.PHYS.has=true; G.PHYS.qP.setFromAxisAngle(new THREE.Vector3(0,1,0),psi0); const h=1/G.PHYSL.hz;
  S.qAir.setFromAxisAngle(new THREE.Vector3(0,1,0),psi0+6*h); G.crash('Landed 80° off balance'); const wy=CB.w.y; const r3=ride(60,CR.maxT+1.5);
  say(Math.abs(wy)>4&&!r3.bad&&r3.up>0,`air crash spinning 6 rad/s starts the body spinning ${wy.toFixed(1)} rad/s, then rests and gets up after ${r3.up.toFixed(2)} s`);
  // 4. a key gets you up as soon as you have slowed down (with getting up on your own off)
  const au=CR.autoUp; CR.autoUp=0; reset(x0,z0,fl,4); G.crash('Landed too hard'); let pressT=-1; const press=t=>{if(t>1.2&&CB.v.length()<4&&pressT<0){pressT=t; I.crouch=true;}};
  const r4=ride(60,CR.maxT+1.5,press); CR.autoUp=au; say(pressT>0&&r4.up>0&&r4.up-pressT<0.05,`a key gets you up: pressed at ${pressT.toFixed(2)} s, up at ${r4.up.toFixed(2)} s`);
  // 5. a big drop onto flat-ish snow: nothing goes through
  reset(x0,z0,fl,2); G.crash('Landed too hard'); CB.p.y+=6; CB.v.set(0,-12,0); const r5=ride(60,CR.maxT+1.5); say(!r5.bad&&r5.deep<0.3,`dropped at 12 m/s: deepest point ${(r5.deep*100).toFixed(0)} cm under the snow`);
  // 5b. a landing that goes wrong mid-flip: upside down and tilted, landing at 12 m/s down and 14 m/s along. The body starts with its head and hands in
  // the snow; it must never be thrown up (v38b: it was fired out at 70 m/s and flew 150 m)
  for(const [ax,deg] of [[[1,0,0],180],[[1,0,0],120],[[0,0,1],150],[[1,0,1],200]]){reset(x0,z0,fl,14); S.vel.y=-12; S.ground=true; S.airT=0.9; G.PHYS.has=true;
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax).normalize(),deg*Math.PI/180).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),fl));
    S.qAir.copy(q); G.PHYS.qP.copy(q); const y0=S.pos.y; G.crash('Landed 80° off balance'); let vy=-1e9, rise=-1e9; const each=()=>{vy=Math.max(vy,CB.v.y); rise=Math.max(rise,CB.p.y-G.H(CB.p.x,CB.p.z));};
    const r=ride(60,CR.maxT+1.5,each); say(!r.bad&&vy<5&&rise<2&&r.up>0,`landed upside down (${deg}° about ${ax.join(',')}) at 12 m/s down: fastest the body goes up ${vy.toFixed(1)} m/s, highest ${rise.toFixed(2)} m over the snow, up after ${r.up.toFixed(2)} s`);}
  // 6. trees: crash into the nearest tree at 12 m/s; the body must never get closer to its trunk than where it hit, and stays on this side
  const T=(G.treeList()||[]).filter(t=>Number.isFinite(t[0])).map(t=>[t,Math.hypot(t[0]-x0,t[2]-z0)]).sort((p,q)=>p[1]-q[1]).map(p=>p[0])
    .find(t=>{const dx=t[0]-x0, dz=t[2]-z0; return Math.hypot(dx,dz)>8&&Math.abs(G.H(t[0],t[2])-G.H(x0,z0))<40;});
  if(!T)console.log('skip tree test: no tree on this map'); else {const r0=0.75*T[3]+0.35; let tx=T[0], tz=T[2]; const ang=fall(tx,tz), sx=tx-Math.sin(ang)*(r0+0.05), sz=tz-Math.cos(ang)*(r0+0.05);
    reset(sx,sz,ang,12); G.crash('Hit a tree'); const tr=()=>Math.hypot(CB.p.x-tx,CB.p.z-tz); const d0=tr(); const each=()=>{}; each.track=tr; const r6=ride(60,CR.maxT+1.5,each);
    const side=(CB.p.x-tx)*(sx-tx)+(CB.p.z-tz)*(sz-tz)>0; say(!r6.bad&&r6.minD>=d0-0.15&&side,`tree at ${r0.toFixed(1)} m: hit ${d0.toFixed(2)} m from the trunk, closest after ${r6.minD.toFixed(2)} m, stayed on the uphill side ${side}`);}
  console.log(ok?'PASS crashes':'FAIL crashes'); return ok;};
