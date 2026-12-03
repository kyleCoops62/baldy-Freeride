// ---------- rider pose: poseRider (2-bone IK for legs and arms, grabs GRABT, walk cycle from R.walk) ----------
const GRAB_BACK_TW=0.9, GRAB_BACK_ROLL=-0.7, GRAB_POLE=[0.7,0.5,-0.5]; // tail and blunt grabs: torso twist and roll that drop the grabbing shoulder back to the tail



const _q=new THREE.Quaternion(),_e=new THREE.Euler(),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_hint=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0),_xax=new THREE.Vector3(1,0,0);
let POSE_FREEARM=1, POSE_GRABFOLD=1; // set from Settings > Air tricks (53_air_tricks)
const GRABT={Safety:[1,0.13,0.2,0.0],Mute:[-1,-0.13,0.18,0.35],Tail:[1,0.15,0.12,-0.4],Japan:[-1,0.13,0.14,0.42],Blunt:[1,0.13,0.12,-0.62]}; // [hand side, x, y, z] on the ski in rider space (feet at 0, tips +z): y is just over the ski top so the glove closes on it
const _gt=new THREE.Vector3(), _qr=new THREE.Quaternion(), _zax=new THREE.Vector3(0,0,1), _yax=new THREE.Vector3(0,1,0);
function poseRider(R,c,fore,lean,t=0,grab=null,B=null){
  const gA=grab&&GRABT[grab.type]?grab.amt:0, gF=gA*POSE_GRABFOLD; if(gA>0)c=Math.max(c,1+0.3*gA+0.35*gF); // a grab folds you down to the ski (53_air_tricks TRK.grabFold)
  const armK=R.armK||1, legK=R.legK||1, flare=R.flare||0;
  // hips drop and move back as you crouch, forward when you drive your shins
  const ang=B?B.ang:0, tw=B?B.tw:0, sw=B?B.sw:0;
  // angulation: hips move into the hill and the upper body stays more upright than the legs
  // loose: hips follow their own swinging spring (B.hx) and the chest rolls with the late one (B.ch)
  const Lz=B&&B.Lz!==undefined?B.Lz:0, hx=B&&B.hx!==undefined?B.hx:lean, chL=B&&B.ch!==undefined?B.ch:lean, rl=lean+(chL-lean)*Math.min(1,Lz*0.7);
  const hd=B&&B.hd?B.hd:0, ld=typeof FEEL!=='undefined'?FEEL.legDrive:1; // hip drop at speed: hips move further inside the turn as they sink
  // ankles (Kyle 11-26): shins press forward into the boots as you sink, so the knees travel over the toes and the hips stay over the feet instead of folding back
  // Kyle 11-26 "hips bend a little less and the ankles a little more": hb scales how far the pelvis and chest fold forward as you sink; the hips
  // ride further forward over the boots instead (shins press harder into the tongues), so the balance point stays over the feet
  const F=typeof FEEL!=='undefined'?FEEL:null, hb=F?F.hipBend??1:1, lb=B&&F?F.lowerBody||0:0;
  const af=F?F.ankleFlex:1, ak=af*(0.05*c+0.03*Math.max(0,Math.min(1,(B&&B.load||1)-1)))*(1+0.5*(1-hb)/0.3)+0.1*c*(1-hb);
  // lower body: the hips also slide toward the inside of the turn over the feet (legs inclined more than the chest)
  const P=_v1.set(lean*(0.05+0.07*ang+0.06*hd)+Lz*0.07*(hx-lean)+Lz*0.035*hx-lb*lean*0.08,0.98-0.42*c,-0.07-0.14*c*hb+fore*0.08+ak);
  const hdr=B&&B.hdr>0.01?B.hdr:0, pst=B&&B.pst>0.01?B.pst:0; // superpipe hand drag + pipe stance (63_superpipe_ride)
  const pitch=0.22+c*0.62*hb+fore*0.28+sw*0.5+0.12*hdr+(B&&B.atp||0)+0.2*gF, roll=(B&&B.atr||0)-rl*0.2-rl*0.32*ang /* v91 feel loop: was +rl*0.32*ang, which banked the chest INTO the turn on the drawn rider (measured angulation -8°, -18° at angul 2) */+sw*0.4+Lz*(0.12*(hx-chL)+0.2*rl)-(hdr?B.hdS*0.5*hdr:0);
  _q.setFromEuler(_e.set(0.22+c*0.5*hb+fore*0.2,0,-lean*(0.2+0.08*ld+0.06*hd))); // pelvis tips with the legs: inside hip low, outside leg long
  R.pelvis.position.copy(P); R.pelvis.quaternion.copy(_q);
  const _qp=_q.clone();
  const gb=gF>0&&GRABT[grab.type][3]<0?gF*Math.min(1,-GRABT[grab.type][3]/0.5)*GRABT[grab.type][0]:0; // tail grabs: turn and drop the grabbing shoulder back toward the tail
  _q.setFromEuler(_e.set(pitch-0.15*Math.abs(gb),tw+GRAB_BACK_TW*gb,roll+GRAB_BACK_ROLL*gb,'YXZ'));
  R.torso.position.copy(P); R.torso.quaternion.copy(_q);
  // both skis on the snow (Kyle 11-26: "skis physically on top of the snow"): the body tips on edge about the middle of the stance,
  // so the inside foot rises and that leg folds more while the outside leg stays long (they were rigid, burying the inside ski)
  const walking=R.walk&&R.walk.amp>0.005, th=B&&!walking&&typeof FEEL!=='undefined'?Math.max(-1.1,Math.min(1.1,(B.vlean??lean)))*MAXEDGE*(B.bt??0.75)*FEEL.footLevel:0;
  // each ski then rolls about its own long axis by B.skiRoll (knees and ankles tipping it further on edge, ahead of the body through edge changes,
  // 40_body_pose); the ski, its binding (was left behind by the leveling) and the boot move as one, and the ankle follows the boot
  if(!walking){const sr=B&&B.skiRoll?B.skiRoll:0, cr=Math.cos(sr), sn=Math.sin(sr); _qr.setFromAxisAngle(_zax,sr);
    if(!R.side)R.side=R.legs.map(L=>[...(R.skis||[]).filter(k=>Math.sign(k.position.x)===Math.sign(L.sx)),...(R.bind||[]).filter(k=>Math.sign(k.position.x)===Math.sign(L.sx)),L.foot].map(o=>{o.userData.p0=o.position.clone();o.userData.q0=o.quaternion.clone();return o;}));
    R.legs.forEach((L,i)=>{const dy=-L.sx*Math.tan(th), roll=(p,out)=>{const x=p.x-L.sx; return out.set(L.sx+x*cr-p.y*sn,dy+x*sn+p.y*cr,p.z);};
      for(const o of R.side[i]){roll(o.userData.p0,o.position); o.quaternion.copy(_qr).multiply(o.userData.q0);} roll(L.ank0,L.ankle);});
    // v78 shifty (53 B.shy, 40 holds the body square): skis, bindings and boots twist about the middle of the stance, the legs follow
    const sy=B&&B.shy&&typeof TRK!=='undefined'?B.shy*TRK.shiftyCounter:0; if(Math.abs(sy)>1e-3){_qr.setFromAxisAngle(_yax,sy); R.legs.forEach((L,i)=>{for(const o of R.side[i]){o.position.applyQuaternion(_qr); o.quaternion.premultiply(_qr);} L.ankle.applyQuaternion(_qr);});}}
  // legs
  for(const L of R.legs){
    L.hip.set(L.sx*0.78,0,0).applyQuaternion(_qp).add(P);
    _hint.set(L.sx*-0.15+lean*0.45*ld*(1-Math.min(1,lb))-lean*0.5*ld*lb,0.1,1); // knees drive into the turn: toward the inside of the arc is -x for lean>0 (the body tips toward -x); the old +x hint pushed them out
    ik(L.hip,L.ankle,0.45,0.46,_hint,L.knee);
    const bend=c; setTube(L.mesh.geometry,[L.hip,L.knee,L.ankle],u=>(0.092-0.018*u+0.012*Math.exp(-(((u-0.5)/0.08)**2))+0.006*bend*Math.exp(-(((u-0.5)/0.12)**2))*Math.sin(u*70))*legK+(u>0.78?(0.02+flare)*(u-0.78)/0.22:0)+0.004*Math.sin(u*31+L.sx*9)*legK,_xax);
  }
  // head looks down the hill even when the body bends over
  R.headG.position.set(0,0.62,0.0).applyQuaternion(_q).add(P);
  const swl=B&&B.swl?B.swl:0, tk=B&&B.tk>0?B.tk:0; // in a trick the head stops holding the line: it leads the spin, goes back or down with the flip (53_air_tricks airBody) and then spots the landing (airHead)
  R.headG.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set((-pitch*0.85+0.08)*(1-0.6*tk)+(B&&B.hp||0),-tw*0.75*(1-swl)*(1-tk)+(B&&B.swSide||1)*1.25*swl+(B&&B.hy||0),-roll*0.6*(1-0.7*tk)+(B&&B.hr||0)))); // switch: the head turns on past the shoulders to look where you are going
  if(B&&B.spW>0&&typeof airHead==='function')airHead(B,_q,R.headG.quaternion);
  // arms: hands forward and wide, elbows soft, poles trailing behind
  for(const A of R.arms){const sx=A.sx;
    A.sh.set(sx*0.2,0.5,-0.01).applyQuaternion(_q).add(P);
    A.wr.set(sx*(0.3+0.04*c),0.17+Math.sin(t*2+sx)*0.01-(R.walk&&R.walk.amp>0.005||typeof FEEL==='undefined'?0:(FEEL.handsDrop||0)*(1-(B?B.air||0:0))-(FEEL.handsUpAir||0)*(B?B.air||0:0)), /* in the air the hands come up to the chest, out front (drops: ready to absorb) */0.3+0.06*c+(R.walk&&R.walk.amp>0.005||typeof FEEL==='undefined'?0:(FEEL.handsFwd||0)+(FEEL.powHands||0)*(B?B.pc||0:0))); /* v93: deep snow, hands further out front (B.pc = powder blend, 40) */ /* v91 feel loop: athletes carry the hands ~0.3 m in front of the chest (was ~0.15) */
    if(R.walk&&R.walk.amp>0.005){const w=R.walk, ph=w.ph+(sx<0?Math.PI:0); A.wr.z+=-Math.cos(ph)*w.amp*0.9*BOOTF.arms-0.1; A.wr.y-=0.05+0.04*Math.abs(Math.sin(ph))*BOOTF.arms; A.wr.x-=sx*0.06;} // arms swing opposite the legs
    if(B){const ar=B.ar; A.wr.x+=sx*0.22*ar; A.wr.y+=0.2*ar+sx*lean*0.06; A.wr.z-=0.12*ar;
      if(Lz>0&&B.pole<0){const ins=-Math.sign(lean)===Math.sign(sx)?Math.min(1,Math.abs(lean)/0.5):0, lag=chL-hx; // hands trail the chest's lag; the inside hand rides forward, ready to plant
        A.wr.x+=Lz*0.16*lag; A.wr.y+=Lz*(0.05*ins-0.03*sx*lag); A.wr.z+=Lz*(0.07*ins-0.03*(1-ins)*Math.min(1,Math.abs(lean)/0.5));}
      if(B.wob>0){A.wr.y+=Math.sin(B.wob*17+sx*2)*0.12; A.wr.z+=Math.cos(B.wob*13+sx)*0.1;}
      if(B.gw>0.01){A.wr.y+=sx*(B.gsw||0)*0.05-(B.gbob||0)*0.025; A.wr.x+=sx*Math.abs(B.gsw||0)*0.03; A.wr.z+=sx*(B.gsw||0)*0.04+0.05*B.gw*(typeof GLIDEF!=='undefined'?GLIDEF.stance:0); A.wr.x+=sx*0.03*B.gw;} /* glide life (40b): hands balance the weight shifts, lag the chatter */
      if(B.pole>=0){const p=B.pole; // reach forward and up, plant, drive down and back past the hips, swing through
        const reach=p<0.28?p/0.28:p<0.62?1-(p-0.28)/0.34*1.6:-0.6+(p-0.62)/0.38*0.6;
        A.wr.z=0.3+0.32*reach; A.wr.y=0.17+0.22*Math.max(0,reach)-0.1*Math.max(0,-reach); A.wr.x=sx*(0.26+0.04*Math.max(0,-reach));}
      else if(B.tp>=0&&Math.sign(sx)===Math.sign(B.tpS)){const p=B.tp, sw=p<0.3?p/0.3:1-(p-0.3)/0.7, pl=(FEEL.plant||1); // flick the wrist forward, plant, let the pole drag back
        A.wr.z+=0.2*sw*pl; A.wr.y+=0.06*sw*pl; A.wr.x+=sx*0.04*sw*pl;}}
    if(R===rider&&camMode===1&&CAM.arms>0&&gA<=0&&!(B&&B.rgW)){const k=CAM.arms; A.wr.z+=0.16*k; A.wr.y+=0.07*k; A.wr.x-=sx*0.05*k;} // v64 Kyle "see more of your arms in the camera mode": in the chest cam your hands ride further forward and up, into the frame
    if(pst&&gA<=0){A.wr.z+=0.1*pst; A.wr.y-=0.06*pst; A.wr.x-=sx*0.05*pst;} // pipe stance: hands forward and in, ready for the wall
    if(B&&B.aw&&!(gA>0&&Math.sign(sx)===GRABT[grab.type][0])){const w=Math.min(1.5,Math.abs(B.aw)); if(Math.sign(sx)===Math.sign(B.aw)){A.wr.x+=sx*0.12*w; A.wr.y+=0.1*w; A.wr.z-=0.34*w;} else {A.wr.x-=sx*0.44*w; A.wr.y+=0.1*w; A.wr.z+=0.04*w;}} // spins: lead arm swings back and out, trailing arm wraps across the chest
    if(B&&B.opA>0){A.wr.x+=sx*0.08*B.opA; A.wr.y+=0.04*B.opA; A.wr.z+=0.2*B.opA;} // opening up for the landing: hands out in front
    if(B&&B.rgW){const o=B.rgW[sx>0?0:1]; A.wr.x+=o.x; A.wr.y+=o.y; A.wr.z+=o.z;} // crash ragdoll (61): flung by the tumble
    A.wr.applyQuaternion(_q).add(P); if(B&&B.rgW){const dv=_v2.subVectors(A.wr,A.sh), l=dv.length(); if(l>0.6)A.wr.copy(A.sh).addScaledVector(dv,0.6/l);} // never past arm's length
    if(B&&B.at>0.01&&gA<=0){const L=R.legs.find(l=>Math.sign(l.sx)===Math.sign(sx))||R.legs[0]; _gt.copy(L.knee).lerp(L.ankle,0.3); _gt.z+=0.08; _gt.x+=sx*0.04; A.wr.lerp(_gt,Math.min(1,B.at));} // flip tuck: hands to the shins
    if(hdr&&gA<=0&&B.hdP&&Math.sign(sx)===B.hdS){A.wr.lerp(B.hdP,hdr); const dv=_v2.subVectors(A.wr,A.sh), l=dv.length(); if(l>0.55)A.wr.copy(A.sh).addScaledVector(dv,0.55/l);} // hand drag: the inside glove goes down onto the wall (as far as the arm reaches)
    A.gw=0; if(gA>0){const g=GRABT[grab.type];
      if(Math.sign(sx)===g[0]){A.gw=Math.min(1,gA*1.4); A.wr.lerp(_gt.set(g[1],g[2],g[3]),A.gw);}
      else {const fa=POSE_FREEARM; A.wr.lerp(_gt.set(sx*(0.42-0.2*fa),0.13-0.05*fa,-0.22+0.25*fa).add(A.sh),gA*0.8);}} // from the shoulder, so it stays at the side when a grab folds the body down // free hand: relaxed, elbow bent, a little in front (53_air_tricks TRK.freeArm; 0 = arm held straight out)
    _hint.set(sx*0.7,-0.3,-1).applyQuaternion(_q);
    ik(A.sh,A.wr,0.29,0.27,_hint,A.el);
    setTube(A.mesh.geometry,[A.sh,A.el,A.wr],u=>(0.074-0.016*u+0.006*Math.exp(-(((u-0.5)/0.1)**2))+0.005*Math.exp(-(((u-0.52)/0.12)**2))*Math.sin(u*62))*armK+(u>0.86?0.012*(u-0.86)/0.14:0),_xax);
    const dir=_v2.subVectors(A.wr,A.el).normalize();
    A.glove.position.copy(A.wr); A.glove.quaternion.setFromUnitVectors(_up,dir);
    const hand=_ik1.copy(A.wr).addScaledVector(dir,0.05);
    const tip=_ik2.set(sx*0.48,0.0,-0.5-0.15*c);
    if(R.walk&&R.walk.amp>0.005){const ph=R.walk.ph+(sx<0?Math.PI:0); tip.set(sx*0.36,-0.92+0.3*c,0.15-Math.cos(ph)*R.walk.amp*1.4*BOOTF.arms);} // poles swing and plant with each stride
    else if(B&&B.pole>=0){const p=B.pole; if(p>0.2&&p<0.66)tip.set(sx*0.36,-0.97+0.42*c,0.55-1.3*(p-0.2));else if(p<=0.2)tip.set(sx*0.4,-0.4,0.75);}
    else if(B&&B.tp>=0&&Math.sign(sx)===Math.sign(B.tpS)){const p=B.tp, pl=Math.min(1,FEEL.plant||1);
      const T=p<0.25?_gt.set(sx*0.55,-0.5+0.4*c,0.8):p<0.7?_gt.set(sx*0.6,-0.97+0.42*c,0.85-1.6*(p-0.25)):_gt.set(sx*0.48,0,-0.5-0.15*c); tip.lerp(T,pl*(p<0.85?1:(1-p)/0.15));}
    if(B&&B.ar>0.3&&B.pole<0)tip.lerp(_gt.set(sx*0.7,-0.2,-0.6),Math.min(1,(B.ar-0.3)*1.2));
    if(pst)tip.lerp(_gt.set(sx*0.45,0.15,-0.75),0.6*Math.min(1,pst)); if(hdr&&Math.sign(sx)===B.hdS)tip.lerp(_gt.set(sx*0.8,0.1,-0.9),hdr); // poles up off the pipe walls; the dragging hand's pole trails
    if(A.gw>0){const ox=Math.sign(A.wr.x)||sx; tip.lerp(_gt.set(ox*GRAB_POLE[0],GRAB_POLE[1],GRAB_POLE[2]).normalize().multiplyScalar(1.1).add(hand),A.gw);} // the grabbing hand's pole points out and back, clear of the skis (it ran through them)
    A.tip=(A.tip||new THREE.Vector3()).copy(tip);
    const pd=tip.sub(hand).normalize();
    A.pole.position.copy(hand); A.pole.quaternion.setFromUnitVectors(_up,pd.negate());
  }
}
