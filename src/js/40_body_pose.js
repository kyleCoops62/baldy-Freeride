// ---------- visuals per frame ----------
const qSk=new THREE.Quaternion();
// the body is a set of spring-dampers chasing what the physics wants: knees and hips lag, absorb and overshoot a touch
/* v92 feel loop: counter-rotation (shoulders vs skis) grows with the turn's yaw rate but saturates softly at FEEL.counterMax (deg, athletes 10-35),
   so tight blue-run turns no longer wring the shoulders 45° round; FEEL.counter scales the build-up */
function counterTw(L){const m=(FEEL.counterMax??14)/57.3, raw=-(S.yawRate||0)*0.16*(1+2.2*L)*(FEEL.counter??1); return m>0?m*Math.tanh(raw/m):0;}
/* v93 steep terrain (FWT jump/pivot turns): on pitches past FEEL.fallHoldFrom (°) the shoulders hold the fall line while the skis swing
   across it, blending to full hold FEEL.fallHoldSpan° steeper; the twist is capped at FEEL.fallHoldMax (°). Groomers and pow (<32°) keep counterTw. */
const _fhN=new THREE.Vector3();
function fallHoldTw(base){const n=normalAt(S.pos.x,S.pos.z,_fhN,2), pitch=Math.acos(Math.min(1,n.y))*57.3, w=(FEEL.fallHold??0.75)*Math.max(0,Math.min(1,(pitch-(FEEL.fallHoldFrom??32))/Math.max(1,FEEL.fallHoldSpan??6)));
  if(w<=0||n.x*n.x+n.z*n.z<1e-4)return base; const dev=Math.atan2(Math.sin(S.psi-Math.atan2(n.x,n.z)),Math.cos(S.psi-Math.atan2(n.x,n.z))); if(Math.abs(dev)>1.75)return base; /* riding across or back up: no hold */
  const m=(FEEL.fallHoldMax??60)/57.3, hold=Math.max(-m,Math.min(m,-dev)); return base+(hold-base)*w;}
function fluidBody(dt){
  let B=S.fluid; if(!B){B=S.fluid={c:0.3,cv:0,fore:0,fv:0,lean:0,lv:0,tw:0,twv:0,sw:0,swv:0,ar:0,arv:0,vy:0,air:0,pole:-1,wob:0,ang:0};}
  dt=Math.min(dt,1/30); const k=FEEL.bodyK*simF('body'), d=2*FEEL.bodyD*Math.sqrt(k);
  const spr=(x,v,t,kk=k,dd=d)=>{v+=(kk*(t-x)-dd*v)*dt; return [x+v*dt,v];};
  const speed=S.vel.length();
  // crouch target: tuck, load from the turn, ski flex, and in the air a relaxed tuck that reaches for the snow before landing
  B.load=(B.load||1)+(Math.min(S.load,3)-(B.load||1))*Math.min(1,dt*5); // smoothed so load spikes don't jolt the legs
  const ldT=Math.max(0,B.load-1)*0.18+Math.max(0,-S.flex)*0.25, ldLeg=S.ground&&!S.crashed&&!S.rail&&S.sinceLand>0.6; /* v94: turn load is the legs' job (leg spring, tT); a landing's load stays on the body spring */
  let cT=S.crouch*0.8+(ldLeg?0:ldT);
  B.air+=((S.ground?0:1)-B.air)*Math.min(1,dt*6);
  if(S.ground&&!S.crashed){B.curv=(B.curv||0)+((S.curvG||0)-(B.curv||0))*Math.min(1,dt*10); cT+=THREE.MathUtils.clamp(B.curv*0.32*FEEL.legsTerrain,-0.22,0.4);} // a compression pushes you down, a roller lets your legs extend
  if(S.squash>0){S.squashT+=dt; const T=FEEL.squashTime, e=S.squashT<T?1:Math.max(0,1-(S.squashT-T)/FEEL.squashRise); cT=Math.max(cT,0.15+FEEL.squashDepth*S.squash*e); B.sqE=S.squash*e; if(e<=0)S.squash=0;} else B.sqE=0;
  const atk=typeof airBody==='function'?airBody(B,dt):0; // trick body: tuck, head lead, arm wrap, spotting, opening up (53_air_tricks)
  let reach=0; /* v92: in the last moments of an air the legs actively push out to meet the snow (muscle, not the passive body spring) */
  if(!S.ground&&!S.crashed&&!S.rail){const tl=S.tLand||1; cT=Math.max(cT,(FEEL.airTuck??0.38)+0.25*Math.min(1,Math.abs(S.spinR||0)/6)+atk); const rT=FEEL.landReach??0.45; if(tl<rT){cT=Math.min(cT,(FEEL.reachC??0.18)+0.9*Math.max(0,tl-(FEEL.reachLead??0.25))); reach=1;}} /* v91 feel loop: athletes extend the legs to meet the snow (hips ~0.9 of standing at touchdown), then absorb */ // legs extend to meet the snow
  // the ground moving up under you pushes your hips down into a squat (terrain absorption)
  const vy=S.vel.y, ay=THREE.MathUtils.clamp((vy-B.vy)/Math.max(dt,1e-3),-30,30); B.vy=vy; B.ayF=(B.ayF||0)+(ay-(B.ayF||0))*Math.min(1,dt*8); 
  if(S.landImp){B.cv+=Math.min(S.landImp,18)*(FEEL.landShove??0.37)+(S.squash||0)*5.5; S.landImp=0;} // the snow shoves your hips down fast, then the legs push back up
  if(S.popImp){B.cv-=2.4; S.popImp=0;}
  // loose linked turns (Kyle 11-25): read how fast you roll from edge to edge; through the cross-over the legs extend
  // (unweight) and they flex again as the new turn loads, instead of holding one stiff crouch
  const Lz=FEEL.loose||0; B.lr=(B.lr||0)+(((S.lean-(B.pl??S.lean))/Math.max(dt,1e-3))-(B.lr||0))*Math.min(1,dt*10); B.pl=S.lean;
  B.xo=S.ground&&!S.crashed?Math.min(1,Math.abs(B.lr)/2.2)*Math.max(0,1-Math.abs(S.lean)/0.55):0;
  let tT=(ldLeg?ldT:0)-Lz*0.16*B.xo*(0.6+0.6*FEEL.legDrive); /* v94: the turn's flex/extend goes to its own leg spring (tT, below) */ // legs extend through the crossover...
  // ...and sink through the arc: the faster and harder you carve, the lower the hips ride toward the snow (Kyle 11-26: "like he's dragging a hip")
  {const sp=S.ground&&!S.crashed&&!S.rail?Math.min(1,Math.max(0,(speed-7)/13)):0, e=Math.min(1,Math.max(0,(Math.abs(S.lean)-0.2)/0.7)); const hT=sp*e*FEEL.hipDrop; B.hd=(B.hd||0)+(hT-(B.hd||0))*Math.min(1,dt*(hT<(B.hd||0)?10:6)); // drops into the arc, comes up fast through the crossover
   tT+=0.34*B.hd+0.05*FEEL.legDrive*e*(S.ground?1:0);}
  // lower body (Kyle 11-26: "the upper body movement is good but we need more lower body movement"): the legs extend further through each
  // crossover and flex deeper as the new edges load, so the hips rise and sink under a quiet upper body
  {const lb=FEEL.lowerBody||0, e=S.ground&&!S.crashed&&!S.rail?Math.min(1,Math.max(0,(Math.abs(S.lean)-0.15)/0.6)):0; tT+=lb*(0.015*e*Math.min(1,speed/12)-0.14*B.xo);}
  {const pk=S.ground&&!S.crashed&&!S.rail?Math.min(1,(S.powder||0)/0.3):0; B.pc=(B.pc||0)+(pk-(B.pc||0))*Math.min(1,dt*3); cT+=(FEEL.powCrouch||0)*B.pc*(0.6+0.4*Math.min(1,Math.abs(S.lean)/0.6));} /* v91 feel loop: deep snow riders sit lower, deepest through the turn */
  pipeBody(B,dt); cT+=0.12*(B.pst||0)+0.3*(B.hdr||0); glideLife(B,dt,speed); cT+=B.gC||0; /* straight-run life (40b) */ // superpipe stance + hand drag (63_superpipe_ride)
  /* v94 (carvepose hip travel fell 13.7 -> 10.7 cm under Sim pace): the hips rising and sinking through linked turns is the legs working, muscle with its own timing,
     so it rides a quicker leg spring (SIM.legs share of the body pace) on top of the heavy body's crouch; tucks, landings and terrain stay on the body spring */
  {const kl=FEEL.bodyK*simF('legs'), dl=2*FEEL.bodyD*Math.sqrt(kl); [B.ct,B.ctv]=spr(B.ct||0,B.ctv||0,tT,kl,dl); if(B.cb==null)B.cb=B.c-B.ct;}
  {const rk=reach&&cT<B.cb?(FEEL.reachK??2.5):1; [B.cb,B.cv]=spr(B.cb,B.cv,cT,k*rk,d*Math.sqrt(rk));} B.c=B.cb+B.ct; if(B.cv>0&&B.c>0.9&&S.sinceLand<0.6)B.cv/=1+dt*(FEEL.landSoft??40)*Math.min(1,(B.c-0.9)/0.25); /* v93: after a landing the legs slow into their deepest crouch instead of slamming into the joint limit (landings only: a held tuck keeps its own spring) */ B.cb=THREE.MathUtils.clamp(B.cb,-0.12-B.ct,1.15-B.ct); B.c=B.cb+B.ct;
  [B.fore,B.fv]=spr(B.fore,B.fv,(S.nb||0)*(S.revTail?-0.6:0.8)+S.fore*(S.ground&&!S.rail&&!S.crashed&&!(Math.abs(S.butterRot||0)>0.01)?1-(FEEL.slowStance||0)*0.65*Math.max(0,1-speed/10):1)+(S.rail?S.railLean||0:0)+(S.ground?0:-0.1)+(S.poleT>0?0.35:0)+0.45*(B.sqE||0)+(B.gF||0),k*0.8); // absorbing a landing you fold forward over your boots, not sit back
  const L=S.ground?FEEL.loose:0, Lk=1/(1+0.8*L), Ld=d*(1-0.3*Math.min(1,L)); // looseness: softer, lazier upper-body springs that overshoot a touch when you link turns
  [B.lean,B.lv]=spr(B.lean,B.lv,S.lean+(B.gL||0),k*1.3);
  // edges (Kyle 11-26: "fluid edge changes"): the skis roll on their own quicker, critically damped spring, so the knees and ankles tip them onto
  // the new edges a touch ahead of the body and further than the body leans (angulation). B.skiRoll = extra roll about each ski's long axis (rad).
  {const on=S.ground&&!S.crashed&&!S.rail&&!(typeof BOOT!=='undefined'&&BOOT.on); B.bt=bodyTiltNow(); B.skiK=1-(FEEL.powTilt||0)*Math.min(1,(S.powder||0)/0.3); edgeRoll(B,on,S.lean,S.leanV||0,on?S.visLean??S.lean:0,on&&S.sinceLand<0.05,dt,B.bt);}
  // hips swing across under you on a softer, less damped spring (a touch of overshoot), the chest follows them late,
  // and the hands ride that lag instead of being bolted to the shoulders
  B.hx=B.hx??S.lean; B.hxv=B.hxv||0; B.ch=B.ch??S.lean; B.chv=B.chv||0;
  {const kh=k*1.0, kc=k*0.5; [B.hx,B.hxv]=spr(B.hx,B.hxv,S.lean,kh,2*0.6*Math.sqrt(kh)); [B.ch,B.chv]=spr(B.ch,B.chv,B.hx,kc,2*0.85*Math.sqrt(kc));} B.Lz=Lz; // hips ~10% overshoot, chest critically-ish damped and late
  // upper body: counter-rotates against the turn so the shoulders face down the hill; in the air the shoulders lead the spin
  let twT=S.ground?counterTw(L):THREE.MathUtils.clamp((S.spinR||0)*0.07,-0.6,0.6)*(S.tLand<0.35?0.2:1)*(1-(B.tk||0))*(1-(B.shW||0))+(B.twA||0); if(S.ground){twT=fallHoldTw(twT-(S.chkOff||0)*0.85); twT+=(B.coil||0);} /* speed check: the hips turn the skis, the shoulders keep facing where you go */ // tricks: the shoulders lead the spin; winding up they coil against it
  // riding switch: shoulders open toward where you are going and the head looks over that shoulder (the side you were already turned to)
  {const on=S.swRide&&S.ground&&!S.crashed&&speed>2?1:0; if(on&&!B.swOn)B.swSide=Math.sign(B.tw||S.lean||1)||1; B.swOn=on; B.swl=(B.swl||0)+(on-(B.swl||0))*Math.min(1,dt*(on?4:6));}
  [B.tw,B.twv]=spr(B.tw,B.twv,twT+(B.swSide||1)*0.85*(B.swl||0),k*0.7*Lk,Ld);
  // sway: momentum swings the torso a bit when rotation speeds up or slows down
  const swT=S.ground?-(S.yawRate||0)*speed*0.004*(1+2.2*L):(S.flipR||0)*0.05;
  [B.sw,B.swv]=spr(B.sw,B.swv,THREE.MathUtils.clamp(swT,-0.35-0.1*L,0.35+0.1*L),k*0.6*Lk,d*0.6*(1-0.3*Math.min(1,L)));
  // arms float up and out in the air, and out to the sides to catch your balance on a sketchy landing
  const arT=B.air*(FEEL.airArms??0.7)*(1-0.8*(B.tk||0))+(S.wobT>0?0.8:0)+Math.min(0.4,S.overT*0.6)+L*0.22*Math.min(1,Math.abs(S.yawRate||0)/1.5); // arms ride out a little through each turn
  [B.ar,B.arv]=spr(B.ar,B.arv,arT,k*0.5*Lk,d*(1-0.25*Math.min(1,L)));
  B.wob=S.wobT>0?S.wobT:0; B.ang=FEEL.angul; B.L=L; B.pole=S.poleT>0?1-S.poleT/0.85:-1; B.t=performance.now()/1000;
  // turn pole plant: the new inside hand taps the snow as you roll onto the new edges
  {const sp=S.vel.length(), ls=Math.abs(S.lean)>0.32?Math.sign(S.lean):0; if(B.tp===undefined)B.tp=-1;
   if(B.tp>=0){B.tp+=dt/(FEEL.plantTime||0.55); if(B.tp>1)B.tp=-1;}
   if(ls&&ls!==B.lastLs&&B.lastLs!==undefined&&S.ground&&sp>4&&B.pole<0&&B.tp<0&&FEEL.plant>0){B.tp=0;B.tpS=-ls;}
   if(ls)B.lastLs=ls;}
  return B;}
// ski edge roll (shared by you, replays record it, and the NPC riders in 58_npc): B.er = edge spring that anticipates the lean (FEEL.edgeLead) on
// its own quicker critically damped spring; B.skiRoll = how much further than the body each ski rolls about its own long axis (rad), so the skis
// reach 0.75+0.25*skiAngul of the edge while the body tilts 0.75 of it. lean, leanV = edge input (lean units) and its rate, vl = body visual lean.
function bodyTiltNow(){return (FEEL.bodyTilt??0.75)*(1-(FEEL.powTilt||0)*Math.min(1,(S.powder||0)/0.3)*(S.ground?1:0));} // v91: drawn body tilt per lean unit, less in deep powder
function edgeRoll(B,on,lean,leanV,vl,snap,dt,bt=0.75){ /* bt = body tilt per lean unit (x MAXEDGE): the player's FEEL.bodyTilt, NPCs 0.75 */const EL=FEEL.edgeLead||0, SA=FEEL.skiAngul||0, kr=420-240*Math.min(1,FEEL.loose||0), kE=kr*(1+0.4*EL);
  const tgt=THREE.MathUtils.clamp(on?lean+leanV*(0.06+0.1*EL):0,-1.1,1.1); if(B.er===undefined||snap){B.er=tgt;B.erv=0;} /* leads by anticipating the lean, not by a stiffer (snappier) spring */
  const h=Math.min(dt,1/30); B.erv+=(kE*(tgt-B.er)-2*Math.sqrt(kE)*B.erv)*h; B.er+=B.erv*h;
  const v=on?THREE.MathUtils.clamp(vl,-1.1,1.1):0, want=THREE.MathUtils.clamp(B.er,-1.1,1.1)*Math.max(bt,(0.75+0.25*SA)*(B.skiK??1))-v*bt; /* v91: skis reach the larger of the body tilt and 0.75+0.25*skiAngul of the edge */
  B.skiRoll=EL<=0&&SA<=0?0:on?THREE.MathUtils.clamp(want*MAXEDGE,-0.45,0.45):(B.skiRoll||0)*Math.max(0,1-dt*12); return B.skiRoll;}
// tipped on edge each ski turns about its centre line (both centres ride the snow plane, 31_rider_pose), so the low edge would dig in by
// half the ski width x sin(edge). Lift by exactly that, then let the edge cut in by FEEL.carveDepth (cm) once it is really carving
// (Kyle 11-26: "carving into the snow, not going through it or sitting on top of it"). Was a fixed 3 cm x sin(body tilt).
// skis in their own trench (Kyle 11-26 "carves visibly cut into the snow"): 20_tracks draws the trench open, but the flat snow mesh still hid the
// buried strip of each ski (the bit inside the trench), so the skis looked like they went through the snow. The rider's skis get their own copy of
// the ski material whose vertex shader slides any point that is under the drawn snow plane (but no deeper than the trench, SKID.u.dep) toward
// the camera along its view ray until it is 1 cm above the snow: same pixel, now in front of the snow and of the trench walls, whose sunk points
// land 4 mm up (TRK_CLEAR, 20_tracks), as the ski really is (same parallax trick as the trench).
const SKID={mat:null,u:{uSnowP:{value:new THREE.Vector3()},uSnowN:{value:new THREE.Vector3(0,1,0)},uDent:{value:0}}};
function skiDentMat(src){const m=src.clone(); m.customProgramCacheKey=()=>'skident'; m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,SKID.u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uSnowP; uniform vec3 uSnowN; uniform float uDent;')
   .replace('#include <project_vertex>',`#include <project_vertex>
     if(uDent>0.0){ vec4 wq=modelMatrix*vec4(transformed,1.0); float dd=dot(wq.xyz-uSnowP,uSnowN);
       if(dd<0.0&&dd>-uDent){ vec3 vd=normalize(cameraPosition-wq.xyz); float c=max(dot(vd,uSnowN),0.12); wq.xyz+=vd*min((0.01-dd)/c,0.15); mvPosition=viewMatrix*wq; gl_Position=projectionMatrix*mvPosition; } }`);};
  return m;}
// x,z = where the skis are, dep = trench depth (m, 0 = off). Swaps the dent material onto the rider's skis (they can be rebuilt by the customizer).
const _sdn=new THREE.Vector3();
function skiDent(x,z,dep){const sk=rider.skis; if(!sk||!sk.length)return; if(!SKID.mat||SKID.src!==sk[0].material&&sk[0].material!==SKID.mat){SKID.src=sk[0].material; SKID.mat=skiDentMat(SKID.src);}
  for(const k of sk)if(k.material!==SKID.mat)k.material=SKID.mat; if(SKID.mat.map!==SKID.src.map){SKID.mat.map=SKID.src.map; SKID.mat.needsUpdate=true;}
  SKID.u.uDent.value=dep>0?dep+0.012:0; if(dep>0){SKID.u.uSnowP.value.set(x,Hdisp(x,z),z); SKID.u.uSnowN.value.copy(normalAt(x,z,_sdn,1));}}
const _qRl=new THREE.Quaternion(), _qShy=new THREE.Quaternion(), _qShy2=new THREE.Quaternion();
/* v94: the lean the body is DRAWN at. The root eases to its target tilt (slerp at 10/s), so through an edge change it trails S.visLean by up to
   ~0.25; the feet were levelled (31 footLevel) and the edges lifted (carveLift) for the target, so one ski floated 10-14 cm and the other dug in.
   Read the root's real roll against the untilted ground frame instead (in visLean units). FEEL.footDrawn 0 = old behaviour. */
const _qDl=new THREE.Quaternion();
function drawnLean(){const v=S.visLean||0; if(!(FEEL.footDrawn>0))return v; groundQuat(_qDl,0); _qDl.invert().multiply(skier.quaternion);
  if(_qDl.w<0){_qDl.x*=-1;_qDl.y*=-1;_qDl.z*=-1;_qDl.w*=-1;}
  /* the twist about the body's long (Z) axis is only the lean while the root is otherwise square to the snow: right after a spun or tilted landing it
     is still swinging round (yaw/pitch), so blend back to visLean as that swing grows (0.06 -> 0.16 rad) */
  const sw=2*Math.asin(Math.min(1,Math.hypot(_qDl.x,_qDl.y))), wS=1-Math.min(1,Math.max(0,(sw-0.06)/0.1));
  const roll=2*Math.atan2(_qDl.z,_qDl.w), k=MAXEDGE*bodyTiltNow(); if(!(k>1e-3)||!(wS>0))return v; const dl=Math.max(-1.1,Math.min(1.1,roll/k)); return v+(dl-v)*FEEL.footDrawn*wS;}
function carveLift(B){S.carveEng=0; skiDent(0,0,0); if(!S.ground||S.crashed||BOOT.on)return;
  const ed=Math.abs(Math.min(1.1,Math.max(-1.1,B.vlean??S.visLean??0))*MAXEDGE*bodyTiltNow()+(B.skiRoll||0)), sp=Math.hypot(S.vel.x,S.vel.z); /* v94: the body's real drawn tilt (v91 FEEL.bodyTilt 0.9), not the old fixed 0.75: the lift was short and the low edges dug in */
  const eng=Math.min(1,Math.max(0,(ed-0.12)/0.45))*Math.min(1,Math.max(0,(sp-3)/6))*Math.max(0,1-3*(S.visSink||0))*(S.rail?0:1); S.carveEng=eng; S.carveEdge=ed; if(S.carving&&eng>0.05&&FEEL.carveGroove>0)skiDent(S.pos.x,S.pos.z,0.01*(FEEL.carveDepth+Math.max(0,FEEL.bite||0))*Math.min(2,FEEL.carveGroove)*eng);
  skier.position.y+=SK.waist*0.5*Math.sin(ed)-0.01*FEEL.carveDepth*eng;}
function updateSkier(dt){
  skier.position.copy(S.pos);
  if(S.crashed){crashBody(dt); return;
  }
  // visual sink and root orientation blend (no snaps on tiny hops off rollers)
  S.visSink=(S.visSink||0)+((S.ground?Math.max(S.sink,0.3*Math.min(1,(S.powder||0)/0.35)):0)-(S.visSink||0))*Math.min(1,dt*9); if(!SKATE.on)skier.position.y+=fineSnow(S.pos.x,S.pos.z)+0.02-0.01*FEEL.bite-S.visSink*FEEL.powSink; // ride ON the drawn snow (it is drawn at H + fine relief + 2 cm; the skis sat ~5 cm under it, only tips and tails showing) // in powder the skis always ride a little under the surface, cutting through it
  if(BOOT.on){qSk.setFromAxisAngle(Y,S.psi); if(SKATE.on){_qRl.setFromAxisAngle(Zv,SKATE.roll); qSk.multiply(_qRl);} skier.quaternion.slerp(qSk,Math.min(1,dt*10));} // on foot you stand upright to gravity, not square to the slope
  else if(S.ground){
    // the whole body's tilt into the turn rides a damped spring instead of snapping with the edge input: the rider rolls
    // across smoothly between linked turns (was up to ~650°/s at each edge change on the Mac test). Stiffer when loose=0.
    const tgt=S.lean+(S.leanV||0)*0.06, kr=420-240*Math.min(1,FEEL.loose||0), dr=2*0.8*Math.sqrt(kr), h=Math.min(dt,1/30);
    if(S.visLean===undefined||S.sinceLand<0.05){S.visLean=tgt;S.visLeanV=0;}
    S.visLeanV+=(kr*(tgt-S.visLean)-dr*S.visLeanV)*h; S.visLean+=S.visLeanV*h;
    // butter 180: rock up onto the tips (or tails), pivoting on them, so the other end lifts off the snow (part of the target pose, not stacked each frame)
    {const nb=S.revT>0&&S.revDur?Math.sin(Math.PI*Math.min(1,1-S.revT/S.revDur)):0; S.nb=(S.nb||0)+(nb-(S.nb||0))*Math.min(1,dt*18);}
    groundQuat(qSk,S.visLean); const nbA=(S.nb||0)*FEEL.nbTilt*(S.revTail?-1:1); if(Math.abs(nbA)>1e-3){qSk.multiply(qa.setFromAxisAngle(Xv,nbA)); skier.position.y+=0.82*Math.sin(Math.abs(nbA));}
    skier.quaternion.slerp(qSk,Math.min(1,dt*(S.sinceLand<0.25?FEEL.landAlign:S.nb>0.01?24:10)));
}
  else {const sy=(S.fluid&&S.fluid.shy||0)*TRK.shiftyCounter; _qShy.copy(S.qAir); if(sy)_qShy.multiply(_qShy2.setFromAxisAngle(Y,-sy)); skier.quaternion.slerp(_qShy,Math.min(1,dt*(S.airT<0.25?14:30)));} /* v78 shifty: the body stays square, only the skis and legs twist (31) */
  FLAP.value=Math.min(1,S.vel.length()/22); FLAPT.value=performance.now()/1000;
  const B=fluidBody(dt);
  B.vlean=S.ground&&!S.crashed?drawnLean():0; carveLift(B);
  const gv=S.grabVis=S.grabAmt*(B.gr??1), gt=S.grab||S.airGrab; // the hand lets go of a grab just before touchdown (53_air_tricks)
  {let c=Math.min(1.15,Math.max(B.c,gv)); if(gv>0.05&&GRABT[gt])c=Math.max(c,1+0.3*gv); if(typeof airPivot==='function')airPivot(B,c);} // the body turns about its middle
  poseRider(rider,Math.min(1.15,Math.max(B.c,gv)),B.fore,B.lean,performance.now()/1000,gv>0.05?{type:gt,amt:gv}:null,B); ragBlendOut(dt); /* v95: getting up from a ragdoll crash (61c) */ driveMix(rider); clothStep(rider,dt);
  // ski flex: load bends the ski into reverse camber, impacts make the tips chatter
  S.flexV+=(-(S.load-1)*0.5-S.flex)*120*dt - S.flexV*9*dt; S.flex+=S.flexV*dt;
  const amp=THREE.MathUtils.clamp(-S.flex,-0.6,1.2)*0.06+(S.ground?Math.abs(S.lean)*0.03:0);
  const tipUp=S.ground?(S.visSink||0)*FEEL.powSink*1.1:0; // in deep snow the tips plane up and slice out of the surface
  skis.forEach(sk=>{const a=sk.geometry.attributes.position,b=sk.geometry.userData.base;
    const hl=sk.geometry.userData.len/2, nbB=(S.nb||0)*FEEL.nbBend, tail=S.revTail; // butter: the pressed end flexes flat onto the snow, the ski bows
    for(let i=0;i<a.count;i++){const u=b[i*3+2]/hl, pu=tail?-u:u; a.array[i*3+1]=b[i*3+1]+amp*u*u+(u>0?tipUp*u*u*u:0)+(pu>0?nbB*pu*pu*1.4:-nbB*0.25*(1-pu*pu));}
    a.needsUpdate=true;});
  skiContact();
}
// skis never cut into firm snow: a landing squares up over ~0.2 s (FEEL.landAlign) and a straight ski spans a concave landing bottom,
// so a tilted or spun landing put tips, tails or the downhill edge 10-15 cm under the snow. Lift the body by the deepest point of
// either ski base (a few cached points along each edge) so you land on the tails or edges and rock flat instead.
function skiContact(){
  if(!(FEEL.skiContact>0)||S.crashed||S.rail||BOOT.on||CAR.in)return; if(!S.ground&&S.pos.y-H(S.pos.x,S.pos.z)>1)return; // also just off the snow: a bounce off a half-sideways landing came back down with a ski 12 cm under (v28b)
  skier.updateMatrixWorld(true); const allow=0.01*FEEL.bite+(S.visSink||0)*FEEL.powSink+0.01*(FEEL.carveDepth||0)*(S.carveEng||0)+0.01; /* powder sink and any deliberate carve cut stay */ let worst=0;
  for(const sk of skis){const g=sk.geometry, a=g.attributes.position, ud=g.userData;
    if(!ud.cIdx){const b=ud.base, hl=ud.len/2, pick=[]; let x0=1e9,x1=-1e9; for(let i=0;i<a.count;i++){x0=Math.min(x0,b[i*3]); x1=Math.max(x1,b[i*3]);}
      for(const u of [-0.95,-0.75,-0.5,-0.25,0,0.25,0.5,0.7,0.88])for(const xs of [x0,x1]){let bi=0,bd=1e9; for(let i=0;i<a.count;i++){const d=Math.abs(b[i*3+2]/hl-u)*4+Math.abs(b[i*3]-xs)/(x1-x0+1e-6)+b[i*3+1]*8; if(d<bd){bd=d;bi=i;}} pick.push(bi);}
      ud.cIdx=pick;}
    for(const i of ud.cIdx){_skc.fromBufferAttribute(a,i).applyMatrix4(sk.matrixWorld); const d=H(_skc.x,_skc.z)+fineSnow(_skc.x,_skc.z)+0.02-allow-_skc.y; if(d>worst)worst=d;}}
  if(worst>0){skier.position.y+=Math.min(0.35,worst)*FEEL.skiContact; skier.updateMatrixWorld(true);}}
const _skc=new THREE.Vector3();
// its setting (registered here, not in 36_state_feel / 78_settings, so this merges cleanly with branches that edit those one-line tables)
FEEL_DEF.skiContact=1; if(FEEL.skiContact==null)FEEL.skiContact=1;
FEEL_DEF.footDrawn=1; if(FEEL.footDrawn==null)FEEL.footDrawn=1;
FEEL_UI.push(['footDrawn','Carving: keep both skis on the snow through edge changes (level the feet to the body as drawn, not to where it is heading; 0 = off)',0,1,0.05]);
FEEL_UI.push(['skiContact','Landing: skis ride on top of firm snow while the body squares up (lifts you onto the tails or edges instead of through the snow; 0 = off)',0,1,0.05]);


// wipeout body: crashBody is in 61_crash_ragdoll (a real rigid body since v31)
