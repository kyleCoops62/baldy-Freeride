// ---------- cloth: garments react to the physics ----------
// One spring-damper per outfit stands in for the loose fabric. Wind from your speed blows it back, your body's acceleration
// throws it around (it floats up as you leave the lip, slaps down on landing, swings out on a hard carve), spins flare it out,
// and fast air makes the hem and sleeves flutter. The shader moves only the loose parts: jacket hem, sleeves, pant legs.
const CLOTH_DEF={grabClear:0.15,amount:1,wind:1,press:1,swing:1,flutter:1,flare:1,stiff:55,bounce:0.32,tail:1,tailStiff:26,tailDamp:3.2,tailWake:0.35,tailSkin:0.08,tailFlutter:3,tailCone:60,tailCarry:0.9,tailAir:0.6,tailSideThigh:0.15,tailHang:1,clavicle:0.35,model:1,weave:0.12};
const CLOTH=sysStore('baldy.cloth',CLOTH_DEF);
// v76 (Kyle 11-28 "the main game doesn't have the new model"): outfit settings saved before the Blender rider became the default
// carried model:0 (the old uploaded rider) forever. Move everyone onto the Blender rider once; the setting still switches it back.
try{if(localStorage.getItem('baldy.riderV')!=='2'){CLOTH.model=1; CLOTH.save(); localStorage.setItem('baldy.riderV','2');}}catch(e){}
function clothState(){return {D:new THREE.Vector3(),V:new THREE.Vector3(),acc:new THREE.Vector3(0,-9.81,0),wacc:new THREE.Vector3(),u:{uCloth:{value:new THREE.Vector3()},uWdir:{value:new THREE.Vector3(0,0,-1)},uPress:{value:0},uFlut:{value:0},uFlare:{value:0},uT:{value:0},uHip:{value:1}},pv:new THREE.Vector3(),a:new THREE.Vector3(),init:false};}
// v42: the fabric moves AFTER skinning, in the outfit's own (object) frame, so the wind and inertia offsets point the same way in the world whatever
// the arms and legs are doing (they used to be added in the T-pose bind space, so a sleeve's offset turned with the arm). The air presses fabric
// on the side facing into it and billows it out on the side away (baggy pants flatten on the shins and balloon behind), and flutter ripples
// travel downwind, mostly on the sheltered side: lower pant legs and the sleeves from the elbow out.
function clothShader(mat,C,kind){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,C.u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCloth,uWdir; uniform float uFlut,uFlare,uT,uHip,uPress;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float clW=0.0, clF=0.0;
    { float ax=abs(position.x), y=position.y;
      ${kind===2?`float arm=step(0.2,ax)*step(1.2,y)+step(0.3,ax)*step(0.98,y)*(1.0-step(1.2,y)); float slv=arm*smoothstep(0.38,0.64,ax); clW=slv*0.8; clF=max(slv,clamp((uHip-0.05-y)/0.3,0.0,1.0)*(1.0-arm)*0.45);`
       :kind===1?`clW=smoothstep(0.66,0.26,y); clF=clW;`
       :`float arm=step(0.2,ax)*step(uHip+0.2,y)+step(0.3,ax)*step(uHip-0.05,y)*(1.0-step(uHip+0.2,y)); float hem=clamp((uHip+0.16-y)/0.34,0.0,1.0)*(1.0-arm); float slv=arm*clamp((ax-0.3)/0.3,0.0,1.0); clW=max(hem,slv*0.6); clF=clW;`} }`)
   .replace('#include <skinning_vertex>',`#include <skinning_vertex>
    if(clF>0.0){ vec3 n=normalize(objectNormal); float into=dot(n,uWdir);
      float ph=uT*(15.0+5.0*clF)-dot(transformed,uWdir)*21.0+position.x*9.0+position.z*5.0;
      float wav=sin(ph)*0.6+sin(ph*1.73+1.3)*0.4;
      ${kind===1?`vec3 rad=normalize(vec3(position.x-sign(position.x)*0.095,0.0,position.z-0.01)+1e-4); vec3 fn=rad;`:`vec3 rad=normalize(vec3(n.x,0.0,n.z)+1e-4); vec3 fn=n;`} /* v86: pant legs flare out from the leg's axis, not along the normal: the rolled-in hem band's normals point inward, so it was pulled in while the outside flared out (a ragged, ruffled hem) */
      transformed+=uCloth*clW + fn*(into*uPress*clW + wav*0.016*uFlut*clF*(0.35+0.65*max(0.0,into))) + rad*uFlare*clW; }`);};
  mat.customProgramCacheKey=()=>'cloth2_'+kind; mat.needsUpdate=true;}
const _cw=new THREE.Vector3(),_cq=new THREE.Quaternion(),_ca=new THREE.Vector3(),_cP=new THREE.Vector3(),_cO=new THREE.Quaternion(),_cS=new THREE.Vector3();
function clothStep(R,dt){const M=R.mix; if(!M||!M.cloth||dt<=0)return; const C=M.cloth; dt=Math.min(dt,1/30);
  if(!C.init){C.pv.copy(S.vel);C.init=true;}
  // body acceleration (world), smoothed a touch so single-frame spikes don't tear the fabric
  _ca.subVectors(S.vel,C.pv).divideScalar(dt); C.pv.copy(S.vel); if(!S.ground&&!S.crashed)_ca.y=Math.max(_ca.y,-g); C.a.lerp(_ca,Math.min(1,dt*20));
  _cq.copy(skier.quaternion).invert();
  // force on the fabric relative to you: -acceleration (inertia; in free fall gravity vanishes so the hem lifts) + air drag
  const F=_cw.copy(C.a).multiplyScalar(-0.012*CLOTH.swing);
  const wv=tmp3.copy(S.vel).multiplyScalar(-1); const ws=wv.length(); F.addScaledVector(wv,0.00055*ws*CLOTH.wind);
  F.applyQuaternion(_cq);
  const K=CLOTH.stiff, c=2*CLOTH.bounce*Math.sqrt(K);
  C.V.addScaledVector(F,K*dt).addScaledVector(C.D,-K*dt).addScaledVector(C.V,-c*dt); C.D.addScaledVector(C.V,dt);
  const L=C.D.length(), mx=0.14; if(L>mx){C.D.multiplyScalar(mx/L);C.V.multiplyScalar(0.5);}
  const amt=CLOTH.amount; C.u.uCloth.value.copy(C.D).multiplyScalar(amt);
  // skier frame -> the outfit's object frame (the skinned meshes' parent may be scaled or turned)
  const ob=M.body||M.drape&&M.drape.jacket; if(ob){ob.matrixWorld.decompose(_cP,_cO,_cS); _cO.invert().multiply(skier.quaternion); const sc=1/(_cS.x||1); C.u.uCloth.value.applyQuaternion(_cO).multiplyScalar(sc);
    C.u.uWdir.value.copy(wv).applyQuaternion(_cq).applyQuaternion(_cO); if(C.u.uWdir.value.lengthSq()>1e-8)C.u.uWdir.value.normalize();}
  C.u.uPress.value=0.028*Math.min(1,Math.pow(ws/25,2))*CLOTH.wind*CLOTH.press*amt/(ob?(_cS.x||1):1);
  C.u.uFlut.value=Math.min(1.3,Math.pow(ws/20,1.5))*CLOTH.flutter*amt*(S.ground?0.8:1.2);
  const spin=Math.abs(S.ground?(S.yawRate||0):(S.spinR||0)); C.u.uFlare.value=Math.min(0.06,spin*spin*0.0016)*CLOTH.flare*amt;
  C.u.uT.value=performance.now()/1000; C.u.uHip.value=MIX.hipsY;
  // the same forces, as an acceleration in your body's frame, for the jacket tail bones (tailStep): gravity, inertia, air drag
  C.acc.set(0,-g,0).addScaledVector(C.a,-CLOTH.swing).addScaledVector(wv,0.022*ws*CLOTH.wind).applyQuaternion(_cq);
  C.wacc.copy(wv).multiplyScalar(0.022*ws*CLOTH.wind).applyQuaternion(_cq);} // the air drag part alone: panels in your wake feel less of it
function aimBone(M,bn,parentWQ,D,Hn){
  const d=_va.copy(D).normalize(), h=_vb.copy(Hn).addScaledVector(d,-Hn.dot(d)); if(h.lengthSq()<1e-8)h.set(0,0,1).addScaledVector(d,-d.z); h.normalize();
  _mB.makeBasis(d,h,_vc.crossVectors(d,h)).multiply(M.aim[bn]);
  const wq=(M.WQ[bn]||(M.WQ[bn]=new THREE.Quaternion())).setFromRotationMatrix(_mB);
  M.b[bn].quaternion.copy(parentWQ).invert().multiply(wq); return wq;}
function setWQ(M,bn,parentWQ,wq){(M.WQ[bn]||(M.WQ[bn]=new THREE.Quaternion())).copy(wq); M.b[bn].quaternion.copy(parentWQ).invert().multiply(wq); return M.WQ[bn];}
function jointPos(M,bn,parent,out){return out.copy(M.b[bn].position).applyQuaternion(M.WQ[parent]).add(M.P[parent]);}
const _hsq=new THREE.Quaternion(),_hsq2=new THREE.Quaternion();
// v65 (Kyle "when you go for grabs your arm goes through your leg"): closest points between two segments, and the grab arm's clearance from
// both legs (thigh hip-knee, shin knee-ankle). The wrist is pushed out of the shin first (the hand closes on the ski's edge, not inside the
// boot), then the elbow's bend direction turns away from whatever leg the upper arm or forearm passes through and the IK is solved again.
const _gc=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
function segClosest(a0,a1,b0,b1,pa,pb){const d1=_gc[0].subVectors(a1,a0), d2=_gc[1].subVectors(b1,b0), r=_gc[2].subVectors(a0,b0), a=d1.dot(d1), e=d2.dot(d2), f=d2.dot(r);
  let s=0,t=0; if(a<1e-9&&e<1e-9){} else if(a<1e-9){t=Math.min(1,Math.max(0,f/e));} else {const c=d1.dot(r); if(e<1e-9){s=Math.min(1,Math.max(0,-c/a));} else {const b=d1.dot(d2), den=a*e-b*b;
    s=den>1e-9?Math.min(1,Math.max(0,(b*f-c*e)/den)):0; t=(b*s+f)/e; if(t<0){t=0; s=Math.min(1,Math.max(0,-c/a));} else if(t>1){t=1; s=Math.min(1,Math.max(0,(b-c)/a));}}}
  pa.copy(a0).addScaledVector(d1,s); pb.copy(b0).addScaledVector(d2,t); return pa.distanceTo(pb);}
function grabClear(M,S,sh,wr,eh,el){ const C=CLOTH.grabClear, legs=[M.legP.Left,M.legP.Right], pa=_gc[3], pb=_gc[4];
  for(const L of legs)for(const [b0,b1] of [[L.hip,L.knee],[L.knee,L.ank]]){const d=segClosest(wr,wr,b0,b1,pa,pb); if(d<C*0.9&&d>1e-5)wr.addScaledVector(pa.sub(pb),(C*0.9-d)/d);}
  for(let it=0;it<28;it++){ let pushX=0,pushY=0,pushZ=0,worst=0;
    for(const L of legs)for(const [b0,b1] of [[L.hip,L.knee],[L.knee,L.ank]])for(const [a0,a1] of [[sh,el],[el,wr]]){const d=segClosest(a0,a1,b0,b1,pa,pb); if(d<C&&d>1e-5){const k=(C-d)/d; pushX+=(pa.x-pb.x)*k; pushY+=(pa.y-pb.y)*k; pushZ+=(pa.z-pb.z)*k; worst=Math.max(worst,C-d);}}
    if(worst<0.005)break; if(sh.distanceTo(wr)>0.95*(M.A[S][0]+M.A[S][1]))wr.z+=(wr.z>-0.1?1:-1)*Math.min(0.015,worst); /* arm straight: no bend can dodge, so slide the hand along the ski (toward the tip, or the tail for tail grabs) */ const el2=eh.length()||1; eh.x+=pushX*12*el2; eh.y+=pushY*12*el2; eh.z+=pushZ*12*el2; el=ik(sh,wr,M.A[S][0],M.A[S][1],eh,_jk);}
  return el;}
function driveMix(R){const M=R.mix; if(!M||window.__nodrive)return; const b=M.b,bw=M.bindWQ;
  if(!R.npcCol)for(const [k,src] of [['jacket',MAT.jacketBody],['puff',MAT.puffBody],['pants',MAT.pants],['gloves',MAT.gloves],['glovesD',MAT.gloves]])if(M.mat[k])M.mat[k].color.copy(src.color);
  const pelQ=R.pelvis.quaternion, torQ=R.torso.quaternion, headQ=R.headG.quaternion, I=_mq2.identity();
  const P=M.P; const hp=(P.Hips||(P.Hips=new THREE.Vector3())).copy(R.pelvis.position); hp.y+=M.hipDY; b.Hips.position.copy(hp);
  setWQ(M,'Hips',I,_mq.copy(pelQ).multiply(bw.Hips));
  let par='Hips'; const sp=['Spine','Spine1','Spine2'];
  sp.forEach((n,i)=>{P[n]=P[n]||new THREE.Vector3(); jointPos(M,n,par,P[n]); setWQ(M,n,M.WQ[par],_mq.slerpQuaternions(pelQ,torQ,(i+1)/3).multiply(bw[n])); par=n;});
  P.Neck=P.Neck||new THREE.Vector3(); jointPos(M,'Neck','Spine2',P.Neck); setWQ(M,'Neck',M.WQ.Spine2,_mq.slerpQuaternions(torQ,headQ,0.5).multiply(bw.Neck));
  P.Head=P.Head||new THREE.Vector3(); jointPos(M,'Head','Neck',P.Head);
  // head steadies toward where you're going: less pitch and roll than the torso, like a real rider spotting the line
  _mq.copy(headQ); if(R===rider&&FEEL.headSteady>0&&!S.crashed){const vh=Math.hypot(S.vel.x,S.vel.z); if(vh>2){_hsq.setFromAxisAngle(Y,Math.atan2(S.vel.x,S.vel.z)); _hsq2.copy(skier.quaternion).invert().multiply(_hsq); _mq.slerp(_hsq2,FEEL.headSteady*(S.ground?0.55:0.3*(1-Math.min(1,((S.fluid&&S.fluid.tk)||0)+((S.fluid&&S.fluid.spW)||0))))*Math.min(1,(vh-2)/6));}}
  setWQ(M,'Head',M.WQ.Neck,_mq.multiply(bw.Head));
  for(const S of ['Left','Right']){const sg=M.side[S];
    // legs: two-bone IK from the hip joint to the ankle inside the boot, knee bending where the physics body's knee goes
    const L=R.legs.find(l=>Math.sign(l.sx)===sg)||R.legs[0];
    const hip=P[S+'UpLeg']=P[S+'UpLeg']||new THREE.Vector3(); jointPos(M,S+'UpLeg','Hips',hip);
    const ank=_jt.copy(L.ankle); ank.y+=M.ankleY-0.26;
    const kh=_jh.subVectors(L.knee,_jm.addVectors(L.hip,L.ankle).multiplyScalar(0.5)); if(kh.lengthSq()<1e-6)kh.set(0,0,1);
    const knee=ik(hip,ank,M.L[S][0],M.L[S][1],kh,_jk);
    const wUp=aimBone(M,S+'UpLeg',M.WQ.Hips,_jp.subVectors(knee,hip),kh);
    const wLeg=aimBone(M,S+'Leg',wUp,_jp.subVectors(ank,knee),kh);
    setWQ(M,S+'Foot',wLeg,R.walk&&R.walk.amp>0.005?bw[S+'Foot']:_mq.copy(L.foot.quaternion).multiply(bw[S+'Foot'])); // the foot rolls with its boot and ski on edge (31_rider_pose skiRoll)
    const LP=(M.legP=M.legP||{})[S]||(M.legP[S]={hip:new THREE.Vector3(),knee:new THREE.Vector3(),ank:new THREE.Vector3()}); LP.hip.copy(hip); LP.knee.copy(knee); LP.ank.copy(ank);}
  for(const S of ['Left','Right']){const sg=M.side[S];
    // arms: shoulder follows the chest; wrist goes where the body's hand goes, scaled to this arm length
    const A=R.arms.find(a=>Math.sign(a.sx)===sg)||R.arms[0];
    // the collarbone drops a little as the arm comes down (v43): the rig is bound in a T-pose, and with a fixed collarbone the top of the
    // shoulder, weighted between it and the arm, bunched up into a hump under the jacket once the arms hung down
    const ad=_jp.subVectors(A.el,A.sh); const al=ad.length(); let shDrop=0; if(al>1e-4){const td=_jm.set(0,-1,0).applyQuaternion(torQ); shDrop=Math.asin(Math.max(-1,Math.min(1,ad.dot(td)/al)));} if(M.bindDrop)shDrop-=M.bindDrop[S]||0;
    _hsq.setFromAxisAngle(_jm.set(0,0,1).applyQuaternion(torQ),-sg*CLOTH.clavicle*shDrop);
    const shQ=setWQ(M,S+'Shoulder',M.WQ.Spine2,_mq.copy(_hsq).multiply(torQ).multiply(bw[S+'Shoulder']));
    P[S+'Shoulder']=P[S+'Shoulder']||new THREE.Vector3(); jointPos(M,S+'Shoulder','Spine2',P[S+'Shoulder']);
    const sh=P[S+'Arm']=P[S+'Arm']||new THREE.Vector3(); jointPos(M,S+'Arm',S+'Shoulder',sh);
    const wr=_jt.subVectors(A.wr,A.sh).multiplyScalar(M.armK).add(sh); if(A.gw>0)wr.lerp(A.wr,A.gw); // a grab goes to the ski itself, not to a point scaled to this arm (the hand stopped short of the ski)
    const eh=_jh.subVectors(A.el,_jm.addVectors(A.sh,A.wr).multiplyScalar(0.5)); if(eh.lengthSq()<1e-6)eh.set(sg*0.7,-0.3,-1).applyQuaternion(torQ);
    let el=ik(sh,wr,M.A[S][0],M.A[S][1],eh,_jk); if(A.gw>0&&CLOTH.grabClear>0)el=grabClear(M,S,sh,wr,eh,el); // v65: a grab's arm goes round the legs, not through them
    const wA=aimBone(M,S+'Arm',shQ,_jp.subVectors(el,sh),eh);
    const wF=aimBone(M,S+'ForeArm',wA,_jp.subVectors(wr,el),eh);
    const hd=_jp.subVectors(wr,el).normalize(); hd.y-=0.25; const palm=_jm.set(-sg,-0.35,0.15).applyQuaternion(torQ);
    aimBone(M,S+'Hand',wF,hd,palm);
    // pole: grip in this hand, tip where the body planted it
    const hand=_jm.copy((b[S+'HandMiddle1']||b[S+'Hand'].children[0]).position).multiplyScalar(0.55).applyQuaternion(M.WQ[S+'Hand']).add(_jh.copy(wr));
    A.pole.position.copy(hand); if(A.tip)A.pole.quaternion.setFromUnitVectors(_up,_jp.subVectors(hand,A.tip).normalize());
  }
  tailStep(R,M);
}
// ---------- jacket tail: 8 bone chains round the hips (Blender rider only), each a 2-link pendulum in your body's frame ----------
// Rest shape = the draped jacket. Forces: gravity relative to how your hips are tilted (crouch and the back hangs straight down
// instead of sticking out), inertia and wind (clothStep), spin flare. The thighs push the front panels out of the way; the
// neighbours hold the ring together so it doesn't fold through itself. NPCs and the menu rider run it too (16 points, cheap).
const TAILD=['F','FL','L','BL','B','BR','R','FR'], _tq3=new THREE.Quaternion(),_tq4=new THREE.Quaternion(),_tq5=new THREE.Quaternion(), _tq=new THREE.Quaternion(),_tq2=new THREE.Quaternion(),_tv=new THREE.Vector3(),_tw9=new THREE.Vector3(),_tacc=new THREE.Vector3(),_tx0=new THREE.Vector3(),_tdx=new THREE.Vector3(),_tg=new THREE.Vector3(),_tk=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
function tailInit(M){ if(M.tail!==undefined)return M.tail; if(!M.b.HemF1||!M.b.HemF3)return M.tail=null;
  const bw=M.bindWQ, bp=M.bindPos, hi=bw.Hips.clone().invert();
  const off=k=>bp[k].clone().sub(bp.Hips).applyQuaternion(hi);
  const near=(p,a,b,out)=>{const ab=new THREE.Vector3().subVectors(b,a), t=Math.max(0,Math.min(1,new THREE.Vector3().subVectors(p,a).dot(ab)/ab.lengthSq())); return out.copy(a).addScaledVector(ab,t);};
  // the plane through both thighs (hip joints + mid-knee): front panels stay in front of it, lying over the thighs in a crouch
  const tp=(hl,hr,kl,kr,out)=>out.crossVectors(_tv.subVectors(hr,hl),_tw9.addVectors(kl,kr).multiplyScalar(0.5).sub(_tk[4].addVectors(hl,hr).multiplyScalar(0.5))).normalize();
  const n0=tp(bp.LeftUpLeg,bp.RightUpLeg,bp.LeftLeg,bp.RightLeg,new THREE.Vector3()), flip=n0.z<0?-1:1, hm=bp.LeftUpLeg.clone().add(bp.RightUpLeg).multiplyScalar(0.5);
  const ch=TAILD.map(d=>{const n=[1,2,3].map(i=>'Hem'+d+i), c={n,off:n.map(off),L:[bp[n[1]].distanceTo(bp[n[0]]),bp[n[2]].distanceTo(bp[n[1]])],
      rel:[hi.clone().multiply(bw[n[0]]),bw[n[0]].clone().invert().multiply(bw[n[1]])], bv:bp[n[2]].clone().sub(bp[n[1]]).applyQuaternion(bw[n[0]].clone().invert()),
      pos0:M.b[n[0]].position.clone(), root:new THREE.Vector3(), bo:[1,2].map(j=>bp[n[j]].clone().sub(bp[n[0]])), rp:[new THREE.Vector3(),new THREE.Vector3()], q:new THREE.Quaternion(),
      // front panels lie on the thighs and move with them; the sides half; the back hangs from the hips
      thigh:{F:[1,0.5],FL:[1,0],FR:[1,1],L:[CLOTH.tailSideThigh,0],R:[CLOTH.tailSideThigh,1],BL:[0,0],B:[0,0],BR:[0,0]}[d], x:[new THREE.Vector3(),new THREE.Vector3()],v:[new THREE.Vector3(),new THREE.Vector3()],r:[],side:[],s0:[],ax:new THREE.Vector3()};
    // per joint (root, middle, tip): how close it sits to each thigh at bind (never pushed further in than that), which side of
    // each thigh it is on (in the thigh bone's frame, so a panel in front of the thigh rides over it), and its distance in front of the thigh plane
    for(const p of n.map(k=>bp[k])){c.r.push(Math.min(...['Left','Right'].map(S=>p.distanceTo(near(p,bp[S+'UpLeg'],bp[S+'Leg'],_tk[0])))));
      c.side.push(['Left','Right'].map(S=>p.clone().sub(near(p,bp[S+'UpLeg'],bp[S+'Leg'],_tk[0])).normalize().applyQuaternion(bw[S+'UpLeg'].clone().invert())));
      c.s0.push(flip*n0.dot(_tv.subVectors(p,hm)));
      const o=p.clone().sub(bp.Hips).applyQuaternion(hi); c.h0=c.h0||[]; c.h0.push([o.x,o.z]);} // where it sits round the hips (their own frame): the body is inside
    return c;});
  const ring=[1,2].map(j=>ch.map((c,i)=>bp[c.n[j]].distanceTo(bp[ch[(i+1)%8].n[j]])));
  return M.tail={ch,ring,init:false,t:0,tp,flip,n:new THREE.Vector3(),hm:new THREE.Vector3(),lift:[0,0],dl:TAILD.map(()=>new THREE.Vector3())};}
// keep joint j of a chain clear of the thighs: in front of the thigh plane if it started there, on its own side of each thigh, outside it
function tailPush(T,M,ch,j,x,v,hL,hR,kL,kR){
  // the hips and belly: a panel stays at least 60% as far out from the hips' centre (front/back and sideways) as it hung at bind
  for(let a=0;a<2;a++){const s0=ch.h0[j][a]; if(Math.abs(s0)<0.05)continue; const ax=_tg.set(a?0:1,0,a?1:0).applyQuaternion(T.Wb), need=Math.sign(s0)*Math.min(0.6*Math.abs(s0),0.11), sd=ax.dot(_tv.subVectors(x,T.hp));
    if(sd*Math.sign(s0)<need*Math.sign(s0)){x.addScaledVector(ax,need-sd); if(v){const vn=v.dot(ax)*Math.sign(s0); if(vn<0)v.addScaledVector(ax,-vn*Math.sign(s0));}}}
  if(ch.s0[j]>0.03){const need=Math.min(0.6*ch.s0[j],0.115), sd=T.n.dot(_tv.subVectors(x,T.hm)); if(sd<need){x.addScaledVector(T.n,need-sd); if(v){const vn=v.dot(T.n); if(vn<0)v.addScaledVector(T.n,-vn);}}}
  // both thighs judge the same point and their pushes add up (one after the other shoved a panel between the thighs to one side)
  const x0=_tx0.copy(x), dx=_tdx.set(0,0,0);
  for(let li=0;li<2;li++){const A=li?hR:hL, B=li?kR:kL, ab=_tv.subVectors(B,A), t=Math.max(0,Math.min(1,_tw9.subVectors(x0,A).dot(ab)/ab.lengthSq())); const q=_tw9.copy(A).addScaledVector(ab,t), d=_tk[2].subVectors(x0,q), rr=Math.min(ch.r[j],0.13)+0.006; /* a thigh in baggy pants, or less if the joint sat closer at bind */
    if(t<0.12||d.length()>rr*2.2)continue; /* only along the thigh itself: at the hip joint the pelvis and the rest shape hold the fabric */
    const sd=_tg.copy(ch.side[j][li]).applyQuaternion(M.WQ[li?'RightUpLeg':'LeftUpLeg']); sd.addScaledVector(ab,-sd.dot(ab)/ab.lengthSq()).normalize();
    const k=d.dot(sd); let l=d.length();
    if(k<0){d.copy(sd).multiplyScalar(rr); l=rr;} // swept to the wrong side: back over the top, onto its own side
    else if(l<rr){if(l<1e-5)d.copy(sd);else d.multiplyScalar(1/l); d.multiplyScalar(rr);}
    if(k<0||l<rr){if(v){const vn=v.dot(sd); if(vn<0)v.addScaledVector(sd,-vn);} dx.add(q.add(d).sub(x0));}}
  x.add(dx);}
const _tcA=new THREE.Vector3(), _tcB=new THREE.Vector3(), _tfB=new THREE.Vector3(), _tfG=new THREE.Vector3(), _tfQ=new THREE.Quaternion();
function tailCone(base,x,v,rest,L){const r=_tcA.copy(rest).normalize(), d=_tcB.subVectors(x,base); const l=d.length(); if(l<1e-6)return; d.divideScalar(l);
  const c=d.dot(r), cm=Math.cos(CLOTH.tailCone*Math.PI/180); if(c>=cm)return;
  d.addScaledVector(r,-c); const pl=d.length(); if(pl<1e-6)d.set(1,0,0).cross(r); d.normalize(); /* the way it swung, kept, but only cone degrees from rest */
  x.copy(base).addScaledVector(r,cm*L).addScaledVector(d,Math.sqrt(1-cm*cm)*L); if(v){const vo=v.dot(d); if(vo>0)v.addScaledVector(d,-vo);}}
function tailStep(R,M){const T=tailInit(M); if(!T)return; const now=performance.now()/1000; let dt=now-T.t; T.t=now;
  const W=M.WQ.Hips, hp=M.P.Hips, amt=Math.min(2,Math.max(0,CLOTH.tail*CLOTH.amount));
  // the hips' own frame carries the rest shape; gravity "as worn" is the down direction carried by the hips at bind
  _tq.copy(W).multiply(_tq2.copy(M.bindWQ.Hips).invert());
  const acc=(R===rider&&M.cloth)?M.cloth.acc:_tacc.set(0,-g,0); // NPCs and the menu rider: gravity only
  const spin=R===rider?Math.abs(S.ground?(S.yawRate||0):(S.spinR||0)):0, flare=Math.min(14,spin*spin*0.35)*CLOTH.flare;
  const K=CLOTH.tailStiff, c=CLOTH.tailDamp, rest=(o,out)=>out.copy(o).applyQuaternion(W).add(hp);
  const qL=_tq3.copy(M.WQ.LeftUpLeg).multiply(_tq4.copy(M.bindWQ.LeftUpLeg).invert()), qR=_tq5.copy(M.WQ.RightUpLeg).multiply(_tq4.copy(M.bindWQ.RightUpLeg).invert());
  // thighs, from the leg loop above (hip joint -> knee)
  const kL=jointPos(M,'LeftLeg','LeftUpLeg',_tk[0]), kR=jointPos(M,'RightLeg','RightUpLeg',_tk[1]), hL=M.P.LeftUpLeg, hR=M.P.RightUpLeg;
  const wa=(R===rider&&M.cloth&&M.cloth.wacc)?M.cloth.wacc:_tk[3].set(0,0,0), wl=wa.length();
  const lt=T.lift; for(let i=0;i<2;i++){_tv.subVectors(i?kR:kL,i?hR:hL).normalize(); const u=Math.min(1,Math.max(0,(1+_tv.y-0.45)/0.45)); lt[i]=u*u*(3-2*u);} // 0 thigh down to ~57° below level (a carve crouch), 1 level (tuck)
  T.tp(hL,hR,kL,kR,T.n).multiplyScalar(T.flip); T.hm.addVectors(hL,hR).multiplyScalar(0.5); T.Wb=W; T.hp=hp;
  // gravity + inertia, felt by the fabric (v41). The rest shape is the jacket as worn, so only what differs from riding balanced moves it: on the
  // snow that is the change in the forces (edge changes, landings, pumps) (the steady pull is balanced along your body: a carve's sideways pull is not felt; a hips pitch is handled by the drape itself, below) (the drawn pose doesn't always lean as far as the physics,
  // the drawn pose doesn't always lean as far as the physics, which left the sides swung out 25 cm all through a carve). In the air the missing gravity floats it.
  {const base=_tfB.copy(acc).sub(wa), gnd=R===rider?(S.ground||S.rail?1:0):1, k=1-Math.exp(-Math.min(Math.max(dt,0),0.05)/0.35);
   if(!T.lp){T.lp=base.clone(); T.gnd=gnd; T.f0=new THREE.Vector3();} T.gnd+=(gnd-T.gnd)*Math.min(1,Math.max(dt,0)*8); if(gnd)T.lp.lerp(base,k); else T.lp.lerp(_tw9.set(0,-g,0).applyQuaternion(_tq),k);
   T.f0.subVectors(base,T.lp).multiplyScalar(T.gnd).addScaledVector(_tw9.subVectors(base,_tfG.set(0,-g,0).applyQuaternion(_tq)),(1-T.gnd)*CLOTH.tailAir);}
  {const hd=_tcA.set(0,-1,0).applyQuaternion(_tq), wd=_tcB.set(0,-1,0).applyQuaternion(_tfQ.copy(R.root.quaternion).invert()), hx=_tw9.set(1,0,0).applyQuaternion(_tq); wd.addScaledVector(hx,-wd.dot(hx)).normalize(); /* fore/aft only: a carve's lean is balanced */ (T.hq||(T.hq=new THREE.Quaternion())).setFromUnitVectors(hd,wd);}
  // chain roots sit on the hips, but a lifted thigh shoves them up and out (the jacket bunches over the hip crease)
  for(const ch of T.ch){rest(ch.off[0],ch.root); if(amt>0)tailPush(T,M,ch,0,ch.root,null,hL,hR,kL,kR);
    // this panel's frame: the hips', turned toward its thigh's; its rest joints hang from the (pushed) root in that frame
    const [wt,side]=ch.thigh; ch.q.copy(_tq); if(wt>0)ch.q.slerp(_tq4.copy(qL).slerp(qR,side),wt);
    for(const j of [0,1])ch.rp[j].copy(ch.bo[j]).applyQuaternion(ch.q).add(ch.root);
    // the drape hangs (v42b): when the hips pitch or roll (a tuck, a landing squash), the panels that don't lie on a thigh hang toward real
    // gravity instead of turning with the hips (the upper link half way, the lower 85%), so the back covers the seat at once instead of
    // standing out like a skirt until the springs catch up
    if(T.hq){const hk=(1-wt)*CLOTH.tailHang*(0.5+0.5*Math.max(0,-ch.h0[2][1]/(Math.hypot(ch.h0[2][0],ch.h0[2][1])||1))); /* the back hangs fully, the sides half (they join the front panels on the thighs) */ if(hk>0){const p0=_tfB.copy(ch.rp[0]), l1=_tfG.subVectors(ch.rp[1],p0);
      ch.rp[0].sub(ch.root).applyQuaternion(_tfQ.identity().slerp(T.hq,0.5*hk)).add(ch.root); l1.applyQuaternion(_tfQ.identity().slerp(T.hq,0.85*hk)); ch.rp[1].copy(ch.rp[0]).add(l1);}}
    // outside forces on this panel (constant over the frame): gravity beyond what the draped rest shape already shows (bind pose, in
    // the hips' frame), inertia and air drag. Panels behind you sit in your wake and feel only part of the wind; fabric lying on a
    // lifted thigh (tuck) rides with it, so the forces barely move it: nothing drags it into your lap or shoves the ring out at the hips.
    const lift=lt[0]+(lt[1]-lt[0])*side, hold=wt*lift; _tv.subVectors(ch.rp[1],hp); _tv.y=0; const ol=_tv.length(); if(ol>1e-4)_tv.divideScalar(ol); (ch.o||(ch.o=new THREE.Vector3())).copy(_tv); /* outward, round the hips */
    // air on the fabric (v41): only the wind across a panel moves it. Into the wind it presses the panel onto you (the thighs and hips hold it);
    // behind you the panel is in your wake and the air only sucks it out a little and makes it flutter. (The whole drag used to push every panel
    // straight back, so at speed the tail blew up off the seat 0.4 m, like a cropped jacket.)
    const wn=ol>1e-4?wa.dot(_tv):0; ch.ax.copy(T.f0).addScaledVector(_tv,(wn<0?wn:wn*CLOTH.tailWake*0.35)-CLOTH.tailSkin*wn).addScaledVector(wa,CLOTH.tailSkin).multiplyScalar(1-0.85*hold);
    ch.fl=Math.min(1.5,wl/9)*(1-0.85*hold);}
  if(!T.init||!(dt>0)||dt>0.5){for(const ch of T.ch)for(const j of [0,1]){ch.x[j].copy(ch.rp[j]);ch.v[j].set(0,0,0);} T.init=true; dt=0;}
  // the fabric is carried with the hips (v41): when you drop into a crouch or twist, the tail moves with your body like a worn jacket, and only the
  // outside forces (gravity, your speed changing, the air, spins) swing it. Free-floating, it lagged a crouch by up to 25 cm and stood up off the hips.
  else if(T.pW){const k=Math.min(1,Math.max(0,CLOTH.tailCarry)), dq=_tq2.copy(W).multiply(_tq4.copy(T.pW).invert());
    for(const ch of T.ch)for(const j of [0,1]){const x=ch.x[j], c=_tk[2].subVectors(x,T.pH).applyQuaternion(dq).add(hp); x.lerp(c,k);}}
  (T.pW||(T.pW=new THREE.Quaternion())).copy(W); (T.pH||(T.pH=new THREE.Vector3())).copy(hp);
  dt=Math.min(dt,1/30); const n=dt>0?Math.max(1,Math.ceil(dt*120)):0, h=n?dt/n:0;
  for(let it=0;it<n;it++){ T.tf=(T.tf||0)+h;
    for(const ch of T.ch){const axc=ch.ax;
      for(const j of [0,1]){const x=ch.x[j],v=ch.v[j], r=ch.rp[j];
        // spring back to the draped shape + outside forces + flare outward from the hips' axis
        const f=_tw9.subVectors(r,x).multiplyScalar(K).add(axc).addScaledVector(v,-c);
        if(flare>0){const o=_tk[2].copy(r).sub(hp); o.y=0; const l=o.length(); if(l>1e-4)f.addScaledVector(o,flare*(j+1)*0.5/l);}
        if(j===1&&ch.fl>0.02){const ci=T.ch.indexOf(ch), ph=T.tf*6.283*(6.5+ci*0.83)+ci*1.7; f.addScaledVector(ch.o,CLOTH.tailFlutter*ch.fl*ch.fl*(Math.sin(ph)+0.5*Math.sin(ph*2.3+0.6)));} /* flutter: the hem snaps in the airflow, more the faster you go */
        v.addScaledVector(f,h); x.addScaledVector(v,h);}}
    // the ring of panels holds together, softly (no folding through each other, no splitting apart)
    // (all links measured first, then moved together: going round the ring one link at a time pulled the hem to one side)
    // With the thighs up (tuck) the front panels ride on them while the sides hang, so the hem opens at the side seams like a real
    // jacket's vents instead of the front hauling the sides up onto the hips.
    const vent=1.4+2*Math.max(T.lift[0],T.lift[1]); /* every link of a front panel: they ride on separate thighs */
    for(const j of [0,1]){const dl=T.dl; for(const d of dl)d.set(0,0,0);
      for(let i=0;i<8;i++){const a=T.ch[i].x[j], b=T.ch[(i+1)%8].x[j], d0=T.ring[j][i]; _tv.subVectors(b,a); const l=_tv.length()||1e-6;
        const tgt=Math.max(d0*0.6,Math.min(d0*(TAILD[i][0]==='F'||TAILD[(i+1)%8][0]==='F'?vent:1.4),l)); if(tgt!==l){_tv.multiplyScalar((l-tgt)/l*0.25); dl[i].add(_tv); dl[(i+1)%8].sub(_tv);}}
      for(let i=0;i<8;i++)T.ch[i].x[j].add(dl[i]);}
    // thighs, then the fabric's lengths last (joint 1 from the chain root, joint 2 from joint 1)
    for(const ch of T.ch){for(const j of [0,1])tailPush(T,M,ch,j+1,ch.x[j],ch.v[j],hL,hR,kL,kR);
      for(const j of [0,1]){const a=j?ch.x[0]:ch.root, x=ch.x[j]; _tv.subVectors(x,a); const l=_tv.length()||1e-6; x.copy(a).addScaledVector(_tv,ch.L[j]/l);}
      // fabric doesn't fold back on itself: the lower link bends at most ~70° from the upper one
      const e1=_tv.subVectors(ch.x[0],ch.root).normalize(), e2=_tw9.subVectors(ch.x[1],ch.x[0]).normalize(), dc=e1.dot(e2);
      if(dc<0.34){e2.addScaledVector(e1,(0.34-dc)*1.6).normalize(); ch.x[1].copy(ch.x[0]).addScaledVector(e2,ch.L[1]);}
      // and never swings further than CLOTH.tailCone from its draped shape: a panel can blow out and flare, but not flip up over the hips
      // or knot round its neighbours (v41: after a landing or hard carves the ring could stay tangled, the hem showing as an orange hoop round the pants)
      tailCone(ch.root,ch.x[0],ch.v[0],_tk[2].subVectors(ch.rp[0],ch.root),ch.L[0]); tailCone(ch.x[0],ch.x[1],ch.v[1],_tk[2].subVectors(ch.rp[1],ch.rp[0]),ch.L[1]);}
  }
  // pose the bones: root moved by the thighs, then aim each link at the simulated joint (blended with the rest shape by Jacket tail swing)
  for(const ch of T.ch){const r0=ch.root, r1=_tk[0].copy(ch.rp[0]);
    M.b[ch.n[0]].position.copy(ch.pos0).add(_tk[1].subVectors(r0,rest(ch.off[0],_tk[1])).applyQuaternion(_tq2.copy(W).invert()));
    const x1=_tv.copy(r1).lerp(ch.x[0],amt); const d0=rest(ch.off[1],_tw9).sub(rest(ch.off[0],_tk[1])).normalize(); /* the bone's own rest direction under the hips */ const d1=x1.sub(r0).normalize();
    const w1=setWQ(M,ch.n[0],W,_tq2.setFromUnitVectors(d0,d1).multiply(_tq.copy(W).multiply(ch.rel[0])));
    const p1=_tk[1].copy(r0).addScaledVector(d1,ch.L[0]), r2=_tk[0].copy(ch.bv).applyQuaternion(w1).add(p1).lerp(ch.x[1],amt);
    const e0=_tw9.copy(ch.bv).applyQuaternion(w1).normalize(), e1=r2.sub(p1).normalize();
    setWQ(M,ch.n[1],w1,_tq2.setFromUnitVectors(e0,e1).multiply(_tq.copy(w1).multiply(ch.rel[1])));}
}

const rider=buildRider(); const skier=rider.root; scene.add(skier);
for(const m of rider.st.pack.on)m.layers.set(3); sun.shadow.camera.layers.enable(3); // pack + straps: hidden from the chest cam (they'd hang in front of the lens)
const skis=rider.skis, head={get visible(){return rider.mix?rider.mix.headGroup.visible:rider.headG.visible},set visible(v){if(rider.mix){rider.mix.headGroup.visible=v;if(rider.mix.face)rider.mix.face.visible=v;if(rider.mix.gear)rider.mix.gear.visible=v;if(rider.mix.gloveTP){rider.mix.gloveTP.visible=v;if(rider.mix.gloveFP)rider.mix.gloveFP.visible=!v;}}else rider.headG.visible=v},getWorldPosition:o=>rider.head.getWorldPosition(o)};
const goggles={visible:true};
function setSkiType(id){prefs.ski=id;SK=skiTune(SKIS[id]);savePrefs();
  for(const R of [rider,pvRider])if(R)R.skis.forEach(s=>{s.geometry.dispose();s.geometry=skiGeometry(SK);});
  document.getElementById('pvlabel').textContent=`${SK.name} skis · ${Math.round(SK.len*100)} cm${SK.flex>0.2?' · stiff':SK.flex<-0.2?' · soft':''}`;}

