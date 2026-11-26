// ---------- cloth: garments react to the physics ----------
// One spring-damper per outfit stands in for the loose fabric. Wind from your speed blows it back, your body's acceleration
// throws it around (it floats up as you leave the lip, slaps down on landing, swings out on a hard carve), spins flare it out,
// and fast air makes the hem and sleeves flutter. The shader moves only the loose parts: jacket hem, sleeves, pant legs.
const CLOTH_DEF={amount:1,wind:1,swing:1,flutter:1,flare:1,stiff:55,bounce:0.32};
const CLOTH=sysStore('baldy.cloth',CLOTH_DEF);
function clothState(){return {D:new THREE.Vector3(),V:new THREE.Vector3(),u:{uCloth:{value:new THREE.Vector3()},uFlut:{value:0},uFlare:{value:0},uT:{value:0},uHip:{value:1}},pv:new THREE.Vector3(),a:new THREE.Vector3(),init:false};}
function clothShader(mat,C,kind){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,C.u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCloth; uniform float uFlut,uFlare,uT,uHip;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    { float ax=abs(position.x); float w;
      ${kind===0?`float arm=step(0.2,ax)*step(uHip+0.2,position.y); float hem=clamp((uHip+0.16-position.y)/0.34,0.0,1.0)*(1.0-arm); float slv=arm*clamp((ax-0.3)/0.3,0.0,1.0); w=max(hem,slv*0.6);`
                :`w=clamp((uHip-0.2-position.y)/0.55,0.0,1.0); w*=w;`}
      float ph=uT*(17.0+5.0*w)+position.x*23.0+position.y*13.0+position.z*7.0;
      float wav=sin(ph)*0.6+sin(ph*1.73+1.3)*0.4;
      vec3 rad=normalize(vec3(normal.x,0.0,normal.z)+1e-4);
      transformed+=uCloth*w + normal*wav*0.016*uFlut*w + rad*uFlare*w; }`);};
  mat.customProgramCacheKey=()=>'cloth'+kind; mat.needsUpdate=true;}
const _cw=new THREE.Vector3(),_cq=new THREE.Quaternion(),_ca=new THREE.Vector3();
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
  C.u.uFlut.value=Math.min(1.3,Math.pow(ws/20,1.5))*CLOTH.flutter*amt*(S.ground?0.8:1.2);
  const spin=Math.abs(S.ground?(S.yawRate||0):(S.spinR||0)); C.u.uFlare.value=Math.min(0.06,spin*spin*0.0016)*CLOTH.flare*amt;
  C.u.uT.value=performance.now()/1000; C.u.uHip.value=MIX.hipsY;}
function aimBone(M,bn,parentWQ,D,Hn){
  const d=_va.copy(D).normalize(), h=_vb.copy(Hn).addScaledVector(d,-Hn.dot(d)); if(h.lengthSq()<1e-8)h.set(0,0,1).addScaledVector(d,-d.z); h.normalize();
  _mB.makeBasis(d,h,_vc.crossVectors(d,h)).multiply(M.aim[bn]);
  const wq=(M.WQ[bn]||(M.WQ[bn]=new THREE.Quaternion())).setFromRotationMatrix(_mB);
  M.b[bn].quaternion.copy(parentWQ).invert().multiply(wq); return wq;}
function setWQ(M,bn,parentWQ,wq){(M.WQ[bn]||(M.WQ[bn]=new THREE.Quaternion())).copy(wq); M.b[bn].quaternion.copy(parentWQ).invert().multiply(wq); return M.WQ[bn];}
function jointPos(M,bn,parent,out){return out.copy(M.b[bn].position).applyQuaternion(M.WQ[parent]).add(M.P[parent]);}
const _hsq=new THREE.Quaternion(),_hsq2=new THREE.Quaternion();
function driveMix(R){const M=R.mix; if(!M||window.__nodrive)return; const b=M.b,bw=M.bindWQ;
  if(!R.npcCol)for(const [k,src] of [['jacket',MAT.jacketBody],['puff',MAT.puffBody],['pants',MAT.pants],['gloves',MAT.gloves]])M.mat[k].color.copy(src.color);
  const pelQ=R.pelvis.quaternion, torQ=R.torso.quaternion, headQ=R.headG.quaternion, I=_mq2.identity();
  const P=M.P; const hp=(P.Hips||(P.Hips=new THREE.Vector3())).copy(R.pelvis.position); hp.y+=M.hipDY; b.Hips.position.copy(hp);
  setWQ(M,'Hips',I,_mq.copy(pelQ).multiply(bw.Hips));
  let par='Hips'; const sp=['Spine','Spine1','Spine2'];
  sp.forEach((n,i)=>{P[n]=P[n]||new THREE.Vector3(); jointPos(M,n,par,P[n]); setWQ(M,n,M.WQ[par],_mq.slerpQuaternions(pelQ,torQ,(i+1)/3).multiply(bw[n])); par=n;});
  P.Neck=P.Neck||new THREE.Vector3(); jointPos(M,'Neck','Spine2',P.Neck); setWQ(M,'Neck',M.WQ.Spine2,_mq.slerpQuaternions(torQ,headQ,0.5).multiply(bw.Neck));
  P.Head=P.Head||new THREE.Vector3(); jointPos(M,'Head','Neck',P.Head);
  // head steadies toward where you're going: less pitch and roll than the torso, like a real rider spotting the line
  _mq.copy(headQ); if(R===rider&&FEEL.headSteady>0&&!S.crashed){const vh=Math.hypot(S.vel.x,S.vel.z); if(vh>2){_hsq.setFromAxisAngle(Y,Math.atan2(S.vel.x,S.vel.z)); _hsq2.copy(skier.quaternion).invert().multiply(_hsq); _mq.slerp(_hsq2,FEEL.headSteady*(S.ground?0.55:0.3)*Math.min(1,(vh-2)/6));}}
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
    // arms: shoulder follows the chest; wrist goes where the body's hand goes, scaled to this arm length
    const A=R.arms.find(a=>Math.sign(a.sx)===sg)||R.arms[0];
    const shQ=setWQ(M,S+'Shoulder',M.WQ.Spine2,_mq.copy(torQ).multiply(bw[S+'Shoulder']));
    P[S+'Shoulder']=P[S+'Shoulder']||new THREE.Vector3(); jointPos(M,S+'Shoulder','Spine2',P[S+'Shoulder']);
    const sh=P[S+'Arm']=P[S+'Arm']||new THREE.Vector3(); jointPos(M,S+'Arm',S+'Shoulder',sh);
    const wr=_jt.subVectors(A.wr,A.sh).multiplyScalar(M.armK).add(sh);
    const eh=_jh.subVectors(A.el,_jm.addVectors(A.sh,A.wr).multiplyScalar(0.5)); if(eh.lengthSq()<1e-6)eh.set(sg*0.7,-0.3,-1).applyQuaternion(torQ);
    const el=ik(sh,wr,M.A[S][0],M.A[S][1],eh,_jk);
    const wA=aimBone(M,S+'Arm',shQ,_jp.subVectors(el,sh),eh);
    const wF=aimBone(M,S+'ForeArm',wA,_jp.subVectors(wr,el),eh);
    const hd=_jp.subVectors(wr,el).normalize(); hd.y-=0.25; const palm=_jm.set(-sg,-0.35,0.15).applyQuaternion(torQ);
    aimBone(M,S+'Hand',wF,hd,palm);
    // pole: grip in this hand, tip where the body planted it
    const hand=_jm.copy(b[S+'Hand'].children[0].position).multiplyScalar(0.55).applyQuaternion(M.WQ[S+'Hand']).add(_jh.copy(wr));
    A.pole.position.copy(hand); if(A.tip)A.pole.quaternion.setFromUnitVectors(_up,_jp.subVectors(hand,A.tip).normalize());
  }
}

const rider=buildRider(); const skier=rider.root; scene.add(skier);
for(const m of rider.st.pack.on)m.layers.set(3); sun.shadow.camera.layers.enable(3); // pack + straps: hidden from the chest cam (they'd hang in front of the lens)
const skis=rider.skis, head={get visible(){return rider.mix?rider.mix.headGroup.visible:rider.headG.visible},set visible(v){if(rider.mix){rider.mix.headGroup.visible=v;if(rider.mix.face)rider.mix.face.visible=v;}else rider.headG.visible=v},getWorldPosition:o=>rider.head.getWorldPosition(o)};
const goggles={visible:true};
function setSkiType(id){prefs.ski=id;SK=SKIS[id];savePrefs();
  for(const R of [rider,pvRider])if(R)R.skis.forEach(s=>{s.geometry.dispose();s.geometry=skiGeometry(SK);});
  document.getElementById('pvlabel').textContent=`${SK.name} skis · ${Math.round(SK.len*100)} cm`;}

