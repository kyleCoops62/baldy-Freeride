// ---------- RINK SKATERS (valley life, v81): other people skating laps on the Sun Valley rink (25b), stopping at the boards for a breather ----------
// Full riders (same body and outfit as you, skis and poles off, blades on), only built and posed while you're near the village rink.
const RSK_DEF={count:6,near:230,speedMin:2.4,speedMax:4.8,restEvery:45,restMin:6,restMax:14,lean:1};
const RSKF=sysStore('baldy.rinkskaters',RSK_DEF);
const RSK={list:[],built:false,on:false};
const RSK_COLS=[[0xc23b2a,0x24282e],[0x2c6fb7,0x2f3338],[0xe7c34a,0x3b3f46],[0x3f8f6b,0x1f2226],[0xf1efe9,0x5a4632],[0x8a4fb0,0x262a30],[0xe07a2f,0x30353c],[0x1d1f22,0x6b7480]];
// a point on the rounded-rectangle lap k metres in from the boards, at fraction f of the way round: [u,v, tangent u,v] in rink space
function rskLap(k,f){ const A=RINK.a-k, B=RINK.b-k, r=Math.max(0.8,RINK.r-k), lx=2*(A-r), lz=2*(B-r), q=Math.PI*r/2, P=2*lx+2*lz+4*q; let d=((f%1)+1)%1*P;
  const segs=[[lz,(t)=>[A,-(B-r)+t,0,1]],[q,(t)=>{const a=t/r; return [A-r+r*Math.cos(a),B-r+r*Math.sin(a),-Math.sin(a),Math.cos(a)];}],
    [lx,(t)=>[A-r-t,B,-1,0]],[q,(t)=>{const a=Math.PI/2+t/r; return [-(A-r)+r*Math.cos(a),B-r+r*Math.sin(a),-Math.sin(a),Math.cos(a)];}],
    [lz,(t)=>[-A,B-r-t,0,-1]],[q,(t)=>{const a=Math.PI+t/r; return [-(A-r)+r*Math.cos(a),-(B-r)+r*Math.sin(a),-Math.sin(a),Math.cos(a)];}],
    [lx,(t)=>[-(A-r)+t,-B,1,0]],[q,(t)=>{const a=1.5*Math.PI+t/r; return [A-r+r*Math.cos(a),-(B-r)+r*Math.sin(a),-Math.sin(a),Math.cos(a)];}]];
  for(const [L,fn] of segs){if(d<=L)return fn(d); d-=L;} return segs[0][1](0);}
function rskLapLen(k){const A=RINK.a-k, B=RINK.b-k, r=Math.max(0.8,RINK.r-k); return 4*(A-r)+4*(B-r)+2*Math.PI*r;}
function rskToWorld(u,v,out){const c=Math.cos(RINK.ang), s=Math.sin(RINK.ang); out[0]=RINK.cx+u*c+v*s; out[1]=RINK.cz-u*s+v*c; return out;}
function rskBuild(){ if(RSK.built||!RINK.ok)return; RSK.built=true; const R0=rng(7319);
  for(let i=0;i<RSKF.count;i++){const R=buildRider(); R.root.visible=false; R.root.traverse(o=>{if(o.isMesh)o.castShadow=true;}); scene.add(R.root);
    for(const k of R.skis||[])k.visible=false; for(const b of R.bind||[])b.visible=false; for(const a of R.arms||[])if(a.pole)a.pole.visible=false;
    R.npcCol=RSK_COLS[i%RSK_COLS.length];
    const bm=new THREE.MeshStandardMaterial({color:0xc9ced3,metalness:1,roughness:0.25}), hm=new THREE.MeshStandardMaterial({color:0x1d1f22,roughness:0.5}), blades=[];
    for(const L of R.legs){const g=new THREE.Group(), bl=new THREE.Mesh(new THREE.BoxGeometry(0.006,0.035,0.33),bm); bl.position.y=-0.03; const hl=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.05,0.26),hm); hl.position.y=0.005; g.add(bl,hl); g.visible=false; scene.add(g); blades.push({g,L});}
    const k=2.5+R0()*5;
    RSK.list.push({R,blades,st:{t:R0()*6,amp:0},B:{ang:1,ar:0,pole:-1,sw:0,tp:-1,tpS:1,tw:0,wob:0},k,kT:k,f:R0(),v:0,vT:RSKF.speedMin+R0()*(RSKF.speedMax-RSKF.speedMin),
      restIn:RSKF.restEvery*(0.3+R0()),rest:0,yaw:0,roll:0,R0,ph:R0()*6.28});}}
const _rskP=[0,0], _rskQ=new THREE.Quaternion(), _rskQ2=new THREE.Quaternion();
function rskUpdate(dt){ if(!RINK.ok||TESTMAP)return; const near=Math.hypot(camera.position.x-RINK.cx,camera.position.z-RINK.cz)<RSKF.near;
  if(near&&!RSK.built)rskBuild(); if(!RSK.built)return;
  if(!near){ if(RSK.on){RSK.on=false; for(const s of RSK.list){s.R.root.visible=false; for(const b of s.blades)b.g.visible=false;}} return;}
  RSK.on=true; const t=performance.now()/1000, h=Math.min(dt,1/20); if(!(h>0))return; /* paused: dt is 0 (w below divides by it) */
  for(const s of RSK.list){ const R=s.R;
    if(MIX&&!R.mix){attachMix(R); npcColor(R); R.mix.root.traverse(o=>{if(/^BF(Pack|Helmet|Goggles|Lens)/.test(o.name))o.visible=false; if(o.name==='Hair')o.visible=true;});} /* no pack or helmet on the ice */
    // laps, and now and then a breather at the boards
    s.restIn-=h; if(s.rest>0){s.rest-=h; s.kT=0.7; if(s.rest<=0){s.kT=2.5+s.R0()*5; s.vT=RSKF.speedMin+s.R0()*(RSKF.speedMax-RSKF.speedMin); s.restIn=RSKF.restEvery*(0.5+s.R0());}}
    else if(s.restIn<=0){s.rest=RSKF.restMin+s.R0()*(RSKF.restMax-RSKF.restMin);}
    const resting=s.rest>0, atBoards=resting&&s.k<1.0; s.k+=(s.kT-s.k)*Math.min(1,h*(resting?0.9:0.35));
    // keep clear of each other: the one behind moves to another lane and eases off
    {const p=rskLap(s.k,s.f); rskToWorld(p[0],p[1],_rskP); const x=_rskP[0], z=_rskP[1]; for(const o of RSK.list){if(o===s||!o.wp)continue; const d=Math.hypot(o.wp[0]-x,o.wp[1]-z); if(d<1.8&&((o.f-s.f+1.5)%1-0.5)>0){s.kT=Math.min(8,Math.max(1.5,s.kT+(s.k<o.k?-1:1)*h*3)); s.v*=1-h*0.8;}} s.wp=[x,z];}
    // keep clear of you
    if(SKATE.on){const p=rskLap(s.k,s.f); rskToWorld(p[0],p[1],_rskP); const d=Math.hypot(_rskP[0]-S.pos.x,_rskP[1]-S.pos.z); if(d<2.2)s.k+=(s.k<4?1:-1)*h*2.5;}
    const vGoal=atBoards?0:resting?1.4:s.vT; s.v+=(vGoal-s.v)*Math.min(1,h*(vGoal<s.v?1.2:0.7));
    s.f+=s.v*h/rskLapLen(s.k);
    const p=rskLap(s.k,s.f); rskToWorld(p[0],p[1],_rskP); const c=Math.cos(RINK.ang), sn=Math.sin(RINK.ang), tx=p[2]*c+p[3]*sn, tz=-p[2]*sn+p[3]*c;
    let yawT=Math.atan2(tx,tz); if(atBoards)yawT+=-Math.PI/2; /* turn to lean on the boards */
    const dy=Math.atan2(Math.sin(yawT-s.yaw),Math.cos(yawT-s.yaw)), w=dy*Math.min(1,h*4)/h; s.yaw+=dy*Math.min(1,h*4);
    s.roll+=((THREE.MathUtils.clamp(-s.v*w*0.1,-0.35,0.35))*RSKF.lean-s.roll)*Math.min(1,h*5);
    R.root.position.set(_rskP[0],RINK.ice,_rskP[1]); R.root.quaternion.setFromAxisAngle(Y,s.yaw).multiply(_rskQ.setFromAxisAngle(Zv,s.roll)); R.root.visible=true;
    const push=!resting||(!atBoards&&s.v<1.2), cr=skateLegs(R,s.st,s.v,push&&s.v<s.vT+0.3,0,h);
    s.B.t=t; poseRider(R,atBoards?0.06:cr,atBoards?0.25:0.55+0.25*Math.min(1,s.v/5),0,t,null,s.B); driveMix(R);
    for(const b of s.blades){b.L.foot.updateWorldMatrix(true,false); b.g.position.setFromMatrixPosition(b.L.foot.matrixWorld); b.g.quaternion.setFromRotationMatrix(b.L.foot.matrixWorld); b.g.position.y=Math.max(b.g.position.y-0.02,RINK.ice+0.03); b.g.visible=true;}}}
system('rinkskaters',{step:12,name:'Rink skaters',status:'live: people skating laps on the Sun Valley rink',live:true,update:(dt)=>rskUpdate(dt),
  settings:[['count','How many skaters (reload)',0,8,1],['near','Shown within this far of the rink (m)',80,500,10],['speedMin','Slowest skater (m/s)',1,6,0.1],['speedMax','Fastest skater (m/s)',2,9,0.1],
    ['restEvery','Seconds between breathers at the boards',10,180,5],['restMin','Shortest breather (s)',2,30,1],['restMax','Longest breather (s)',3,60,1],['lean','Lean into the turns',0,2,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Ice skating: other skaters',lab,mn,mx,st,get:()=>RSKF[k],set:v=>{RSKF[k]=v;RSKF.save();},def:RSK_DEF[k]}))});
window.__rsk=RSK;
