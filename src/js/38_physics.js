// ---------- physics ----------
// Inspired by body-driven ski sims: no trick buttons for rotation. Spins and flips come from how you
// wind up and pop at takeoff; in the air you can only tuck (spin faster) or open up (slow down).
const smooth01=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function pickGrab(){const l=S.lean,f=S.fore;
  if(f>0.5)return 'Mute'; if(f<-0.5)return 'Tail'; if(l<-0.5)return 'Japan'; if(l>0.5)return 'Blunt'; return 'Safety';}
function step(dt){
  // lean eases in and out (exponential approach) so linked turns flow instead of snapping edge to edge
  // lean follows a critically damped spring: no snap at the start of an edge change, no lag at the end
  {const rel=Math.abs(input.lean)<Math.abs(S.lean)-0.05&&Math.sign(input.lean||S.lean)===Math.sign(S.lean); const w=FEEL.leanEase*(input.analog?1.8:1)*1.55/Math.max(0.35,FEEL.inSmooth)*(rel?0.62:1)*(Math.abs(input.lean)>0.3&&Math.sign(input.lean)!==Math.sign(S.lean)&&Math.abs(S.lean)>0.05?FEEL.edgeSnap:1); // edge-to-edge crossovers are quicker than small corrections
   if(FEEL.inSmooth<0.05){const ek=1-Math.exp(-dt*FEEL.leanEase*(input.analog?1.8:1));S.lean+=(input.lean-S.lean)*ek;S.fore+=(input.fore-S.fore)*ek;S.leanV=S.foreV=0;}
   else{S.leanV+=(w*w*(input.lean-S.lean)-2*w*S.leanV)*dt; S.lean+=S.leanV*dt; S.foreV+=(w*w*(input.fore-S.fore)-2*w*S.foreV)*dt; S.fore+=S.foreV*dt;
     S.lean=THREE.MathUtils.clamp(S.lean,-1.1,1.1); S.fore=THREE.MathUtils.clamp(S.fore,-1.1,1.1);}}
  S.sinceLand+=dt;
  // revert: a quick 180 pivot on the snow, from forward to switch or back
  if(input.revert&&!S.revHeld&&S.ground&&!S.crashed&&S.revT<=0){S.revT=0.34;S.revDir=Math.sign(S.yawRate||input.lean||1)||1;S.revFrom=S.psi;
    const sw=S.vel.dot(tmp2.set(Math.sin(S.psi),0,Math.cos(S.psi)))<0; S.revAward=S.sinceLand<0.7;}
  S.revHeld=!!input.revert;
  // wind-up: holding Space while leaning coils your upper body against the skis; releasing the pop unwinds it into a spin
  if(input.crouch&&S.ground)S.wind+=(input.lean-S.wind)*(1-Math.exp(-dt*6.5)); else if(S.ground)S.wind*=Math.exp(-dt*6);
  // tap Space again in the air to pull your knees up: you spin a bit faster and grabs come easily
  {const press=input.crouch&&!S.spacePrev; S.spacePrev=input.crouch; if(press&&!S.ground)S.airTuck=true; if(!input.crouch||S.ground)S.airTuck=false;}
  if(input.crouch){S.crouch=Math.min(1,S.crouch+dt*(S.airTuck?6:2.2));S.crouchHeld=true;S.holdT=(S.holdT||0)+dt;}
  else {
    if(S.crouchHeld&&(S.ground||(S.lipTO&&S.airT<0.18))&&!S.crashed&&(S.holdT||0)<1.6){ // a pop just after the lip still counts (late pop)
      S.lipTO=false; // pop: timing it while the skis are loaded (in a transition or ramp) adds spring
      normalAt(S.pos.x,S.pos.z,n);
      const spring=1+Math.min(0.6,Math.max(0,S.load-1)*0.8);
      S.popImp=1; S.vel.addScaledVector(n,(1.4+2.8*S.crouch)*SK.pop*FEEL.pop*spring*(1+0.3*Math.abs(S.lean))*(1-0.8*Math.min(0.5,S.sink))*(kickRampAt(S.pos.x,S.pos.z)?FEEL.lipPop:1)); takeoff('pop'); // crouch time and edge angle both load the ski
      if(spring>1.25)S.goodPop=true;
    }
    S.crouchHeld=false; S.holdT=0; S.crouch=Math.max(0,S.crouch-dt*4);
  }
  // grabs (air only)
  // with your knees tucked the grab is instant; reaching down from a tall stance takes a moment, so time it early
  if(input.grab&&!S.ground&&!S.crashed){ if(!S.grab)S.grab=pickGrab(); S.grabAmt=Math.min(1,S.grabAmt+dt*(S.airTuck||S.crouch>0.85?14:3)); if(S.grabAmt>0.85){S.airGrab=S.grab;S.grabT+=dt;}}
  else {S.grabAmt=Math.max(0,S.grabAmt-dt*7); if(!input.grab)S.grab=null;}

  if(S.crashed){
    S.crashed-=dt;
    S.vel.y-=g*dt; S.pos.addScaledVector(S.vel,dt);
    const h=H(S.pos.x,S.pos.z); if(S.pos.y<h){S.pos.y=h;normalAt(S.pos.x,S.pos.z,n);const vn=S.vel.dot(n);if(vn<0)S.vel.addScaledVector(n,-vn);S.vel.multiplyScalar(Math.max(0,1-(2.2+6*POW(S.pos.x,S.pos.z))*dt));}
    if(S.crashed<=0) respawn();
    return;
  }
  S.comboT+=dt;
  if(S.rail){railStep(dt);return;}
  if(railTry()){railStep(dt);return;}

  if(S.ground){
    normalAt(S.pos.x,S.pos.z,n,FEEL.foot); // the snow under the skis, not a 6 m average: kickers launch at their real lip angle
    f.set(Math.sin(S.psi),0,Math.cos(S.psi)); f.addScaledVector(n,-f.dot(n)).normalize();
    s.crossVectors(f,n).normalize();
    const speed=S.vel.length(), N0=g*n.y;
    // snow surface: groomed corduroy, marked bump runs, or ungroomed off-piste
    const gr=GROOM(S.pos.x,S.pos.z), groomed=Math.max(0,(gr-0.6)/0.4), deep=(1-Math.min(1,gr*1.6))*(1-ROCKM(S.pos.x,S.pos.z));
    // powder: skis sink until speed and ski width make them plane up, like a water ski
    const pd=POW(S.pos.x,S.pos.z), crustK=CRUST(S.pos.x,S.pos.z)*(pd<0.25?1:0.3);
    const floatK=SK.waist/0.1, vPlane=Math.max(3,9*Math.sqrt(pd/0.4)/Math.pow(floatK,1.7))*(1+0.35*Math.max(0,S.fore));
    const sinkT=pd*(0.07+0.3/(1+(speed/vPlane)**2))*(1-0.25*Math.max(0,-S.fore)); // you float: skis plane up early, only shallow sink
    S.sink+=(sinkT-S.sink)*Math.min(1,dt*6); S.powder=pd; S.crust=crustK;
    const stp=STYPE(S.pos.x,S.pos.z); S.stype=stp;
    S.surface=groomed>0.5?'groomed':gr>0.3?'bumps':pd>0.12?'powder':crustK>0.45?'crust':stp===1?'windpack':stp===2?'sastrugi':'off-piste';
    const floaty=(SK===SKIS.powder?0.5:1)*(1-Math.min(1,pd/0.35)); // deep snow is smooth, so chop fades out
    // tips dive when you drive your shins hard in deep snow at low speed (the classic over-the-bars faceplant)
    if(pd>0.3&&S.fore>0.7&&speed<vPlane*1.1)S.diveT+=dt*(S.sink/0.3);else S.diveT=Math.max(0,S.diveT-dt*2);
    if(S.diveT>0.7){crash('Tips dove in the deep snow. Sit back a little in powder.');return;}
    const edge=S.lean*MAXEDGE, ae=Math.abs(edge);
    let vf=S.vel.dot(f);
    tmp.set(0,-g,0); tmp.addScaledVector(n,g*n.y); S.vel.addScaledVector(tmp,dt);
    // carving: a tipped ski bends to its sidecut and runs on an arc of radius R·cos(edge angle)
    const butter=Math.abs(S.fore)>0.75&&Math.abs(S.lean)>0.45&&speed<16;
    // double pole: plant both poles ahead and push; it works best slow, and fades out once you're faster than your arms
    if(input.pole&&S.poleT<=0&&S.revT<=0){S.poleT=0.72;}
    if(S.poleT>0){const ph=1-S.poleT/0.72; S.poleT-=dt;
      if(ph>0.24&&ph<0.66){const eff=Math.max(0,1-Math.max(0,vf)/13)*(S.sink>0.2?0.8:1); const pa=(S.fore<-0.5?7:11)*FEEL.poleF*eff*Math.sin((ph-0.24)/0.42*Math.PI);
        S.vel.addScaledVector(f,pa*dt*(vf<-0.5?-1:1));}}
    let kc=smooth01(0.08,0.3,ae)*(1-0.35*deep*floaty)*(butter?0:1);
    // carve radius: the sidecut sets the tightest arc (R·cos edge, tighter as the ski bends under load);
    // at speed the arc is the one your lean angle can balance (v²/(g·tan edge)), so lean + speed set the radius
    const coil=input.crouch&&S.ground?0.35:1; // winding up for a spin takes some of the lean off the skis
    const ea=Math.min(ae*coil,1.2), Rmin=Math.max(3.5,SK.R*Math.cos(ea)*0.6*(1-0.12*S.fore));
    const Rbal=speed*speed/(g*Math.tan(Math.max(0.03,ea*0.92)));
    const Rc=Math.max(Rmin,Rbal)/FEEL.turn;
    const carveRate=-Math.sign(S.lean)*vf/Rc*kc;
    const steer=-S.lean*coil*FEEL.turn*(butter?3.0*SK.spin*(1-kc):(1-0.5*kc)*Math.max(0.5,2.2-speed/7)); // you can always pivot and skid the skis around, most easily when slow
    {const yT=carveRate+steer; S.yawRate=(S.yawRate||0)+(yT-(S.yawRate||0))*Math.min(1,dt*FEEL.carveFlow);} // turn rate flows from edge to edge instead of snapping
    // washout: if the skis are already sliding well sideways at speed, the turn stalls into a skid instead of spinning you out
    {const va=Math.abs(S.vel.dot(s))/Math.max(1,speed); if(speed>8&&va>0.6)S.yawRate*=Math.max(0.25,1-(va-0.6)*2.5);}
    if(S.straightT>0){S.straightT-=dt; let dd=S.psiTo-S.psi; dd=Math.atan2(Math.sin(dd),Math.cos(dd)); S.psi+=dd*Math.min(1,dt/Math.max(0.03,S.straightT+dt)); S.vel.multiplyScalar(1-Math.min(0.5,Math.abs(dd))*0.9*dt);}
    if(S.revT>0){const r=Math.min(S.revT,dt); S.revT-=dt; S.yawRate=S.revDir*Math.PI/0.34; S.psi+=S.revDir*Math.PI/0.34*r;
      if(S.revT<=0){S.yawRate=0;const fw=Math.cos(S.psi)*S.vel.z+Math.sin(S.psi)*S.vel.x<0; if(S.revAward)awardTrick(fw?'Revert to switch':'Revert',150,false); else flash(fw?'Switch':'Forward','',700,'var(--accent)');}}
    else S.psi+=S.yawRate*dt;
    if(butter){S.butterRot+=steer*dt;S.butterNose=S.fore>0;} else if(Math.abs(S.butterRot)>0.01){endButter();}
    // edge grip resists sideways sliding; it needs edge angle and some speed to bite
    let vs=S.vel.dot(s);
    const surfGrip=groomed>0.5?1.12:pd>0.12?0.95+0.25*Math.min(1,S.sink/0.3):(1-0.15*deep)*(1-0.3*crustK); // a buried ski has a wall of snow to push on; crust is slick
    // traversing: on a side hill you naturally roll your skis onto their uphill edges (knees and ankles into the hill),
    // so the skis hold unless you deliberately flatten them or lean down the hill
    const gl=-s.y, cross=Math.asin(Math.min(1,Math.abs(gl)));
    const intoHill=Math.abs(S.lean)<0.25||Math.sign(S.lean)===-Math.sign(gl);
    const holdEdge=intoHill?Math.min(1.1,cross*1.15+0.18):0;
    const gripEdge=Math.max(ae*(0.55+0.45*Math.min(1,speed/8)),holdEdge);
    const releasing=S.lean*S.leanV<0?Math.min(1,Math.abs(S.leanV)/4):0;
    const muLat=(0.12+1.55*Math.sin(gripEdge)+0.12*S.fore)*SK.grip*surfGrip*(butter?0.25:1)*(S.revT>0?0.12:1)*(1-0.22*FEEL.drift*releasing*Math.min(1,speed/10));
    const sp0=S.vel.length(); const dvs=THREE.MathUtils.clamp(-vs,-muLat*N0*dt,muLat*N0*dt); S.vel.addScaledVector(s,dvs);
    // a carved edge redirects your momentum along the new arc instead of scrubbing it off
    {const sp1=S.vel.length(); if(kc>0.2&&sp1>0.5&&!butter){const tgt=sp1+(sp0-sp1)*Math.min(0.92,kc*0.95); S.vel.multiplyScalar(tgt/sp1);}}
    S.skid=Math.abs(vs); S.carving=kc>0.6&&S.skid<1.2&&speed>6;
    // no edge catches: sliding sideways on the downhill edge just scrubs speed
    // friction: wax on snow, scraping when skidding, plowing through deep untracked snow
    vf=S.vel.dot(f);
    const muLong=(0.03+0.02*Math.exp(-speed/8))*SK.glide*WORLD.friction*(groomed>0.5?0.9:stp===1?0.85:1)*(1-0.15*crustK)+0.15*Math.min(1,Math.abs(vs)/6)*(1-0.5*Math.min(1,pd/0.3))+(S.fore<-0.6?0.03:0);
    // plowing: snow in front of the boots and shins has to be pushed aside, more when you sink deeper
    if(S.sink>0.01){const pr=S.sink*(1.3+0.2*speed)/Math.pow(floatK,1.5)*(1+0.5*Math.max(0,S.fore));S.vel.addScaledVector(S.vel,-Math.min(1,pr*dt/Math.max(speed,0.5)));}
    if(Math.abs(vf)>0.05) S.vel.addScaledVector(f,-Math.sign(vf)*Math.min(Math.abs(vf),muLong*N0*dt));
    S.vel.addScaledVector(S.vel,-(dragK()*speed+deep*0.05*floaty)*dt);
    {const vc=parkCheck(S.pos.x,S.pos.z); if(vc>0&&speed>vc){const sp=S.vel.length(); if(sp>0.1)S.vel.multiplyScalar(Math.max(vc,sp-Math.min(sp-vc,7*dt))/sp);}} // brushed speed-check run-in before each kicker
    const vn=S.vel.dot(n); S.vel.addScaledVector(n,-vn);
    // off-piste chop knocks you around a little
    if(deep>0.3&&speed>8)S.fore+=(Math.random()-0.5)*deep*speed*0.006*floaty;
    if(crustK>0.5&&speed>10&&Math.random()<dt*crustK*2)S.flexV+=(Math.random()-0.5)*14;
    if(stp===2&&speed>6)S.flexV+=(Math.random()-0.5)*speed*1.2*dt*60*0.15; // sastrugi chatter // breakable crust grabs a ski now and then
    // balance: your lean must match the turn's sideways pull
    const latAcc=-vf*carveRate;
    const need=Math.atan2(latAcc,N0), body=edge*0.85*coil, mis=body-need, lim=0.55*FEEL.wipeTol*Math.sqrt(SK.stab);
    // you only go down if you stay past the limit (leaning in further than your speed holds up) for about half a second
    const over=speed>6&&Math.abs(mis)>lim;
    if(over)S.overT+=dt*(1+(Math.abs(mis)-lim)*2); else S.overT=Math.max(0,S.overT-dt*2);
    const chatter=Math.max(0,speed-24*SK.stab)/14;
    if(chatter>0){S.overT+=dt*chatter*0.35*(Math.abs(S.lean)+0.3); S.flexV+=(Math.random()-0.5)*chatter*30*dt*60;}
    if(S.wobT>0){S.wobT-=dt; S.lean+=Math.sin(S.wobT*19)*dt*1.6; S.fore+=Math.cos(S.wobT*13)*dt*1.2;}
    S.bal=S.overT/FEEL.wipeTime; S.balShow=THREE.MathUtils.clamp(mis/lim,-1.15,1.15);
    if(S.overT>FEEL.wipeTime){crash(mis>0?'Leaned too far into the turn for your speed':'Not leaning enough for that speed');return;}
    S.load=Math.sqrt(N0*N0+latAcc*latAcc)/g;
    const kr0=kickRampAt(S.pos.x,S.pos.z), u0=kr0&&kr0.u, K0=kr0&&kr0.K;
    S.pos.addScaledVector(S.vel,dt);
    const sp=S.vel.length();
    // kicker lip: ride the transition to the very end, then leave along the lip's own angle (the snow under your skis there, not an average across the knuckle)
    if(K0&&u0<K0.Lt){const kr=kickRampAt(S.pos.x,S.pos.z);
      if(!kr||kr.u>=K0.Lt){const ax=kr0.ax,az=kr0.az, vh=Math.hypot(S.vel.x,S.vel.z)||1, along=(S.vel.x*ax+S.vel.z*az)/vh;
        const e=1.5, bs=((H(S.pos.x+ax*e,S.pos.z+az*e)-editH(S.pos.x+ax*e,S.pos.z+az*e)-parkH(S.pos.x+ax*e,S.pos.z+az*e))-(H(S.pos.x-ax*e,S.pos.z-az*e)-editH(S.pos.x-ax*e,S.pos.z-az*e)-parkH(S.pos.x-ax*e,S.pos.z-az*e)))/(2*e);
        const m=(bs+Math.tan(Math.atan(2*K0.lip/K0.Lt)))*along; // slope of the lip along your line (2·lip/Lt is the transition's end slope)
        const spd=S.vel.length(); S.vel.set(S.vel.x/vh,m,S.vel.z/vh).normalize().multiplyScalar(spd);
        S.pos.y=Math.max(S.pos.y,H(S.pos.x,S.pos.z))+0.02; takeoff('lip'); return;}}
    if(sp>6&&!(kr0&&u0<K0.Lt)){
      tmp.set(S.vel.x,0,S.vel.z).normalize(); const st=3.5;
      const h0=H(S.pos.x,S.pos.z), h1=H(S.pos.x+tmp.x*st,S.pos.z+tmp.z*st), hm=H(S.pos.x-tmp.x*st,S.pos.z-tmp.z*st);
      const d2=(h1-2*h0+hm)/(st*st), d1=(h1-hm)/(2*st); S.curvG=THREE.MathUtils.clamp(d2*sp*sp/g,-1.5,1.5);
      S.load=Math.max(S.load,1+Math.max(0,d2)*sp*sp/g);
      // pumping: extend through a dip, suck your legs up over a crest, and the terrain pushes you forward
      const curv=Math.min(2.5,Math.abs(d2)*sp*sp), extending=!input.crouch&&S.crouch>0.05;
      if((d2>0&&extending)||(d2<0&&input.crouch))S.vel.addScaledVector(f,curv*0.35*FEEL.pump*dt);
      // absorbing: crouching over a roller keeps you on the snow instead of launching
            if(-d2*sp*sp>g*(1+d1*d1)*(1+0.9*S.crouch*FEEL.absorb)){S.pos.y=h0+0.02;takeoff('lip');return;}
    }
    if(sp<=6)S.curvG=0;
    S.pos.y=H(S.pos.x,S.pos.z);
    const t=nearTree(S.pos.x,S.pos.z);
    if(t){ if(speed>3){crash(t[4]==='station'?'Hit the lift station':t[4]?'Hit a lift tower':'Hit a tree');return;} tmp.set(S.pos.x-t[0],0,S.pos.z-t[2]).normalize(); S.pos.addScaledVector(tmp,0.3); S.vel.set(0,0,0);}
    S.safeT+=dt; if(S.safeT>1&&speed<25&&S.bal<0.3&&Math.abs(S.lean)<0.8){S.safeT=0;S.safe.pos.copy(S.pos);S.safe.psi=S.psi;}
  } else {
    S.airT+=dt; S.sink=Math.max(0,S.sink-dt);
    S.vel.y-=g*dt;
    const sp=S.vel.length(); S.vel.addScaledVector(S.vel,-dragK()*sp*dt);
    // angular momentum: tucking or grabbing pulls you in and spins you faster, opening up slows you
    // tucking pulls your mass in and speeds the rotation; a grab adds style but costs a little rotation
    const I=1-0.25*(S.airTuck?S.crouch:0)-0.08*S.crouch, gk=1; // a real tuck pulls you in; the crouch left over from the pop barely counts // grabbing no longer slows the spin
    // a little air control, but it runs out: you can adjust a spin, not start one from nothing
    const capS=3.6*FEEL.airCtl, capF=3.9*FEEL.airCtl;
    const ds=-S.lean*2.7*FEEL.airCtl*SK.spin*dt; if(Math.abs(S.airAdd+ds)<capS){S.spinV+=ds;S.airAdd+=ds;}
    const df=S.fore*2.9*FEEL.airCtl*(0.6+0.4*SK.spin)*dt; if(Math.abs(S.airAddF+df)<capF){S.flipV+=df;S.airAddF+=df;}
    const spinR=S.spinV/I*gk, flipR=S.flipV/I*gk;
    qa.setFromAxisAngle(Y,spinR*dt); S.qAir.multiply(qa);
    qa.setFromAxisAngle(Xv,flipR*dt); S.qAir.multiply(qa);
    S.spin+=spinR*dt; S.flip+=flipR*dt; S.spinR=spinR; S.flipR=flipR;
    // landing assist: predict when you touch down and nudge the rotation so it finishes on a clean multiple
    if(FEEL.assist>0&&!S.crashed){
      if((S.tLandK-=dt)<=0){S.tLandK=0.05; S.tLand=predictLand();}
      else S.tLand-=dt;
      const tl=S.tLand;
      if(tl>0.12&&tl<4){
        if(Math.abs(spinR)>1.2||Math.abs(S.spin)>1){const proj=S.spin+spinR*tl, tgt=Math.round(proj/Math.PI+0.18*Math.sign(spinR))*Math.PI, need=(tgt-S.spin)/tl;
          const k=Math.min(1,FEEL.assist*2.2*dt); S.spinV+=(need*I/gk-S.spinV)*k;}
        if(Math.abs(flipR)>1.2||Math.abs(S.flip)>1.2){const proj=S.flip+flipR*tl, tgt=Math.round(proj/(2*Math.PI)+0.12*Math.sign(flipR))*2*Math.PI, need=(tgt-S.flip)/tl;
          const k=Math.min(1,FEEL.assist*2.2*dt); S.flipV+=(need*I/gk-S.flipV)*k;}
      }
      // spotting: in the last moment you see the landing and your body pulls into line with the slope
      if(tl>0&&tl<0.42){const nl=normalAt(S.landX,S.landZ,tmp);const fw=tmp2.copy(Zv).applyQuaternion(S.qAir);fw.addScaledVector(nl,-fw.dot(nl));
        if(fw.lengthSq()>1e-4){fw.normalize(); const hv=_spot.set(S.vel.x,S.vel.y,S.vel.z); hv.addScaledVector(nl,-hv.dot(nl)); if(hv.lengthSq()>1)fw.lerp(hv.normalize().multiplyScalar(Math.sign(fw.dot(hv))||1),0.5*FEEL.assist).normalize();
          const up=tmp3.copy(Y).applyQuaternion(S.qAir); const err=up.angleTo(nl);
          if(err<THREE.MathUtils.degToRad(35+45*FEEL.assist)){_m4.lookAt(_o0,fw,nl); _qs.setFromRotationMatrix(_m4); _qs.multiply(_qf.setFromAxisAngle(Y,Math.PI));
            S.qAir.slerp(_qs,Math.min(1,FEEL.assist*5.5*dt*(1-tl/0.42+0.3)));}}}
    }
    S.pos.addScaledVector(S.vel,dt);
    const h=H(S.pos.x,S.pos.z);
    if(S.pos.y<=h){S.pos.y=h;land();}
  }
}
const tmp3=new THREE.Vector3(), _spot=new THREE.Vector3(), _o0=new THREE.Vector3(), _m4=new THREE.Matrix4(), _qs=new THREE.Quaternion(), _qf=new THREE.Quaternion();
function predictLand(){let x=S.pos.x,y=S.pos.y,z=S.pos.z,vx=S.vel.x,vy=S.vel.y,vz=S.vel.z;const h=1/40;
  for(let t=h;t<4;t+=h){vy-=g*h;x+=vx*h;y+=vy*h;z+=vz*h;if(y<=H(x,z)){S.landX=x;S.landZ=z;return t;}}S.landX=x;S.landZ=z;return 9;}
function endButter(){const r=Math.abs(S.butterRot);S.butterRot=0;
  if(r>2.5){const deg=Math.round(r/Math.PI)*180;awardTrick(`${S.butterNose?'Nose':'Tail'} butter ${deg}`,deg*0.8+150,false);}}
function takeoff(kind){
  const fwd=tmp2.set(Math.sin(S.psi),0,Math.cos(S.psi));
  S.switchTO=S.vel.dot(fwd)<-1;
  S.tLandK=0; const late=!S.ground; S.lipTO=kind==='lip'&&S.crouchHeld; S.ground=false; S.airT=0; if(!late){S.spin=0; S.flip=0;} S.grabT=0; S.airGrab=null; S.grab=null;
  if(!late){groundQuat(S.qAir); S.qAir.multiply(qb.setFromAxisAngle(Zv,-S.lean*MAXEDGE*0.75));}
  // wind-up: whatever rotation your body is carrying when you leave the snow
  // spin = rotation carried off the lip + the wind-up you coiled while crouched; flips = fore/aft weight at takeoff
  const isPop=kind==='pop';
  const windUp=-S.wind*FEEL.spinBase*FEEL.spin*SK.spin-S.lean*1.3*FEEL.spin*SK.spin, flipUp=S.fore*6.6*FEEL.flip*(0.6+0.4*SK.spin);
  if(late){S.spinV+=windUp; S.flipV=flipUp+S.flipV*0.3;}             // popped just after the lip: the coil releases now
  else if(S.lipTO){S.spinV=(S.yawRate||0)*0.4; S.flipV=S.fore*1.6*FEEL.flip*(0.5+0.5*SK.spin); S.airAdd=0; S.airAddF=0; return;} // still holding: keep the coil for the late pop
  else if(isPop){S.spinV=(S.yawRate||0)*0.7+windUp; S.flipV=flipUp;}
  else {S.spinV=(S.yawRate||0)*0.4-S.lean*0.7*FEEL.spin*SK.spin; S.flipV=S.fore*2.4*FEEL.flip*(0.5+0.5*SK.spin);}
  // big airs: a full backseat/frontseat lean gives one flip spread over the whole flight (like the videos); tuck in the air to pull it round faster into a double
  if(FEEL.flipSpread>0&&Math.abs(S.flipV)>0.5){const ta=predictLand(); if(ta<9&&ta>0.75){const one=2*Math.PI/(ta*0.9), want=Math.min(Math.abs(S.flipV),one*Math.max(0.55,Math.min(1,Math.abs(S.fore)*1.1)));
    S.flipV=Math.sign(S.flipV)*(Math.abs(S.flipV)+(want-Math.abs(S.flipV))*Math.min(1,FEEL.flipSpread));}}
  S.wind=0; S.airAdd=0; S.airAddF=0;
  if(Math.abs(S.butterRot)>0.01)endButter();
}
function land(){
  normalAt(S.pos.x,S.pos.z,n,Math.max(FEEL.foot,1.2));
  const vn=S.vel.dot(n); let impact=-vn; S.vel.addScaledVector(n,-vn);
  // a hop off a crest or roller just rides out: the body follows the snow, no landing judgement or powder stop
  const hop=S.airT<FEEL.hopAir&&Math.abs(S.spin)<0.6&&Math.abs(S.flip)<0.6&&impact<9;
  S.ground=true; S.flexV-=Math.min(impact,12)*0.6; S.sinceLand=0; S.landImp=(S.landImp||0)+impact;
  S.squash=Math.max(S.squash||0,Math.min(1,0.25+impact/11)*FEEL.landSquash); S.squashT=0; // hips drop a third to a half of standing height, then come back up
  S.puff=Math.max(S.puff||0,Math.min(1.2,impact/10)*FEEL.landSpray);
  const up=tmp.copy(Y).applyQuaternion(S.qAir);
  const tilt=THREE.MathUtils.radToDeg(up.angleTo(n));
  const fw=tmp2.copy(Zv).applyQuaternion(S.qAir); fw.addScaledVector(n,-fw.dot(n)).normalize();
  const vt=S.vel.length();
  const sideways=vt>4?THREE.MathUtils.radToDeg(Math.acos(Math.min(1,Math.abs(fw.dot(S.vel)/vt)))):0;
  S.psi=Math.atan2(fw.x,fw.z);
  const lp=POW(S.pos.x,S.pos.z), soft=Math.min(1,lp/0.5);
  const fg=SK.forgive*(1+0.35*soft), absorb=Math.min(1,S.crouch+0.6*soft), grabbing=S.grabAmt>0.5;
  const impact0=impact; impact*=1-0.55*soft; // a deep landing spreads the stop over half a metre of snow
  if(lp>0.12&&!hop){S.sink=lp*0.7;S.vel.multiplyScalar(1-0.18*soft);S.puff=Math.max(S.puff||0,Math.min(2.2,(impact0/8+soft*0.9)*FEEL.landBurst));} // powder landings explode: a white cloud that swallows your legs
  S.grab=null; S.grabAmt=0;
  // landings are judged on the angle to the slope: within ~30° rides out clean, 30–60° is sketchy, past that you go down
  const fA=Math.pow(fg,0.35), clean=FEEL.landClean*fA, bad=FEEL.landCrash*fA;
  if(hop){S.squash=Math.min(S.squash,0.15+impact/30); S.goodPop=false; return;}
  const ang=Math.max(tilt,sideways)+(grabbing?10:0);
  if(tilt>bad) return crash(`Landed ${Math.round(tilt)}° off balance`);
  if(sideways>bad) return crash(`Landed ${Math.round(sideways)}° sideways`);
  if(impact>26*Math.sqrt(fg)*(1+0.5*absorb)) return crash('Landed too hard');
  if(absorb<0.12&&impact>15*Math.sqrt(fg)) return crash('Locked your knees on a big landing. Hold Space to absorb.');
  const hard=impact/(15*Math.sqrt(fg)*(1+0.5*absorb));
  let sketchy=false;
  if(ang>clean||hard>1){
    sketchy=true; const k=Math.min(1,Math.max((ang-clean)/(bad-clean),(hard-1)/1.4));
    S.vel.multiplyScalar(1-0.1-0.3*k); S.overT=FEEL.wipeTime*0.35*k; S.wobT=0.5+0.8*k; S.flexV-=6;
    if(vt>2){const hv=Math.atan2(S.vel.x,S.vel.z);const back=Math.cos(S.psi-hv)<0;S.psiTo=back?hv+Math.PI:hv;S.straightT=FEEL.straighten;} // skis skid round to your line instead of snapping straight
    S.lean*=0.3;
  }
  scoreAir(sketchy,grabbing);
  S.goodPop=false;
}
function scoreAir(sketchy,grabbing){
  const air=S.airT, sp=Math.abs(S.spin), fl=Math.abs(S.flip), deg=Math.round(sp/Math.PI)*180, flips=Math.round(fl/(2*Math.PI)), part=fl/(2*Math.PI)-Math.floor(fl/(2*Math.PI));
  let rot='', pts=air*120;
  if(flips>=1&&deg>=360){rot=`${S.flip<0?'Rodeo':'Misty'} ${deg}`;pts+=deg*1.3+flips*700;}
  else if(flips>=1){rot=`${['','','Double ','Triple '][Math.min(3,flips)]}${S.flip>0?'Front flip':'Backflip'}`;pts+=flips*700;}
  else if(deg>=360&&fl>Math.PI*0.35){rot=`Cork ${deg}`;pts+=deg*1.3+300;}
  else if(deg>=180){rot=`${deg}`;pts+=deg*1.1;}
  const g=S.airGrab; const tweak=S.grabT>0.6;
  if(g)pts+=200+Math.min(1,S.grabT)*400;
  let name=(S.switchTO&&rot?'Switch ':'')+rot+(g?(rot?' ':'')+(tweak?'Tweaked ':'')+g+(rot?'':' grab'):'');
  if(!name&&air>0.9)name='Straight air';
  if(!name){if(sketchy&&air>0.3)flash('Sketchy landing','Rode it out',1100,'var(--accent)');return;}
  if(S.switchTO&&rot)pts*=1.3; if(S.goodPop)pts*=1.15;
  awardTrick(name,pts,sketchy,`${air.toFixed(1)}s air${S.goodPop?' · perfect pop':''}`);
}
function awardTrick(name,pts,sketchy,sub=''){
  if(S.comboT<3)S.combo++; else S.combo=0; S.comboT=0;
  const mult=1+0.5*S.combo, total=Math.round(pts*(sketchy?0.5:1)*mult/10)*10;
  BUS.emit('trick',{name,total,pts,sketchy}); S.score+=total; S.slowE=Math.min(1,S.slowE+Math.min(0.6,total/2500)); // bigger tricks refill slow time faster
  flash(name,`+${total.toLocaleString()}${S.combo?` · combo x${mult}`:''}${sketchy?' · sketchy':''}${sub?' · '+sub:''}`,1700,'var(--accent)');
}

