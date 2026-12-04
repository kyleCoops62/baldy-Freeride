// ---------- physics ----------
// Inspired by body-driven ski sims: no trick buttons for rotation. Spins and flips come from how you
// wind up and pop at takeoff; in the air you can only tuck (spin faster) or open up (slow down).
const smooth01=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
// slow-speed feel (Kyle 11-26: "when you're going too slow, you can't turn and lean too far forward, and it messes with your skiing"): holding W or S
// while steering slow used to drop you into a butter, so the skis spun on the spot (275° in 2 s) while you kept sliding straight, flipped you
// to switch and reversed A/D. Now butters only start once you are moving (FEEL.butterMin m/s); below that W/S + A/D is a plain pivot turn,
// and a butter in progress no longer flips you to switch mid-spin. FEEL.slowStance keeps the drawn body over the feet when slow (40_body_pose).
FEEL_DEF.butterMin=5; if(FEEL.butterMin==null)FEEL.butterMin=5; FEEL_DEF.slowStance=1; if(FEEL.slowStance==null)FEEL.slowStance=1; FEEL_DEF.butterLock=1; if(FEEL.butterLock==null)FEEL.butterLock=1;
FEEL_UI.push(['butterMin','Butters (W or S + A/D) start above this speed; slower, that is a normal pivot turn (m/s)',0,10,0.5],['butterLock','A slow pivot turn stays a turn when you speed up past the butter speed (0 = it can turn into a butter mid-turn)',0,1,1],['slowStance','Slow: stay centred over your feet instead of leaning the whole way forward or back (0 = lean fully)',0,1,0.05]);
function pickGrab(){const l=S.lean,f=S.fore;
  if(f>0.5)return 'Mute'; if(f<-0.5)return 'Tail'; if(l<-0.5)return 'Japan'; if(l>0.5)return 'Blunt'; return 'Safety';}
function step(dt){
  // lean eases in and out (exponential approach) so linked turns flow instead of snapping edge to edge
  // lean follows a critically damped spring: no snap at the start of an edge change, no lag at the end
  // riding switch: A/D steer where you are GOING (screen left/right behind you), so on the snow the lean flips into the rider's own frame
  if(S.ground&&!(Math.abs(S.butterRot||0)>0.01)){const vfw=S.pipeZ?S.vel.dot(skiFwd(tmp2,normalAt(S.pos.x,S.pos.z,n,0.1))):S.vel.x*Math.sin(S.psi)+S.vel.z*Math.cos(S.psi); if(vfw<-1.5)S.swRide=true; else if(vfw>1.5)S.swRide=false;} else if(!S.ground&&S.airT>0.05)S.swRide=false;
  const inLean=input.lean*(S.swRide&&S.ground&&FEEL.switchSteer?-1:1);
  {const rel=Math.abs(inLean)<Math.abs(S.lean)-0.05&&Math.sign(inLean||S.lean)===Math.sign(S.lean); const w=FEEL.leanEase*simSlow('edge',S.ground?S.vel.length():99)*(input.analog?1.8:1)*1.55/Math.max(0.35,FEEL.inSmooth)*(rel?0.62:1)*(Math.abs(inLean)>0.3&&Math.sign(inLean)!==Math.sign(S.lean)&&Math.abs(S.lean)>0.05?FEEL.edgeSnap:1); // edge-to-edge crossovers are quicker than small corrections
   if(FEEL.inSmooth<0.05){const ek=1-Math.exp(-dt*FEEL.leanEase*simSlow('edge',S.ground?S.vel.length():99)*(input.analog?1.8:1));S.lean+=(inLean-S.lean)*ek;S.fore+=(input.fore-S.fore)*ek;S.leanV=S.foreV=0;}
   else{S.leanV+=(w*w*(inLean-S.lean)-2*w*S.leanV)*dt; S.lean+=S.leanV*dt; S.foreV+=(w*w*(input.fore-S.fore)-2*w*S.foreV)*dt; S.fore+=S.foreV*dt;
     S.lean=THREE.MathUtils.clamp(S.lean,-1.1,1.1); S.fore=THREE.MathUtils.clamp(S.fore,-1.1,1.1);}}
  S.sinceLand+=dt;
  // revert = a nose butter 180 (Kyle 11-26): you rock up onto your ski tips, the skis bend, and you pivot round on the noses (hold S for a tail butter)
  if(input.revert&&!S.revHeld&&S.ground&&!S.crashed&&S.revT<=0){S.revT=FEEL.revTime; S.revDur=FEEL.revTime; S.revTail=input.fore<-0.3;S.revDir=Math.sign(S.yawRate||input.lean||1)||1;S.revFrom=S.psi;
    const sw=S.vel.dot(tmp2.set(Math.sin(S.psi),0,Math.cos(S.psi)))<0; S.revAward=S.sinceLand<0.7;}
  S.revHeld=!!input.revert;
  // wind-up: holding Space while leaning coils your upper body against the skis; releasing the pop unwinds it into a spin
  if(input.crouch&&S.ground)S.wind+=(input.lean-S.wind)*(1-Math.exp(-dt*6.5)); else if(S.ground)S.wind*=Math.exp(-dt*6);
  // v49b freeride staples: how long you have held the spin (lean) and flip (fore/back) keys for this jump, wind-up on the snow + in the air (reset on landing)
  { const sOn=Math.abs(input.lean)>0.5&&(input.crouch||!S.ground||S.popQ), fOn=Math.abs(input.fore)>0.5&&(input.crouch||!S.ground||S.popQ); /* on the snow only a wind-up (Space held) counts */
    if(sOn){S.spinHold=(S.spinHold||0)+dt; S.spinIdle=0;} else if(S.ground&&(S.spinIdle=(S.spinIdle||0)+dt)>0.4)S.spinHold=0; /* let go on the snow for 0.4 s: start again */
    if(fOn){S.flipHold=(S.flipHold||0)+dt; S.flipIdle=0;} else if(S.ground&&(S.flipIdle=(S.flipIdle||0)+dt)>0.4)S.flipHold=0; }
  // tap Space again in the air to pull your knees up: you spin a bit faster and grabs come easily
  {const press=input.crouch&&!S.spacePrev; S.spacePrev=input.crouch; if(press&&!S.ground)S.airTuck=true; if(!input.crouch||S.ground)S.airTuck=false;}
  if(input.crouch){S.crouch=Math.min(1,S.crouch+dt*(S.airTuck?6:2.2));S.crouchHeld=true;S.holdT=(S.holdT||0)+dt;}
  else {
    const pipeWall=S.ground&&S.pipeZ&&S.pipeZ.ang>0.12; // on a pipe transition letting go of Space is a pump (63_superpipe_ride), not an ollie into the wall
    if(S.crouchHeld&&!pipeWall&&(S.ground||(S.lipTO&&S.airT<0.1))&&!S.crashed&&(S.holdT||0)<FEEL.popHoldMax){ // a pop just after the lip still counts (late pop); on a lip, leaning into a spin no longer adds height (spun airs overshot the landing by ~1 m)
      S.lipTO=false; // pop: timing it while the skis are loaded (in a transition or ramp) adds spring
      const spring=1+Math.min(0.6,Math.max(0,S.load-1)*0.8), kr=S.ground&&kickRampAt(S.pos.x,S.pos.z), onLip=kr||!S.ground;
      const mag=(1.4+2.8*S.crouch)*SK.pop*FEEL.pop*spring*(onLip?1:1+0.3*Math.abs(S.lean))*(1-0.8*Math.min(0.5,S.sink))*(onLip?FEEL.lipPop:1);
      if(kr&&kr.u<kr.K.Lt||!kr&&popBuffered()){S.popQ=mag; S.popQW=S.wind; S.popBufT=kr?0:FEEL.popBuf;} // popping on a kicker ramp (or just before it, 39b popBuffered): the pop fires at the lip itself, so early or late it is the same jump
      else {if(S.ground)normalAt(S.pos.x,S.pos.z,n); else if(S.pipeAir)n.set(0,1,0); /* off the vert a late pop pushes you higher */ else {const v=S.vel.length()||1; n.set(0,1,0).addScaledVector(S.vel,-S.vel.y/(v*v)).normalize();} // a late pop in the air pushes square to your flight, not to the snow behind the lip
        S.popImp=1; S.vel.addScaledVector(n,mag); takeoff('pop');} // crouch time and edge angle both load the ski
      if(spring>1.25)S.goodPop=true;
    }
    S.crouchHeld=false; S.holdT=0; S.crouch=Math.max(0,S.crouch-dt*4);
  }
  // grabs (air only)
  // with your knees tucked the grab is instant; reaching down from a tall stance takes a moment, so time it early
  if(input.grab&&!S.ground&&!S.crashed){ if(!S.grab)S.grab=pickGrab(); S.grabAmt=Math.min(1,S.grabAmt+dt*(S.airTuck||S.crouch>0.85?14:3)); if(S.grabAmt>0.85){S.airGrab=S.grab;S.grabT+=dt;}}
  else {S.grabAmt=Math.max(0,S.grabAmt-dt*7); if(!input.grab)S.grab=null;}

  chkStep(dt); // speed check: a little hip turn that scrubs speed (38b_speed_check)
  if(S.crashed){crashStep(dt); return;} // a wipeout is a real rigid body now (61_crash_ragdoll)
  S.comboT+=dt;
  if(S.rail){railStep(dt);return;}
  if(railTry()){railStep(dt);return;}

  if(S.ground){
    const PZ=S.pipeZ=pipeKeep(pipeAt(S.pos.x,S.pos.z)); // inside a superpipe's walls (63_superpipe_ride)
    normalAt(S.pos.x,S.pos.z,n,rampFoot(S.pos.x,S.pos.z,FEEL.foot)); // the snow under the skis, not a 6 m average: kickers launch at their real lip angle
    if(PZ)skiFwd(f,n); else {const hp=S.psi-(S.chkOff||0); f.set(Math.sin(hp),0,Math.cos(hp)); f.addScaledVector(n,-f.dot(n)).normalize();} /* during a speed check the skis brush across (38b): they steer and grip as if still pointing where you go */ // on a pipe wall the heading lives in the wall's own plane
    s.crossVectors(f,n).normalize();
    const speed=S.vel.length(), N0=g*n.y+pipeLoad(PZ,S.vel); // the transition presses you into the wall: v²/r on top of gravity
    // snow surface: groomed corduroy, marked bump runs, or ungroomed off-piste
    const gr=GROOM(S.pos.x,S.pos.z), groomed=Math.max(0,(gr-0.6)/0.4), deep=(1-Math.min(1,gr*1.6))*(1-ROCKM(S.pos.x,S.pos.z));
    // powder: skis sink until speed and ski width make them plane up, like a water ski
    const pd=POW(S.pos.x,S.pos.z), crustK=CRUST(S.pos.x,S.pos.z)*(pd<0.25?1:0.3);
    const floatK=SK.waist/0.1, vPlane=Math.max(3,9*Math.sqrt(pd/0.4)/Math.pow(floatK,1.7))*(1+0.35*Math.max(0,S.fore));
    const sinkT=pd*(0.07+0.3/(1+(speed/vPlane)**2))*(1-0.25*Math.max(0,-S.fore)); // you float: skis plane up early, only shallow sink
    S.sink+=(sinkT-S.sink)*Math.min(1,dt*6); S.powder=pd; S.crust=crustK;
    const stp=STYPE(S.pos.x,S.pos.z); S.stype=stp;
    S.surface=groomed>0.5?'groomed':gr>0.3?'bumps':pd>0.12?'powder':crustK>0.45?'crust':stp===1?'windpack':stp===2?'sastrugi':'off-piste';
    const floaty=(SK.id==='powder'?0.5:1)*(1-Math.min(1,pd/0.35)); // deep snow is smooth, so chop fades out
    // tips dive when you drive your shins hard in deep snow at low speed (the classic over-the-bars faceplant)
    if(pd>0.3&&S.fore>0.85&&speed>2&&speed<vPlane*0.85)S.diveT+=dt*(S.sink/0.3)*FEEL.powDive;else S.diveT=Math.max(0,S.diveT-dt*2);
    if(S.diveT>1.2){crash('Tips dove in the deep snow. Sit back a little in powder.');return;}
    const edge=S.lean*MAXEDGE, ae=Math.abs(edge);
    let vf=S.vel.dot(f);
    tmp.set(0,-g,0); tmp.addScaledVector(n,g*n.y); S.vel.addScaledVector(tmp,dt);
    // carving: a tipped ski bends to its sidecut and runs on an arc of radius R·cos(edge angle)
    const bIn=Math.abs(S.fore)>0.75&&Math.abs(S.lean)>0.45, bOn=Math.abs(S.butterRot||0)>0.01;
    /* v94: a pivot turn started below butterMin stays a pivot turn while you hold it, even once gravity speeds you past butterMin (it used to flip into a butter mid-turn: skis spun 100° off the path). Let go of A/D or W/S, then press again, to butter. FEEL.butterLock 0 = old behaviour */
    if(!bIn||Math.abs(S.lean)<0.3)S.pivotHold=false; else if(!bOn&&speed<FEEL.butterMin&&FEEL.butterLock)S.pivotHold=true;
    const butter=bIn&&!S.pivotHold&&speed<16&&speed>=FEEL.butterMin*(bOn?0.6:1); // slower than butterMin: a plain pivot turn
    // double pole: plant both poles ahead and push; it works best slow, and fades out once you're faster than your arms
    if(input.pole&&S.poleT<=0&&S.revT<=0){S.poleT=0.72;}
    if(S.poleT>0){const ph=1-S.poleT/0.72; S.poleT-=dt;
      if(ph>0.24&&ph<0.66){const eff=Math.max(0,1-Math.max(0,vf)/13)*(S.sink>0.2?0.8:1); const pa=(S.fore<-0.5?7:11)*FEEL.poleF*eff*Math.sin((ph-0.24)/0.42*Math.PI);
        S.vel.addScaledVector(f,pa*dt*(vf<-0.5?-1:1));}}
    let kc=smooth01(0.08,0.3,ae)*(1-0.35*deep*floaty)*(butter?0:1);
    const powK=Math.min(1,pd/0.3); kc*=1-(FEEL.powSmear||0)*powK; /* v91 feel loop: in deep snow the skis smear an arc through the snow instead of locking into a clean carve, so turns bleed speed like real pow turns */
    // carve radius: the sidecut sets the tightest arc (R·cos edge, tighter as the ski bends under load);
    // at speed the arc is the one your lean angle can balance (v²/(g·tan edge)), so lean + speed set the radius
    const coil=input.crouch&&S.ground?0.35:1; // winding up for a spin takes some of the lean off the skis
    const ea=Math.min(ae*coil,1.2), Rmin=Math.max(3.5,SK.R*Math.cos(ea)*0.6*(1-0.12*S.fore));
    const Rbal=speed*speed/(g*Math.tan(Math.max(0.03,ea*0.92)));
    const Rc=Math.max(Rmin,Rbal)/FEEL.turn;
    const carveRate=-Math.sign(S.lean)*vf/Rc*kc;
    const steer=-S.lean*coil*FEEL.turn*simSlow('pivot',speed)*(butter?3.0*SK.spin*(1-kc):(1-0.5*kc-0.42*kc*Math.min(1,speed/20))*Math.max(0.5,2.2-speed/7)*(vf<-1?-1:1)); // at speed a locked carve is all edge: little extra pivot on top (it out-turned your lean and high-sided you) // riding switch the skid pivot turns the same way as the carve (they fought each other before) // you can always pivot and skid the skis around, most easily when slow
    {const yT=carveRate+steer; S.yawRate=(S.yawRate||0)+(yT-(S.yawRate||0))*Math.min(1,dt*FEEL.carveFlow*simSlow('pivot',speed));} // turn rate flows from edge to edge instead of snapping
    // washout: if the skis are already sliding well sideways at speed, the turn stalls into a skid instead of spinning you out
    {const va=Math.abs(S.vel.dot(s))/Math.max(1,speed); if(speed>8&&va>0.6)S.yawRate*=Math.max(0.25,1-(va-0.6)*2.5);}
    if(S.straightT>0){S.straightT-=dt; let dd=S.psiTo-S.psi; dd=Math.atan2(Math.sin(dd),Math.cos(dd)); S.psi+=dd*Math.min(1,dt/Math.max(0.03,S.straightT+dt)); S.vel.multiplyScalar(1-Math.min(0.5,Math.abs(dd))*0.9*dt);}
    if(S.revT>0){const r=Math.min(S.revT,dt); S.revT-=dt; const ph=1-S.revT/S.revDur, w=Math.PI/S.revDur*(Math.PI/2)*Math.sin(Math.PI*Math.min(1,ph)); S.yawRate=S.revDir*w; S.psi+=S.revDir*w*r; // slow onto the tips, quick through the middle, settle at the end
      if(S.revT<=0){S.yawRate=0;const fw=Math.cos(S.psi)*S.vel.z+Math.sin(S.psi)*S.vel.x<0; awardTrick((S.revTail?'Tail':'Nose')+' butter 180'+(fw?' to switch':''),S.revAward?220:120,false,'',{kind:'butter',deg:180});}}
    else S.psi+=S.yawRate*dt;
    if(PZ)pipeLine(PZ,dt,f,n);
    if(butter){S.butterRot+=steer*dt;S.butterNose=S.fore>0;} else if(Math.abs(S.butterRot)>0.01){endButter();}
    // edge grip resists sideways sliding; it needs edge angle and some speed to bite
    let vs=S.vel.dot(s);
    const surfGrip=groomed>0.5?1.12:pd>0.12?(0.95+0.25*Math.min(1,S.sink/0.3))*(FEEL.powGrip??1):(1-0.15*deep)*(1-0.3*crustK); // a buried ski has a wall of snow to push on; crust is slick
    // traversing: on a side hill you naturally roll your skis onto their uphill edges (knees and ankles into the hill),
    // so the skis hold unless you deliberately flatten them or lean down the hill
    const gl=-s.y, cross=Math.asin(Math.min(1,Math.abs(gl)));
    const intoHill=Math.abs(S.lean)<0.25||Math.sign(S.lean)===-Math.sign(gl);
    const holdEdge=intoHill?Math.min(1.1,cross*1.15+0.18):0;
    const gripEdge=Math.max(ae*(0.55+0.45*Math.min(1,speed/8)),holdEdge);
    const releasing=S.lean*S.leanV<0?Math.min(1,Math.abs(S.leanV)/4):0;
    const muLat=(0.12+1.55*Math.sin(gripEdge)+0.12*S.fore)*SK.grip*surfGrip*(butter?0.25:1)*(S.revT>0?0.12:1)*(1-0.22*FEEL.drift*releasing*Math.min(1,speed/10))*(PZ&&PZ.ang>0.3?PIPEF.grip:1);
    const sp0=S.vel.length(); const cLoad=1+kc*FEEL.carveLoad*(1/Math.cos(Math.min(ea,1.15))-1); // a carving skier's weight presses the edge harder as they lean (g/cos edge): the grip that holds a laid-over carve without the tails washing
    const dvs=THREE.MathUtils.clamp(-vs,-muLat*N0*cLoad*dt,muLat*N0*cLoad*dt); S.vel.addScaledVector(s,dvs);
    // a carved edge redirects your momentum along the new arc instead of scrubbing it off
    // ... but only while the ski is tracking: skis sliding well sideways (a skidded, scraped turn) scrub the speed for real, edge angle or not
    {const sp1=S.vel.length(), trk=1-smooth01(1.2,4,Math.abs(vs)); if(kc*trk>0.2&&sp1>0.5&&!butter){const tgt=sp1+(sp0-sp1)*Math.min(0.92,kc*trk*0.95); S.vel.multiplyScalar(tgt/sp1);}}
    S.skid=Math.abs(vs); if(S.chkOff)S.skid=Math.max(S.skid,speed*Math.abs(Math.sin(S.chkOff))); S.carving=kc>0.6&&S.skid<1.2&&speed>6&&!(S.chk>0.2);
    // no edge catches: sliding sideways on the downhill edge just scrubs speed
    // friction: wax on snow, scraping when skidding, plowing through deep untracked snow
    vf=S.vel.dot(f);
    const muLong=(0.03+0.02*Math.exp(-speed/8))*SK.glide*WORLD.friction*(2-simF('glide'))*(groomed>0.5?0.9:stp===1?0.85:1)*(ctAt(S.pos.x,S.pos.z)>0.5?CT.glide:1)*(1-0.15*crustK)*(PZ?PIPEF.ice:1)+0.15*Math.min(1,Math.abs(vs)/6)*(1-0.5*Math.min(1,pd/0.3))+(S.fore<-0.6?0.03:0);
    // plowing: snow in front of the boots and shins has to be pushed aside, more when you sink deeper
    if(S.sink>0.01){const pr=S.sink*(1.3+0.2*speed)/Math.pow(floatK,1.5)*(1+0.5*Math.max(0,S.fore));S.vel.addScaledVector(S.vel,-Math.min(1,pr*dt/Math.max(speed,0.5)));}
    if(Math.abs(vf)>0.05) S.vel.addScaledVector(f,-Math.sign(vf)*Math.min(Math.abs(vf),muLong*N0*dt));
    S.vel.addScaledVector(S.vel,-(dragK()*speed+deep*0.05*floaty)*dt);
    if(pd>0.12&&S.ground)S.vel.addScaledVector(S.vel,-(FEEL.powDrag||0)*Math.min(1,pd/0.4)*speed*(0.4+0.6*Math.min(1,Math.abs(S.lean)))*dt); /* v91: the snow pushed aside grows with speed, most through a turn (deep pow riders sit at 10-17 m/s) */
    pipePump(PZ,f,dt); pipeDragSlow(dt);
    {const vc=parkCheck(S.pos.x,S.pos.z); if(vc>0&&speed>vc){const sp=S.vel.length(); if(sp>0.1)S.vel.multiplyScalar(Math.max(vc,sp-Math.min(sp-vc,12*dt))/sp);}} // brushed speed-check run-in before each kicker
    const vn=S.vel.dot(n); S.vel.addScaledVector(n,-vn);
    // off-piste chop knocks you around a little
    if(deep>0.3&&speed>8)S.fore+=(Math.random()-0.5)*deep*speed*0.006*floaty;
    if(crustK>0.5&&speed>10&&Math.random()<dt*crustK*2)S.flexV+=(Math.random()-0.5)*14;
    if(stp===2&&speed>6)S.flexV+=(Math.random()-0.5)*speed*1.2*dt*60*0.15; // sastrugi chatter // breakable crust grabs a ski now and then
    // balance: your lean must match the turn's sideways pull
    const latAcc=-vf*carveRate;
    const need=Math.atan2(latAcc,N0), body=edge*0.85*coil, mis=body-need, lim=0.55*FEEL.wipeTol*Math.sqrt(SK.stab);
    // you only go down if you stay past the limit (leaning in further than your speed holds up) for about half a second
    // leaning in too far is forgiving (Kyle 11-26: "eating it too easily when I lean into my turn"): a carve slowing across the hill just tightens;
    // only a big over-lean at real speed takes you down. Not leaning enough (high-siding) keeps the old limit.
    const limIn=lim*FEEL.leanInTol, lm=mis>0?limIn:lim*FEEL.leanOutTol, crossing=Math.abs(S.leanV||0)>1.2||Math.sign(S.lean)!==Math.sign(S.yawRate||0); // mid edge change the turn is still unwinding: not a high-side
    const over=!crossing&&(mis>0?speed>11:speed>8)&&Math.abs(mis)>lm;
    if(over)S.overT+=dt*(1+(Math.abs(mis)-lm)*2); else S.overT=Math.max(0,S.overT-dt*2);
    const chatter=Math.max(0,speed-24*SK.stab)/14;
    if(chatter>0){S.overT+=dt*chatter*0.35*(Math.abs(S.lean)+0.3); S.flexV+=(Math.random()-0.5)*chatter*30*dt*60;}
    if(S.wobT>0){S.wobT-=dt; S.lean+=Math.sin(S.wobT*19)*dt*1.6; S.fore+=Math.cos(S.wobT*13)*dt*1.2;}
    S.bal=S.overT/FEEL.wipeTime; S.balShow=THREE.MathUtils.clamp(mis/lim,-1.15,1.15);
    if(S.overT>FEEL.wipeTime){crash(mis>0?'Leaned too far into the turn for your speed':'Not leaning enough for that speed');return;}
    S.load=Math.sqrt(N0*N0+latAcc*latAcc)/g;
    const kr0=kickRampAt(S.pos.x,S.pos.z), u0=kr0&&kr0.u, K0=kr0&&kr0.K;
    if(S.popBufT>0)S.popBufT-=dt; if(S.popQ&&!kr0&&!(S.popBufT>0))S.popQ=0;
    S.pos.addScaledVector(S.vel,dt);
    if(PZ&&pipeEdge(PZ))return; // over the coping: air up the vert, or dropping in off the deck
    const sp=S.vel.length();
    // kicker lip: ride the transition to the very end, then leave along the lip's own angle (the snow under your skis there, not an average across the knuckle)
    if(K0&&u0<K0.Lt){const kr=kickRampAt(S.pos.x,S.pos.z);
      if(!kr||kr.u>=K0.Lt){const ax=kr0.ax,az=kr0.az, vh=Math.hypot(S.vel.x,S.vel.z)||1, along=(S.vel.x*ax+S.vel.z*az)/vh;
        const e=1.5, bs=((H(S.pos.x+ax*e,S.pos.z+az*e)-editH(S.pos.x+ax*e,S.pos.z+az*e)-parkH(S.pos.x+ax*e,S.pos.z+az*e))-(H(S.pos.x-ax*e,S.pos.z-az*e)-editH(S.pos.x-ax*e,S.pos.z-az*e)-parkH(S.pos.x-ax*e,S.pos.z-az*e)))/(2*e);
        const m=(bs+Math.tan(Math.atan(2*K0.lip/K0.Lt)))*along; S.toLat=Math.sqrt(Math.max(0,1-along*along)); /* v66: how far across the kicker you leave (a carve off the lip) */ // slope of the lip along your line (2·lip/Lt is the transition's end slope)
        const spd=S.vel.length(); S.vel.set(S.vel.x/vh,m,S.vel.z/vh).normalize().multiplyScalar(spd);
        S.pos.y=Math.max(S.pos.y,H(S.pos.x,S.pos.z))+0.02; S.toPitch=Math.atan(m); // skis leave pointing along the lip
        if(S.popQ){const v=S.vel.length()||1; n.set(0,1,0).addScaledVector(S.vel,-S.vel.y/(v*v)).normalize(); S.vel.addScaledVector(n,S.popQ); S.popImp=1; S.popQ=0; S.wind=S.popQW||S.wind; S.crouchHeld=false; takeoff('pop');}
        else takeoff('lip'); return;}}
    if(sp>6&&!(kr0&&u0<K0.Lt)&&!PZ){
      tmp.set(S.vel.x,0,S.vel.z).normalize(); const st=3.5;
      const h0=H(S.pos.x,S.pos.z), h1=H(S.pos.x+tmp.x*st,S.pos.z+tmp.z*st), hm=H(S.pos.x-tmp.x*st,S.pos.z-tmp.z*st);
      const d2=(h1-2*h0+hm)/(st*st), d1=(h1-hm)/(2*st); S.curvG=THREE.MathUtils.clamp(d2*sp*sp/g,-1.5,1.5);
      S.load=Math.max(S.load,1+Math.max(0,d2)*sp*sp/g);
      // pumping: extend through a dip, suck your legs up over a crest, and the terrain pushes you forward
      const curv=Math.min(2.5,Math.abs(d2)*sp*sp), extending=!input.crouch&&S.crouch>0.05;
      if((d2>0&&extending)||(d2<0&&input.crouch))S.vel.addScaledVector(f,curv*0.35*FEEL.pump*dt);
      // absorbing: crouching over a roller keeps you on the snow instead of launching; v91: so do legs still soaking up a landing (athletes stick drops, no bounce off the knoll below)
            if(-d2*sp*sp>g*(1+d1*d1)*(1+0.9*Math.max(S.crouch,(S.squash||0)*(FEEL.landStick??1))*FEEL.absorb)&&!legsReach(h0)){S.pos.y=h0+0.02;takeoff('lip');return;}
    }
    if(sp<=6)S.curvG=0;
    S.pos.y=H(S.pos.x,S.pos.z);
    if(rvAt(S.pos.x,S.pos.z)>=1&&RV.d<-0.8){crash('Fell in the '+(RV.hw>5?'Big Wood River':'creek')); return;} // open water (13_rivers)
    const t=nearTree(S.pos.x,S.pos.z);
    if(t){ if(speed>3){crash(t[4]==='station'?'Hit the lift station':t[4]==='building'?'Hit a building':t[4]?'Hit a lift tower':'Hit a tree');return;} tmp.set(S.pos.x-t[0],0,S.pos.z-t[2]).normalize(); S.pos.addScaledVector(tmp,0.3); S.vel.set(0,0,0);}
    S.safeT+=dt; if(S.safeT>1&&speed<25&&S.bal<0.3&&Math.abs(S.lean)<0.8){S.safeT=0;S.safe.pos.copy(S.pos);S.safe.psi=S.psi;}
  } else {
    S.airT+=dt; S.sink=Math.max(0,S.sink-dt);
    S.vel.y-=g*dt;
    const sp=S.vel.length(); S.vel.addScaledVector(S.vel,-dragK()*sp*dt);
    // angular momentum: tucking or grabbing pulls you in and spins you faster, opening up slows you
    // tucking pulls your mass in and speeds the rotation; a grab adds style but costs a little rotation
    // v29: spins and flips have their own inertia (a tuck pulls knees and arms in: ~1.3x faster twisting, ~1.55x faster flipping);
    // S.shS/S.shF = the landing assist's own body shape (<1 tucked, >1 opened up) to time the rotation, like a real rider spotting the landing
    const tk=S.airTuck?S.crouch:0.3*S.crouch, I0s=1-FEEL.tuckSpin*tk, I0f=1-FEEL.tuckFlip*tk, Is=I0s*(S.shS||1), If=I0f*(S.shF||1);
    // air control (Kyle 11-26: "sometimes I spin fine, sometimes I barely move"): a spin or flip started in the air now gets
    // you round (~360° on a 1.2 s air); a wind-up on the snow still spins faster and further
    const capS=FEEL.airSpinCap*FEEL.airCtl, capF=FEEL.airFlipCap*FEEL.airCtl;
    if(!S.airArm&&(Math.abs(input.lean-(S.toLean||0))>0.3||Math.abs(input.fore-(S.toFore||0))>0.3))S.airArm=true;
    // you can't make new rotation out of nothing in the air: what you add swinging your arms stays under FEEL.airOver x the take-off top rate
    // freeride staples (v49b): a short hold settles on a 360 (forward), holding into the air charges a 720, only a long hold goes further or lands switch (180 steps);
    // flips: one, a long hold charges more. The charge also lets the hold add the rotation that trick needs (chS/chF x the take-off top rate)
    const st=FEEL.staples>0, hS=S.spinHold||0, hF=S.flipHold||0, freeS=!st||hS>=FEEL.holdBig, midS=st&&!freeS&&hS>=FEEL.hold7, freeF=!st||hF>=FEEL.flipHoldBig;
    const stepS=freeS?Math.PI:2*Math.PI, capS2=freeS?Infinity:(midS?4:2)*Math.PI, capF2=freeF?Infinity:2*Math.PI, wantS=freeS?0:midS?4*Math.PI:2*Math.PI, wantF=st&&freeF?4*Math.PI:0;
    const chS=!st?1:freeS?FEEL.chargeBig:midS?FEEL.charge7:FEEL.charge3, chF=st&&freeF?FEEL.chargeFlip:1;
    const LsM=rotCap(0)*FEEL.airOver*chS, LfM=rotCap(1)*FEEL.airOver*chF, under=(v,d,m)=>Math.abs(v+d)<m||Math.abs(v+d)<Math.abs(v);
    if(FEEL.holdRot>0)holdRotStep(dt,Is,If); else {
    const arm=(S.airArm?1:0.15)*Math.max(0,Math.min(1,(FEEL.airAddT-S.airT)/0.15)), ds=-S.lean*arm*FEEL.airSpinRate*FEEL.airCtl*SK.spin*dt; if(Math.abs(S.airAdd+ds)<capS&&under(S.spinV,ds,LsM)){S.spinV+=ds;S.airAdd+=ds;}
    const df=(S.cork?0:1)*S.fore*arm*Math.min(1,S.airT/0.3)*FEEL.airFlipRate*FEEL.airCtl*(0.6+0.4*SK.spin)*dt; if(Math.abs(S.airAddF+df)<capF&&under(S.flipV,df,LfM)){S.flipV+=df;S.airAddF+=df;}}
    const spinR=S.spinV/Is, flipR=S.flipV/If;
    S.spin+=spinR*dt; S.flip+=flipR*dt; S.spinR=spinR; S.flipR=flipR;
    trickStep(dt); // spin, flip and cork lean as one rotation that lands upright (53_air_tricks: rodeos/misties lean toward the lead shoulder, corks lie over mid-air)
    // landing assist: predict when you touch down and nudge the rotation so it finishes on a clean multiple
    if(FEEL.assist<=0&&!S.crashed){if((S.tLandK-=dt)<=0){S.tLandK=0.05;S.tLand=predictLand();}else S.tLand-=dt; airFollowStep();}
    if(FEEL.assist>0&&!S.crashed){
      if((S.tLandK-=dt)<=0){S.tLandK=0.05; S.tLand=predictLand();}
      else S.tLand-=dt;
      const tl=S.tLand;
      // a real rider finishes the rotation a beat early (FEEL.spotLead), opens up and spots the landing, instead of still turning at touchdown
      const tf=tl-FEEL.spotLead;

      if(FEEL.holdRot>0){} /* v66 hold to rotate: you finish the rotation yourself, nothing snaps it to a 360 */ else if(tf>0.06&&tl<4){
        if(Math.abs(spinR)>1.2||Math.abs(S.spin)>1){let r=rotPace(S.spin,S.spinV,I0s,S.shS||1,tf,stepS,(1-FEEL.tuckSpin)/I0s,dt,LsM,tl,capS2,wantS,!st?0:(midS||freeS)?0.5:0.3); if(!r.ok&&rotShort(S.spin,S.spinV,I0s,stepS,tl,(1-FEEL.tuckSpin)/I0s))r=rotSettle(S.spin,S.spinV,I0s,S.shS||1,stepS,dt,tf,LsM,(1-FEEL.tuckSpin)/I0s,capS2); S.shS=r.sh; S.spinV=r.L;}
        if(Math.abs(flipR)>1.2||Math.abs(S.flip)>1.2){let r=rotPace(S.flip,S.flipV,I0f,S.shF||1,tf,2*Math.PI,(1-FEEL.tuckFlip)/I0f,dt,LfM,tl,capF2,wantF,chF>1?0.5:0); if(!r.ok&&rotShort(S.flip,S.flipV,I0f,2*Math.PI,tl,(1-FEEL.tuckFlip)/I0f))r=rotSettle(S.flip,S.flipV,I0f,S.shF||1,2*Math.PI,dt,tf,LfM,(1-FEEL.tuckFlip)/I0f,capF2); S.shF=r.sh; S.flipV=r.L;} // no clean finish by pacing: settle on the nearest one you can make
      } else if(tl>0&&tf<=0.06){
        if(Math.abs(S.spin)>1){const r=rotSettle(S.spin,S.spinV,I0s,S.shS||1,stepS,dt,tl,LsM,(1-FEEL.tuckSpin)/I0s,capS2); S.shS=r.sh; S.spinV=r.L;}
        if(Math.abs(S.flip)>1.2){const r=rotSettle(S.flip,S.flipV,I0f,S.shF||1,2*Math.PI,dt,tl,LfM,(1-FEEL.tuckFlip)/I0f,capF2); S.shF=r.sh; S.flipV=r.L;}
      }
      airFollowStep();
      // spotting: in the last moment you see the landing and your body pulls into line with the slope
      if(tl>0&&tl<0.42){const nl=normalAt(S.landX,S.landZ,tmp);const fw=tmp2.copy(Zv).applyQuaternion(S.qAir);fw.addScaledVector(nl,-fw.dot(nl));
        if(fw.lengthSq()>1e-4){fw.normalize(); const hv=_spot.set(S.vel.x,S.vel.y,S.vel.z); hv.addScaledVector(nl,-hv.dot(nl)); if(hv.lengthSq()>1)fw.lerp(hv.normalize().multiplyScalar(Math.sign(fw.dot(hv))||1),0.5*FEEL.assist).normalize();
          const up=tmp3.copy(Y).applyQuaternion(S.qAir); const err=up.angleTo(nl);
          if(err<THREE.MathUtils.degToRad(FEEL.holdRot>0?12+30*FEEL.assist:35+45*FEEL.assist)){_m4.lookAt(_o0,fw,nl); _qs.setFromRotationMatrix(_m4); _qs.multiply(_qf.setFromAxisAngle(Y,Math.PI));
            S.qAir.slerp(_qs,Math.min(1,FEEL.assist*5.5*dt*(1-tl/0.42+0.3)));}}}
    }
    S.pos.addScaledVector(S.vel,dt);
    const h=H(S.pos.x,S.pos.z);
    if(S.pos.y<=h){S.pos.y=h;land();}
  }
}

// legs as suspension: over a crest, fly the path you would take for a moment; if the snow never drops further below it than your legs can extend (more when you came in crouched), the skis stay on the snow
function legsReach(h0){if(FEEL.legReach<=0)return false; const reach=(0.3+0.4*S.crouch)*FEEL.legReach, h=1/60; let x=S.pos.x,y=h0,z=S.pos.z,vx=S.vel.x,vy=S.vel.y,vz=S.vel.z, gap=0;
  for(let t=h;t<=0.36;t+=h){vy-=g*h; x+=vx*h; y+=vy*h; z+=vz*h; const d=H(x,z)-y; if(d>=0)return true; gap=Math.max(gap,-d); if(gap>reach)return false;}
  return true;}
