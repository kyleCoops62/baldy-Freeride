// ---------- air and landing: predictLand, takeoff (spin/flip wind-up), land (judging, squash, powder burst), scoreAir, awardTrick ----------
const tmp3=new THREE.Vector3(), _spot=new THREE.Vector3(), _o0=new THREE.Vector3(), _m4=new THREE.Matrix4(), _qs=new THREE.Quaternion(), _qf=new THREE.Quaternion();
function predictLand(){let x=S.pos.x,y=S.pos.y,z=S.pos.z,vx=S.vel.x,vy=S.vel.y,vz=S.vel.z;const h=1/40;
  for(let t=h;t<4;t+=h){vy-=g*h;x+=vx*h;y+=vy*h;z+=vz*h;if(y<=H(x,z)){S.landX=x;S.landZ=z;return t;}}S.landX=x;S.landZ=z;return 9;}
// rider pitch along the line of travel (nose-up positive), and a world-space pitch about the horizontal axis across that line
function airPitchNow(){const vh=Math.hypot(S.vel.x,S.vel.z)||1, fw=tmp3.copy(Zv).applyQuaternion(S.qAir), sg=Math.sign(fw.x*S.vel.x+fw.z*S.vel.z)||1;
  return Math.asin(THREE.MathUtils.clamp(fw.y*sg,-1,1));}
function airPitch(d,dx,dz){_qf.setFromAxisAngle(tmp3.set(dz,0,-dx),-d); S.qAir.premultiply(_qf);}
// natural air pitch: from the angle you left the snow at to the slope you will land on, spread over the flight (like a real skier's tips dropping to match the landing)
function airFollowStep(){if(S.pipeAir){pipeAirStep();return;} const vh=Math.hypot(S.vel.x,S.vel.z); if(FEEL.airFollow<=0||vh<1||S.ap0==null)return; const dx=S.vel.x/vh,dz=S.vel.z/vh, tl=Math.max(0.02,Math.min(S.tLand||9,9));
  const e=1.2, lp=Math.atan((H(S.landX+dx*e,S.landZ+dz*e)-H(S.landX-dx*e,S.landZ-dz*e))/(2*e)), fr=Math.min(1,S.airT/(S.airT+tl)), s=fr*fr*(3-2*fr);
  const tgt=S.ap0+(lp-S.ap0)*s, d=(tgt-S.apC)*Math.min(1.5,FEEL.airFollow); S.apC=tgt; airPitch(d,dx,dz);}
function endButter(){const r=Math.abs(S.butterRot);S.butterRot=0;
  if(r>2.5){const deg=Math.round(r/Math.PI)*180;awardTrick(`${S.butterNose?'Nose':'Tail'} butter ${deg}`,deg*0.8+150,false,'',{kind:'butter',deg});}}
function takeoff(kind){ BUS.emit('takeoff',{kind,late:!S.ground}); // 55_sound_fx
  S.toLean=input.lean; S.toFore=input.fore; S.airArm=kind==='pop'; // air control is armed by a pop, or by pressing a key in the air (a lean held off a roller is not a spin)
  const fwd=S.pipeZ&&S.ground?skiFwd(tmp2,normalAt(S.pos.x,S.pos.z,tmp3,0.1)):tmp2.set(Math.sin(S.psi),0,Math.cos(S.psi));
  S.switchTO=S.vel.dot(fwd)<-1;
  S.tLandK=0; S.pipeCr=null; const late=!S.ground; if(!late)S.pipeAir=S.pipeAirNext||null; S.pipeAirNext=null; S.lipTO=(kind==='lip'||kind==='pipe')&&S.crouchHeld; S.ground=false; S.airT=0; if(!late){S.spin=0; S.flip=0;} S.grabT=0; S.airGrab=null; S.grab=null;
  if(!late){groundQuat(S.qAir); S.qAir.multiply(qb.setFromAxisAngle(Zv,-S.lean*MAXEDGE*0.75));
    const vh=Math.hypot(S.vel.x,S.vel.z); if(S.toPitch!=null&&vh>1){airPitch(S.toPitch-airPitchNow(),S.vel.x/vh,S.vel.z/vh);} // off a kicker: skis leave at the lip angle
    S.ap0=S.apC=airPitchNow(); S.tLand=predictLand(); trickReset();} // the trick rotation starts from this take-off (53_air_tricks)
  S.toPitch=null;
  // wind-up: whatever rotation your body is carrying when you leave the snow
  // spin = rotation carried off the lip + the wind-up you coiled while crouched; flips = fore/aft weight at takeoff
  const isPop=kind==='pop';
  const windUp=-S.wind*FEEL.spinBase*FEEL.spin*SK.spin-S.lean*1.3*FEEL.spin*SK.spin, flipUp=S.fore*6.6*FEEL.flip*(0.6+0.4*SK.spin);
  if(late){S.spinV+=windUp; S.flipV=flipUp+S.flipV*0.3;}             // popped just after the lip: the coil releases now
  else if(S.lipTO){S.spinV=(S.yawRate||0)*0.4; S.flipV=S.fore*1.6*FEEL.flip*(0.5+0.5*SK.spin); S.airAdd=0; S.airAddF=0; rotCapTO(); return;} // still holding: keep the coil for the late pop
  else if(kind==='pipe'){S.spinV=0; S.flipV=0;} // off the vert your carve doesn't spin you: wind up + pop at the coping (or air control) does
  else if(isPop){S.spinV=(S.yawRate||0)*0.7+windUp; S.flipV=flipUp;}
  else {S.spinV=(S.yawRate||0)*0.4-S.lean*0.7*FEEL.spin*SK.spin; S.flipV=S.fore*2.4*FEEL.flip*(0.5+0.5*SK.spin);}
  // big airs: a full backseat/frontseat lean gives one flip spread over the whole flight (like the videos); tuck in the air to pull it round faster into a double
  if(FEEL.flipSpread>0&&Math.abs(S.flipV)>0.5){const ta=predictLand(); if(ta<9&&ta>0.75){const one=2*Math.PI/(ta*0.9), want=Math.min(Math.abs(S.flipV),one*Math.max(0.55,Math.min(1,Math.abs(S.fore)*1.1)));
    S.flipV=Math.sign(S.flipV)*(Math.abs(S.flipV)+(want-Math.abs(S.flipV))*Math.min(1,FEEL.flipSpread));}}
  // true corks (cork7-style input, own feel): spin + S at the lip = cork (axis tips back), spin + W = bio (axis tips forward);
  // the spin axis leans over mid-air and stands back up for the landing, so every 180 lands on your feet
  S.cork=0; S.dcW=0; if(FEEL.corkTilt>0&&Math.abs(input.lean)>0.35&&Math.abs(input.fore)>0.35&&(isPop||S.lipTO||kind==='lip')){S.cork=input.fore<0?1:-1; S.flipV=0;}
  S.offK=0; {const lat=S.toLat||0; S.toLat=0; if(!S.cork&&FEEL.carveOff>0&&(S.carveEng||0)>0.2&&lat>0.05&&Math.abs(input.lean)>0.25&&Math.abs(input.fore)<0.35&&(isPop||S.lipTO||kind==='lip')){const t=THREE.MathUtils.smoothstep(lat,0.05,0.22)*Math.min(1,(S.carveEdge||0)/0.5)*Math.min(1,S.carveEng*1.4)*FEEL.carveOff; if(t>0.1){S.cork=1; S.offK=Math.min(0.7,0.3+0.4*Math.min(1,t));}}} /* v68 Kyle "still a little weak": tips from 30% of a cork, more of an edge and a steeper line up to 70% */ // v66 Kyle: carve across the lip (not straight up it) on an edge and a spin goes a little off axis (a cork-ish 3); a wind-up lean on a straight approach doesn't
  rotCapTO();
  S.wind=0; S.airAdd=0; S.airAddF=0; holdRotReset();
  if(Math.abs(S.butterRot)>0.01)endButter();
}
// v29 realistic rotation (Kyle 11-26: "slow down the rotations ... too unreal and arcady, make it realistic with the physics"):
// the angular momentum you leave the lip with is limited by what a real pop can give (FEEL.spinMax / flipMax, °/s with the body open),
// a soft limit so a small wind-up still scales; in the air only your body shape changes the rate (tuck = faster, open = slower)
function softCap(v,m){const r=Math.abs(v)/m; return v/Math.pow(1+r*r*r*r,0.25);}
function rotCap(flip){const k=Math.pow(Math.max(0.3,flip?0.6+0.4*SK.spin:SK.spin),FEEL.skiSpinK); return (flip?FEEL.flipMax*FEEL.flip:FEEL.spinMax*FEEL.spin)*Math.PI/180*k*simF('air');} /* v63 sim pace: spins and flips wind up slower */
function rotCapTO(){S.spinV=softCap(S.spinV,rotCap(0)); S.flipV=softCap(S.flipV,rotCap(1)); S.shS=1; S.shF=1;}
// landing assist the way a real rider times a spin: pick the next clean finish (a 180 for spins, a full turn for flips) that tucking or
// opening up can reach, ease the body shape (sh: <1 tucked, >1 open) toward it, and only nudge the momentum itself for what the body can't make
// tl = time to finish in; tp = the time the trick was thrown for (the whole air): it picks how many turns you go for, so finishing early means pulling in tighter, not a smaller trick
function rotPace(ang,L,I0,sh,tl,step,lo,dt,Lmax,tp,cap=Infinity,want=0,push=0){const out=_rotP; out.sh=sh; out.L=L; const base=Math.abs(L)/I0, s=Math.sign(L)||Math.sign(ang)||1, a=ang*s, hi=1+FEEL.openUp;
  const proj=a+base/sh*(tp||tl), n0=Math.max(0,Math.floor(proj/step)); let bt=0, bc=1e9, bsh=1;
  for(let n=n0;n<=n0+1;n++){const tgt=Math.min(n*step,cap); if(tgt<=a+0.01||(n>n0&&n0*step>=cap))continue; /* cap: the most this hold goes for (freeride staples) */ const T=tp||tl, need=(tgt-a)/T, shN=base/need, ok=shN>=lo&&shN<=hi, Lreq=need*I0*Math.min(hi,Math.max(lo,shN));
    const late=tp&&base/((tgt-a)/tl)<lo&&Math.max(Lmax,Math.abs(L))<(tgt-a)/tl*I0*lo?3:0; // needs more than a full tuck to be round early: a smaller clean trick beats a late one
    const c=(ok?0:10)+late+(Lreq>Math.max(Lmax,Math.abs(L))*1.02?20:0)+Math.abs(Math.log(shN))-(n>n0?0.05:0)-(want&&Math.abs(tgt-want)<0.01&&Lreq<=Math.max(Lmax,Math.abs(L))*1.02?15:0); /* want: the trick this hold charged (freeride staples) */ if(c<bc){bc=c;bt=(tgt-a)/tl;bsh=base/bt;}} // pick with the whole air, time it to finish early
  out.ok=bc<10; if(bc>=1e9)return out;
  const shT=Math.min(hi,Math.max(lo,bsh)), ka=Math.min(1,FEEL.assist/0.45); out.sh=sh+(shT-sh)*Math.min(1,dt/FEEL.bodyTime*ka*(tl<0.3?3:1)); // quicker near the end: the body holds the shape the finish needs
  if(bsh<lo||bsh>hi){const k=Math.min(1,(FEEL.assist+push)*2.2*dt), Lt=Math.min(bt*I0*out.sh,Math.max(Lmax,Math.abs(L))); out.L=L+(s*Lt-L)*k;} // never more momentum than a real pop gives
  return out;}
const _rotP={sh:1,L:0,ok:true};
// near a clean finish (just short of it or just past it) and the one after is out of reach even tucked all the way: settle on this one instead of going for it and landing short
function rotShort(ang,L,I0,step,tl,lo){const a=ang*(Math.sign(L)||1), up=Math.ceil(a/step-1e-3)*step, dn=up-step, before=up-a<0.3*step, after=a-dn<0.3*step&&a>0.5*step;
  return (before||after)&&a+Math.abs(L)/(I0*lo)*Math.max(0,tl-0.03)<(before?up+step:up);}
// last beat before touchdown: finish on the clean multiple (step) and open right up, so the rider spots the landing still, not mid-turn.
// If you are short, stay tucked (down to lo) until it is round; once it is, open up (hi) and FEEL.settle bleeds off what is left so you don't over-turn.
function rotSettle(ang,L,I0,sh,step,dt,tl,Lmax,lo,cap=Infinity){const out=_rotP, hi=1+FEEL.openUp, s=Math.sign(L)||1, a=ang*s, k=FEEL.settle*Math.min(1,FEEL.assist/0.45), aL=Math.abs(L), t=Math.max(0.04,tl-0.03);
  // the finish ahead if pulling in still gets you there by touchdown, else the one just passed (stop and land a touch over)
  const up=Math.min(cap,Math.ceil(a/step-1e-3)*step), dn=Math.max(0,Math.min(up-step,cap)), reach=a+aL/(I0*lo)*t, tgt=a>=cap-0.02?cap:(reach>=up||up-reach<a-dn)?up:dn, rem=tgt-a, need=rem/t;
  const shT=need>1e-3?Math.min(hi,Math.max(lo,aL/(I0*need*1.05))):hi; out.sh=sh+(shT-sh)*Math.min(1,4*dt/FEEL.bodyTime);
  const rate=aL/(I0*out.sh), top=Math.min(Math.max(rate,need*1.05),Math.max(Lmax,aL)/(I0*out.sh)), tEnd=Math.max(0.02,t-0.4*FEEL.spotLead), want=rem>0?Math.min(top,Math.max(rem*k,2*rem/tEnd)):rate*Math.max(0,1-k*dt); out.L=s*want*I0*out.sh; return out;} // short: slow to a stop right on the finish a beat before touchdown (2·rem/tEnd is a steady slow-down to zero), never an endless creep; a touch over: bleed it off smoothly, no sudden stop
function land(){ S.hs=null; S.shS=1; S.shF=1; if(S.airT>FEEL.hopAir){S.spinHold=0; S.flipHold=0;} /* a hop on the way up the ramp keeps the hold */ if(S.railUnwQ){S.qAir.premultiply(S.railUnwQ.invert()); S.railUnwQ=null;} // still easing out of a rail pose (53_air_tricks): judge the landing on the real heading
  S.pipeLast=S.pipeAir; S.pipeAir=null; S.pipeZ=pipeKeep(pipeAt(S.pos.x,S.pos.z));
  normalAt(S.pos.x,S.pos.z,n,Math.max(FEEL.foot,1.2));
  const vn=S.vel.dot(n); let impact=-vn; S.vel.addScaledVector(n,-vn);
  // a hop off a crest or roller just rides out: the body follows the snow, no landing judgement or powder stop
  const hop=S.airT<FEEL.hopAir&&Math.abs(S.spin)<0.6&&Math.abs(S.flip)<0.6&&impact<9;
  S.ground=true; S.flexV-=Math.min(impact,12)*0.6; S.sinceLand=0; S.landImp=(S.landImp||0)+impact; BUS.emit('land',{impact,air:S.airT}); // 55_sound_fx
  S.squash=Math.max(S.squash||0,Math.min(1,0.25+impact/11)*FEEL.landSquash); S.squashT=0; // hips drop a third to a half of standing height, then come back up
  S.puff=Math.max(S.puff||0,Math.min(1.2,impact/10)*FEEL.landSpray);
  const up=tmp.copy(Y).applyQuaternion(S.qAir);
  const tilt=THREE.MathUtils.radToDeg(up.angleTo(n));
  const fw=tmp2.copy(Zv).applyQuaternion(S.qAir); fw.addScaledVector(n,-fw.dot(n)).normalize();
  const vt=S.vel.length();
  const sideways=vt>4?THREE.MathUtils.radToDeg(Math.acos(Math.min(1,Math.abs(fw.dot(S.vel)/vt)))):0;
  S.psi=psiFrom(fw,n); // in a pipe: back through the wall's own plane
  const lp=POW(S.pos.x,S.pos.z), soft=Math.min(1,lp/0.5);
  const fg=SK.forgive*(1+0.35*soft), absorb=Math.min(1,S.crouch+0.6*soft), grabbing=S.grabAmt>0.5;
  const impact0=impact; impact*=1-0.55*soft; // a deep landing spreads the stop over half a metre of snow
  if(lp>0.12&&!hop){S.sink=lp*0.7;S.vel.multiplyScalar(1-0.18*soft);S.puff=Math.max(S.puff||0,Math.min(2.2,(impact0/8+soft*0.9)*FEEL.landBurst));} // powder landings explode: a white cloud that swallows your legs
  S.grab=null; S.grabAmt=0;
  // landings are judged on the angle to the slope: within ~30° rides out clean, 30–60° is sketchy, past that you go down
  const fA=Math.pow(fg,0.35), pk=1+FEEL.powForgive*soft, clean=FEEL.landClean*fA*(1+0.6*(pk-1)), bad=FEEL.landCrash*fA*pk; // deep snow catches a messy landing: you sink and come back up instead of going down
  if(hop){S.squash=Math.min(S.squash,0.15+impact/30); S.goodPop=false; return;}
  const ang=Math.max(tilt,sideways)+(grabbing?10:0); S.landK=Math.min(1,Math.max(0,ang/bad)); // how near the crash limit you landed, for style (39b)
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
  S.goodPop=false; S.railOut=false;
}
function scoreAir(sketchy,grabbing){
  const air=S.airT, sp=Math.abs(S.spin), fl=Math.abs(S.flip), deg=Math.round(sp/Math.PI)*180, flips=Math.round(fl/(2*Math.PI)), part=fl/(2*Math.PI)-Math.floor(fl/(2*Math.PI));
  const at=airTrick(deg,flips,fl); let rot=at.rot, pts=air*120+at.pts; // names with the way it went, double corks (39b_trick_style)
  const ps=pipeScore(); if(ps){pts+=ps.pts; rot=pipeTrickName(rot,deg,flips,fl,ps);} // superpipe: height above the coping scores, pipe names (63_superpipe_ride)
  const g=S.airGrab; const tweak=S.grabT>0.6;
  if(g)pts+=200+Math.min(1,S.grabT)*400;
  let name=(S.switchTO&&rot?'Switch ':'')+rot+(g?(rot?' ':'')+(tweak?'Tweaked ':'')+g+(rot?'':ps?' air':' grab'):'');
  if(!name&&air>(ps?0.6:0.9))name='Straight air';
  if(!name){if(sketchy&&air>0.3)flash('Sketchy landing','Rode it out',1100,'var(--accent)');return;}
  if(S.switchTO&&rot)pts*=1.3; if(S.goodPop)pts*=1.15;
  const st=trickStyle({kind:'air',name,air,spinErr:sp-deg*Math.PI/180,grab:!!g,grabT:S.grabT,sketchy,land:S.landK||0}); pts*=st.mult;
  awardTrick(name,pts,sketchy,`${air.toFixed(1)}s air${ps&&ps.amp>0.3?' · '+ps.amp.toFixed(1)+' m out':''}${S.goodPop?' · perfect pop':''}${FEEL.styleK>0?' · style '+st.s.toFixed(1):''}`,
    {kind:'air',deg,flips,cork:!!at.cork,dbl:!!at.dbl,grab:g||'',grabT:g?S.grabT:0,air,sw:!!(S.switchTO&&rot),pipe:!!ps,style:st.s});
}
function awardTrick(name,pts,sketchy,sub='',info=null){ // info: what the trick was made of, for challenges and judges (69_challenges)
  if(S.comboT<3)S.combo++; else S.combo=0; S.comboT=0;
  const mult=1+0.5*S.combo, total=Math.round(pts*(sketchy?0.5:1)*mult/10)*10;
  BUS.emit('trick',Object.assign({kind:'other'},info,{name,total,pts,sketchy,combo:S.combo+1})); S.score+=total; S.slowE=Math.min(1,S.slowE+Math.min(0.6,total/2500)); // bigger tricks refill slow time faster
  if(!(typeof TFEED!=='undefined'&&TFEED.on>0)||total>=TFEED.big)flash(name,`+${total.toLocaleString()}${S.combo?` · combo x${mult}`:''}${sketchy?' · sketchy':''}${sub?' · '+sub:''}`,1700,'var(--accent)'); // v74: smaller tricks go to the trick feed (69c)
}

