// ---------- air tricks: off-axis rotation (corks, rodeos, misties) and the body through a trick (wind-up, throw, tuck, head lead, spot, open up) ----------
// Kyle 11-26: "a better animation for when you are in the air and doing tricks, especially for corks rodeos misties those kinds of tricks".
// Rotation: the trick is one rotation T = R(k, a) * Ry(spin) on top of the take-off orientation (38_physics trickStep): the body twists about its own
// long axis (spin) while that axis tips over about a fixed horizontal axis k (a). Flips: a = the flip angle, and when you also spin, k swings toward
// the lead shoulder (TRK.offAxis) so the head goes back over that shoulder (rodeo) or down under it (misty). Corks/bios: a rises and falls over the
// air (2 x FEEL.corkTilt at the top, mostly sideways: TRK.corkSide) so you lie over mid-spin and stand back up to land. Spin a multiple of 180 and
// a multiple of 360 and T ends exactly upright (the old step-by-step spin x flip ended tilted: rodeos and misties landed 60° sideways).
// Body: shoulders and head lead the spin, knees come up, the hands wrap or grab the shins in a flip tuck, the head finds the landing in the last
// half second and the body opens up (legs reach, arms out, grab let go). The drawn body turns about its middle, not about the feet (airPivot).
const TRK_DEF={shiftyCounter:0.85,shiftyTuck:0.3,corkHold:0.6,corkGrabTuck:0.25,corkSpot:1,offAxis:35,corkSide:60,corkOpen:0.85,pivot:1,pivotH:0.9,tuck:1,headLead:1,shLead:1,armWrap:1,flipArms:1,spot:1,open:1,coil:1,throwT:0.2,grabRelease:0.16,spring:14,shape:1,freeArm:1,grabFold:1,dcFlow:0.45,railUnwind:0.22,railCatch:0.1};
const TRK=sysStore('baldy.airtricks',TRK_DEF); const trkSync=()=>{if(typeof POSE_FREEARM!=='undefined'){POSE_FREEARM=TRK.freeArm; POSE_GRABFOLD=TRK.grabFold;}}; trkSync();
system('airtricks',{step:9,name:'Air tricks: off-axis rotation + trick body',status:'live',live:true,
  settings:[['offAxis','Rodeos and misties: how far the flip axis leans toward your lead shoulder when you also spin (°, 0 = plain flip + spin)',0,60,1],
    ['corkSide','Corks: how far to the lead side (vs back or forward) you lie over (°, 90 = straight sideways)',0,90,1],
    ['shiftyCounter','Shifty: upper body holds the line while the skis twist (0 = whole body turns, 1 = shoulders stay square)',0,1.2,0.05],['shiftyTuck','Shifty: knees pull up at full twist',0,1,0.05],
    ['corkHold','Corks: how long you stay laid over (lower = lie over early and hold it, 1 = smooth arc)',0.3,1,0.05],['corkGrabTuck','Corks: grabbing pulls the knees in tighter',0,0.6,0.05],['corkSpot','Corks: head finds the landing over the lead shoulder in the last half turn',0,1.5,0.05],
    ['corkOpen','Corks: share of the air before you are back upright (lower = come out of the cork earlier)',0.5,1,0.01],
    ['pivot','Body turns about its middle in the air, not about the feet (0 = old)',0,1,0.05],
    ['pivotH','Turning point height above the skis (m)',0.5,1.2,0.01],
    ['tuck','Tricks: knees come up to the chest',0,2,0.05],
    ['headLead','Tricks: head leads the spin',0,2,0.05],
    ['shLead','Tricks: shoulders lead the spin',0,2,0.05],
    ['armWrap','Spins: arms wrap into the spin',0,2,0.05],
    ['flipArms','Flips: hands go to the shins in the tuck',0,1.5,0.05],
    ['spot','Head looks for the landing in the last half second',0,1.5,0.05],
    ['open','Opening up before touchdown (arms out and forward)',0,2,0.05],
    ['coil','Wind-up: shoulders coil against the skis while you crouch and lean',0,2,0.05],
    ['throwT','Take-off throw: how long the arms and head whip into the spin (s)',0.05,0.5,0.01],
    ['grabRelease','Grabs: let go this long before touchdown (s)',0,0.5,0.01],
    ['spring','Trick body: how fast the body moves into each shape (higher = snappier)',4,30,0.5],
    ['grabFold','Grabs: how far the body folds down so the hand really reaches the ski (0 = old upright grab)',0,1.5,0.05],
    ['freeArm','Grabs: the free arm hangs relaxed with the elbow bent (0 = held straight out to the side)',0,1,0.05],
    ['dcFlow','Double cork: how far over you stay between the two flips (0 = sit up in the middle, 1 = one long lean-over)',0,0.9,0.05],
    ['railUnwind','Rails: how long the body takes to ease out of its rail pose (sideways skis, balance lean, press) after you leave a rail (s)',0.02,0.6,0.01],
    ['railCatch','Rails: how long the body takes to settle onto a rail when you land on it (s)',0,0.3,0.01],
    ['shape','Trick body shows the timing: pulls in tighter to speed a spin or flip up, opens arms and legs to slow it (0 = off)',0,2,0.05]]
   .map(([k,lab,mn,mx,st])=>({g:'Air tricks',lab,mn,mx,st,get:()=>TRK[k],set:v=>{TRK[k]=v;TRK.save(); trkSync();},def:TRK_DEF[k]}))});

// ---- rotation ----
const _tkK=new THREE.Vector3(), _tkQ=new THREE.Quaternion(), _tkQ2=new THREE.Quaternion(), _tkI=new THREE.Quaternion();
// a = signed tip angle (rad, + = forward), sg = lead side (+1 spinning toward +x), off = 0-1 share of TRK.offAxis (flips), cork = corks use TRK.corkSide
function trickT(out,spin,a,cork,sg,off){const gam=(cork?TRK.corkSide:TRK.offAxis*off)*Math.PI/180, sf=a<0?-1:1;
  _tkK.set(Math.cos(gam),0,-sg*sf*Math.sin(gam)); /* k x up = the way the head goes: back or forward, and toward the lead side */
  out.setFromAxisAngle(_tkK,a); return out.multiply(_tkQ2.setFromAxisAngle(Y,spin));}
function trickPr(){const tl=Math.max(0.05,S.tLand||0.5); return Math.max(0,Math.min(1,S.airT/Math.max(0.2,S.airT+tl)));}
function corkAngle(){if(!S.cork)return 0; if(typeof corkDouble==='function')corkDouble(); const u=Math.min(1,trickPr()/TRK.corkOpen), w=S.dcW||0, e=(1-w)*Math.sin(Math.PI*u)+w*(TRK.dcFlow*Math.sin(Math.PI*u)+(1-TRK.dcFlow)*Math.abs(Math.sin(2*Math.PI*u))), /* a double cork (39b): two lean-overs that stay off-axis between them (dcFlow), so it reads as one tumble, not two corks with a sit-up in the middle */ tl=Math.max(0,Math.min(4,S.tLand||0.5)), big=Math.min(1,Math.max(0,(Math.abs(S.spin+(S.spinR||0)*tl)-2*Math.PI)/Math.PI));
  return -S.cork*2*FEEL.corkTilt*Math.PI/180*(1+0.15*big)*Math.pow(Math.max(0,e),TRK.corkHold)*(S.offK||1);} // a cork 1080+ lies a little further over
function trickReset(){if(!S.trkQ)S.trkQ=new THREE.Quaternion(); S.trkQ.identity(); S.railUnwQ=null; S.trkS=0; S.trkA=0; S.trkSg=Math.sign(S.spinV||-S.lean||1)||1; S.trkOff=0; S.trkCork=S.cork||0;}
// called by 38_physics once S.spin/S.flip have moved on this step: turns S.qAir by the change in T
const _tkU=new THREE.Quaternion(), _tkU2=new THREE.Quaternion(), _tkI1=new THREE.Quaternion();
function trickStep(dt){if(!S.trkQ)trickReset(); const a=S.cork?corkAngle():S.flip;
  // leaving a rail (62_rails): the body eases from its pose on the rail (slide angle, balance roll, press) into the air pose over a moment
  // instead of in one frame; drawn body only, the physics heading is already in line
  if(S.railUnwQ&&dt>0){const D=S.railUnwQ; S.railUnwT=(S.railUnwT||0)+dt; const u=Math.min(1,S.railUnwT/Math.max(0.01,TRK.railUnwind)), r=1-u*u*(3-2*u);
    _tkU.copy(S.railUnwQ0); _tkU.slerp(_tkI1,1-r); _tkU2.copy(_tkU).multiply(D.invert()); S.qAir.premultiply(_tkU2); D.copy(_tkU); if(u>=1)S.railUnwQ=null;}
  // lead side and off-axis share are settled while the tip is still small (changing them later would leave the landing tilted)
  if(Math.abs(a)<0.15){const tl=Math.max(0,Math.min(4,S.tLand||0.5)), proj=S.spin+(S.spinR||0)*tl, sg=Math.sign(Math.abs(proj)>0.1?proj:S.spinV||S.trkSg)||1, off=Math.min(1,Math.abs(proj)/Math.PI);
    if(sg!==S.trkSg||Math.abs(off-S.trkOff)>0.01||(S.cork||0)!==S.trkCork){S.trkSg=sg; S.trkOff=off; S.trkCork=S.cork||0; trickT(S.trkQ,S.trkS,S.trkA,S.trkCork,sg,off);}}
  trickT(_tkQ,S.spin,a,S.trkCork,S.trkSg,S.trkOff); S.qAir.multiply(_tkI.copy(S.trkQ).invert().multiply(_tkQ)); S.trkQ.copy(_tkQ); S.trkS=S.spin; S.trkA=a;}

// ---- body ----
const _abV=new THREE.Vector3(), _abQ=new THREE.Quaternion(), _abE=new THREE.Euler(), _abQ2=new THREE.Quaternion();
const _sm=x=>{x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x);};
// critically damped spring on B[k] toward t (rate w, 1/s)
function abSpr(B,k,t,w,dt){const v=B[k+'V']||0, x=B[k]||0, a=w*w*(t-x)-2*w*v; B[k+'V']=v+a*dt; B[k]=x+B[k+'V']*dt;}
// runs inside fluidBody (40_body_pose): sets the trick body on B and returns how much extra knee tuck to add
function airBody(B,dt){const h=Math.min(dt,1/30), air=!S.ground&&!S.crashed&&!S.rail, tl=air?Math.max(0,S.tLand||1):9, sR=S.spinR||0, fR=S.flipR||0;
  if(air&&Math.abs(sR)>1)B.tsg=Math.sign(sR); const sg=B.tsg||1;
  const sp=air?Math.min(1,Math.abs(sR)/4):0, ck=air&&S.cork?Math.min(1,Math.abs(S.trkA||0)/0.5):0, fl=air&&!S.cork?Math.min(1,Math.abs(fR)/3.2):0, fd=S.flip<0?-1:1;
  const rot=air&&S.airT>0.04?Math.max(sp,fl,ck,S.cork?0.8:0):0;
  const op=air?_sm(1-(tl-0.12)/0.3):0, spot=air&&S.airT>0.3?_sm(1-(tl-0.18)/0.32):0, thr=air?Math.max(0,1-S.airT/TRK.throwT):0;
  const w=TRK.spring; abSpr(B,'tk',rot*(1-0.85*op),w*0.8,h); const tk=Math.max(0,Math.min(1,B.tk));
  // the landing assist times the rotation with the body's shape (S.shS/S.shF <1 tucked tighter, >1 opened up, 38_physics rotPace): show it
  const shMin=air?Math.min(S.shS||1,S.shF||1):1, shMax=air?Math.max(S.shS||1,S.shF||1):1;
  abSpr(B,'shT',TRK.shape*Math.max(0,Math.min(1,(1-shMin)/0.22)),w,h); abSpr(B,'shO',TRK.shape*Math.max(0,Math.min(1,(shMax-1)/Math.max(0.05,FEEL.openUp||0.2))),w,h);
  const shT=Math.max(0,B.shT), shO=Math.max(0,B.shO);
  // head: leads the spin (and further in a cork, looking back under the lead shoulder); back for backflips and rodeos, chin down for front flips and misties
  abSpr(B,'hy',sg*TRK.headLead*(0.55*sp+0.2*ck+0.25*thr*sp)*tk,w*1.2,h);
  abSpr(B,'hp',TRK.headLead*((fd<0?-0.55*(1-0.5*_sm(S.airT/0.5)):0.5)*fl+(S.cork>0?-0.25:S.cork<0?0.3:0)*ck)*tk,w,h);
  abSpr(B,'hr',-sg*0.35*ck*tk,w,h);
  // chest: the lead shoulder drops into a cork (side bend), folds forward over the knees in a front flip or misty, arches a touch at a backflip's take-off
  abSpr(B,'atp',(fl*(fd>0?0.45:0.25-0.45*thr)+(S.cork<0?0.25:S.cork>0?-0.05:0)*ck)*tk,w,h);
  abSpr(B,'atr',-sg*0.38*ck*tk,w,h);
  // arms: wrap into the spin (lead arm back, trailing arm across the chest), whipped hardest at take-off; hands to the shins in a flip tuck
  abSpr(B,'aw',sg*TRK.armWrap*(0.75*sp*(1-0.6*fl)*(1+0.35*shT-0.6*shO)+0.45*thr*sp)*tk,w*1.3,h);
  abSpr(B,'at',TRK.flipArms*fl*Math.min(1,0.9+0.3*shT-0.5*shO)*tk*(S.grabAmt>0.1?0:1),w,h);
  abSpr(B,'opA',TRK.open*Math.max(op,0.3*shO)*(air&&S.airT>0.35?1:0),w*1.2,h);
  // looking for the landing: a direction below the line of travel, in the rider's own frame (poseRider turns the head toward it, within the neck's reach)
  B.spW=TRK.spot*spot*(air?1:0); if(B.spW>0){const vh=Math.hypot(S.vel.x,S.vel.z)||1; (B.spD||(B.spD=new THREE.Vector3())).set(S.vel.x/vh*0.8,-0.6,S.vel.z/vh*0.8).applyQuaternion(_abQ.copy(skier.quaternion).invert());}
  // grabs let go just before touchdown
  B.gr=air?_sm((tl-0.05)/Math.max(0.01,TRK.grabRelease)):1;
  // shoulder lead in the air (40_body_pose twist target) and the wind-up coil on the snow: shoulders turn against the spin you are loading
  B.twA=sg*TRK.shLead*(0.42*sp+0.12*ck+0.2*thr*sp)*tk*(1-op);
  // v77 (Kyle 11-28 "make the corks and the shifties steezier, reference real tricks"): a real shifty twists the skis under you while the
  // shoulders stay square down the line, knees up at full twist, then the skis snap back; the shifty window is 38c's uncommitted spin
  const shW=air&&FEEL.holdRot&&S.hs&&!S.hs.commitS&&!S.cork&&(S.hs.shy||Math.abs(S.spin||0)<FEEL.shiftyMax*Math.PI/180)?1:0; abSpr(B,'shy',shW*(S.spin||0),w*1.6,h); B.shW=shW; B.twA=B.twA*(1-shW)+0.25*TRK.shiftyCounter*B.shy; /* hips follow the skis a little */ B.hy*=1-shW; /* no spin lead while it's a shifty */
  const shA=Math.min(1,Math.abs(B.shy)/0.9);
  // corks: the last half turn the head comes round over the lead shoulder to find the landing early (spotting), grabbed corks stay compact
  const ckEnd=(air&&S.cork&&S.airT>0.3?1:0)*_sm(1-(tl-0.12)/0.4); abSpr(B,'cks',TRK.corkSpot*ckEnd,w,h); B.hy+=sg*0.3*B.cks; B.hp+=0.15*B.cks;
  B.coil=S.ground&&input.crouch&&!S.crashed?TRK.coil*0.5*Math.max(-1,Math.min(1,S.wind||0)):0;
  return TRK.tuck*tk*((0.18*sp+0.4*fl+0.3*ck)*(1-0.7*shO)+0.22*shT*Math.max(sp,fl,ck))*(1-op)+TRK.shiftyTuck*0.35*shA*(1-op)+TRK.corkGrabTuck*ck*(S.grabAmt>0.1?1:0)*(1-op);}
// the drawn body turns about its middle (pelvis + a little), not the feet: offset the skier so that point follows the untricked body
function airPivot(B,c){B.pvx=B.pvy=B.pvz=0; if(S.ground||S.crashed||S.rail||!(TRK.pivot>0))return; const tl=Math.max(0,S.tLand||1);
  const w=TRK.pivot*_sm(S.airT/0.12)*_sm((tl-0.03)/0.2); if(w<=0)return;
  const base=_abQ.copy(S.qAir); if(S.trkQ)base.multiply(_abQ2.copy(S.trkQ).invert()); const hc=1.06-0.42*c;
  const o=_abV.set(0,TRK.pivotH,0).applyQuaternion(base); const p=new THREE.Vector3(0,hc,0).applyQuaternion(skier.quaternion); o.sub(p).multiplyScalar(w);
  skier.position.add(o); B.pvx=o.x; B.pvy=o.y; B.pvz=o.z;}
// head in poseRider: lead/pitch/roll on top of the chest, then turned toward the landing when spotting (R = rider, q = chest quat, out = head quat)
function airHead(B,q,out){if(!(B.spW>0)||!B.spD)return out; const d=B.spD; _abE.set(Math.asin(Math.max(-1,Math.min(1,-d.y))),Math.atan2(d.x,d.z),0,'YXZ'); _abQ.setFromEuler(_abE);
  // the neck turns about 75° each way off the chest
  _abQ2.copy(q).invert().multiply(_abQ); const ang=2*Math.acos(Math.min(1,Math.abs(_abQ2.w))); if(ang>1.3){_abQ2.slerp(_tkI.identity(),1-1.3/ang); _abQ.copy(q).multiply(_abQ2);}
  return out.slerp(_abQ,Math.min(1,B.spW*0.85));}

// ---- replay slots 32-49 (50_systems REPLAY.stride 50) ----
const AIRREC=['tk','tw','sw','hy','hp','hr','atp','atr','aw','at','ar','opA','spW'];
function airRec(b,o,F){for(let i=0;i<AIRREC.length;i++)b[o+32+i]=F[AIRREC[i]]||0; const d=F.spD; b[o+45]=d?d.x:0; b[o+46]=d?d.y:0; b[o+47]=d?d.z:0; b[o+48]=F.pvx||0; b[o+49]=F.pvz||0;}
function airPlay(A,Bf,a,out){if((REPLAY.stride||0)<50)return out; const L=k=>A[k]+(Bf[k]-A[k])*a; for(let i=0;i<AIRREC.length;i++)out[AIRREC[i]]=L(32+i);
  (out.spD||(out.spD=new THREE.Vector3())).set(L(45),L(46),L(47)); out.pvx=L(48); out.pvz=L(49); return out;}
