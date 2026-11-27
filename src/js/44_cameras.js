// camera
const camPos=new THREE.Vector3(), camLook=new THREE.Vector3(); let camInit=false, camYaw=0, camH=0, camLY=0, camInit2=false;
function updateCamera(dt){
  const sp=Math.hypot(S.vel.x,S.vel.z);
  const dir=tmp.set(Math.sin(S.psi),0,Math.cos(S.psi)); if(S.swRide)dir.negate(); // riding switch: behind where you are going
  if(sp>3&&!S.crashed) dir.lerp(tmp2.set(S.vel.x,0,S.vel.z).normalize(),0.75).normalize();
  if(camMode===1){helmetCam(dt,sp); return;}
  camera.layers.enable(3); if(fishPass)fishPass.enabled=false; if(camera.fov!==TER.fov||camera.near!==0.1){camera.fov=TER.fov;camera.near=0.1;camera.updateProjectionMatrix();}
  if(input.fp&&!S.crashed){
    head.getWorldPosition(camPos); camera.position.copy(camPos).addScaledVector(dir,0.2); camPos.y+=0.03; camera.position.y+=0.03; camera.layers.disable(3);
    camLook.copy(camPos).addScaledVector(dir,10); camLook.y-=2.2; camera.lookAt(camLook); head.visible=goggles.visible=false; return;
  }
  head.visible=goggles.visible=true;
  // smooth the camera's heading, not its position, so it never falls behind at speed
  const want=Math.atan2(dir.x,dir.z);
  if(!camInit){camYaw=want;camH=S.pos.y+2.6;camInit=true;}
  let d=want-camYaw; d=Math.atan2(Math.sin(d),Math.cos(d)); camYaw+=d*(1-Math.exp(-dt*4));
  const back=FEEL.camBack+Math.min(sp,30)*0.06*FEEL.camBack/6.5;
  S.camAir=(S.camAir||0)+((!S.ground&&!S.crashed&&S.airT>0.25?1:0)-(S.camAir||0))*Math.min(1,dt*(S.ground?3:2.5));
  const backA=back*(1-FEEL.camAirIn*S.camAir); // big airs: the camera tucks in so you fill the frame
  const cy=camYaw+(GP.on?GP.cy:0); // controller right stick: look round you (09b), springs back when you let go
  camPos.set(S.pos.x-Math.sin(cy)*backA,0,S.pos.z-Math.cos(cy)*backA);
  const targetH=Math.max(S.pos.y+FEEL.camUp+FEEL.camAirUp*S.camAir+(GP.on?GP.cu:0),H(camPos.x,camPos.z)+1.5);
  camH+= (targetH-camH)*(1-Math.exp(-dt*FEEL.camFollowY)); camPos.y=Math.max(camH,H(camPos.x,camPos.z)+1.2);
  // spring on the camera's offset from you (not its world position), so it sways with your flow but never trails at speed
  {const L=FEEL.camLag; if(L>0.02){const w=8.5/L; if(!camInit2||!S.camRel){S.camRel=new THREE.Vector3().subVectors(camPos,S.pos);S.camRelV=new THREE.Vector3();}
     const tgt=tmp3.subVectors(camPos,S.pos); tgt.addScaledVector(S.vel,-0.012*L);
     S.camRelV.addScaledVector(tgt.sub(S.camRel),w*w*dt).addScaledVector(S.camRelV,-2*0.85*w*dt); S.camRel.addScaledVector(S.camRelV,dt);
     camPos.copy(S.pos).add(S.camRel); camPos.y=Math.max(camPos.y,H(camPos.x,camPos.z)+1.0);}}
  camera.position.copy(camPos);
  camLY=camInit2?camLY+(S.pos.y+0.9-camLY)*(1-Math.exp(-dt*7)):S.pos.y+0.9; camInit2=true;
  {const ah=3*(1-0.7*S.camAir); camLook.set(S.pos.x+Math.sin(camYaw)*ah,camLY-0.5*S.camAir,S.pos.z+Math.cos(camYaw)*ah);} // in the air it pitches down onto you
  camera.lookAt(camLook);
}

// body-mounted action cam: rigid to the rider, so carves tilt the horizon and flips turn the world over
const _hq=new THREE.Quaternion(), _hq2=new THREE.Quaternion(), _he=new THREE.Euler(0,0,0,'YXZ'), _hcv=new THREE.Vector3(), _hq3=new THREE.Quaternion(); let hcInit=false, hcT=0, hcAir=0; const _hcR=new THREE.Vector3(),_hcU=new THREE.Vector3(),_hcF=new THREE.Vector3(); const _hq3v=new THREE.Vector3();
function helmetCam(dt,sp){
  head.visible=goggles.visible=false; camera.layers.disable(3);
  {const nr=hcAir*CAM.airSteady>0.45?0.1:CAM.near; if(camera.fov!==CAM.fov||camera.near!==nr){camera.fov=CAM.fov;camera.near=nr;camera.updateProjectionMatrix();}} // near clip hides the shoulders right at the lens
  if(fishPass){fishPass.enabled=CAM.fisheye>0.01; fishPass.uniforms.k.value=CAM.fisheye; fishPass.uniforms.aspect.value=camera.aspect; fishPass.uniforms.tanV.value=Math.tan(CAM.fov*Math.PI/360);}
  const pitch=-CAM.pitch*Math.PI/180;
  // chest-mounted action cam: locked to the body frame, so carves roll the horizon and flips turn the world over
  _hq2.copy(skier.quaternion).multiply(_hq3.setFromAxisAngle(Y,Math.PI)).multiply(_hq3.setFromAxisAngle(Xv,pitch));
  if(CAM.roll<0.999){_hq.setFromAxisAngle(Y,S.psi).multiply(_hq3.setFromAxisAngle(Y,Math.PI)).multiply(_hq3.setFromAxisAngle(Xv,pitch-0.45)); _hq.slerp(_hq2,Math.max(0,CAM.roll)); _hq2.copy(_hq);}
  // in the air the mount floats up and steadies on your line of travel, so spins and flips read as your body and skis turning under you, not the world whipping round
  hcAir+=((!S.ground&&!S.crashed&&S.airT>0.12?1:0)-hcAir)*Math.min(1,dt*(S.ground?9:5));
  if(hcAir>0.001){_he.setFromQuaternion(skier.quaternion,'YXZ'); const ty=_he.y; _hq.setFromAxisAngle(Y,ty+Math.PI).multiply(_hq3.setFromAxisAngle(Xv,-CAM.airPitch*Math.PI/180)); _hq2.slerp(_hq,hcAir*CAM.airSteady);}
  // on steep ground the chest faces into the hill; tip the mount up so the slope ahead stays in view
  if(S.ground&&CAM.steepUp>0){const sl=Math.acos(Math.min(1,normalAt(S.pos.x,S.pos.z,_hcv).y))*180/Math.PI; const k=Math.max(0,Math.min(1,(sl-12)/26))*(1-hcAir); if(k>0)_hq2.multiply(_hq3.setFromAxisAngle(Xv,k*CAM.steepUp*Math.PI/180));}
  // a deep crouch (landing squash, tuck) folds your chest over your knees; the mount tips back up so you still see your skis and the slope, not your thighs
  {const c=Math.max(0,Math.min(1,S.fluid?S.fluid.c:0)); if(c>0.3)_hq2.multiply(_hq3.setFromAxisAngle(Xv,(c-0.3)/0.7*CAM.crouchUp*Math.PI/180));}
  // action-cam chatter: speed and rough snow shake the mount a little
  hcT+=dt; const sh=CAM.shake*Math.min(1,sp/28)*(0.6+0.8*Math.min(1,S.skid||0)+(S.ground?0:-0.5)), a=0.006*Math.max(0,sh);
  _he.set(a*(Math.sin(hcT*37.1)+0.6*Math.sin(hcT*61.7)),a*0.6*Math.sin(hcT*43.3),a*(Math.sin(hcT*29.9+1)+0.5*Math.sin(hcT*71.3)),'XYZ'); _hq2.multiply(_hq3.setFromEuler(_he)); _he.order='YXZ';
  // riding switch: a helmet view over your shoulder, looking where you are going: heading = your travel, horizon nearly level (a little roll into the turn)
  {const sl=(S.fluid&&S.fluid.swl||0)*CAM.switchLook; if(sl>0.001){const hv=Math.atan2(S.vel.x,S.vel.z);
    _hq.setFromAxisAngle(Y,hv).multiply(_hq3.setFromAxisAngle(Y,Math.PI)).multiply(_hq3.setFromAxisAngle(Xv,-0.3)).multiply(_hq3.setFromAxisAngle(Zv,(S.fluid.lean||0)*0.18)); _hq2.slerp(_hq,Math.min(1,sl*1.25));}}
  if(!hcInit||S.crashed){camera.quaternion.copy(_hq2);hcInit=true;} else camera.quaternion.slerp(_hq2,Math.min(1,dt*CAM.stiff));
  if(rider.mix){const B=rider.mix.b; B.Spine2.getWorldPosition(camPos);
    // the chest's real facing (from the shoulders and spine), so a tuck or a twisted wind-up never buries the lens in the jacket
    B.LeftArm.getWorldPosition(_hcR); B.RightArm.getWorldPosition(_hcU); _hcR.sub(_hcU); (B.Neck||B.Head).getWorldPosition(_hcU); _hcU.sub(camPos).normalize();
    _hcF.crossVectors(_hcR,_hcU).normalize(); _hcv.set(0,0,1).applyQuaternion(skier.quaternion); if(_hcF.dot(_hcv)<0)_hcF.negate();
    _hcv.copy(_hcF).multiplyScalar(CAM.chestOut+0.02+CAM.fwd+(0.05+0.07*hcAir)*Math.min(1,S.crouch||0)).addScaledVector(_hcU,0.06+CAM.up+0.08*Math.max(0,Math.min(1,(S.fluid?S.fluid.c:0)-0.3)));} else {head.getWorldPosition(camPos); _hcv.set(0,-0.3+CAM.up,0.2+CAM.chestOut+CAM.fwd).applyQuaternion(skier.quaternion);} _hcv.add(camPos); // chest harness on the outside of the jacket: you see your arms, poles, knees and ski tips, and nothing slices through the lens
  // in the air the mount stays strapped to your chest (moving it back or up drags the lens through your head or body in a spin)
  camera.position.copy(_hcv);
  // riding switch the chest lens would stare into your own shoulder: the view moves up to the helmet and looks back from there
  {const sl=(S.fluid&&S.fluid.swl||0)*CAM.switchLook; if(sl>0.001){if(rider.mix)(rider.mix.b.Head||rider.mix.b.Neck).getWorldPosition(_hcR); else head.getWorldPosition(_hcR);
    _hcU.set(Math.sin(Math.atan2(S.vel.x,S.vel.z)),0,Math.cos(Math.atan2(S.vel.x,S.vel.z))); _hcR.addScaledVector(_hcU,0.28).add(_hcF.set(0,0.12,0)); camera.position.lerp(_hcR,Math.min(1,sl*1.4));}}
  {const out=hcAir*CAM.airSteady>0.45; head.visible=goggles.visible=out; if(out)camera.layers.enable(3);} // floated up above you: show your head and pack again
}
