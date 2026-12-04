// ---------- v95 ragdoll: an articulated body for wipeouts ----------
// Roadmap "T crashes: keep the forgiving-on-feet behaviour; ragdoll only on real mistakes" + weak item "crash body is a procedural tumble, not a
// physics ragdoll (no limb collisions)". When you go down (crash(), 36), the v31 rigid body (61) still works out HOW you go down (the trip, the
// spin you crashed with); this file then turns the drawn body into 20 linked points that carry that motion: lower back, chest, neck, head,
// shoulders, elbows, hands, hips, knees, ankles and both ends of both skis. Bones keep their length, the pelvis, chest and each boot+ski stay
// rigid, every joint stays inside human limits (RAGL, from clinical range-of-motion norms; the boot holds the shin like a real ski boot), and
// every point and every limb collides with the snow (with friction: cloth grips, a ski slides along its base and bites sideways), tree trunks and
// rocks. Position-based dynamics inside the locked 240 Hz physics step, so the same crash plays out the same at any frame rate. Skis stay on
// unless the bindings let go (61b): then that foot is just a boot. You get up where you stop; the drawn body blends back to standing over
// CRASH.ragOut s. The crash replay records the 20 points and plays them back. CRASH.rag 0 = the old rigid tumble. Settings > Crashes.
const RAG_DEF={rag:1,ragIters:8,ragFric:0.75,ragSkiFric:0.08,ragSkiSide:0.9,ragPlow:2.2,ragBounce:0.08,ragAir:0.02,ragTone:0.04,ragRest:0.35,ragRestT:0.25,ragOut:0.5,ragLimE:0,ragLimK:1,ragVrel:12,ragSettle:3,ragTrunk:0.26,ragRock:1,ragLim:1,ragEGuard:1,ragDef:6,ragDefAir:1};
// joint limits (degrees): [min,max]. Clinical range-of-motion norms (AAOS); ankle = ski boot (shin forward lean, side flex)
const RAGL_DEF={kneeFlex:[0,140],hipFlex:[-20,125],hipAbd:[-30,45],shFlex:[-60,180],shAbd:[-30,90],elbowFlex:[0,150],spineFlex:[-30,80],spineSide:[-35,35],spineTwist:[-45,45],neckFlex:[-60,50],neckSide:[-45,45],bootFwd:[-5,35],bootSide:[-12,12]};
Object.assign(CRASH_DEF,RAG_DEF); for(const k in RAG_DEF)if(CRASH[k]===undefined)CRASH[k]=RAG_DEF[k];
const RAGL=sysStore('baldy.ragl',Object.fromEntries(Object.entries(RAGL_DEF).flatMap(([k,v])=>[[k+'0',v[0]],[k+'1',v[1]]])));
const ragLim=(k)=>[RAGL[k+'0']*Math.PI/180,RAGL[k+'1']*Math.PI/180];
// points: 0 lower back, 1 chest, 2 neck, 3 head, 4/5 shoulders, 6/7 elbows, 8/9 hands, 10/11 hips, 12/13 knees, 14/15 ankles, 16/17 ski tips, 18/19 ski tails
// side 0 = the rider's -x side, side 1 = +x
const RG_N=20, RG_PL=0, RG_CH=1, RG_NK=2, RG_HD=3, RG_SH=[4,5], RG_EL=[6,7], RG_WR=[8,9], RG_HP=[10,11], RG_KN=[12,13], RG_AN=[14,15], RG_TP=[16,17], RG_TL=[18,19];
const RAG_NAMES=['back','chest','neck','head','shoulderL','shoulderR','elbowL','elbowR','handL','handR','hipL','hipR','kneeL','kneeR','ankleL','ankleR','tipL','tipR','tailL','tailR'];
const RAG_M=[12,14,4,5,3,3,2,2,1.2,1.2,8,8,4,4,3,3,1,1,1,1], RAG_R=[0.13,0.15,0.07,0.12,0.07,0.07,0.055,0.055,0.05,0.05,0.09,0.09,0.07,0.07,0.07,0.07,0.025,0.025,0.025,0.025];
const RAG={on:false,n:RG_N,names:RAG_NAMES,x:new Float64Array(RG_N*3),xp:new Float64Array(RG_N*3),x0:new Float64Array(RG_N*3),vin:new Float64Array(RG_N*3),w:new Float64Array(RG_N),r:new Float64Array(RAG_R),
  cons:[],bones:[],segs:[],gp:new Float64Array(RG_N*4),gs:null,tr:new Array(RG_N).fill(null),rocks:[],cnt:new Uint8Array(RG_N),cf:new Uint8Array(RG_N),ej:[false,false],t:0,settled:false,settleT:null,still:0,
  vmax:0,out:0,snap:null,qPrev:new THREE.Quaternion(),rest:{},skiZ:[0.85,-0.75],head:-1,buf:null,bufN:0};
for(let i=0;i<RG_N;i++)RAG.w[i]=1/RAG_M[i];
// segments that collide along their length (limbs, spine, skis): checked at the middle
const RAG_SEG=[[RG_PL,RG_CH],[RG_SH[0],RG_EL[0]],[RG_EL[0],RG_WR[0]],[RG_SH[1],RG_EL[1]],[RG_EL[1],RG_WR[1]],[RG_HP[0],RG_KN[0]],[RG_KN[0],RG_AN[0]],[RG_HP[1],RG_KN[1]],[RG_KN[1],RG_AN[1]],[RG_TP[0],RG_TL[0]],[RG_TP[1],RG_TL[1]],[RG_NK,RG_HD]];
RAG.gs=new Float64Array(RAG_SEG.length*4); RAG.segs=RAG_SEG;
const _rgv=[...Array(12)].map(()=>new THREE.Vector3()), _rgq=new THREE.Quaternion(), _rgq2=new THREE.Quaternion(), _rgM=new THREE.Matrix4(), _rgM2=new THREE.Matrix4(), _rgn=new THREE.Vector3();
const ragGet=(i,o)=>o.set(RAG.x[i*3],RAG.x[i*3+1],RAG.x[i*3+2]);
function ragSet(i,v){RAG.x[i*3]=v.x; RAG.x[i*3+1]=v.y; RAG.x[i*3+2]=v.z;}
// ---- frames: x lateral (toward side 1), y up, z forward; built from the points ----
function ragFrame(a0,a1,b0,b1,X,out){ // x = a1-a0, y = b1-b0 made square to x
  const x=out.x.set(X[a1*3]-X[a0*3],X[a1*3+1]-X[a0*3+1],X[a1*3+2]-X[a0*3+2]).normalize(), y=out.y.set(X[b1*3]-X[b0*3],X[b1*3+1]-X[b0*3+1],X[b1*3+2]-X[b0*3+2]);
  y.addScaledVector(x,-y.dot(x)).normalize(); out.z.crossVectors(x,y); return out;}
const RGFP={x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3()}, RGFU={x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3()}, RGFF=[0,1].map(()=>({x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3()}));
function ragPelvis(X,o=RGFP){const x=o.x.set(X[RG_HP[1]*3]-X[RG_HP[0]*3],X[RG_HP[1]*3+1]-X[RG_HP[0]*3+1],X[RG_HP[1]*3+2]-X[RG_HP[0]*3+2]).normalize();
  const y=o.y.set(X[RG_PL*3]-(X[RG_HP[0]*3]+X[RG_HP[1]*3])/2,X[RG_PL*3+1]-(X[RG_HP[0]*3+1]+X[RG_HP[1]*3+1])/2,X[RG_PL*3+2]-(X[RG_HP[0]*3+2]+X[RG_HP[1]*3+2])/2); y.addScaledVector(x,-y.dot(x)).normalize(); o.z.crossVectors(x,y); return o;}
function ragUpper(X,o=RGFU){return ragFrame(RG_SH[0],RG_SH[1],RG_CH,RG_NK,X,o);}
function ragFoot(s,X,o=RGFF[s]){const z=o.z.set(X[RG_TP[s]*3]-X[RG_TL[s]*3],X[RG_TP[s]*3+1]-X[RG_TL[s]*3+1],X[RG_TP[s]*3+2]-X[RG_TL[s]*3+2]).normalize();
  const y=o.y.set(X[RG_AN[s]*3]-X[RG_TL[s]*3],X[RG_AN[s]*3+1]-X[RG_TL[s]*3+1],X[RG_AN[s]*3+2]-X[RG_TL[s]*3+2]); y.addScaledVector(z,-y.dot(z)).normalize(); o.x.crossVectors(y,z); return o;}
const frameQ=(F,q)=>q.setFromRotationMatrix(_rgM.makeBasis(F.x,F.y,F.z));
// ---- start: the body as it is drawn this moment, moving with the rigid body's start motion (CB, 61 crashStart) ----
function ragStart(){const R=rider; if(!R||!R.legs||!R.arms||!skier){RAG.on=false; return;}
  // a rider that has not been drawn yet (a crash on the first frame) has its joints stacked at zero: pose it once first
  {const A0=R.arms[0], L0=R.legs[0]; if(!(A0.sh.distanceTo(A0.el)>0.2)||!(L0.hip.distanceTo(L0.knee)>0.3))poseRider(R,0.5,0,0,0,null,null);}
  // the drawn body is where you are (a teleport or a reset since the last frame left it elsewhere: put it on you, in the crash body's frame)
  if(!(skier.position.distanceTo(S.pos)<2)){skier.position.copy(S.pos); skier.quaternion.copy(CB.q);}
  skier.updateMatrixWorld(true); const M=skier.matrixWorld, P=R.pelvis.position, qp=R.pelvis.quaternion, qt=R.torso.quaternion, v=_rgv[0];
  const put=(i,vec)=>{v.copy(vec).applyMatrix4(M); ragSet(i,v);};
  put(RG_PL,_rgv[1].set(0,0.12,0).applyQuaternion(qp).add(P)); put(RG_CH,_rgv[1].set(0,0.3,0).applyQuaternion(qt).add(P)); put(RG_NK,_rgv[1].set(0,0.52,0).applyQuaternion(qt).add(P));
  put(RG_HD,_rgv[1].set(0,0.08,0).applyQuaternion(R.headG.quaternion).add(R.headG.position));
  const sk=R.skis||[]; if(sk[0]&&sk[0].geometry){const g=sk[0].geometry; if(!g.boundingBox)g.computeBoundingBox(); RAG.skiZ=[g.boundingBox.max.z-0.06,g.boundingBox.min.z+0.06];}
  for(let s=0;s<2;s++){const sg=s?1:-1, A=R.arms.find(a=>Math.sign(a.sx)===sg)||R.arms[s], L=R.legs.find(l=>Math.sign(l.sx)===sg)||R.legs[s];
    put(RG_SH[s],A.sh); put(RG_EL[s],A.el); put(RG_WR[s],A.wr); put(RG_HP[s],L.hip); put(RG_KN[s],L.knee); put(RG_AN[s],L.ankle);
    const ski=sk.find(k=>Math.sign(k.position.x)===sg)||sk[s];
    if(ski){ski.updateMatrixWorld(true); for(const [j,z] of [[RG_TP[s],RAG.skiZ[0]],[RG_TL[s],RAG.skiZ[1]]]){v.set(0,0.025,z).applyMatrix4(ski.matrixWorld); ragSet(j,v);}}
    else {put(RG_TP[s],_rgv[1].set(L.sx,0.025,RAG.skiZ[0])); put(RG_TL[s],_rgv[1].set(L.sx,0.025,RAG.skiZ[1]));}
    RAG.ej[s]=!!(typeof SKE!=='undefined'&&SKE.skis[s]);}
  // rest frames of each boot+ski in the skier's own frame, to carry the drawn ski, binding and boot (31 R.side) with the points
  for(let s=0;s<2;s++){const L=R.legs.find(l=>Math.sign(l.sx)===(s?1:-1))||R.legs[s];
    const ra=_rgv[2].copy(L.ank0), rt=_rgv[3].set(L.sx,0.025,RAG.skiZ[0]), rb=_rgv[4].set(L.sx,0.025,RAG.skiZ[1]);
    const z=_rgv[5].subVectors(rt,rb).normalize(), y=_rgv[6].subVectors(ra,rb); y.addScaledVector(z,-y.dot(z)).normalize(); const x=_rgv[7].crossVectors(y,z);
    RAG.rest['f'+s]=new THREE.Matrix4().makeBasis(x,y,z).setPosition(rb).invert();}
  // lift the body clear of the snow: a landing that goes wrong mid-flip starts with the head or hands in it (as 61 v38b)
  let deep=0; for(let i=0;i<RG_N;i++){const x=RAG.x[i*3], z=RAG.x[i*3+2], d=H(x,z)+RAG.r[i]*0.5-RAG.x[i*3+1]; if(d>deep)deep=d;} if(deep>0)for(let i=0;i<RG_N;i++)RAG.x[i*3+1]+=deep;
  // constraints: every pair inside a rigid block, then the bones
  const C=[], B=[], d=(a,b)=>Math.hypot(RAG.x[a*3]-RAG.x[b*3],RAG.x[a*3+1]-RAG.x[b*3+1],RAG.x[a*3+2]-RAG.x[b*3+2]);
  const blk=ids=>{for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)C.push([ids[i],ids[j],d(ids[i],ids[j])]);};
  blk([RG_PL,RG_HP[0],RG_HP[1]]); blk([RG_CH,RG_NK,RG_SH[0],RG_SH[1]]); for(let s=0;s<2;s++)blk([RG_AN[s],RG_TP[s],RG_TL[s]]);
  for(const [a,b] of [[RG_PL,RG_CH],[RG_NK,RG_HD],...[0,1].flatMap(s=>[[RG_SH[s],RG_EL[s]],[RG_EL[s],RG_WR[s]],[RG_HP[s],RG_KN[s]],[RG_KN[s],RG_AN[s]]])]){const c=[a,b,d(a,b)]; C.push(c); B.push(c);}
  for(let s=0;s<2;s++)B.push(C.find(c=>c[0]===RG_TP[s]&&c[1]===RG_TL[s])||C.find(c=>c[0]===RG_AN[s]&&c[1]===RG_TP[s]));
  for(const c of C)if(!(c[2]>1e-4))c[2]=1e-4; RAG.cons=C; RAG.bones=B.filter(Boolean);
  RAG.lim={thigh:d(RG_HP[0],RG_KN[0]),shin:d(RG_KN[0],RG_AN[0]),up:d(RG_SH[0],RG_EL[0]),fore:d(RG_EL[0],RG_WR[0])};
  for(let s=0;s<2;s++)if(RAG.ej[s])ragEject(s,true);
  // start motion: the rigid body's speed and tumble at every point
  const CB0=CB, h=1/Math.max(60,PHYSL.hz||240);
  for(let i=0;i<RG_N;i++){v.set(RAG.x[i*3]-CB0.p.x,RAG.x[i*3+1]-CB0.p.y,RAG.x[i*3+2]-CB0.p.z); const vi=_rgv[1].crossVectors(CB0.w,v).add(CB0.v);
    RAG.xp[i*3]=RAG.x[i*3]-vi.x*h; RAG.xp[i*3+1]=RAG.x[i*3+1]-vi.y*h; RAG.xp[i*3+2]=RAG.x[i*3+2]-vi.z*h;}
  RAG.x0.set(RAG.x); RAG.cnt.fill(0); RAG.t=0; RAG.settled=false; RAG.settleT=null; RAG.still=0; RAG.out=0; RAG.snap=null; RAG.on=true;
  frameQ(ragPelvis(RAG.x),RAG.qPrev);}
// a binding let go (61b): that foot is a boot now. Its tip and tail close in to the boot's ends
function ragEject(s,quiet){RAG.ej[s]=true; if(!RAG.on&&!quiet)return; const X=RAG.x, F=ragFoot(s,X,RGFF[s]), a=ragGet(RG_AN[s],_rgv[8]), ln=_rgv[9].copy(F.y).multiplyScalar(-0.2);
  ragSet(RG_TP[s],_rgv[10].copy(a).add(ln).addScaledVector(F.z,0.16)); ragSet(RG_TL[s],_rgv[10].copy(a).add(ln).addScaledVector(F.z,-0.14));
  for(const j of [RG_TP[s],RG_TL[s]])for(let k=0;k<3;k++)RAG.xp[j*3+k]=X[j*3+k];
  const d=(p,q)=>Math.hypot(X[p*3]-X[q*3],X[p*3+1]-X[q*3+1],X[p*3+2]-X[q*3+2]); for(const c of RAG.cons)if([RG_AN[s],RG_TP[s],RG_TL[s]].includes(c[0])&&[RG_AN[s],RG_TP[s],RG_TL[s]].includes(c[1]))c[2]=d(c[0],c[1]);
  RAG.r[RG_TP[s]]=RAG.r[RG_TL[s]]=0.05;}
// ---- constraints ----
function ragDist(a,b,L,k){const X=RAG.x, wa=RAG.w[a], wb=RAG.w[b], dx=X[b*3]-X[a*3], dy=X[b*3+1]-X[a*3+1], dz=X[b*3+2]-X[a*3+2], l=Math.hypot(dx,dy,dz); if(l<1e-9)return;
  const c=k*(l-L)/(l*(wa+wb)); X[a*3]+=dx*c*wa; X[a*3+1]+=dy*c*wa; X[a*3+2]+=dz*c*wa; X[b*3]-=dx*c*wb; X[b*3+1]-=dy*c*wb; X[b*3+2]-=dz*c*wb;}
// a joint stop is inelastic: it moves a point without turning the move into speed (the previous position goes along by 1 - ragLimE);
// a plain PBD correction became velocity and the limits pumped energy into the body (v95: it bounced metres high on 30° and never settled)
function ragMv(i,dx,dy,dz){const X=RAG.x, XP=RAG.xp, e=1-CRASH.ragLimE; X[i*3]+=dx; X[i*3+1]+=dy; X[i*3+2]+=dz; XP[i*3]+=dx*e; XP[i*3+1]+=dy*e; XP[i*3+2]+=dz*e;}
function ragStop(a,b,L){const X=RAG.x, wa=RAG.w[a], wb=RAG.w[b], dx=X[b*3]-X[a*3], dy=X[b*3+1]-X[a*3+1], dz=X[b*3+2]-X[a*3+2], l=Math.hypot(dx,dy,dz); if(l>=L||l<1e-9)return;
  const c=(l-L)/(l*(wa+wb)); ragMv(a,dx*c*wa,dy*c*wa,dz*c*wa); ragMv(b,-dx*c*wb,-dy*c*wb,-dz*c*wb);}
// muscle tone: an inelastic nudge toward a length (no spring: a spring fought the snow and joint stops and left the body buzzing at rest)
function ragHold(a,b,L,k){const X=RAG.x, wa=RAG.w[a], wb=RAG.w[b], dx=X[b*3]-X[a*3], dy=X[b*3+1]-X[a*3+1], dz=X[b*3+2]-X[a*3+2], l=Math.hypot(dx,dy,dz); if(l<1e-9)return;
  const c=k*(l-L)/(l*(wa+wb)); ragMv(a,dx*c*wa,dy*c*wa,dz*c*wa); ragMv(b,-dx*c*wb,-dy*c*wb,-dz*c*wb);}
function ragMinDist(a,b,L){const X=RAG.x, l=Math.hypot(X[b*3]-X[a*3],X[b*3+1]-X[a*3+1],X[b*3+2]-X[a*3+2]); if(l<L)ragDist(a,b,L,1);}
// a joint's child (c) hangs off joint j in frame F; its direction in that frame, as two angles about the rest direction (down sd=-1 or up sd=1):
// flex (forward, z) and side (toward side +1 for side sgn), clamped to the limits; the child moves there and the joint (so the parent) moves the other way
function ragAng(F,j,c,sd,sgn,fl,sl,out){const X=RAG.x, dx=X[c*3]-X[j*3], dy=X[c*3+1]-X[j*3+1], dz=X[c*3+2]-X[j*3+2], l=Math.hypot(dx,dy,dz)||1e-9;
  const a=(dx*F.x.x+dy*F.x.y+dz*F.x.z)/l, b=(dx*F.y.x+dy*F.y.y+dz*F.y.z)/l*sd, f=(dx*F.z.x+dy*F.z.y+dz*F.z.z)/l;
  const side=Math.asin(Math.max(-1,Math.min(1,a*sgn))), flex=Math.atan2(f,b); out[0]=flex; out[1]=side; out[2]=l; return out;}
const _rga=[0,0,0];
// an angle clamped to [lo,hi] by the nearer end going round the circle (a thigh swung up behind the back goes to full flexion if that is closer)
function ragClampA(a,[lo,hi]){if(a>=lo&&a<=hi)return a; const T=2*Math.PI, d=x=>{const y=((x%T)+T)%T; return Math.min(y,T-y);}; return d(a-lo)<=d(a-hi)?lo:hi;}
function ragLimit(F,j,c,sd,sgn,fl,sl,k){const A=ragAng(F,j,c,sd,sgn,fl,sl,_rga), flex=A[0], side=A[1], l=A[2];
  const f2=ragClampA(flex,fl), s2=Math.max(sl[0],Math.min(sl[1],side)); if(f2===flex&&s2===side)return;
  const cs=Math.cos(s2), tx=Math.sin(s2)*sgn, ty=cs*Math.cos(f2)*sd, tz=cs*Math.sin(f2), X=RAG.x;
  const gx=X[j*3]+l*(tx*F.x.x+ty*F.y.x+tz*F.z.x), gy=X[j*3+1]+l*(tx*F.x.y+ty*F.y.y+tz*F.z.y), gz=X[j*3+2]+l*(tx*F.x.z+ty*F.y.z+tz*F.z.z);
  const wc=RAG.w[c], wj=RAG.w[j], s=k/(wc+wj), ex=gx-X[c*3], ey=gy-X[c*3+1], ez=gz-X[c*3+2];
  ragMv(c,ex*s*wc,ey*s*wc,ez*s*wc); ragMv(j,-ex*s*wj,-ey*s*wj,-ez*s*wj);}
// knee: bends between 0 and kneeFlex, and only forward over the ski (no hyperextension, no bending backward)
function ragKnee(s,k){const X=RAG.x, h=RG_HP[s], kn=RG_KN[s], a=RG_AN[s], Lt=RAG.lim.thigh, Ls=RAG.lim.shin, [k0,k1]=ragLim('kneeFlex');
  const dmin=Math.sqrt(Lt*Lt+Ls*Ls-2*Lt*Ls*Math.cos(Math.PI-k1)); ragStop(h,a,dmin);
  const F=ragFoot(s,X), ax=X[a*3]-X[h*3], ay=X[a*3+1]-X[h*3+1], az=X[a*3+2]-X[h*3+2], al=Math.hypot(ax,ay,az)||1e-9, ux=ax/al, uy=ay/al, uz=az/al;
  let ox=X[kn*3]-X[h*3], oy=X[kn*3+1]-X[h*3+1], oz=X[kn*3+2]-X[h*3+2]; const t=ox*ux+oy*uy+oz*uz; ox-=ux*t; oy-=uy*t; oz-=uz*t;
  let fx=F.z.x-ux*(F.z.x*ux+F.z.y*uy+F.z.z*uz), fy=F.z.y-uy*(F.z.x*ux+F.z.y*uy+F.z.z*uz), fz=F.z.z-uz*(F.z.x*ux+F.z.y*uy+F.z.z*uz); const fl=Math.hypot(fx,fy,fz); if(fl<1e-6)return; fx/=fl; fy/=fl; fz/=fl;
  const fw=ox*fx+oy*fy+oz*fz; if(fw<0){const c=-fw*k; ragMv(kn,fx*c,fy*c,fz*c);}}
// spine twist: shoulders turned against the hips by at most spineTwist
function ragTwist(k){const X=RAG.x, Fp=ragPelvis(X,_rgtw.p), Fu=ragUpper(X,_rgtw.u), ax=Fu.y, px=_rgv[11].copy(Fp.x).addScaledVector(ax,-Fp.x.dot(ax)).normalize();
  const tw=Math.atan2(px.clone().cross(Fu.x).dot(ax),px.dot(Fu.x)), [t0,t1]=ragLim('spineTwist'), t2=Math.max(t0,Math.min(t1,tw)); if(t2===tw)return;
  _rgq.setFromAxisAngle(ax,(t2-tw)*k); const c=ragGet(RG_CH,_rgv[8]); for(const i of [RG_SH[0],RG_SH[1],RG_NK]){const q0=ragGet(i,_rgv[9]), p=_rgv[10].copy(q0).sub(c).applyQuaternion(_rgq).add(c); ragMv(i,p.x-q0.x,p.y-q0.y,p.z-q0.z);}}
const _rgtw={p:{x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3()},u:{x:new THREE.Vector3(),y:new THREE.Vector3(),z:new THREE.Vector3()}};
function ragJoints(k){const X=RAG.x; if(CRASH.ragLim<=0)return; const Fp=ragPelvis(X), Fu=ragUpper(X), SK=globalThis.__rgSkip||'';
  if(!SK.includes('spine'))ragLimit(Fp,RG_PL,RG_CH,1,1,ragLim('spineFlex'),ragLim('spineSide'),k); if(!SK.includes('twist'))ragTwist(k); ragUpper(X,Fu); if(!SK.includes('neck'))ragLimit(Fu,RG_NK,RG_HD,1,1,ragLim('neckFlex'),ragLim('neckSide'),k);
  for(let s=0;s<2;s++){const sg=s?1:-1; ragPelvis(X,Fp); if(!SK.includes('hip'))ragLimit(Fp,RG_HP[s],RG_KN[s],-1,sg,ragLim('hipFlex'),ragLim('hipAbd'),k); if(!SK.includes('knee'))ragKnee(s,k);
    if(!SK.includes('boot'))ragLimit(ragFoot(s,X),RG_AN[s],RG_KN[s],1,1,ragLim('bootFwd'),ragLim('bootSide'),k);
    ragUpper(X,Fu); if(!SK.includes('shoulder'))ragLimit(Fu,RG_SH[s],RG_EL[s],-1,sg,ragLim('shFlex'),ragLim('shAbd'),k);
    const [e0,e1]=ragLim('elbowFlex'), U=RAG.lim.up, Fo=RAG.lim.fore; ragStop(RG_SH[s],RG_WR[s],Math.sqrt(U*U+Fo*Fo-2*U*Fo*Math.cos(Math.PI-e1)));}}
// ---- collisions: snow (each point's tangent plane), tree trunks, rocks ----
function ragGround(i,x,z,G,o){const n=normalAt(x,z,_rgn); G[o]=n.x; G[o+1]=n.y; G[o+2]=n.z; G[o+3]=n.x*x+n.y*H(x,z)+n.z*z;}
function ragQuery(){const X=RAG.x; for(let i=0;i<RG_N;i++){ragGround(i,X[i*3],X[i*3+2],RAG.gp,i*4); const t=nearTree(X[i*3],X[i*3+2]); RAG.tr[i]=t&&(!t[4]||t[4]==='tower')?t:null;}
  for(let k=0;k<RAG_SEG.length;k++){const [a,b]=RAG_SEG[k]; ragGround(-1,(X[a*3]+X[b*3])/2,(X[a*3+2]+X[b*3+2])/2,RAG.gs,k*4);}
  RAG.rocks.length=0; if(CRASH.ragRock>0&&typeof ROCKG!=='undefined'){const cx=X[0], cz=X[2], gx=Math.floor(cx/32), gz=Math.floor(cz/32);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=ROCKG.get((gx+a)+','+(gz+b)); if(!l)continue; for(const rk of l){const s=rk.del?0:rk[2]; if(!(s>0)||Math.hypot(rk[0]-cx,rk[1]-cz)>s+3)continue; RAG.rocks.push(ragRockShape(rk));}}}}
// a rock as an ellipsoid (centre, half width, half height) fitted to 23_rocks' boulder (icosphere x 1.15/0.7/1 cut to ~0.75 of its radius, sunk 0.22 of its size)
function ragRockShape(rk){if(rk._rc&&rk._rc[3]===rk[0]&&rk._rc[4]===rk[1]&&rk._rc[5]===rk[2])return rk._rc; const s=rk[2]; return rk._rc=[rk[0],groundY(rk[0],rk[1],1.5)-s*0.22,rk[1],rk[0],rk[1],s,0.8*s,0.5*s];}
function ragTreeR(t){return t[4]==='tower'?0.45:CRASH.ragTrunk*t[3];}
function ragCollide(){const X=RAG.x, G=RAG.gp;
  for(let i=0;i<RG_N;i++){const r=RAG.r[i], o=i*4, d=r-(G[o]*X[i*3]+G[o+1]*X[i*3+1]+G[o+2]*X[i*3+2]-G[o+3]); if(d>0){X[i*3]+=G[o]*d; X[i*3+1]+=G[o+1]*d; X[i*3+2]+=G[o+2]*d; RAG.cf[i]=1;}
    const t=RAG.tr[i]; if(t){const rt=ragTreeR(t)+r, dx=X[i*3]-t[0], dz=X[i*3+2]-t[2], l=Math.hypot(dx,dz); if(l<rt){const nx=l>1e-6?dx/l:1, nz=l>1e-6?dz/l:0; X[i*3]=t[0]+nx*rt; X[i*3+2]=t[2]+nz*rt;}}
    for(const c of RAG.rocks){const ex=(X[i*3]-c[0])/(c[6]+r), ey=(X[i*3+1]-c[1])/(c[7]+r), ez=(X[i*3+2]-c[2])/(c[6]+r), k=Math.hypot(ex,ey,ez); if(k<1&&k>1e-6){const f=1/k; X[i*3]=c[0]+(X[i*3]-c[0])*f; X[i*3+1]=c[1]+(X[i*3+1]-c[1])*f; X[i*3+2]=c[2]+(X[i*3+2]-c[2])*f;}}}
  // limbs along their length: the middle of each limb against the snow and the trunk the ends found
  for(let k=0;k<RAG_SEG.length;k++){const [a,b]=RAG_SEG[k], r=(RAG.r[a]+RAG.r[b])/2, o=k*4, mx=(X[a*3]+X[b*3])/2, my=(X[a*3+1]+X[b*3+1])/2, mz=(X[a*3+2]+X[b*3+2])/2, g=RAG.gs;
    const d=r-(g[o]*mx+g[o+1]*my+g[o+2]*mz-g[o+3]); if(d>0)for(const p of [a,b]){X[p*3]+=g[o]*d; X[p*3+1]+=g[o+1]*d; X[p*3+2]+=g[o+2]*d; RAG.cf[p]=1;}
    const t=RAG.tr[a]||RAG.tr[b]; if(t){const ax=X[a*3]-t[0], az=X[a*3+2]-t[2], bx=X[b*3]-t[0], bz=X[b*3+2]-t[2], sx=bx-ax, sz=bz-az, ss=sx*sx+sz*sz, u=ss>1e-9?Math.max(0,Math.min(1,-(ax*sx+az*sz)/ss)):0;
      const cx=ax+sx*u, cz=az+sz*u, l=Math.hypot(cx,cz), rt=ragTreeR(t)+r; if(l<rt){const nx=l>1e-6?cx/l:1, nz=l>1e-6?cz/l:0, e=rt-l; for(const p of [a,b]){X[p*3]+=nx*e; X[p*3+2]+=nz*e;}}}}}
// ---- one locked physics step (h = 1/240 s), from 61 crashStep ----
function ragE(h){let e=0; const X=RAG.x, XP=RAG.xp; for(let i=0;i<RG_N;i++){const m=RAG_M[i], dx=X[i*3]-XP[i*3], dy=X[i*3+1]-XP[i*3+1], dz=X[i*3+2]-XP[i*3+2]; e+=0.5*m*(dx*dx+dy*dy+dz*dz)/(h*h)+m*g*X[i*3+1];} return e;}
function ragStep(h){const X=RAG.x, XP=RAG.xp, V=RAG.vin, gpow=POW(X[0],X[2]), water=rvAt(X[0],X[2])>=1&&RV.d<-0.8, damp=1-Math.min(0.5,(CRASH.ragAir+(water?3:0))*h);
  RAG.x0.set(X);
  for(let i=0;i<RG_N*3;i+=3){let vx=(X[i]-XP[i])/h, vy=(X[i+1]-XP[i+1])/h-g*h, vz=(X[i+2]-XP[i+2])/h; vx*=damp; vy*=damp; vz*=damp; if(water)vy+=0.8*g*h;
    {const sp=Math.hypot(vx,vy,vz); if(sp>80){vx*=80/sp; vy*=80/sp; vz*=80/sp;}} V[i]=vx; V[i+1]=vy; V[i+2]=vz; XP[i]=X[i]; XP[i+1]=X[i+1]; XP[i+2]=X[i+2]; X[i]+=vx*h; X[i+1]+=vy*h; X[i+2]+=vz*h;}
  ragQuery(); RAG.cf.fill(0); const D=RAG.dbg; if(D)D.e0=ragE(h);
  const it=Math.max(2,Math.round(CRASH.ragIters)), tone=Math.max(0,CRASH.ragTone);
  for(let k=0;k<it;k++){for(const c of RAG.cons)ragDist(c[0],c[1],c[2],1); ragJoints(CRASH.ragLimK);
    /* muscle tone: a little hold toward bent knees and elbows (a body going down protects itself; 0 = limp) */
    if(tone>0)for(let s=0;s<2;s++){ragHold(RG_HP[s],RG_AN[s],(RAG.lim.thigh+RAG.lim.shin)*0.86,tone); ragHold(RG_SH[s],RG_WR[s],(RAG.lim.up+RAG.lim.fore)*0.8,tone);}
    ragCollide(); if(D)D['i'+k]=ragE(h);}
  for(const c of RAG.cons)ragDist(c[0],c[1],c[2],1); ragCollide(); // end on the bones, then out of the snow
  // velocities: snow takes the hit (no bounce past ragBounce), friction from the normal impulse (Coulomb), cloth plows; skis glide along, bite across
  const G=RAG.gp; let vmax=0, hit=0;
  for(let i=0;i<RG_N;i++){const o=i*4, j=i*3; let vx=(X[j]-XP[j])/h, vy=(X[j+1]-XP[j+1])/h, vz=(X[j+2]-XP[j+2])/h;
    const dist=G[o]*X[j]+G[o+1]*X[j+1]+G[o+2]*X[j+2]-G[o+3]-RAG.r[i];
    if(dist<0.006||RAG.cf[i]){const nx=G[o], ny=G[o+1], nz=G[o+2], vin=V[j]*nx+V[j+1]*ny+V[j+2]*nz; let vn=vx*nx+vy*ny+vz*nz; const cap=Math.max(0,-vin*CRASH.ragBounce);
      if(vn>cap)vn=cap; const dvn=Math.max(0,vn-Math.min(0,vin)); let tx=vx-nx*(vx*nx+vy*ny+vz*nz), ty=vy-ny*(vx*nx+vy*ny+vz*nz), tz=vz-nz*(vx*nx+vy*ny+vz*nz);
      const ski=(i>=RG_TP[0])&&!RAG.ej[(i===RG_TP[1]||i===RG_TL[1])?1:0];
      if(ski){const s=(i===RG_TP[1]||i===RG_TL[1])?1:0, F=ragFoot(s,X), ax=F.z.x, ay=F.z.y, az=F.z.z, va=tx*ax+ty*ay+tz*az, sx=tx-ax*va, sy=ty-ay*va, sz=tz-az*va, ls=Math.hypot(sx,sy,sz);
        const na=Math.sign(va)*Math.max(0,Math.abs(va)-CRASH.ragSkiFric*dvn), ks=ls>1e-9?Math.max(0,ls-CRASH.ragSkiSide*dvn)/ls:0; tx=ax*na+sx*ks; ty=ay*na+sy*ks; tz=az*na+sz*ks;}
      else {const lt=Math.hypot(tx,ty,tz), kf=lt>1e-9?Math.max(0,lt-CRASH.ragFric*dvn)/lt:0, pl=Math.exp(-CRASH.ragPlow*(1+CRASH.powDrag*Math.min(1,gpow))*h); tx*=kf*pl; ty*=kf*pl; tz*=kf*pl;}
      vx=tx+nx*vn; vy=ty+ny*vn; vz=tz+nz*vn; XP[j]=X[j]-vx*h; XP[j+1]=X[j+1]-vy*h; XP[j+2]=X[j+2]-vz*h;
      if(!RAG.cnt[i]&&vin<-2.2){hit=Math.max(hit,-vin); BUS.emit('crash-hit',{v:-vin,part:i>=RG_TP[0]?1:0});} RAG.cnt[i]=1;}
    else if(dist>0.05)RAG.cnt[i]=0;
    const sp=Math.hypot(vx,vy,vz); if(sp>vmax)vmax=sp;}
  // no limb flails faster than ragVrel past the body's own motion (the joint stops can still kick a point; a real arm or leg in a tumble moves a few m/s past the body)
  {let m=0, cx=0, cy=0, cz=0; for(let i=0;i<RG_N;i++){const mi=RAG_M[i]; m+=mi; cx+=(X[i*3]-XP[i*3])*mi; cy+=(X[i*3+1]-XP[i*3+1])*mi; cz+=(X[i*3+2]-XP[i*3+2])*mi;} cx/=m*h; cy/=m*h; cz/=m*h; vmax=0;
   const vr=CRASH.ragVrel; for(let i=0;i<RG_N;i++){const j=i*3; let rx=(X[j]-XP[j])/h-cx, ry=(X[j+1]-XP[j+1])/h-cy, rz=(X[j+2]-XP[j+2])/h-cz; const l=Math.hypot(rx,ry,rz); if(l>vr){const f=vr/l; rx*=f; ry*=f; rz*=f; XP[j]=X[j]-(cx+rx)*h; XP[j+1]=X[j+1]-(cy+ry)*h; XP[j+2]=X[j+2]-(cz+rz)*h;}
     const sp=Math.hypot(cx+rx,cy+ry,cz+rz); if(sp>vmax)vmax=sp;}
   // settling: once the body is slow, the limbs lose their leftover jiggle faster (ragSettle /s, fading in below 2 m/s)
   const cs=Math.hypot(cx,cy,cz), dk=Math.exp(-CRASH.ragSettle*Math.max(0,1-cs/2)*h); if(dk<1)for(let i=0;i<RG_N;i++){const j=i*3; for(let a=0;a<3;a++){const c=a===0?cx:a===1?cy:cz, v=(X[j+a]-XP[j+a])/h; XP[j+a]=X[j+a]-(c+(v-c)*dk)*h;}}}
  // energy guard: the solver (bones, joint stops, snow, trees) may only take energy out; if this step ends with more kinetic energy than it started with (after gravity), scale it back (ragEGuard 1 = strict)
  if(CRASH.ragEGuard>0){let e0=0, e1=0; for(let i=0;i<RG_N;i++){const j=i*3, mi=RAG_M[i]; e0+=mi*(V[j]*V[j]+V[j+1]*V[j+1]+V[j+2]*V[j+2]); const vx=(X[j]-XP[j])/h, vy=(X[j+1]-XP[j+1])/h, vz=(X[j+2]-XP[j+2])/h; e1+=mi*(vx*vx+vy*vy+vz*vz);}
    const lim=e0*(1+(1-CRASH.ragEGuard)*0.05); if(e1>lim&&e1>1e-9){const f=Math.sqrt(lim/e1); vmax*=f; for(let j=0;j<RG_N*3;j++)XP[j]=X[j]-(X[j]-XP[j])*f;}}
  /* body damping (Mueller PBD): each point's speed is pulled toward the body's own rigid motion (centre speed + spin), so tumbling and sliding carry on
     but the limbs stop buzzing against each other; ragDef /s on the snow, ragDefAir /s in the air */
  {let cnt=0; for(let i=0;i<RG_N;i++)cnt+=RAG.cnt[i]; const kd=1-Math.exp(-(cnt?CRASH.ragDef:CRASH.ragDefAir)*h); if(kd>0)ragRigidDamp(h,kd);}
  /* rest: the body's mass-weighted rms speed (a ski still gliding on a steep pitch moves one foot; that alone is not a body that has not stopped) */
  {let m=0, e=0; for(let i=0;i<RG_N;i++){const j=i*3, mi=RAG_M[i], vx=(X[j]-XP[j])/h, vy=(X[j+1]-XP[j+1])/h, vz=(X[j+2]-XP[j+2])/h; m+=mi; e+=mi*(vx*vx+vy*vy+vz*vz);} RAG.vrms=Math.sqrt(e/m);}
  RAG.vmax=vmax; RAG.t+=h; if(D){D.e9=ragE(h); D.log.push([RAG.t,D.e0,D.i0,D['i'+(it-1)],D.e9]);}
  if(RAG.vrms<CRASH.ragRest){RAG.still+=h; if(!RAG.settled&&RAG.still>=CRASH.ragRestT){RAG.settled=true; RAG.settleT=RAG.t;}} else RAG.still=0;
  ragToCB(h);}
// what the rest of the game reads (61b, camera, sound, spray, get-up): the rigid body's centre, speed, tumble and frame, from the points
function ragToCB(h){const C=CB, X=RAG.x; let m=0, px=0, py=0, pz=0, vx=0, vy=0, vz=0;
  for(let i=0;i<RG_N;i++){const mi=RAG_M[i]; m+=mi; px+=X[i*3]*mi; py+=X[i*3+1]*mi; pz+=X[i*3+2]*mi; vx+=(X[i*3]-RAG.xp[i*3])*mi; vy+=(X[i*3+1]-RAG.xp[i*3+1])*mi; vz+=(X[i*3+2]-RAG.xp[i*3+2])*mi;}
  C.pP.copy(C.p); C.qP.copy(C.q); C.p.set(px/m,py/m,pz/m); C.v.set(vx/m/h,vy/m/h,vz/m/h); frameQ(ragPelvis(X),C.q);
  _rgq.copy(C.q).multiply(_rgq2.copy(RAG.qPrev).invert()); if(_rgq.w<0){_rgq.x=-_rgq.x;_rgq.y=-_rgq.y;_rgq.z=-_rgq.z;_rgq.w=-_rgq.w;} const ang=2*Math.acos(Math.min(1,_rgq.w)), s=Math.sqrt(Math.max(0,1-_rgq.w*_rgq.w));
  if(s>1e-6)C.w.set(_rgq.x/s,_rgq.y/s,_rgq.z/s).multiplyScalar(ang/h); else C.w.set(0,0,0); RAG.qPrev.copy(C.q);
  let pen=0; for(let i=0;i<RG_N;i++){const d=H(X[i*3],X[i*3+2])-X[i*3+1]; if(d>pen)pen=d;} C.maxPen=Math.max(C.maxPen||0,pen);}
// ---- the drawn body: from the points (interpolated between physics steps), onto the procedural rider (31), which drives the Blender rider (34 driveMix) ----
const _rgdX=new Float64Array(RG_N*3), _rgdq=new THREE.Quaternion(), _rgdqi=new THREE.Quaternion(), _rgdT=new THREE.Matrix4(), _rgdL=new THREE.Matrix4(), _rgdo=new THREE.Vector3();
function ragDraw(X,R=rider){const Fp=ragPelvis(X,_rgtw.p), Fu=ragUpper(X,_rgtw.u), mh=_rgv[0].set((X[RG_HP[0]*3]+X[RG_HP[1]*3])/2,(X[RG_HP[0]*3+1]+X[RG_HP[1]*3+1])/2,(X[RG_HP[0]*3+2]+X[RG_HP[1]*3+2])/2);
  frameQ(Fp,_rgdq); skier.quaternion.copy(_rgdq); skier.position.copy(mh).addScaledVector(Fp.y,-0.9); skier.updateMatrixWorld(true); _rgdqi.copy(_rgdq).invert();
  const inv=_rgM2.copy(skier.matrixWorld).invert(), loc=(i,o)=>o.set(X[i*3],X[i*3+1],X[i*3+2]).applyMatrix4(inv);
  R.pelvis.position.set(0,0.9,0); R.pelvis.quaternion.identity();
  const qu=frameQ(Fu,_rgq).premultiply(_rgdqi); R.torso.quaternion.copy(qu); loc(RG_CH,R.torso.position).sub(_rgv[1].set(0,0.3,0).applyQuaternion(qu));
  // head: the chest's frame tipped along the neck
  const nd=_rgv[2].set(X[RG_HD*3]-X[RG_NK*3],X[RG_HD*3+1]-X[RG_NK*3+1],X[RG_HD*3+2]-X[RG_NK*3+2]).normalize(); _rgq2.setFromUnitVectors(Fu.y,nd); const hq=frameQ(Fu,_rgq).premultiply(_rgq2).premultiply(_rgdqi);
  R.headG.quaternion.copy(hq); loc(RG_HD,R.headG.position).sub(_rgv[3].set(0,0.08,0).applyQuaternion(hq));
  for(let s=0;s<2;s++){const sg=s?1:-1, A=R.arms.find(a=>Math.sign(a.sx)===sg)||R.arms[s], L=R.legs.find(l=>Math.sign(l.sx)===sg)||R.legs[s];
    loc(RG_SH[s],A.sh); loc(RG_EL[s],A.el); loc(RG_WR[s],A.wr); loc(RG_HP[s],L.hip); loc(RG_KN[s],L.knee); loc(RG_AN[s],L.ankle);
    // the boot, binding and ski move as one with this foot's three points
    const F=ragFoot(s,X,RGFF[s]); _rgdT.makeBasis(F.x,F.y,F.z).setPosition(X[RG_TL[s]*3],X[RG_TL[s]*3+1],X[RG_TL[s]*3+2]);
    if(RAG.ej[s]){/* no ski: the boot's frame sits 0.03 lower than the ski's */}
    _rgdL.multiplyMatrices(inv,_rgdT).multiply(RAG.rest['f'+s]);
    const side=R.side&&R.side[R.legs.indexOf(L)]; if(side)for(const o of side){if(!o.userData.p0)continue; _rgdo.copy(o.userData.p0).applyMatrix4(_rgdL); o.position.copy(_rgdo); _rgq2.setFromRotationMatrix(_rgdL); o.quaternion.copy(_rgq2).multiply(o.userData.q0);}
    if(!R.mix){setTube(L.mesh.geometry,[L.hip,L.knee,L.ankle],u=>0.09-0.02*u,_rgv[4].set(1,0,0)); setTube(A.mesh.geometry,[A.sh,A.el,A.wr],u=>0.07-0.015*u,_rgv[4].set(1,0,0));}
    const dir=_rgv[5].subVectors(A.wr,A.el).normalize(); A.glove.position.copy(A.wr); A.glove.quaternion.setFromUnitVectors(_rgv[6].set(0,1,0),dir);
    A.pole.position.copy(A.wr).addScaledVector(dir,0.05); A.tip=(A.tip||new THREE.Vector3()).copy(A.pole.position).addScaledVector(dir,1.1); A.pole.quaternion.setFromUnitVectors(_rgv[6].set(0,1,0),dir.negate());}}
const _rgI=new Float64Array(9);
function ragRigidDamp(h,k){const X=RAG.x, XP=RAG.xp; let m=0, cx=0, cy=0, cz=0, vx=0, vy=0, vz=0;
  for(let i=0;i<RG_N;i++){const j=i*3, mi=RAG_M[i]; m+=mi; cx+=X[j]*mi; cy+=X[j+1]*mi; cz+=X[j+2]*mi; vx+=(X[j]-XP[j])*mi; vy+=(X[j+1]-XP[j+1])*mi; vz+=(X[j+2]-XP[j+2])*mi;}
  cx/=m; cy/=m; cz/=m; vx/=m*h; vy/=m*h; vz/=m*h; let Lx=0, Ly=0, Lz=0; const I=_rgI.fill(0);
  for(let i=0;i<RG_N;i++){const j=i*3, mi=RAG_M[i], rx=X[j]-cx, ry=X[j+1]-cy, rz=X[j+2]-cz, ux=(X[j]-XP[j])/h, uy=(X[j+1]-XP[j+1])/h, uz=(X[j+2]-XP[j+2])/h;
    Lx+=mi*(ry*uz-rz*uy); Ly+=mi*(rz*ux-rx*uz); Lz+=mi*(rx*uy-ry*ux); const r2=rx*rx+ry*ry+rz*rz;
    I[0]+=mi*(r2-rx*rx); I[4]+=mi*(r2-ry*ry); I[8]+=mi*(r2-rz*rz); I[1]-=mi*rx*ry; I[2]-=mi*rx*rz; I[5]-=mi*ry*rz;}
  I[3]=I[1]; I[6]=I[2]; I[7]=I[5];
  const a=I[0],b=I[1],c=I[2],d=I[4],e=I[5],f=I[8], A=d*f-e*e, B=c*e-b*f, C=b*e-c*d, det=a*A+b*B+c*C; if(Math.abs(det)<1e-12)return;
  const wx=(A*Lx+B*Ly+C*Lz)/det, wy=(B*Lx+(a*f-c*c)*Ly+(b*c-a*e)*Lz)/det, wz=(C*Lx+(b*c-a*e)*Ly+(a*d-b*b)*Lz)/det;
  for(let i=0;i<RG_N;i++){const j=i*3, rx=X[j]-cx, ry=X[j+1]-cy, rz=X[j+2]-cz, tx=vx+wy*rz-wz*ry, ty=vy+wz*rx-wx*rz, tz=vz+wx*ry-wy*rx;
    const ux=(X[j]-XP[j])/h, uy=(X[j+1]-XP[j+1])/h, uz=(X[j+2]-XP[j+2])/h; XP[j]=X[j]-(ux+(tx-ux)*k)*h; XP[j+1]=X[j+1]-(uy+(ty-uy)*k)*h; XP[j+2]=X[j+2]-(uz+(tz-uz)*k)*h;}}
// from 61 crashBody: the live crash
function ragBody(dt){const a=typeof PHYS!=='undefined'&&PHYSL.smooth>0?Math.min(1,Math.max(0,PHYS.acc*PHYSL.hz)):1, X=_rgdX;
  for(let i=0;i<RG_N*3;i++)X[i]=RAG.x0[i]+(RAG.x[i]-RAG.x0[i])*a;
  const B=S.fluid||fluidBody(dt); B.skiRoll=0; B.ar=0; B.wob=0; B.rgW=null; B.tw=0; B.sw=0;
  poseRider(rider,0.6,0,0,performance.now()/1000,null,B); ragDraw(X); driveMix(rider); clothStep(rider,dt);}
// getting up: the drawn body blends from where it lay to standing over ragOut s (from 40 updateSkier, after poseRider, before driveMix)
function ragSnap(){if(!RAG.on)return; RAG.on=false; if(CRASH.ragOut<=0)return; RAG.snap={X:Float64Array.from(RAG.x),side:null}; RAG.out=CRASH.ragOut;}
const _rgbP={pel:new THREE.Vector3(),pq:new THREE.Quaternion(),tq:new THREE.Quaternion(),tp:new THREE.Vector3(),hq:new THREE.Quaternion(),hp:new THREE.Vector3()};
function ragBlendOut(dt,R=rider){if(!(RAG.out>0)||!RAG.snap)return; const w=Math.min(1,RAG.out/Math.max(0.05,CRASH.ragOut)), e=w*w*(3-2*w); RAG.out-=dt;
  // the live pose (poseRider just set it), kept; the lying pose drawn into the new frame; then mixed
  const live={pel:R.pelvis.position.clone(),pq:R.pelvis.quaternion.clone(),tq:R.torso.quaternion.clone(),tp:R.torso.position.clone(),hq:R.headG.quaternion.clone(),hp:R.headG.position.clone(),
    a:R.arms.map(A=>[A.sh.clone(),A.el.clone(),A.wr.clone()]),l:R.legs.map(L=>[L.hip.clone(),L.knee.clone(),L.ankle.clone()]),s:(R.side||[]).map(g=>g.map(o=>[o.position.clone(),o.quaternion.clone()]))};
  const sp=skier.position.clone(), sq=skier.quaternion.clone(); ragDraw(RAG.snap.X,R);
  // ragDraw moved the skier to the lying body: express the lying pose in the standing skier's frame
  skier.updateMatrixWorld(true); const Mly=skier.matrixWorld.clone(); skier.position.copy(sp); skier.quaternion.copy(sq); skier.updateMatrixWorld(true);
  const toNew=new THREE.Matrix4().copy(skier.matrixWorld).invert().multiply(Mly), qN=new THREE.Quaternion().setFromRotationMatrix(toNew), mv=v=>v.applyMatrix4(toNew);
  const mix=(v,l)=>v.lerp(l,1-e), mq=(q,l)=>q.slerp(l,1-e);
  mix(mv(R.pelvis.position),live.pel); mq(R.pelvis.quaternion.premultiply(qN),live.pq); mix(mv(R.torso.position),live.tp); mq(R.torso.quaternion.premultiply(qN),live.tq); mix(mv(R.headG.position),live.hp); mq(R.headG.quaternion.premultiply(qN),live.hq);
  R.arms.forEach((A,i)=>{mix(mv(A.sh),live.a[i][0]); mix(mv(A.el),live.a[i][1]); mix(mv(A.wr),live.a[i][2]);}); R.legs.forEach((L,i)=>{mix(mv(L.hip),live.l[i][0]); mix(mv(L.knee),live.l[i][1]); mix(mv(L.ankle),live.l[i][2]);});
  (R.side||[]).forEach((g,i)=>g.forEach((o,j)=>{mix(mv(o.position),live.s[i][j][0]); mq(o.quaternion.premultiply(qN),live.s[i][j][1]);}));
  if(RAG.out<=0){RAG.snap=null; RAG.out=0;}}
// ---- the crash replay: the 20 points per replay frame, beside REPLAY's buffer (50_systems), relative to the frame's recorded position ----
function ragRec(){if(typeof REPLAY==='undefined'||!REPLAY.buf)return; const n=REPLAY.n, st=RG_N*3+1; if(!RAG.buf||RAG.bufN!==n){RAG.buf=new Float32Array(n*st); RAG.bufN=n; RAG.head=REPLAY.head;}
  if(RAG.head===REPLAY.head)return; RAG.head=REPLAY.head; const k=((REPLAY.head-1)%n+n)%n, o=k*st, b=RAG.buf, live=S.crashed&&CB.on&&RAG.on&&CRASH.rag>0;
  b[o]=live?1:0; if(!live)return; const fr=REPLAY.buf, fo=k*REPLAY.stride, bx=fr[fo], by=fr[fo+1]+(fr[fo+17]||0), bz=fr[fo+2], X=RAG.x;
  for(let i=0;i<RG_N;i++){b[o+1+i*3]=X[i*3]-bx; b[o+2+i*3]=X[i*3+1]-by; b[o+3+i*3]=X[i*3+2]-bz;}}
// from 84 rpFrame after poseRider: the recorded points, if this moment of the replay was a ragdoll crash
const _rgpX=new Float64Array(RG_N*3);
function ragReplay(back,pos){if(!RAG.buf||RAG.bufN!==REPLAY.n)return false; const n=REPLAY.count||0, f=Math.min(n-1.001,Math.max(0,back*REPLAY.hz)), i=Math.floor(f), a=f-i, st=RG_N*3+1;
  const ka=((REPLAY.head-1-i)%REPLAY.n+REPLAY.n)%REPLAY.n, kb=((REPLAY.head-2-i)%REPLAY.n+REPLAY.n)%REPLAY.n, A=ka*st, Bo=kb*st, b=RAG.buf; if(!b[A])return false; const w=b[Bo]?a:0;
  for(let j=0;j<RG_N*3;j++)_rgpX[j]=b[A+1+j]+(b[Bo+1+j]-b[A+1+j])*w+(j%3===0?pos.x:j%3===1?pos.y:pos.z); ragDraw(_rgpX); return true;}
// ---- checks (tests/node/ragdoll.mjs): how deep anything is in the snow, a tree or a rock; bone length drift; joints past their limits ----
function ragAudit(){const X=RAG.x, o={under:0,boneDrift:0,jointViol:0,treePen:0,rockPen:0,joints:{}}; if(!RAG.on)return o;
  const pen=(x,y,z,r)=>{const n=normalAt(x,z,_rgn); return r-((x-x)*n.x+(y-H(x,z))*n.y+(z-z)*n.z);};
  const tp=(x,z,r)=>{const t=nearTree(x,z); if(!t||(t[4]&&t[4]!=='tower'))return 0; return Math.max(0,ragTreeR(t)+r-Math.hypot(x-t[0],z-t[2]));};
  const rp=(x,y,z,r)=>{let m=0; for(const c of RAG.rocks){const k=Math.hypot((x-c[0])/(c[6]+r),(y-c[1])/(c[7]+r),(z-c[2])/(c[6]+r)); if(k<1)m=Math.max(m,(1-k)*(Math.min(c[6],c[7])+r));} return m;};
  for(let i=0;i<RG_N;i++){const x=X[i*3], y=X[i*3+1], z=X[i*3+2], r=RAG.r[i]; o.under=Math.max(o.under,pen(x,y,z,r)); o.treePen=Math.max(o.treePen,tp(x,z,r)); o.rockPen=Math.max(o.rockPen,rp(x,y,z,r));}
  for(const [a,b] of RAG_SEG){const r=(RAG.r[a]+RAG.r[b])/2, x=(X[a*3]+X[b*3])/2, y=(X[a*3+1]+X[b*3+1])/2, z=(X[a*3+2]+X[b*3+2])/2; o.under=Math.max(o.under,pen(x,y,z,r)); o.treePen=Math.max(o.treePen,tp(x,z,r)); o.rockPen=Math.max(o.rockPen,rp(x,y,z,r));}
  for(const [a,b,L] of RAG.bones){const l=Math.hypot(X[a*3]-X[b*3],X[a*3+1]-X[b*3+1],X[a*3+2]-X[b*3+2]); o.boneDrift=Math.max(o.boneDrift,Math.abs(l/L-1));}
  const D=180/Math.PI, ov=(v,[a,b])=>{if(v>=a&&v<=b)return 0; const T=2*Math.PI, d=x=>{const y=((x%T)+T)%T; return Math.min(y,T-y);}; return Math.min(d(v-a),d(v-b))*D;}, J=o.joints, Fp=ragPelvis(X,_rgtw.p), Fu=ragUpper(X,_rgtw.u);
  const chk=(name,F,j,c,sd,sgn,fk,sk)=>{const A=ragAng(F,j,c,sd,sgn,null,null,[0,0,0]); J[name]=[A[0]*D,A[1]*D]; o.jointViol=Math.max(o.jointViol,ov(A[0],ragLim(fk)),ov(A[1],ragLim(sk)));};
  chk('spine',Fp,RG_PL,RG_CH,1,1,'spineFlex','spineSide'); chk('neck',Fu,RG_NK,RG_HD,1,1,'neckFlex','neckSide');
  {const ax=Fu.y, px=_rgv[11].copy(Fp.x).addScaledVector(ax,-Fp.x.dot(ax)).normalize(), tw=Math.atan2(px.clone().cross(Fu.x).dot(ax),px.dot(Fu.x)); J.twist=tw*D; o.jointViol=Math.max(o.jointViol,ov(tw,ragLim('spineTwist')));}
  for(let s=0;s<2;s++){const sg=s?1:-1; chk('hip'+s,Fp,RG_HP[s],RG_KN[s],-1,sg,'hipFlex','hipAbd'); chk('shoulder'+s,Fu,RG_SH[s],RG_EL[s],-1,sg,'shFlex','shAbd'); chk('boot'+s,ragFoot(s,X),RG_AN[s],RG_KN[s],1,1,'bootFwd','bootSide');
    const ang=(a,b,c)=>{const u=_rgv[8].set(X[a*3]-X[b*3],X[a*3+1]-X[b*3+1],X[a*3+2]-X[b*3+2]).normalize(), v=_rgv[9].set(X[c*3]-X[b*3],X[c*3+1]-X[b*3+1],X[c*3+2]-X[b*3+2]).normalize(); return Math.PI-Math.acos(Math.max(-1,Math.min(1,u.dot(v))));};
    const kf=ang(RG_HP[s],RG_KN[s],RG_AN[s]), ef=ang(RG_SH[s],RG_EL[s],RG_WR[s]); J['knee'+s]=kf*D; J['elbow'+s]=ef*D; o.jointViol=Math.max(o.jointViol,ov(kf,ragLim('kneeFlex')),ov(ef,ragLim('elbowFlex')));
    // a knee bent backward (behind the hip-ankle line, against the ski's forward) is past its limit by that angle
    const F=ragFoot(s,X), h=ragGet(RG_HP[s],_rgv[8]), a=ragGet(RG_AN[s],_rgv[9]), k=ragGet(RG_KN[s],_rgv[10]), u=a.clone().sub(h).normalize(), off=k.clone().sub(h); off.addScaledVector(u,-off.dot(u));
    const fw=F.z.clone().addScaledVector(u,-F.z.dot(u)).normalize(), back=off.dot(fw); if(back<-0.005)o.jointViol=Math.max(o.jointViol,Math.asin(Math.min(1,-back/RAG.lim.thigh))*D);}
  return o;}
system('ragdoll',{step:4,name:'Crashes: an articulated ragdoll (bones, joint limits, limbs hit snow, trees and rocks)',status:'live',live:true,
  init(){BUS.on('getup',ragSnap); BUS.on('drop',()=>{RAG.on=false; RAG.out=0; RAG.snap=null;});},
  update(){ragRec();},
  settings:[['rag','Crashes: ragdoll body (0 = the old rigid tumble)',0,1,1],['ragIters','Crashes: ragdoll solver passes per step (more = stiffer joints)',2,20,1],['ragFric','Crashes: how much your clothes grip the snow (ragdoll)',0.1,1.5,0.05],
    ['ragSkiFric','Crashes: how freely a ski still on the boot slides along its base',0,0.5,0.01],['ragSkiSide','Crashes: how hard a ski bites sideways',0.1,2,0.05],['ragPlow','Crashes: how fast a sliding body plows to a stop (1/s)',0,8,0.1],
    ['ragBounce','Crashes: how much a limb bounces off the snow',0,0.5,0.01],['ragAir','Crashes: air drag on the limbs (1/s)',0,0.5,0.01],['ragTone','Crashes: muscle tone (0 limp, keeps knees and elbows a little bent)',0,0.3,0.01],
    ['ragRest','Crashes: you are at rest below this speed (m/s)',0.05,1.5,0.05],['ragRestT','Crashes: ...for this long (s)',0.05,1,0.05],['ragOut','Crashes: getting up blends back to standing over (s)',0,1.5,0.05],
    ['ragTrunk','Crashes: tree trunk radius for limbs (x tree size, m)',0.1,0.6,0.01],['ragRock','Crashes: limbs hit rocks (0 off)',0,1,1],['ragLim','Crashes: joint limits (0 off: floppy as a doll)',0,1,1],['ragVrel','Crashes: fastest a limb moves past the body (m/s)',4,40,1],['ragSettle','Crashes: how fast limbs stop jiggling once you have slowed (1/s)',0,10,0.5],['ragLimK','Crashes: how hard a joint stop pushes back per solver pass',0.1,1,0.05],['ragLimE','Crashes: how much a joint stop bounces back (0 dead stop)',0,1,0.05],['ragEGuard','Crashes: solver can only take energy out (1 strict, 0 off)',0,1,0.05],['ragDef','Crashes: limbs settle onto the body on the snow (1/s)',0,30,0.5],['ragDefAir','Crashes: limbs settle onto the body in the air (1/s)',0,10,0.25]]
   .map(([k,lab,mn,mx,st])=>({g:'Crashes',lab,mn,mx,st,get:()=>CRASH[k],set:v=>{CRASH[k]=v;CRASH.save();},def:RAG_DEF[k]}))
   .concat(Object.entries(RAGL_DEF).flatMap(([k,v])=>[0,1].map(e=>({g:'Crashes: ragdoll joints',lab:`Ragdoll joint limit: ${k.replace(/([A-Z])/g,' $1').toLowerCase()} ${e?'max':'min'} (°)`,mn:-180,mx:180,st:1,get:()=>RAGL[k+e],set:x=>{RAGL[k+e]=x;RAGL.save();},def:v[e]}))))});
