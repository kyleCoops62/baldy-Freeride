// life: v38 life on the hill (58b_wildlife, 58_npc). Ravens circle above the ridges and never dip near the snow; small birds burst out of trees
// you ski past, fly away from you and climb, then are gone; mule deer graze, look up at you when you come close, bound away (stotting)
// when you get closer and stand on the snow; people in town walk the road shoulders, follow the street, turn round at its end and swing
// their legs; skiers stop for a breather at the side of the run, others pull up beside them, they push off again, and they hop rollers.
// Also the cost of it all each frame. MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/life.mjs
export default async G=>{const EV=globalThis.__EV, S=G.S, THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const W=EV('WILD'), WF=EV('WILDF'), H=EV('H'), ground=EV('wildGround'), step=EV('(dt,p)=>wildUpdate(dt,p!==false)'), cam=EV('camera');
  const at=(x,z)=>{S.pos.set(x,H(x,z),z); cam.position.set(x,H(x,z)+3,z);}; const fin=v=>Number.isFinite(v.x+v.y+v.z);
  const p0=S.pos.clone(); at(p0.x,p0.z); for(let i=0;i<3;i++)step(1/30);
  // 1. ravens: 60 s of circling
  {const rv=W.birds.filter(b=>b.kind==='raven'); let low=1e9, bad=false, flapT=0, bank=0;
    for(let i=0;i<1800;i++){step(1/30); for(const b of rv){if(!fin(b.p))bad=true; low=Math.min(low,b.p.y-H(b.p.x,b.p.z)); if(b.flap)flapT+=1/30/rv.length; bank=Math.max(bank,Math.abs(b.bank));}}
    say(rv.length===WF.ravens&&!bad&&low>20&&W.mesh.bird.count>=rv.length,`${rv.length} ravens circle for 60 s: lowest ${low.toFixed(0)} m above the snow, drawn ${W.mesh.bird.count}`);
    say(flapT>3&&flapT<40&&bank>0.1,`ravens soar and flap now and then (each flaps ${flapT.toFixed(1)} s a minute) and bank into their circles (${(bank*57.3).toFixed(0)}°)`);}
  // 2. small birds flush from trees as you ski past them
  {const T=EV('trees'); W.flushed.clear(); W.birds=W.birds.filter(b=>b.kind==='raven'); const t0=T.find(t=>T.filter(u=>Math.hypot(u[0]-t[0],u[2]-t[2])<40).length>12)||T[0];
    let x=t0[0]-120, z=t0[2]; const v=12; let spawned=0, away=0, climbed=0, gone=true; const seen=new Set();
    for(let i=0;i<30*24;i++){x+=v/30; S.pos.set(x,H(x,z),z); S.vel.set(v,0,0); S.ground=true; S.crashed=0; cam.position.set(x,S.pos.y+3,z); step(1/30);
      for(const b of W.birds)if(b.kind==='song'&&!seen.has(b)){seen.add(b); b.from=S.pos.clone(); b.y0=b.p.y; b.x0=b.p.clone(); spawned++;}}
    for(const b of seen){const d=new THREE.Vector3().subVectors(b.p,b.x0), o=new THREE.Vector3().subVectors(b.x0,b.from); if(d.x*o.x+d.z*o.z>0)away++; if(b.p.y>b.y0)climbed++; if(W.birds.includes(b))gone=false;}
    for(let i=0;i<30*6;i++)step(1/30); gone=[...seen].every(b=>!W.birds.includes(b));
    say(spawned>=3&&away>=spawned*0.8&&climbed>=spawned*0.8,`skiing 288 m past trees at ${v} m/s flushed ${spawned} birds: ${away} flew away from you, ${climbed} climbed`);
    say(gone&&W.birds.filter(b=>b.kind==='song').length===0,`flushed birds are gone a few seconds later`);
    WF.flush=0; S.vel.set(0,0,0);}
  // 3. deer: graze, look up at you, bound away, stand on the snow
  {at(p0.x,p0.z); W.herds.length=0; W.reT=0; step(1/30); say(W.herds.length===WF.deer&&W.deer.length>=WF.deer*2,`${W.herds.length} deer herds (${W.deer.length} deer) placed near you`);
    const hd=W.herds[0], d=hd.deer[0]; let bad=false, foot=0;
    const near=(r)=>{const a=Math.atan2(d.x-hd.x||1,d.z-hd.z||1)+0.3; at(d.x-Math.sin(a)*r,d.z-Math.cos(a)*r);};
    near(200); for(let i=0;i<90;i++){step(1/30); if(!d.hop)foot=Math.max(foot,Math.abs(d.y-(ground(d.x,d.z)-0.12)));} const st0=d.st, nk0=d.neck;
    near(65); for(let i=0;i<60;i++)step(1/30); const st1=d.st, nk1=d.neck;
    say(st0==='graze'&&nk0>0.8&&st1==='alert'&&nk1<0.2,`a deer grazes with its head down (${nk0.toFixed(2)}) at 200 m and looks up at you (${nk1.toFixed(2)}) at 65 m`);
    near(32); const d0=Math.hypot(d.x-S.pos.x,d.z-S.pos.z); let hop=0, flee=0; for(let i=0;i<120;i++){step(1/30); if(d.st==='flee')flee++; hop=Math.max(hop,d.hop); if(!(Number.isFinite(d.x+d.y+d.z)))bad=true;}
    const d1=Math.hypot(d.x-S.pos.x,d.z-S.pos.z), all=hd.deer.every(o=>o.st==='flee'||Math.hypot(o.x-S.pos.x,o.z-S.pos.z)>60);
    say(!bad&&flee>60&&d1>d0+15&&hop>0.4&&all,`at 32 m the herd bounds off: ${d0.toFixed(0)} m to ${d1.toFixed(0)} m in 4 s, bounds ${hop.toFixed(2)} m high, the whole herd goes`);
    say(foot<0.05,`a standing deer's hooves sit on the drawn snow (${(foot*100).toFixed(1)} cm off its 12 cm sink)`);}
  // 4. people walking in town (the test map has no roads: a street is laid down the middle of it)
  {const RD=EV('RD'), TOWNS=EV('TOWNS'), TC=EV('TCORE'), segs=[]; const c=[p0.x,p0.z]; for(let k=0;k<12;k++){const ax=c[0]-150+k*25, bx=ax+25; segs.push({ax,az:c[1],bx,bz:c[1],ha:0,hb:0,hw:4});}
    const keep=RD.segs.slice(); RD.segs.length=0; RD.segs.push(...segs); TOWNS.ketchum.c=c; TC.ketchum=200; const wc=WF.walkers; WF.walkers=20; at(c[0],c[1]+30); W.reT=0; step(1/30);
    const ws=W.walk.slice(); let off=0, bad=false, turned=0, moved=0, swing=0, walked=0; const x0=ws.map(w=>w.x), d0=ws.map(w=>w.dir);
    for(let i=0;i<30*90;i++){step(1/30); for(const w of ws){if(!Number.isFinite(w.x+w.y+w.z))bad=true; off=Math.max(off,Math.abs(Math.abs(w.z-c[1])-3.2)); if(w.x<c[0]-151||w.x>c[0]+151)bad=true;}}
    ws.forEach((w,i)=>{if(w.dir!==d0[i])turned++; if(Math.abs(w.x-x0[i])>5)moved++;}); swing=W.mesh.legL.count;
    say(ws.length===20&&!bad&&off<0.05&&moved>=15&&turned>=5&&swing===20,`20 people walk the street for 90 s: they keep to the shoulder (within ${(off*100).toFixed(1)} cm), stay on the street, ${moved} moved, ${turned} turned round at the end, ${swing} drawn`);
    RD.segs.length=0; RD.segs.push(...keep); delete TOWNS.ketchum.c; delete TC.ketchum; WF.walkers=wc; W.reT=0; at(p0.x,p0.z); step(1/30);}
  // 5. skiers: a run straight down the fall line from the park start; stops, groups, pushing off, hops
  {const NPC=EV('NPC'), NPCF=EV('NPCF'), nU=EV('npcUpdate'), nA=EV('npcAt'); const pts=[], n=new THREE.Vector3(); let x=p0.x, z=p0.z;
    for(let k=0;k<80;k++){pts.push([x,z]); G.normalAt(x,z,n); const l=Math.hypot(n.x,n.z)||1; x+=n.x/l*10; z+=n.z/l*10;}
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    NPC.paths.length=0; NPC.paths.push({n:'Test run',pts,cum,len:cum[cum.length-1],hard:false}); NPCF.count=40; NPCF.near=0; NPC.list.length=0; EV('npcInit()');
    const L=NPC.list; L.forEach(q=>{q.lq=null;}); EV('(()=>{globalThis.liftNpcEnd0=liftNpcEnd; liftNpcEnd=()=>false;})()');
    let stops=0, joins=0, hops=0, bad=false, side=0, push=0; const was=new Map(), out=[0,0,0,0];
    for(let i=0;i<30*240;i++){nU(1/30,true); for(const q of L){if(!Number.isFinite(q.m.position.x+q.m.position.y+q.m.position.z))bad=true; const r=q.rest>0;
        if(r&&!was.get(q)){stops++; if(q.join&&q.join.n>1)joins++;} if(!r&&was.get(q))push++; was.set(q,r); if(q.hu>=0&&q.hu<0.05)hops++;
        if(q.rk>=1){nA(q.P,q.s,out); side=Math.max(side,Math.abs((q.m.position.x-out[0])*out[3]-(q.m.position.z-out[1])*out[2]));}}}
    EV('liftNpcEnd=globalThis.liftNpcEnd0');
    say(!bad&&stops>=20&&joins>=5&&push>=15,`40 skiers on a ${Math.round(cum[cum.length-1])} m run for 4 minutes: ${stops} stops for a breather, ${joins} pulled up beside someone, ${push} pushed off again`);
    say(side>6,`stopped skiers stand at the side of the run, up to ${side.toFixed(1)} m off its line`);
    say(hops>=10,`${hops} hops over rollers`);}
  // 6. cost
  {WF.flush=1; const t0=performance.now(); for(let i=0;i<300;i++)step(1/60); const ms=(performance.now()-t0)/300; say(ms<0.6,`wildlife and townspeople cost ${ms.toFixed(3)} ms a frame`);}
  console.log(ok?'PASS life on the hill':'FAIL life on the hill'); return ok;};
