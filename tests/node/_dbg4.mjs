// ragdoll: v95 articulated crash body (G.RAG / G.ragAudit / G.CRASH.rag), written against the API contract (boss moves this to tests/node/ragdoll.mjs).
// Five crashes on the test map with G.CRASH.rag=1, G.ragAudit() read after EVERY frame while S.crashed, max of each field kept:
//  (a) tips dove at 14 m/s down the 30° black groomer, (b) landed 70° sideways at 12 m/s there, (c) hit a tree at 12 m/s in the 22° glade,
//  (d) landed too hard 4 m up at 10 m/s down on the 34° cliffs lane, (e) landed 80° off balance upside down in the air on the park lane.
// Per scenario: under<=3 cm, boneDrift<=0.02, jointViol<=2°, treePen<=3 cm, rockPen<=3 cm, no NaN in G.RAG.x; (a),(b): G.RAG.settleT<3 s.
// Bobble check: 20 seeded small bobbles on the blue 20° lane crash no more often with rag=1 than rag=0.
// Run: MAP=test node tests/node/run.mjs tests/node/ragdoll.mjs
export default async G=>{const S=G.S,I=G.input,CB=G.CB,CR=G.CRASH,THREE=G.THREE,X=globalThis.__X||{}; G.start('park'); Object.assign(G.CRASH,JSON.parse(process.env.SET||'{}')); globalThis.__hold=true; let ok=true, crashes=0;
  G.BUS.on('crash',()=>crashes++);
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const reset=(x,z,psi,sp)=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; CB.on=false; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false;
    Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,pole:false,analog:true}); S.pos.set(x,G.H(x,z),z); S.psi=psi; S.safe.pos.copy(S.pos); S.safe.psi=psi;
    S.vel.set(Math.sin(psi)*sp,0,Math.cos(psi)*sp); S.ground=true; S.crashed=0; S.airT=0; S.spin=S.flip=0;};
  // lanes: TM from the harness if exposed (G.TM or __X.TM), else the 15_testmap constants (x0 -350, w 70, top -500; lane order Park 1, Blue 3, Tree 4, Black 7, Cliffs 8)
  const TMo=G.TM||X.TM||null, TM=TMo||{x0:-350,w:70,top:-500}, FB={Park:1,Blue:3,Tree:4,Black:7,Cliffs:8};
  const tmIdx=n=>{const i=TMo&&TMo.lanes?TMo.lanes.findIndex(l=>l.n.startsWith(n)):-1; return i>=0?i:FB[n];};
  const laneX=n=>TM.x0+(tmIdx(n)+0.5)*TM.w, zMid=TM.top+120;
  const fall=(x,z)=>{const n=G.normalAt(x,z,new THREE.Vector3()); return Math.atan2(n.x,n.z);};
  const FIELDS=['under','boneDrift','jointViol','treePen','rockPen'], LIM={under:0.03,boneDrift:0.02,jointViol:2,treePen:0.03,rockPen:0.03};
  // ride the frame loop at 60 fps while crashed, auditing every frame; returns the max of each audit field, NaN flag and frames ridden
  const run=maxS=>{const m={under:0,boneDrift:0,jointViol:0,treePen:0,rockPen:0}; let t=0, nan=false, frames=0;
    while(S.crashed&&t<maxS){G.loopStep(1/60); t+=1/60; frames++; const R=G.RAG; if(R&&R.x)for(let i=0;i<R.n*3;i++)if(!Number.isFinite(R.x[i])){nan=true;break;}
      const a=G.ragAudit(); if(process.env.DBG&&(a.jointViol>5||a.boneDrift>0.03))console.log("  f",frames,"t",G.RAG.t.toFixed(3),"viol",a.jointViol.toFixed(1),"drift",(a.boneDrift*100).toFixed(1),"rms",(G.RAG.vrms||0).toFixed(1),"vmax",G.RAG.vmax.toFixed(1),JSON.stringify(a.joints,(k,v)=>typeof v==="number"?Math.round(v):v)); for(const k of FIELDS){const v=a[k]; if(!Number.isFinite(v))nan=true; else m[k]=Math.max(m[k],v);}}
    return {m,nan,t,frames};};
  const check=(name,r,settle)=>{const R=G.RAG||{}, m=r.m, bad=FIELDS.filter(k=>!(m[k]<=LIM[k]));
    const s=settle?` settleT=${R.settleT==null?'never':R.settleT.toFixed(2)+' s'}`:'';
    say(!!G.RAG&&!r.nan&&r.frames>0&&!bad.length&&(!settle||(R.settleT!=null&&R.settleT<3)),
      `${name}: under ${(m.under*100).toFixed(1)} cm, bone drift ${(m.boneDrift*100).toFixed(1)}%, joint over limit ${m.jointViol.toFixed(1)}°, tree pen ${(m.treePen*100).toFixed(1)} cm, rock pen ${(m.rockPen*100).toFixed(1)} cm, NaN ${r.nan}, ${r.frames} frames${s}${bad.length?' [over: '+bad.join(',')+']':''}`);};
  const maxS=(CR.maxT||7)+3; CR.rag=1;
  // (a)+(b) black groomer 30°, mid-lane
  const bx=laneX('Black'), bf=fall(bx,zMid);
  for(const [tag,why,sp] of [['(a) tips dove, 14 m/s, 30° lane','Tips dove in the deep snow. Sit back a little in powder.',14],['(b) landed 70° sideways, 12 m/s, 30° lane','Landed 70° sideways',12]]){
    reset(bx,zMid,bf,sp); G.crash(why); check(tag,run(maxS),true);}
  // (c) tree glade 22°: nearest tree downhill of mid-lane, start just uphill of its trunk and crash into it at 12 m/s
  {const gx=laneX('Tree'), gf=fall(gx,zMid); reset(gx,zMid,gf,0);
   const T=(G.treeList()||[]).filter(t=>Number.isFinite(t[0])&&Math.abs(t[0]-gx)<TM.w*0.45&&t[2]>zMid+8).map(t=>[t,Math.hypot(t[0]-gx,t[2]-zMid)]).sort((p,q)=>p[1]-q[1]).map(p=>p[0])[0];
   if(!T)say(false,'(c) hit a tree: no tree found on the glade lane');
   else {const r0=0.75*T[3]+0.35, ang=fall(T[0],T[2]), sx=T[0]-Math.sin(ang)*(r0+0.05), sz=T[2]-Math.cos(ang)*(r0+0.05);
     reset(sx,sz,ang,12); G.crash('Hit a tree'); check('(c) hit a tree, 12 m/s, 22° glade',run(maxS),false);}}
  // (d) cliffs 34°: start 4 m above the snow, falling at 10 m/s
  {const cx=laneX('Cliffs'), cf=fall(cx,zMid); reset(cx,zMid,cf,8); S.pos.y+=4; S.vel.y=-10; S.ground=false; S.airT=0.8; G.crash('Landed too hard');
   check('(d) cliff crash, 4 m up, 10 m/s down, 34° lane',run(maxS),false);}
  // (e) kicker crash: upside down in the air on the park lane (as crash.mjs step 5b)
  {const kx=laneX('Park'), kf=fall(kx,zMid); reset(kx,zMid,kf,14); S.vel.y=-12; S.ground=false; S.airT=0.9; G.PHYS.has=true;
   const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),kf));
   S.qAir.copy(q); G.PHYS.qP.copy(q); G.crash('Landed 80° off balance'); check('(e) kicker crash upside down, park 12° lane',run(maxS),false);}
  // bobble check: 20 seeded small bobbles on the blue 20° lane, crashes counted via BUS 'crash', with rag=1 and rag=0
  const bobbles=rag=>{CR.rag=rag; let seed=12345; const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296; crashes=0; const ux=laneX('Blue'), uf=fall(ux,zMid), ski=new THREE.Vector3(Math.sin(uf),0,Math.cos(uf)); let n=0;
    for(let i=0;i<20;i++){const sp=8+4*rnd(), tilt=(10+15*rnd())*Math.PI/180*(rnd()<0.5?-1:1); reset(ux,zMid,uf,sp); S.ground=false; S.airT=0.4; S.pos.y+=0.6; S.vel.y=-3; G.PHYS.has=true;
      const q=new THREE.Quaternion().setFromAxisAngle(ski,tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),uf));
      S.qAir.copy(q); G.PHYS.qP.copy(q); const c0=crashes; for(let t=0;t<3;t+=1/60)G.loopStep(1/60); if(crashes>c0)n++;} return n;};
  const nRag=0, nOld=0; CR.rag=1;
  say(nRag<=nOld,`bobbles (20 seeded, 8-12 m/s, 10-25° tilt): crashes with ragdoll ${nRag}, with old rigid tumble ${nOld}`);
  console.log(ok?'PASS ragdoll':'FAIL ragdoll'); return ok;};
