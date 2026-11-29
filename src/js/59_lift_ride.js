// ---------- RIDEABLE LIFTS: load a chair (or the gondola) at the bottom, ride it up in real time or skip, unload at the top ----------
// L near a lift's loading spot (bottom terminal, up side): you skate to the spot, the next free chair scoops you up and you ride
// it seated (chase cam, or seat view in helmet / first person; A/D look around). T skips to the top. At the top you stand up and
// ski off, angled away from the line. NPC skiers do the same: from the bottom of a run they skate to the nearest lift, wait in
// line, board, and at the top get off and glide into a run (58_npc calls liftNpcEnd / liftNpcQueue). 24_lifts moves the chairs
// (one rope loop, half circles round the bullwheels) and calls liftLoad / liftUnload / liftSeat / chairDip / liftChairUp.
// Chairs dip to seat height near the loading spots because the terminal models carry the rope 6.4 m up.
const LIFT_DEF={loadDist:35,loadS:17,seatH:0.62,dipFlat:1.2,dipW:9,speed:1,skate:5,waitOff:2.4,stepAhead:2.2,stepT:1,offT:0.9,standT:0.55,seat:1,camDist:6.5,camUp:2.2,lookSpeed:1.6,offSpeed:4,offDeg:50,fill:0.55,npcRide:1,npcWalk:250,npcReal:220,drawFar:3000,riderFar:1500,towerNear:220,chairNear:180};
const LIFTF=sysStore('baldy.lifts',LIFT_DEF);
const LR={on:false,wait:false,r:null,L:null,spot:null,near:null,t:0,tg:1,sitT:0,yawOff:0,camInit:false,p0:new THREE.Vector3(),wpos:new THREE.Vector3(),ph:0,off:false,offT:0,ov:new THREE.Vector3(),od:new THREE.Vector3(),op:new THREE.Vector3(),stand:new THREE.Vector3(),standQ:new THREE.Quaternion(),
  cpos:new THREE.Vector3(),cq:new THREE.Quaternion(),prev:new THREE.Vector3(),hasPrev:false,cam:new THREE.Vector3(),look:new THREE.Vector3(),base:null,el:null};
const LSPOTS=[]; LSPOTS.v=0;
const LIFT_JK=[0xc8392b,0x245d96,0xeea93a,0x2f7d4a,0x7a3a8a,0xe8e4d8,0x1b1b1b,0xff7a1a,0x4fa3c7]; // NPC jacket colours, so a seated rider matches the skier who gets off
const LSEATX=[-0.885,-0.295,0.295,0.885]; // the quad's four seats (chairGeo)
const LSEAT={4:LSEATX,6:[-1.475,-0.885,-0.295,0.295,0.885,1.475]}; // seat centres by seat count (lift/lift_chair, lift/lift_chair6: same 0.59 m pitch)
function liftSX(ns){return LSEAT[ns]||LSEATX;}
// your seat on this chair: LIFTF.seat counts from the left, clamped to the chair's seats. Recorded for the replay as index + 10 on a six-pack.
function liftMySeat(r){const ns=r&&r.ns||4; return Math.max(0,Math.min(ns-1,Math.round(LIFTF.seat)))+(ns===6?10:0);}
KEYACTS.push(['Ride the lift / leave the line','KeyL'],['Skip to the top of the lift','KeyT']); kmTable();
const _lv=new THREE.Vector3(), _ld=new THREE.Vector3(), _lw=new THREE.Vector3(), _lf=new THREE.Vector3(), _lq=new THREE.Quaternion(), _lq2=new THREE.Quaternion(), _ln=new THREE.Vector3(), _lh=new THREE.Vector3(), _lt=new THREE.Vector3(), _lu=new THREE.Vector3(0,1,0);
const LB={ang:0,tw:0,sw:0,ar:0,pole:-1,tp:-1,wob:0,Lz:0,hx:0,ch:0,hd:0};
const liftKey=c=>(typeof GP!=='undefined'&&GP.on&&gpName(c,'lift'))||kmName(KMAP[c]||c);
const liftName=L=>L.n?(/(lift|chair|gondola|express|quad)/i.test(L.n)?L.n:L.n+(L.gond?' gondola':' chair')):(L.gond?'the gondola':'the chair');
const snowY=(x,z)=>H(x,z)+fineSnow(x,z)+0.02;
function liftSideAt(sd,s,out,dir){ s=Math.max(0,Math.min(sd.len,s)); let k=1; while(k<sd.cum.length-1&&sd.cum[k]<s)k++;
  const A=sd.pts[k-1],B=sd.pts[k],u=(s-sd.cum[k-1])/Math.max(1e-6,sd.cum[k]-sd.cum[k-1]); out.copy(A).lerp(B,u); if(dir)dir.set(B.x-A.x,0,B.z-A.z).normalize(); return out;}
// how far a chair drops below its rope at position s: a level stretch at each loading spot, easing back up over dipW
function chairDip(r){const sd=r.sd; if(!sd.dipA&&!sd.dipB)return 0; const LS=LIFTF.loadS, f=LIFTF.dipFlat, w=LIFTF.dipW, ss=THREE.MathUtils.smoothstep;
  return sd.dipA*(1-ss(Math.abs(r.s-LS),f,f+w))+sd.dipB*(1-ss(Math.abs(sd.len-r.s-LS),f,f+w));}
// per side: how deep to dip at each end so the seat (or the gondola floor) sits at loading height; the loading spots
function liftDips(){ const LS=LIFTF.loadS; LSPOTS.length=0; LSPOTS.v++;
  for(const L of liftW){ if(!L.sides)continue; const hang=L.gond?4.55:2.5, h0=L.gond?0.3:LIFTF.seatH; L.topPaths=null;
    for(const sd of L.sides){ sd.dipA=sd.dipB=0; if(sd.len<LS*2+20)continue;
      for(const [k,s] of [['dipA',LS],['dipB',sd.len-LS]]){liftSideAt(sd,s,_lv); sd[k]=Math.max(0,Math.min(8,_lv.y-(snowY(_lv.x,_lv.z)+h0+hang)));}}
    const up=L.sides.find(q=>q.up); if(!up||up.len<LS*2+20)continue;
    liftSideAt(up,LS,_lv,_ld); const sp={L,sd:up,x:_lv.x,z:_lv.z,fx:_ld.x,fz:_ld.z,name:liftName(L)};
    liftSideAt(up,up.len-LS,_lv,_ld); sp.top={x:_lv.x,z:_lv.z,fx:_ld.x,fz:_ld.z}; L.spot=sp; L.queue=L.queue||[]; LSPOTS.push(sp);}}
function liftInit(){ liftDips(); for(const r of riders)if(r.sd.up&&r.arc==null&&r.s<LIFTF.loadS)liftSeats(r,[]); // people get on at the loading spot, not inside the terminal
  const el=document.createElement('div'); el.id='lifthint'; el.hidden=true; el.style.cssText='position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:30;padding:6px 12px;background:rgba(15,27,42,.78);color:#f3efe6;font:600 13px/1.4 var(--mono,monospace);border:2px solid #f3efe6;letter-spacing:.02em;pointer-events:none;white-space:nowrap'; document.body.appendChild(el); LR.el=el;
  BUS.on('drop',()=>{if(LR.on)liftClear();});}
function liftNearSpot(){let best=null,bd=LIFTF.loadDist; for(const sp of LSPOTS){const d=Math.hypot(sp.x-S.pos.x,sp.z-S.pos.z); if(d<bd){bd=d;best=sp;}} return best;}
// distance along the rope from a chair to the bottom loading spot (Infinity if it has already passed it)
function liftDistTo(r,LS){const sd=r.sd, arcL=Math.PI*sd.gap;
  if(r.arc!=null)return r.s>0?Infinity:arcL-r.arc+LS; if(sd.up)return r.s<=LS?LS-r.s:Infinity; return r.s+arcL+LS;}
const liftV0=L=>(L.gond?5.5:4.6)*LIFTF.speed; // full rope speed (chairs slow in the terminal: liftEta)
// seconds until a chair reaches the bottom loading spot, at the speed it really moves there (detachable grips slow it in the
// terminal: the same 0.3-1 factor as updateLifts); Infinity once it has passed
function liftEta(r){ const LS=LIFTF.loadS, sd=r.sd; if(!isFinite(liftDistTo(r,LS)))return Infinity; const v0=liftV0(sd.L);
  const g=r.gond, ze=liftDetEnd(g), det=d=>liftDet(g,d), seg=(a,b)=>{ let t=0; const e=Math.min(b,ze); for(let d=a;d<e;d+=0.25)t+=Math.min(0.25,e-d)/(v0*det(d+0.125)); return t+Math.max(0,b-Math.max(a,ze))/v0;}; // a..b m from the terminal
  const arcT=a=>(Math.PI*sd.gap-a)/(v0*det(0)), up=seg(0,LS);
  if(r.arc!=null)return arcT(r.arc)+up; if(sd.up)return seg(r.s,LS);
  const n=sd.len-r.s; return seg(0,Math.min(r.s,sd.len/2))+(r.s>sd.len/2?seg(Math.min(n,sd.len/2),sd.len/2):0)+arcT(0)+up;} // down side: far half from the top, then the near half
// where you wait for your chair: beside the line (LIFTF.waitOff m out, the NPC line's side), clear of the chairs going past,
// then you step onto the loading spot LIFTF.stepAhead s before yours arrives, over LIFTF.stepT s (Kyle 11-26: "the first chair goes straight through me")
function liftWaitSpot(sp,out){const s=sp.sd.side, o=LIFTF.waitOff+(sp.L.ns>4?0.6:0); /* a six-pack's chair reaches 0.6 m further out */ return out.set(sp.x-sp.fz*s*o,0,sp.z+sp.fx*s*o);}
function liftStart(sp){ const L=sp.L, LS=LIFTF.loadS, W=liftWaitSpot(sp,LR.wpos), tg=Math.max(0.6,Math.hypot(W.x-S.pos.x,W.z-S.pos.z)/LIFTF.skate);
  let best=null,bt=Infinity; for(const r of riders){ if(r.sd.L!==L||r.player||r.reserved||r.rider||r.step)continue; const t=liftDistTo(r,LS)/liftV0(L); /* at full rope speed, so the chair cannot beat you there */ if(t>=tg+LIFTF.stepAhead+0.4&&t<bt){bt=t;best=r;}}
  if(!best)return flash('No free chair yet','Try again in a moment',1400);
  Object.assign(LR,{on:true,wait:true,r:best,L,spot:sp,t:0,tg,ph:0,yawOff:0,camInit:false,hasPrev:false}); best.reserved=true; LR.p0.copy(S.pos); S.vel.set(0,0,0); S.crashed=0;
  flash('In line for '+sp.name,liftKey('KeyL')+' leave the line · '+liftKey('KeyT')+' skip to the top',2000);}
function liftBoard(){ const r=LR.r; LR.wait=false; r.player=true; r.reserved=false; liftSeats(r,[]); LR.sitT=0; LR.stand.copy(skier.position); LR.standQ.copy(skier.quaternion);
  if(r.gond)skier.visible=false; const left=(r.sd.len-2*LIFTF.loadS)/liftV0(LR.L);
  flash('On '+LR.spot.name,Math.max(1,Math.round(left/60))+' min to the top · '+liftKey('KeyT')+' skip · A/D look around',2400); BUS.emit('lift-on',{name:LR.spot.name});}
function liftSeat(r,pos,q){LR.cpos.copy(pos); LR.cq.copy(q);} // 24_lifts: this frame's transform of your chair
function liftChairUp(r){ for(const st of r.seats)if(st.npc){st.npc.onChair=null; npcSpawn(st.npc,st.npc.R);} liftSeats(r,[]);} // a chair coming round the bottom bullwheel is empty until the loading spot (anyone who rode down gets off inside the terminal)
// who sits on a chair: r.seats = [{x (seat centre, chair-local), col (jacket), npc (the NPC skier, or null for a crowd rider out of sight)}]
// 24_lifts draws one seated rider per entry, so what you see on a chair is exactly who gets off it at the top
function liftSeats(r,list){r.seats=list; r.rider=list.length;}
const LIFT_GROUP=[0.35,0.4,0.15,0.1]; // groups of 1..4 on a quad
const LIFT_GROUP6=[0.3,0.35,0.13,0.12,0.05,0.05]; // groups of 1..6 on a six-pack
function liftPickSeats(n,rand,ns=4){const idx=[...Array(ns).keys()]; for(let i=ns-1;i>0;i--){const j=Math.floor(rand()*(i+1)); [idx[i],idx[j]]=[idx[j],idx[i]];} return idx.slice(0,n).sort();}
function liftFillSeats(r,rand){ if(rand()>LIFTF.fill)return liftSeats(r,[]); const ns=r.ns||4, SX=liftSX(ns); let u=rand(), n=1; for(const p of ns===6?LIFT_GROUP6:LIFT_GROUP){if(u<p)break; u-=p; n++;} n=Math.min(ns,n);
  liftSeats(r,liftPickSeats(n,rand,ns).map(i=>({x:SX[i],col:LIFT_JK[Math.floor(rand()*LIFT_JK.length)],npc:null})));}
// put the rider's boots, skis and bindings back where the model built them
function liftUnseat(){ const B=LR.base; if(!B)return; rider.skis.forEach((s,i)=>s.position.copy(B.skis[i])); rider.bind.forEach((m,i)=>m.position.copy(B.bind[i])); for(const L of rider.legs)L.foot.position.set(0,0,0);}
function liftClear(keepCam){ const r=LR.r; if(r){r.player=false; r.reserved=false;} liftUnseat(); skier.visible=true; LR.on=LR.wait=LR.off=false; LR.r=null; if(!keepCam){camInit=false; camInit2=false; hcInit=false;}}
// at the top (or T): stand up and ski off the ramp, angled away from the line so you clear the station
function liftOffDir(fx,fz,out){ const s=LR.spot.sd.side, a=LIFTF.offDeg*Math.PI/180; return out.set(fx*Math.cos(a)-fz*s*Math.sin(a),0,fz*Math.cos(a)+fx*s*Math.sin(a));}
function liftOff(skip){ const sp=LR.spot; let x,z,fx,fz;
  if(LR.off){ const v=LR.ov, sp2=Math.hypot(v.x,v.z)||1; x=S.pos.x; z=S.pos.z; // the stand-up glide ends: carry on from where and how fast it left you
    liftClear(true); placeAt(x,z); S.psi=Math.atan2(v.x,v.z); S.vel.set(v.x,0,v.z); flash('Top of '+sp.name,'',1400); BUS.emit('lift-off',{name:sp.name,skip:false}); return;}
  if(!skip&&!LR.wait){x=LR.cpos.x; z=LR.cpos.z; _lf.set(0,0,1).applyQuaternion(LR.cq); fx=_lf.x; fz=_lf.z;} else {x=sp.top.x; z=sp.top.z; fx=sp.top.fx; fz=sp.top.fz;}
  const D=liftOffDir(fx,fz,_ld), dx=D.x, dz=D.z;
  liftClear(); placeAt(x,z); S.psi=Math.atan2(dx,dz); S.vel.set(dx*LIFTF.offSpeed,0,dz*LIFTF.offSpeed);
  flash('Top of '+sp.name,'',1400); BUS.emit('lift-off',{name:sp.name,skip:!!skip});}
// at the top spot you stand up out of the chair and glide off down the ramp, angled away from the line, over LIFTF.offT s
// (v28h; you used to pop from seated to standing in one frame and the camera cut to the ski camera). The chair carries on
// behind you; the ski camera takes over from where the lift camera was looking.
function liftOffStart(){ LR.off=true; LR.offT=0; _lf.set(0,0,1).applyQuaternion(LR.cq); _lf.y=0; _lf.normalize();
  LR.ov.set(S.vel.x,0,S.vel.z); if(LR.ov.lengthSq()<0.25)LR.ov.copy(_lf).multiplyScalar(1.5); // leave at the chair's own speed
  LR.p0.copy(LR.ov); liftOffDir(_lf.x,_lf.z,LR.od); LR.op.set(skier.position.x,0,skier.position.z).addScaledVector(_lf,0.35); // feet are a little ahead of the hips when seated
  const look=LR.camInit?Math.atan2(LR.look.x-LR.cam.x,LR.look.z-LR.cam.z):Math.atan2(_lf.x,_lf.z);
  camYaw=look; camH=camera.position.y; camInit=true; camInit2=false; LR.yawOff=0;}
function liftOffStep(dt){ const T=LIFTF.offT, t=LR.offT=LR.offT+dt, u=Math.min(1,t/T), e=u*u*(3-2*u);
  const V0=LR.p0, Vt=_lv.copy(LR.od).multiplyScalar(LIFTF.offSpeed), vx=V0.x+(Vt.x-V0.x)*e, vz=V0.z+(Vt.z-V0.z)*e; // chair speed and heading into the ski-off line
  LR.ov.set(vx,0,vz); LR.op.x+=vx*dt; LR.op.z+=vz*dt; const x=LR.op.x, z=LR.op.z, yaw=Math.atan2(vx,vz);
  S.pos.set(x,H(x,z),z); S.vel.set(vx,0,vz); S.psi=yaw; S.ground=true; S.lean=S.fore=0;
  LR.stand.set(x,snowY(x,z),z); normalAt(x,z,_ln); _lq.setFromUnitVectors(_lu,_ln); LR.standQ.copy(_lq).multiply(_lq2.setFromAxisAngle(_lu,yaw));
  const w=Math.min(1,t/LIFTF.standT), k=LR.k=1-w*w*(3-2*w); // stand up first, then glide
  if(k>0.001)liftPose(dt,k); else { liftUnseat(); skier.position.copy(LR.stand); skier.quaternion.copy(LR.standQ); LB.ar=0; poseRider(rider,0.3,0,0,performance.now()/1000,null,LB); driveMix(rider); clothStep(rider,dt);}
  updateCamera(dt); if(u>=1)liftOff(false);}
// seated on the chair: your full rider with hips on the seat, thighs level, shins hanging, skis under the footrest, poles across
// the lap. k blends from your standing pose as the chair scoops you up.
const _lsr=new THREE.Vector3(); // chair-local root of the seated rider, set by liftSeatPose
function liftPose(dt,k){ liftSeatPose(rider,k,performance.now()/1000,dt,liftMySeat(LR.r));
  _lv.copy(_lsr).applyQuaternion(LR.cq).add(LR.cpos); skier.position.lerpVectors(LR.stand,_lv,k); skier.quaternion.slerpQuaternions(LR.standQ,LR.cq,k);}
// the seated limbs alone (also used by the replay): leaves the chair-local root in _lsr
function liftSeatPose(R,k,t,dt,seat){ LB.ar=-0.4*k;
  poseRider(R,0.3,-1.45*k,0,t,null,LB); const P=R.pelvis.position;
  if(!LR.base)LR.base={skis:R.skis.map(s=>s.position.clone()),bind:R.bind.map(m=>m.position.clone())};
  const sn=Math.round(seat), sx=sn>=10?LSEAT[6][Math.min(5,sn-10)]:LSEATX[Math.max(0,Math.min(3,sn))], ry=-2.38-P.y, rz=-0.05-P.z; // chair-local root: hips 12 cm over the seat pad
  const fy=(-2.795-(ry+0.26))*k, fz=(0.42-(rz+0.03))*k; // ankles hang just behind the footrest
  for(const L of R.legs){L.ankle.copy(L.ank0); L.ankle.y+=fy; L.ankle.z+=fz; ik(L.hip,L.ankle,0.45,0.46,_lh.set(0,0.5,1),L.knee); L.foot.position.set(0,fy,fz);
    if(L.mesh.visible)setTube(L.mesh.geometry,[L.hip,L.knee,L.ankle],u=>0.092-0.018*u,_xax);}
  R.skis.forEach((s,i)=>{s.position.copy(LR.base.skis[i]); s.position.y+=fy; s.position.z+=fz;}); R.bind.forEach((m,i)=>{m.position.copy(LR.base.bind[i]); m.position.y+=fy; m.position.z+=fz;});
  for(const A of R.arms){ const dir=_ld.subVectors(A.wr,A.el).normalize(), hand=_lw.copy(A.wr).addScaledVector(dir,0.05);
    const tip=_lt.set(A.sx*0.3,0.1+fy,0.9).lerp(A.tip||_lt,1-k), pd=tip.clone().sub(hand).normalize(); A.pole.position.copy(hand); A.pole.quaternion.setFromUnitVectors(_lu,pd.negate()); if(A.tip)A.tip.copy(tip);}
  driveMix(R); clothStep(R,dt); _lsr.set(sx,ry,rz);}
// runs every frame after updateLifts while you're in line or on a chair
function liftAfter(dt){ if(!LR.on)return;
  if(LR.wait){ const sp=LR.spot; LR.t+=dt; // ph 0: skate to the wait spot beside the line · 1: wait there · 2: step onto the loading spot
    if(LR.ph===0&&LR.t>=LR.tg){LR.ph=1; LR.p0.copy(LR.wpos);} if(LR.ph===1&&liftEta(LR.r)<=LIFTF.stepAhead){LR.ph=2; LR.t=0; LR.p0.copy(LR.wpos);}
    const A=LR.p0, T=LR.ph===2?sp:LR.wpos, dur=LR.ph===0?LR.tg:LIFTF.stepT, u=LR.ph===1?1:Math.min(1,LR.t/dur), k=u*u*(3-2*u), x=A.x+(T.x-A.x)*k, z=A.z+(T.z-A.z)*k;
    const go=Math.atan2(T.x-A.x,T.z-A.z), face=Math.atan2(sp.fx,sp.fz); let d=face-go; d=Math.atan2(Math.sin(d),Math.cos(d)); const far=Math.hypot(T.x-A.x,T.z-A.z)>=1&&LR.ph===0, yaw=far?go+d*THREE.MathUtils.smoothstep(u,0.55,1):face;
    const sv=u<1&&LR.ph!==1?Math.hypot(T.x-A.x,T.z-A.z)/dur*6*u*(1-u):0; S.vel.set(Math.sin(go)*sv,0,Math.cos(go)*sv); S.pos.set(x,H(x,z),z); S.psi=yaw; S.ground=true; S.lean=S.fore=0;
    skier.position.set(x,snowY(x,z),z); normalAt(x,z,_ln); _lq.setFromUnitVectors(_lu,_ln); skier.quaternion.copy(_lq).multiply(_lq2.setFromAxisAngle(_lu,yaw));
    LB.ar=0; poseRider(rider,0.3,0,0,performance.now()/1000,null,LB); driveMix(rider); clothStep(rider,dt); updateCamera(dt); return;}
  if(LR.off){liftOffStep(dt); return;}
  LR.sitT=Math.min(1,LR.sitT+dt/0.6); const k=LR.k=LR.sitT*LR.sitT*(3-2*LR.sitT); if(!LR.r.gond)liftPose(dt,k); else {skier.position.copy(LR.cpos); skier.position.y-=4.3;}
  if(LR.hasPrev&&dt>0)S.vel.subVectors(LR.cpos,LR.prev).divideScalar(dt); LR.prev.copy(LR.cpos); LR.hasPrev=true; S.pos.copy(skier.position); S.ground=false; S.airT=0;
  liftCam(dt);}
function liftCam(dt){ _lf.set(0,0,1).applyQuaternion(LR.cq); LR.yawOff=Math.max(-2.8,Math.min(2.8,LR.yawOff-(input.lean||0)*LIFTF.lookSpeed*dt)); const yaw=Math.atan2(_lf.x,_lf.z)+LR.yawOff;
  if(fishPass)fishPass.enabled=false; if(camera.fov!==TER.fov||camera.near!==0.1){camera.fov=TER.fov; camera.near=0.1; camera.updateProjectionMatrix();}
  const chest=_lw.copy(LR.r.gond?LR.cpos:skier.position); chest.y+=LR.r.gond?-2.9:0.95;
  if(camMode===1||input.fp){ // seat view: from your eyes (or the cabin), looking where A/D points
    if(!LR.r.gond)head.getWorldPosition(_lv); else _lv.copy(chest); camera.position.copy(_lv); camera.layers.disable(3); head.visible=goggles.visible=false;
    camera.lookAt(_lv.x+Math.sin(yaw)*10,_lv.y-2.2,_lv.z+Math.cos(yaw)*10); LR.camInit=false; return;}
  camera.layers.enable(3); head.visible=goggles.visible=true;
  _ld.set(chest.x-Math.sin(yaw)*LIFTF.camDist,chest.y+LIFTF.camUp,chest.z-Math.cos(yaw)*LIFTF.camDist); _ld.y=Math.max(_ld.y,snowY(_ld.x,_ld.z)+1.2);
  if(!LR.camInit){LR.cam.copy(_ld); LR.look.copy(chest); LR.camInit=true;} else {LR.cam.lerp(_ld,1-Math.exp(-dt*4)); LR.look.lerp(chest,1-Math.exp(-dt*10));}
  camera.position.copy(LR.cam); camera.lookAt(LR.look);}
// ---- chairs and NPC skiers ----
function liftLoad(r){ if(r.player)return; if(LR.wait&&LR.r===r){liftBoard(); return;} if(r.reserved||r.rider)return; // gondola cabins take a group too (they used to queue for it, never board, and give up after 2 min)
  const L=r.sd.L, q=L.queue; if(r.step){const st=r.step; r.step=null; if(L.step===st)L.step=null; // the group that stepped onto the spot for this chair sits down
    for(const n of st.g){const j=q.indexOf(n); if(j>=0)q.splice(j,1);} const g=st.g.filter(n=>n.lq&&n.lq.step===st);
    liftSeats(r,g.map(n=>{const i=n.lq.seat; n.lq=null; n.onChair=r; n.m.visible=false; return {x:liftSX(r.ns)[i],col:n.col[0],npc:n};})); if(g.length)return;}
  if(r.gond||(q&&q.length))return; // the line waits for the next chair: whoever boards steps onto the spot first (liftNpcStep)
  const sp=L.spot; if(!LIFTF.npcRide||!sp||Math.hypot(sp.x-camera.position.x,sp.z-camera.position.z)>LIFTF.npcReal)liftFillSeats(r,Math.random);} // out of sight: chairs fill at random
// top of the line: everyone on the chair gets off. Crowd riders (no NPC yet) borrow a skier that is out of sight, matching jacket first;
// anyone left without one stays seated and rides down (they get off inside the bottom terminal, liftChairUp)
function liftUnload(r){ if(r.player){liftOffStart(); return;} if(!r.rider)return; const L=r.sd.L;
  liftSideAt(r.sd,r.sd.len-LIFTF.loadS,_lv,_ld); const x=_lv.x, z=_lv.z, near=Math.hypot(x-camera.position.x,z-camera.position.z)<NPCF.show, stay=[];
  let free=null;
  for(const st of r.seats){ let m=st.npc;
    if(!m&&near&&LIFTF.npcRide){ if(!free)free=NPC.list.filter(n=>!n.onChair&&!n.lq&&!n.full&&!n.m.visible); /* hidden and not drawn as a near full rider: out of sight */ let j=free.findIndex(n=>n.col[0]===st.col); if(j<0&&free.length)j=0; if(j>=0)m=free.splice(j,1)[0];}
    if(m){m.onChair=null; liftNpcOff(m,L,x+_ld.z*st.x,z-_ld.x*st.x); LIFT_STATS.off++;} else if(near){stay.push(st); LIFT_STATS.stay++;}}
  liftSeats(r,stay);}
const LIFT_STATS={off:0,stay:0}; // test hook: riders who got off vs. rode down for want of a free skier
function liftTopPath(L,x,z){ if(!L.topPaths){const y=H(x,z); L.topPaths=NPC.paths.map(P=>[P,Math.hypot(P.pts[0][0]-x,P.pts[0][1]-z)]).filter(([P,d])=>d<LIFTF.npcWalk&&H(P.pts[0][0],P.pts[0][1])<y+15).sort((a,b)=>a[1]-b[1]).slice(0,4).map(a=>a[0]);}
  return L.topPaths.length?L.topPaths[Math.floor(Math.random()*L.topPaths.length)]:null;}
// off the chair: start a run near the top, gliding from where the chair let them off into the run's line
// they stand up out of the seat (n.offU 0->1 over 0.9 s: a deep crouch rising, 58_npc) and leave at the chair's speed, picking up to their
// own over a second or two (n.vk; they used to appear standing at full skiing speed the frame the chair let them off)
function liftNpcOff(n,L,x,z){ npcSpawn(n,n.R); n.offU=0; const P=liftTopPath(L,x,z); if(!P)return; n.P=P; n.s=0; if(typeof npcLifeReset==='function')npcLifeReset(n,n.R); n.vk=n.v>0?Math.min(1,3.9/(n.v*NPCF.speed)):1;
  npcAt(P,0,n.p); const off=Math.sin(n.ph)*n.amp*NPCF.turns; n.ox=x-(n.p[0]+n.p[3]*off); n.oz=z-(n.p[1]-n.p[2]*off); n.oL=Math.max(30,Math.hypot(n.ox,n.oz)*1.6);}
// bottom of a run: skate to the nearest lift's loading spot and get in line (false = no lift close enough, start another run)
function liftNpcEnd(n){ if(!LIFTF.npcRide||!LSPOTS.length)return false; const P=n.P, e=P.pts[P.pts.length-1];
  if(P._liftV!==LSPOTS.v){let best=null,bd=LIFTF.npcWalk; for(const sp of LSPOTS){const d=Math.hypot(sp.x-e[0],sp.z-e[1]); if(d<bd){bd=d;best=sp;}} P._lift=best; P._liftV=LSPOTS.v;}
  const sp=P._lift; if(!sp||sp.L.queue.length>=6)return false; const x0=n.m.visible?n.m.position.x:e[0], z0=n.m.visible?n.m.position.z:e[1];
  n.lq={sp,x0,z0,x:x0,z:z0,t:0,d:Math.max(1,Math.hypot(sp.x-x0,sp.z-z0)),wait:false,wt:0,step:null,seat:0,st:0,dur:1,sx:0,sz:0}; return true;}
// the front of the line (up to 4) steps onto the loading spot, each under their own seat, LIFTF.stepAhead s before the next free chair
// (they used to wait 2.4-6 m out beside the line and vanish into the seats the frame the chair reached the spot)
function liftNpcStep(L,sp){ const o=L.step; if(o){ if(o.r.step===o&&!(o.r.arc==null&&o.r.sd.up&&o.r.s>LIFTF.loadS+2))return; // still on its way
    for(const n of o.g)if(n.lq&&n.lq.step===o)n.lq.step=null; if(o.r.step===o)o.r.step=null; L.step=null;} // its chair went by without them: back in line
  let best=null,bt=LIFTF.stepAhead;
  for(const r of riders){ if(r.sd!==sp.sd&&!(r.sd.L===L&&r.arc!=null))continue; if(r.sd.L!==L||r.player||r.reserved||r.rider||r.step)continue; if(r.arc==null&&r.s>LIFTF.loadS)continue;
    const t=liftEta(r); if(t<bt&&t>0.4){bt=t;best=r;}}
  if(!best)return; const g=L.queue.slice(0,Math.min(L.ns||4,L.queue.length)).filter(n=>n.lq&&n.lq.wait), st={g,r:best}; if(!g.length)return; L.step=best.step=st;
  const dur=Math.min(LIFTF.stepT,bt-0.15); /* a chair already close: step quicker so they are on the spot when it comes */
  liftPickSeats(g.length,Math.random,L.ns||4).forEach((i,k)=>{const q=g[k].lq; q.step=st; q.seat=i; q.st=0; q.dur=dur; q.sx=q.x; q.sz=q.z;});}
function liftNpcQueue(n,dt,pv,cx,cz){ const q=n.lq, sp=q.sp, s=sp.sd.side, ox=-sp.fz*s, oz=sp.fx*s; let tx,tz,yaw;
  if(!q.wait){ q.t+=LIFTF.skate*NPCF.speed*pv; const u=Math.min(1,q.t/q.d); tx=q.x0+(sp.x+ox*LIFTF.waitOff-q.x0)*u; tz=q.z0+(sp.z+oz*LIFTF.waitOff-q.z0)*u; q.x=tx; q.z=tz; yaw=Math.atan2(sp.x-q.x0,sp.z-q.z0);
    if(u>=1){q.wait=true; sp.L.queue.push(n);}}
  else if(q.step){ if(sp.L.queue[0]===n)liftNpcStep(sp.L,sp); if(!q.step)return liftNpcQueue(n,0,0,cx,cz); q.st+=pv; const u=Math.min(1,q.st/q.dur), k=u*u*(3-2*u), sx=liftSX(sp.L.ns)[q.seat]; tx=sp.x+sp.fz*sx; tz=sp.z-sp.fx*sx; // stepping onto the spot under their seat
    q.x=q.sx+(tx-q.sx)*k; q.z=q.sz+(tz-q.sz)*k; yaw=Math.atan2(sp.fx,sp.fz); n.offU=Math.max(0,Math.min(1,liftEta(q.step.r)/0.7));} // sinking toward the seat as the chair comes (58_npc npcRise: the same crouch they stand up out of at the top)
  else { q.wt+=pv; const L=sp.L; if(L.queue[0]===n)liftNpcStep(L,sp); if(q.step)return liftNpcQueue(n,0,0,cx,cz);
    const i=Math.max(0,L.queue.indexOf(n)-(L.step?L.step.g.length:0))+(LR.on&&LR.wait&&LR.L===L?1:0); /* you hold the front spot */ if(q.wt>120){L.queue.splice(L.queue.indexOf(n),1); npcSpawn(n,n.R); return;} // gave up waiting
    tx=sp.x+ox*(LIFTF.waitOff+1.1*i)-sp.fx*0.8*i; tz=sp.z+oz*(LIFTF.waitOff+1.1*i)-sp.fz*0.8*i; const k=1-Math.exp(-pv*3); q.x+=(tx-q.x)*k; q.z+=(tz-q.z)*k; yaw=Math.atan2(sp.fx,sp.fz);}
  const vis=Math.hypot(q.x-cx,q.z-cz)<NPCF.show; n.m.visible=vis; if(!vis)return;
  n.m.position.set(q.x,H(q.x,q.z)+fineSnow(q.x,q.z)*0.85-0.02,q.z); n.yaw=yaw; n.lean*=0.9; n.m.rotation.set(0,yaw,0); if(!q.step)n.offU=1; const u=n.offU??1; n.m.children[0].rotation.x=0.35+0.55*(1-u*u*(3-2*u));}
// the hint at the bottom of the screen
function liftHint(){ const el=LR.el; if(!el)return; let txt='';
  if(running&&!paused&&!CAR.in&&!ED.on&&!(typeof RP!=='undefined'&&(RP.on||PH.on))){
    if(LR.on&&LR.wait){const eta=liftEta(LR.r); txt=(LR.ph===2?'Step up, chair coming':'Next chair in '+Math.ceil(eta)+' s')+' · '+liftKey('KeyL')+' leave the line · '+liftKey('KeyT')+' skip to the top';}
    else if(LR.on){const r=LR.r, left=Math.max(0,(r.sd.len-LIFTF.loadS-r.s)/liftV0(LR.L)); txt=LR.spot.name+' · '+(left>90?Math.round(left/60)+' min':Math.round(left)+' s')+' to the top · '+liftKey('KeyT')+' skip · A/D look around';}
    else {LR.near=liftNearSpot(); if(LR.near)txt=BOOT.on?LR.near.name+' · '+liftKey('KeyB')+' skis on to ride':liftKey('KeyL')+' ride '+LR.near.name;}}
  if(el.textContent!==txt)el.textContent=txt; el.hidden=!txt;}
addEventListener('keydown',e=>{ if(e.repeat||!running||paused||ED.on||(typeof RP!=='undefined'&&(RP.on||PH.on)))return;
  if(LR.on&&['KeyG','Enter','NumpadEnter','KeyB'].includes(e.code)){e.stopImmediatePropagation(); flash('Ride to the top first',liftKey('KeyT')+' skips there',1400); return;}
  if(e.code==='KeyL'){ if(LR.on&&LR.wait){liftClear(); flash('Out of the line','',900);} else if(LR.on)flash('No jumping off the chair',liftKey('KeyT')+' skips to the top',1400);
    else if(CAR.in||S.crashed)return; else if(BOOT.on)flash('Skis on first',liftKey('KeyB')+' puts them on',1400);
    else {const sp=liftNearSpot(); if(sp)liftStart(sp); else flash('No lift here','Go to the bottom of a chair and press '+liftKey('KeyL'),1800);}}
  else if(e.code==='KeyT'&&LR.on)liftOff(true);},true);
system('lifts',{step:8,name:'Ridable lifts (real time or skip)',status:'live: ride any chair or the gondola (L), skip with T; skiers ride too',live:true,init(){liftInit();},update(){liftHint();},
  settings:[['speed','Lift speed (1 = real time)',0.25,4,0.05],['loadDist','Board within (m of the loading spot)',10,80,1],['loadS','Loading spot (m from the bullwheel)',12,30,0.5,1],
    ['seatH','Chair seat height at the loading spot (m)',0.3,1.2,0.01,1],['dipFlat','Chair dip: level stretch (m)',0,4,0.1],['dipW','Chair dip: length of the drop (m)',2,15,0.5],
    ['skate','Skate speed to the loading spot (m/s)',2,10,0.5],['waitOff','Wait beside the line (m out from the rope)',1.6,5,0.1],['stepAhead','Step onto the loading spot (s before your chair)',1,5,0.1],['stepT','Time to step onto the spot (s)',0.4,2.5,0.1],['seat','Your seat on the chair (0 = left; quads 0-3, six-packs 0-5)',0,5,1],['camDist','Camera distance on the chair (m)',3,15,0.5],
    ['camUp','Camera height on the chair (m)',0.5,6,0.1],['lookSpeed','Look-around speed (A/D)',0.3,4,0.1],['offSpeed','Get-off speed (m/s)',0,10,0.5],['offT','Glide off the chair (s)',0.3,2,0.05],['standT','Stand up out of the chair (s)',0.2,1.5,0.05],['offDeg','Get-off angle away from the line (°)',0,90,1],
    ['fill','Chairs with riders, out of sight (0 to 1)',0,1,0.05],['drawFar','Draw chairs up to (m away)',500,12000,100],['riderFar','Draw chair riders up to (m away)',200,6000,50],['towerNear','Full-detail lift towers within (m)',50,1500,10],['chairNear','Full-detail chairs within (m)',30,1500,10],['npcRide','Skiers ride the lifts (0 off · 1 on)',0,1,1],['npcWalk','Skiers ski to a lift within (m)',50,600,10,1],
    ['npcReal','Near you, only real skiers board (within m)',0,1000,10]]
    .map(([k,lab,mn,mx,st,re])=>({g:'Lifts',lab,mn,mx,st,get:()=>LIFTF[k],set:v=>{LIFTF[k]=v;LIFTF.save(); if(re)liftDips();},def:LIFT_DEF[k]}))});
