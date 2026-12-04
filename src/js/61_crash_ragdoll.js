// ---------- crashes: a real rigid-body wipeout (v31) ----------
// Kyle: "make the game look crisp and fun to play" + "really lock the physics in". A wipeout used to be a canned tumble: a point slid with
// friction while a timer spun the drawn body, then you popped back at your last safe spot 2.4 s later. Now the body is a real rigid body
// (75 kg, a skier's inertia) that carries the speed, spin and flip you crashed with. It touches the snow at 17 points (head, chest, shoulders,
// hands, hips, knees, boots and both ends of both skis), each a stiff spring and damper with snow friction: cloth slides, skis run free
// along their length and grip across it, powder drags, water swallows. Trees, towers and buildings stop it (it bounces off, never through).
// How you go down depends on why: your legs give way (the knees fold over FOLD s, bringing the skis up under you), and the snow trips
// the rest: diving tips dig in and throw you over the front, a sideways landing catches the edges and rolls you over them, landing tilted
// back digs the tails and drops you on your back, a tree knocks you back. It all runs inside the locked 240 Hz physics step, so the same crash plays out the
// same at any frame rate. Once you come to rest you get up where you stopped (facing across the hill, unless that spot is unsafe: water,
// a tree, a cliff), on your own after a moment or at once on any key. Tune it in Settings > Crashes.
const CRASH_DEF={ragK:22,ragDamp:0.35,mass:75,mu:0.5,muSki:0.06,muSkiSide:0.8,powDrag:0.9,stiff:1,bounce:0.25,trip:1,foldT:0.35,dig:1.2,getUp:0.7,autoUp:1,upWhere:1,maxT:7};
const CRASH=sysStore('baldy.crash',CRASH_DEF);
// body: p = centre of mass (world), v, q (model -> world; model +Y head, +Z ski tips), w = angular velocity (world)
const CB={on:false,p:new THREE.Vector3(),v:new THREE.Vector3(),q:new THREE.Quaternion(),w:new THREE.Vector3(),pP:new THREE.Vector3(),qP:new THREE.Quaternion(),
  t:0,still:0,armed:false,why:'',hits:0,maxPen:0,cnt:[],qo:new THREE.Quaternion(),po:new THREE.Vector3(),upT:0};
const CB_COM=0.9; // centre of mass above the boots (m): the drawn model's origin is at the feet
const CB_I=[12,3.2,12.5]; // kg m²: about the side axis (pitch), the long axis (twist), the forward axis (roll); with skis on
// contact points in the body frame (centre of mass at 0), with a kind: 0 body, 1 ski
const CB_PTS=[[0,0.72,0.02,0],[0,0.38,0.08,0],[0.21,0.45,0,0],[-0.21,0.45,0,0],[0.36,0.05,0.16,0],[-0.36,0.05,0.16,0],[0.12,-0.02,-0.06,0],[-0.12,-0.02,-0.06,0],
  [0,-0.06,-0.16,0],[0.1,-0.45,0.12,0],[-0.1,-0.45,0.12,0],[0.1,-0.86,0,0],[-0.1,-0.86,0,0],[0.1,-0.89,0.88,1],[-0.1,-0.89,0.88,1],[0.1,-0.89,-0.76,1],[-0.1,-0.89,-0.76,1]];
const _cbN=new THREE.Vector3(), _cbR=new THREE.Vector3(), _cbW=new THREE.Vector3(), _cbVp=new THREE.Vector3(), _cbF=new THREE.Vector3(), _cbT=new THREE.Vector3(),
  _cbFt=new THREE.Vector3(), _cbA=new THREE.Vector3(), _cbX=new THREE.Vector3(), _cbY=new THREE.Vector3(), _cbQ=new THREE.Quaternion(), _cbQ2=new THREE.Quaternion(),
  _cbQi=new THREE.Quaternion(), _cbM=new THREE.Matrix4(), _cbV2=new THREE.Vector3(), _cbP0=new THREE.Vector3();
// legs folded (knees bent, skis up under the hips): where the knee, boot and ski points end up once your legs have given way
const CB_FOLD=[0,0,0,0,0,0,0,0,0,-0.28,-0.28,-0.42,-0.42,-0.46,-0.46,-0.46,-0.46];
const cbOk=v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
// called by crash() (36_state_feel) at the moment you go down
function crashStart(why){if(S.rag){S.rag.init=false; for(const v of [...S.rag.o,...S.rag.u])v.set(0,0,0);} const C=CB, sp=S.vel.length(), air=!S.ground||(S.airT||0)>0.1, h=1/Math.max(60,(typeof PHYSL!=='undefined'&&PHYSL.hz)||240);
  // the body's orientation now: the air orientation in the air, else square to the snow on your heading (physics state, not the drawn frame, so it is the same at any frame rate)
  if(air&&Number.isFinite(S.qAir.w))C.q.copy(S.qAir); else groundQuat(C.q,0); C.q.normalize();
  C.v.copy(S.vel); if(!cbOk(C.v))C.v.set(0,0,0); if(C.v.length()>70)C.v.setLength(70);
  C.p.set(0,CB_COM,0).applyQuaternion(C.q).add(S.pos); C.w.set(0,0,0);
  // v38b: start clear of the snow. A landing that goes wrong mid-flip has the body's head, hands or ski tips under the snow at the first step;
  // the contact springs then fired it out at up to 70 m/s (you flew 150 m up). Lift it so its deepest point is 2 cm in, the way the body sat
  {let deep=0; for(const P of CB_PTS){const r=_cbR.set(P[0],P[1],P[2]).applyQuaternion(C.q), d=H(C.p.x+r.x,C.p.z+r.z)-(C.p.y+r.y); if(d>deep)deep=d;} if(deep>0.02)C.p.y+=deep-0.02;}
  // the spin and flip you crashed with: from how the air orientation turned over the last physics step
  if(air&&typeof PHYS!=='undefined'&&PHYS.has){_cbQ.copy(S.qAir).multiply(_cbQi.copy(PHYS.qP).invert()); if(_cbQ.w<0){_cbQ.x=-_cbQ.x;_cbQ.y=-_cbQ.y;_cbQ.z=-_cbQ.z;_cbQ.w=-_cbQ.w;}
    const ang=2*Math.acos(Math.min(1,_cbQ.w)), s=Math.sqrt(Math.max(0,1-_cbQ.w*_cbQ.w)); if(ang<0.6&&s>1e-6)C.w.set(_cbQ.x/s,_cbQ.y/s,_cbQ.z/s).multiplyScalar(ang/h*0.85);}
  // the trip: what threw you, as a turn of the body
  const f=_cbX.set(C.v.x,0,C.v.z); if(f.lengthSq()<1)f.set(Math.sin(S.psi),0,Math.cos(S.psi)); f.normalize();
  const pitch=_cbY.crossVectors(Y,f), up=_cbA.set(0,1,0).applyQuaternion(C.q), k=CRASH.trip, w=C.w;
  const side=Math.sign(up.dot(_cbV2.crossVectors(f,Y)))||Math.sign(S.lean||1)||1;
  if(/^Tips dove/.test(why)){w.addScaledVector(pitch,k*Math.min(7,1.5+sp*0.3)); C.v.multiplyScalar(0.8); C.v.y+=Math.min(2.5,sp*0.08);}
  else if(/off balance/.test(why)){const back=up.dot(f)<0; w.addScaledVector(pitch,k*(back?-(1.2+sp*0.12):(1.8+sp*0.22)));}
  else if(/sideways/.test(why)){w.addScaledVector(f,k*side*(2+sp*0.18)); w.addScaledVector(pitch,k*0.6);}
  else if(/^Landed too hard|^Locked/.test(why)){w.addScaledVector(pitch,k*(1+sp*0.18));}
  else if(/^Hit /.test(why)){const t=nearTree(S.pos.x,S.pos.z); if(t){const nh=_cbV2.set(S.pos.x-t[0],0,S.pos.z-t[2]); if(nh.lengthSq()<1e-6)nh.copy(f).negate(); nh.normalize();
      const vn=C.v.dot(nh); if(vn<0)C.v.addScaledVector(nh,-(1+CRASH.bounce)*vn); C.v.multiplyScalar(0.6); w.addScaledVector(_cbT.crossVectors(Y,nh),k*(1.5+sp*0.15)); C.hits++; BUS.emit('crash-hit',{v:Math.max(2,-vn),part:0});}
    else w.addScaledVector(pitch,-k*(1.5+sp*0.15));}
  else if(/^Fell in/.test(why)){C.v.multiplyScalar(0.5); w.addScaledVector(pitch,k*1.2);}
  else if(/coping/.test(why)){w.addScaledVector(pitch,-k*2);}
  else w.addScaledVector(pitch,k*(1.5+sp*0.2));
  // a body on two skis stands on a base 20 cm wide and 1.6 m long, so every fall goes over to one side a little: the side you lean to
  if(!/sideways/.test(why))w.addScaledVector(f,k*side*(1+Math.min(1.5,sp*0.08)));
  C.dig=/^Tips dove|^Landed too hard|^Locked/.test(why)||(/off balance/.test(why)&&up.dot(f)>=0)?1:/off balance|coping/.test(why)?-1:0;
  if(w.length()>25)w.setLength(25);
  C.pP.copy(C.p); C.qP.copy(C.q); C.t=0; C.still=0; C.upT=0; C.on=true; C.why=why; C.fold=0; C.hits=0; C.maxPen=0; C.cnt=CB_PTS.map(()=>false);
  C.armed=!(input.crouch||input.grab||input.pole||Math.abs(input.lean)>0.5||Math.abs(input.fore)>0.5); // a key held as you go down does not get you straight up
  // the drawn body picks up where the last frame left it and eases onto the physics body (no snap): offsets that fade over 0.2 s
  if(typeof skier!=='undefined'&&skier&&Number.isFinite(skier.quaternion.w)){C.qo.copy(skier.quaternion).multiply(_cbQi.copy(C.q).invert());
    C.po.set(0,CB_COM,0).applyQuaternion(skier.quaternion).add(skier.position).sub(C.p); if(!cbOk(C.po)||C.po.length()>2)C.po.set(0,0,0);} else {C.qo.identity(); C.po.set(0,0,0);}
  S.crashed=CRASH.maxT; S.ground=true; RAG.on=false; if(CRASH.rag>0)ragStart(); /* v95: the articulated ragdoll (61c) takes the body from here */}
// one physics step of the body (h = the locked step, 1/240 s); from 38_physics in place of the old point slide
function crashStep(h){const C=CB; if(!C.on){crashStart(C.why||'');} C.pP.copy(C.p); C.qP.copy(C.q); C.t+=h;
  if(RAG.on){ragStep(h); C.t=RAG.t; if(!cbOk(C.p)||!cbOk(C.v)){RAG.on=false; C.on=false; S.crashed=0; respawn(); return;} crashRest(h,RAG.vrms<0.55); return;}
  const m=Math.max(30,CRASH.mass), st=Math.max(0.2,CRASH.stiff), F=_cbF.set(0,-m*g,0), T=_cbT.set(0,0,0);
  normalAt(C.p.x,C.p.z,_cbN); const n=_cbN, pw0=POW(C.p.x,C.p.z), ski=_cbA.set(0,0,1).applyQuaternion(C.q), baseDown=-_cbY.set(0,1,0).applyQuaternion(C.q).dot(n); // 1 = ski bases flat on the snow
  const water=rvAt(C.p.x,C.p.z)>=1&&RV.d<-0.8; let touch=0; C.fold=Math.min(1,C.t/Math.max(0.05,CRASH.foldT));
  const digging=C.t<0.3?C.dig:0; // the tips (1) or tails (-1) dig in for the first moments
  for(let i=0;i<CB_PTS.length;i++){const P=CB_PTS[i], r=_cbR.set(P[0],P[1]+(CB_FOLD[i]?(CB_FOLD[i]-P[1])*C.fold:0),P[2]).applyQuaternion(C.q), x=C.p.x+r.x, y=C.p.y+r.y, z=C.p.z+r.z, d=H(x,z)-y;
    if(d<=0){C.cnt[i]=false; continue;} touch++; if(d>C.maxPen)C.maxPen=d;
    const vp=_cbVp.crossVectors(C.w,r).add(C.v), vn=vp.dot(n), sk=P[3]===1, kN=(sk?15000:25000)*st, cN=(sk?380:850)*Math.sqrt(st);
    if(!C.cnt[i]&&vn<-2.2){C.cnt[i]=true; C.hits++; BUS.emit('crash-hit',{v:-vn,part:sk?1:0});} else if(vn>-0.5)C.cnt[i]=true;
    const Fn=Math.max(0,kN*d*Math.min(6,1+d*d/0.0144)*n.y-cN*vn); /* stiffer the deeper it goes: a hard hit stops in the top few cm */ if(Fn<=0)continue; const Fp=_cbW.copy(n).multiplyScalar(Fn);
    // friction, capped at what stops the point this step (an uncapped regularised friction is explosive at 240 Hz under a big hit)
    const vt=vp.addScaledVector(n,-vn), mc=(sk?3:5)/h;
    if(sk){const va=vt.dot(ski), vs=_cbV2.copy(vt).addScaledVector(ski,-va), ls=vs.length();
      // a ski runs free along its length only on its base: lying on its edge or its top it scrapes like cloth
      const mA=CRASH.muSki+(CRASH.mu-CRASH.muSki)*Math.min(1,Math.max(0,(0.9-baseDown)/0.4));
      const fa=Math.min((digging&&Math.sign(P[2])===digging?CRASH.dig:mA)*Fn,mc*Math.abs(va)); Fp.addScaledVector(ski,-Math.sign(va)*fa);
      if(ls>1e-6){const fs=Math.min(CRASH.muSkiSide*Fn,mc*ls); Fp.addScaledVector(vs,-fs/ls);}}
    else {const lt=vt.length(); if(lt>1e-6){const ft=Math.min((CRASH.mu+CRASH.powDrag*Math.min(1,pw0)*0.5)*Fn,mc*lt); Fp.addScaledVector(vt,-ft/lt);}}
    F.add(Fp); T.add(_cbFt.crossVectors(r,Fp));}
  // powder swallows a sliding body; water stops it; air drag
  if(touch&&pw0>0.05)F.addScaledVector(C.v,-CRASH.powDrag*m*Math.min(1,pw0)*1.2);
  if(water){F.addScaledVector(C.v,-3*m); F.y+=0.8*m*g;}
  F.addScaledVector(C.v,-0.3*C.v.length());
  // integrate (semi-implicit): linear, then angular in the body frame (Euler's equations), then the orientation
  const vn0=C.v.dot(n); C.v.addScaledVector(F,h/m); if(C.v.length()>80)C.v.setLength(80);
  // snow gives back little: the body comes off the snow at no more than 35% of the speed it hit with, plus 2.5 m/s from a roll or a push (the springs on
  // a deep point can otherwise fling it, v38b)
  if(touch){const vn1=C.v.dot(n), cap=Math.max(0,-vn0)*0.35+2.5; if(vn1>Math.max(cap,vn0))C.v.addScaledVector(n,Math.max(cap,vn0)-vn1);}
  C.p.addScaledVector(C.v,h);
  _cbQi.copy(C.q).invert(); const tb=T.applyQuaternion(_cbQi), wb=_cbW.copy(C.w).applyQuaternion(_cbQi), I=CB_I;
  const Lx=I[0]*wb.x, Ly=I[1]*wb.y, Lz=I[2]*wb.z; // gyroscopic term w x (I w)
  wb.x+=h*(tb.x-(wb.y*Lz-wb.z*Ly))/I[0]; wb.y+=h*(tb.y-(wb.z*Lx-wb.x*Lz))/I[1]; wb.z+=h*(tb.z-(wb.x*Ly-wb.y*Lx))/I[2];
  C.w.copy(wb).applyQuaternion(C.q).multiplyScalar(1-0.08*h); if(C.w.length()>25)C.w.setLength(25);
  const wl=C.w.length(); if(wl>1e-9){_cbQ.setFromAxisAngle(_cbX.copy(C.w).divideScalar(wl),wl*h); C.q.premultiply(_cbQ).normalize();}
  // never under the snow: if the middle of the body ends up below it, lift it back and stop the fall (springs alone cannot catch a 70 m/s impact)
  const hc=H(C.p.x,C.p.z); if(C.p.y<hc+0.08){C.p.y=hc+0.08; if(C.v.y<0)C.v.y=0;}
  // trees, towers and buildings: bounce off, never through
  const t=nearTree(C.p.x,C.p.z);
  if(t){const nh=_cbV2.set(C.p.x-t[0],0,C.p.z-t[2]); if(nh.lengthSq()<1e-6)nh.set(-C.v.x,0,-C.v.z); if(nh.lengthSq()<1e-9)nh.set(1,0,0); nh.normalize(); const vn=C.v.dot(nh);
    if(vn<0){C.v.addScaledVector(nh,-(1+CRASH.bounce)*vn); C.v.x*=0.8; C.v.z*=0.8; C.w.multiplyScalar(0.7); if(-vn>2){C.hits++; BUS.emit('crash-hit',{v:-vn,part:0});}}
    C.p.addScaledVector(nh,0.6*h);}
  if(!cbOk(C.p)||!cbOk(C.v)||!cbOk(C.w)||!Number.isFinite(C.q.w)){C.on=false; S.crashed=0; respawn(); return;}
  crashRest(h,C.v.length()<0.55&&C.w.length()<1.1);}
// you are at the snow under the body, moving with it; get up after lying still for a moment, or on a key once you have slowed down
function crashRest(h,still){const C=CB;
  S.pos.set(C.p.x,H(C.p.x,C.p.z),C.p.z); S.vel.copy(C.v); S.crashed=Math.max(0.05,CRASH.maxT-C.t);
  const act=input.crouch||input.grab||input.pole||Math.abs(input.lean)>0.5||Math.abs(input.fore)>0.5; if(!act)C.armed=true;
  if(still)C.still+=h; else C.still=0;
  if((CRASH.autoUp>0&&C.still>=CRASH.getUp)||(C.armed&&act&&C.t>0.6&&C.v.length()<4)||C.t>=CRASH.maxT)crashGetUp();}
function crashGetUp(){const C=CB, x=C.p.x, z=C.p.z, n=normalAt(x,z,_cbN);
  const safe=CRASH.upWhere>0&&n.y>0.78&&!nearTree(x,z)&&!(rvAt(x,z)>=1&&RV.d<-0.3);
  C.on=false; C.upT=C.t; S.crashed=0;
  if(!safe){respawn(); BUS.emit('getup',{where:'safe spot'}); return;}
  // stand up where you stopped, skis across the fall line (on the side the skis were already pointing), not moving
  const fl=Math.atan2(n.x,n.z), ski=_cbA.set(0,0,1).applyQuaternion(C.q), a1=fl+Math.PI/2, a2=fl-Math.PI/2;
  const d1=Math.sin(a1)*ski.x+Math.cos(a1)*ski.z, d2=Math.sin(a2)*ski.x+Math.cos(a2)*ski.z;
  placeAt(x,z); S.psi=d1>=d2?a1:a2; S.safe.psi=S.psi; S.vel.set(0,0,0); groundQuat(S.qAir,0); BUS.emit('getup',{where:'here'});}
// the drawn body during a wipeout: from 40_body_pose updateSkier. Blended between physics steps like the rest of the locked physics.
const _cbdQ=new THREE.Quaternion(), _cbdP=new THREE.Vector3(), _cbdI=new THREE.Quaternion();
function crashBody(dt){const C=CB; if(!C.on){skier.position.copy(S.pos); return;} if(RAG.on){ragBody(dt); return;}
  const a=typeof PHYS!=='undefined'&&PHYSL.smooth>0?Math.min(1,Math.max(0,PHYS.acc*PHYSL.hz)):1;
  _cbdQ.slerpQuaternions(C.qP,C.q,a); _cbdP.lerpVectors(C.pP,C.p,a);
  const e=Math.max(0,1-C.t/0.2); if(e>0){_cbdQ.premultiply(_cbdI.identity().slerp(C.qo,e)); _cbdP.addScaledVector(C.po,e);}
  skier.quaternion.copy(_cbdQ); skier.position.set(0,-(CB_COM-0.46*C.fold),0).applyQuaternion(_cbdQ).add(_cbdP); // feet where the folded ski points are
  // limbs (v51, Kyle "make the eating shit more ragdolly"): arms, head and upper body are loose masses on weak springs, thrown by the tumble
  // itself (gravity, the body's lurches, and the spin flinging them outward) instead of a canned wave; RAG.k = how floppy (lower = looser)
  const RG=S.rag||(S.rag={o:[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],u:[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],vP:new THREE.Vector3(),init:false});
  const dd=Math.min(dt,1/30), qi=_cbdI.copy(C.q).invert(), gl=_cbX.set(0,-9.81,0).applyQuaternion(qi), al=_cbY.copy(C.v).sub(RG.init?RG.vP:C.v).multiplyScalar(1/Math.max(1e-3,dd)).applyQuaternion(qi), wl=_cbV2.copy(C.w).applyQuaternion(qi); RG.vP.copy(C.v); RG.init=true;
  al.clampLength(0,60); const k=CRASH.ragK, c=2*Math.sqrt(k)*CRASH.ragDamp, R0=[[0.3,0.45,0.25],[-0.3,0.45,0.25],[0,0.62,0],[0,0.35,0]]; // hands L/R, head, chest (body frame, from the centre of mass)
  for(let i=0;i<4;i++){const o=RG.o[i], u=RG.u[i], r=_cbP0.set(R0[i][0],R0[i][1],R0[i][2]).add(o), cf=_cbT.copy(wl).cross(_cbF.copy(wl).cross(r)).negate(); // centrifugal -w x (w x r)
    const s2=i<2?1:i===2?0.35:0.2; // the head and chest are stiffer than the arms
    _cbFt.copy(gl).sub(al).multiplyScalar(0.6).add(cf.multiplyScalar(0.8)).multiplyScalar(s2).addScaledVector(o,-k).addScaledVector(u,-c);
    u.addScaledVector(_cbFt,dd); o.addScaledVector(u,dd); const lim=i<2?0.55:0.35; if(o.length()>lim){o.setLength(lim); u.multiplyScalar(0.5);}}
  const still=Math.max(0,1-C.w.length()/1.5-C.v.length()/3); // once you stop: sprawled where they fell
  const B=S.fluid||fluidBody(dt); B.skiRoll=0; B.ar=0.35+0.3*Math.min(1,C.w.length()/4); B.wob=0; B.tw=RG.o[3].x*1.6; B.sw=RG.o[3].z*1.2; B.rgW=RG.o; B.hp=-RG.o[2].z*2.2; B.hr=RG.o[2].x*2.2;
  poseRider(rider,Math.min(1,0.5+0.4*C.fold+0.3*Math.max(-0.5,Math.min(0.5,-RG.o[3].y))),-0.2+RG.o[3].z*0.8*(1-still),RG.o[3].x*1.4,performance.now()/1000,null,B); B.rgW=null; driveMix(rider); clothStep(rider,dt);}
system('crash',{step:4,name:'Crashes: a real rigid-body wipeout, then get up where you stop',status:'live',live:true,
  settings:[['ragK','Crashes: how stiff your arms, head and body are while you tumble (lower = floppier ragdoll)',4,80,1],['ragDamp','Crashes: how quickly flung limbs settle (0.1 whippy, 1 heavy)',0.1,1,0.05],['mass','Crashes: body mass (kg; heavier carries further)',45,120,1],['mu','Crashes: how much your clothes grip the snow when you slide',0.1,1,0.01],
    ['muSki','Crashes: how freely a ski slides along its length',0,0.4,0.01],['muSkiSide','Crashes: how hard a ski grips sideways (catches and flips you)',0.1,1.5,0.05],
    ['powDrag','Crashes: how much powder swallows a sliding body',0,3,0.05],['stiff','Crashes: how hard the snow is (1 groomed)',0.4,2,0.05],
    ['bounce','Crashes: bounce off trees and towers (0 dead stop)',0,0.8,0.05],['trip','Crashes: how hard the fall throws you (0 just slump)',0,2,0.05],
    ['foldT','Crashes: how fast your legs give way (s)',0.1,1,0.05],['dig','Crashes: how hard diving tips or tails catch and throw you',0,3,0.1],
    ['getUp','Crashes: lie still this long before you get up (s)',0.2,3,0.1],['autoUp','Crashes: get up on your own (0 off: press a key)',0,1,1],
    ['upWhere','Crashes: get up where you stop (0 always back at the last safe spot)',0,1,1],['maxT','Crashes: longest a wipeout lasts before you are put back up (s)',3,15,0.5]]
   .map(([k,lab,mn,mx,st])=>({g:'Crashes',lab,mn,mx,st,get:()=>CRASH[k],set:v=>{CRASH[k]=v;CRASH.save();},def:CRASH_DEF[k]}))});
