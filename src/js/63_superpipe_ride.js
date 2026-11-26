// ---------- SUPERPIPE riding: heading on the walls, wall load, pumping, launching off the coping, the air swing, pipe trick names ----------
// On a wall the skis keep their heading in the snow's own plane (the minimal tilt from level onto the wall, the same map the body
// is drawn with), so a line held straight across the pipe climbs straight up the wall instead of folding along it.
// Leaving the coping you go straight up (the vert), then your body swings round its own up axis from the climb to the drop
// back in, the way a real straight air does, so a no-spin air lands forward; spins and flips add on top of that swing.
const _pp2={h:0,ang:0,kap:0}, _pq=new THREE.Quaternion(), _pv=new THREE.Vector3(), _pw=new THREE.Vector3(), _pn=new THREE.Vector3();
// ski forward on the snow from S.psi: in a pipe the snow-plane map, elsewhere the old level heading
function skiFwd(out,nrm){ if(S.pipeZ&&nrm){_pq.setFromUnitVectors(Y,nrm); return out.set(Math.sin(S.psi),0,Math.cos(S.psi)).applyQuaternion(_pq);} return out.set(Math.sin(S.psi),0,Math.cos(S.psi));}
// heading back from a forward vector on snow with normal nrm (inverse of skiFwd)
function psiFrom(fw,nrm){ if(S.pipeZ){_pq.setFromUnitVectors(nrm,Y); _pv.copy(fw).applyQuaternion(_pq); return Math.atan2(_pv.x,_pv.z);} return Math.atan2(fw.x,fw.z);}
// copy what the ride needs from PIPE.info
function pipeKeep(I){if(!I)return null; const o=I.o; return {o,u:I.u,d:I.d,side:I.side,ang:I.ang,kap:I.kap,cop:I.cop,dTop:I.dTop,ax:Math.cos(o.rot)*I.side,az:-Math.sin(o.rot)*I.side,lx:Math.sin(o.rot),lz:Math.cos(o.rot)};}
// extra normal load from riding round the transition: v²·κ for the part of your speed going across the curve
function pipeLoad(Z,vel){ if(!Z||Z.kap<=0)return 0; const ca=Math.cos(Z.ang), sa=Math.sin(Z.ang); // across-the-curve tangent: out along the wall and up
  const t=vel.x*Z.ax*ca+vel.z*Z.az*ca+vel.y*sa; return t*t*Z.kap;}
// pumping the transition: the work your legs do. Extending by dExt while the curve loads you with v²κ on top of gravity pushes
// your body along the wall with that extra force, so the energy you gain is v²κ·dExt per kg (crouching on the flat floor costs
// only your weight, which you get back): one stroke of PIPEF.stroke metres per wall, the way real riders hold their height
function pipePump(Z,f,dt){ const c0=S.pipeCr==null?S.crouch:S.pipeCr; S.pipeCr=S.crouch; if(!Z||Z.kap<=0||PIPEF.pump<=0)return;
  const dExt=Math.max(0,c0-S.crouch)*PIPEF.stroke; if(dExt<=0)return; const sp=S.vel.length(); if(sp<1)return;
  const w=Math.min(40,pipeLoad(Z,S.vel))*dExt*PIPEF.pump, vf=S.vel.dot(f); if(vf<=0.5)return;
  const vf2=Math.sqrt(vf*vf+2*w); S.vel.addScaledVector(f,vf2-vf);}
// after the ground move: crossing the coping outward = air straight up the vert; crossing it inward from the deck = drop in
function pipeEdge(Z){ const Z2=pipeKeep(pipeAt(S.pos.x,S.pos.z));
  const out=Z.d<Z.dTop&&(!Z2||Z2.o!==Z.o||Z2.d>=Z.dTop-0.01)&&S.vel.y>0, dropIn=Z.d>=Z.dTop&&Z2&&Z2.o===Z.o&&Z2.d<Z.dTop;
  if(!out&&!dropIn)return false;
  if(out){const al=S.vel.x*Z.lx+S.vel.z*Z.lz, sp=S.vel.length(), vy0=Math.sqrt(Math.max(0.25,sp*sp-al*al)), P=Z.o.P;
    // drift back in just enough to come down PIPEF.land m below the coping, on the steep top of the wall where a landing rides away
    // smoothly (that's how riders hold big airs), never less than PIPEF.drift
    let lo=0, hi=P.dTop; const hL=Math.max(0.3,P.wall-PIPEF.land); for(let i=0;i<24;i++){const m=(lo+hi)/2; if(pipeProf(P,m,_pp2).h<hL)lo=m; else hi=m;}
    const T=Math.max(0.3,2*vy0/g), vin=-Math.max(PIPEF.drift,Math.max(0,P.dTop-PIPEF.inset-lo)/T), vy=Math.sqrt(Math.max(0.25,vy0*vy0-vin*vin));
    // the vert sends you straight up; the little bit of outward speed a heightfield wall leaves is turned up too, and you drift back in
    S.vel.set(Z.lx*al+Z.ax*vin, vy, Z.lz*al+Z.az*vin); const dd=Z.dTop-PIPEF.inset-Math.max(Z.d,Z2?Z2.d:Z.dTop); S.pos.x+=Z.ax*dd; S.pos.z+=Z.az*dd; S.pos.y=Math.max(S.pos.y,Z.cop)+0.02;}
  normalAt(S.pos.x-Z.ax*0.3,S.pos.z-Z.az*0.3,_pn,0.1);
  S.pipeAirNext={o:Z.o,n:_pn.clone(),cop:Z.cop,top:S.pos.y,h0:S.vel.clone().addScaledVector(_pn,-S.vel.dot(_pn)).normalize(),th:0,ap:0,drop:dropIn,out};
  const A=S.pipeAirNext; takeoff(out?'pipe':'lip'); S.ap0=null; A.h0.copy(S.vel).addScaledVector(S.pipeAir.n,-S.vel.dot(S.pipeAir.n)); if(A.h0.lengthSq()<1e-4)A.h0.set(Z.lx,0,Z.lz); A.h0.normalize(); return true;}
// in the air: swing about the wall normal from the climb heading to the predicted landing heading, spread over the flight
function pipeAirStep(){const A=S.pipeAir; if(!A)return; A.top=Math.max(A.top,S.pos.y); if(pipeLipCatch(A))return; if(PIPEF.swing<=0)return; const tl=Math.max(0.02,Math.min(S.tLand||9,4));
  const nl=normalAt(S.landX,S.landZ,_pn,0.1); _pv.set(S.vel.x,S.vel.y-g*tl,S.vel.z); _pv.addScaledVector(nl,-_pv.dot(nl)); if(_pv.lengthSq()<0.25)return; _pv.normalize();
  _pw.copy(_pv).addScaledVector(A.n,-_pv.dot(A.n)); if(_pw.lengthSq()<1e-4)return; _pw.normalize(); const h0=A.h0;
  const th=Math.atan2(A.n.dot(_pv.crossVectors(h0,_pw)),h0.dot(_pw)); A.th=th; const fr=Math.min(1,S.airT/(S.airT+tl)), sm=fr*fr*(3-2*fr);
  const tgt=th*sm*Math.min(1.5,PIPEF.swing), d=tgt-A.ap; A.ap=tgt; _pq.setFromAxisAngle(A.n,d); S.qAir.premultiply(_pq);}
// the coping lip hangs over the vert: coming back down too close to the wall (the skis reach ~0.1 m past your feet) you hang up on it
function pipeLipCatch(A){ if(A.drop||S.vel.y>=0||!A.o.P||A.o.P.lip<0.01)return false; const P=A.o.P, [u,v]=edLocal(A.o,S.pos.x,S.pos.z), d=Math.abs(v)-P.W2;
  if(u<0||u>P.L||d<P.dTopV-P.lip-0.1||d>P.dTop+0.3||S.pos.y>A.cop+0.05||S.pos.y<A.cop-P.lipT-0.5)return false;
  crash('Hung up on the coping. Drift a little further into the pipe.'); return true;}
// line help in the pipe: a gentle pull of your heading so a steady rider keeps crossing (0 = off). On the floor and on the way down
// toward lineAng across the pipe; on the way up a wall toward straight up it, the way riders turn up the transition to go vertical
function pipeLine(Z,dt,f,n){ Z.n=n; if(!Z||PIPEF.line<=0||S.vel.length()<4||Math.abs(input.lean)>0.2||S.revT>0)return; // only when you aren't steering
  const r=Z.o.rot, ac=f.x*Math.cos(r)-f.z*Math.sin(r), al=f.x*Math.sin(r)+f.z*Math.cos(r); if(al<-0.3)return; // not while riding back up the pipe
  const up=Z.ang>0.15&&(S.vel.x*Z.ax+S.vel.z*Z.az)>0.5, now=Math.atan2(ac,al), want=Math.sign(ac||1)*(up?PIPEF.upAng:PIPEF.lineAng)*Math.PI/180;
  if(!up&&Z.d>0.5&&Math.sign(ac)===Z.side)return; // coming down a wall: let the swing's heading carry you to the floor
  let e=want-now; e=Math.atan2(Math.sin(e),Math.cos(e)); const sp=S.vel.length(), da=THREE.MathUtils.clamp(e*PIPEF.line*PIPEF.rate, -g*1.1/sp, g*1.1/sp)*dt; // no harder than a real carve could turn you
  S.psi+=da; _pq.setFromAxisAngle(_pn.copy(Z.n),da); S.vel.applyQuaternion(_pq);} // the help carves: your speed turns with the skis instead of skidding off
// trick name prefix + points for pipe airs
function pipeScore(){const A=S.pipeLast; if(!A||!A.out)return null; const amp=Math.max(0,A.top-A.cop), deg=Math.round(Math.abs(S.spin)/Math.PI)*180;
  const oop=deg>=180&&Math.abs(A.th)>0.4&&Math.sign(S.spin)===-Math.sign(A.th); return {amp,oop,pts:amp*PIPEF.amp};}
// pipe body (40_body_pose calls this each frame): a compact pipe stance (hands forward and low, poles up off the walls, legs a little
// deeper), and a hand drag: laid over on an edge high on the wall you put the inside hand down on the snow (it rubs a little speed off)
const _hdW=new THREE.Vector3(), _hdN=new THREE.Vector3(), _hdF=new THREE.Vector3();
function pipeBody(B,dt){ const Z=S.ground&&!S.crashed&&!S.rail?S.pipeZ:null; B.pst=(B.pst||0)+((Z&&PIPEF.stance>0?PIPEF.stance:0)-(B.pst||0))*Math.min(1,dt*4);
  let hd=0; if(Z&&PIPEF.drag>0&&Z.ang>0.6&&Math.abs(S.lean)>0.45&&S.vel.length()>5&&(S.vel.x*Z.ax+S.vel.z*Z.az)>1){
    if(!(B.hdr>0.02))B.hdS=-Math.sign(S.lean); // the inside hand, the same one a turn's pole plant uses
    hd=Math.min(1,(Z.ang-0.6)/0.4)*Math.min(1,(Math.abs(S.lean)-0.45)/0.3)*Math.min(1,PIPEF.drag);
    normalAt(S.pos.x,S.pos.z,_hdN,0.1); skiFwd(_hdF,_hdN); _hdW.crossVectors(_hdN,_hdF).multiplyScalar(B.hdS); // the rider's +x side is n×f
    _hdW.multiplyScalar(0.72).addScaledVector(_hdF,-0.15).addScaledVector(_hdN,0.04).add(S.pos); B.hdP=skier.worldToLocal(_hdW.clone());}
  B.hdr=(B.hdr||0)+(hd-(B.hdr||0))*Math.min(1,dt*(hd>(B.hdr||0)?7:10)); S.handDrag=B.hdr>0.5;}
// the glove on the snow rubs off a little speed (~0.3 m/s² at full drag)
function pipeDragSlow(dt){ if(S.handDrag&&S.pipeZ)S.vel.multiplyScalar(1-0.02*dt);}
// pipe trick names, the way they're called in a halfpipe: spin direction (Left/Right) on every spin, Alley-oop when you spin against
// the way you're travelling down the pipe, a backflip off the wall is a Flair, a front flip a Michalchuk, off-axis spins are corks
// (Double Cork when the axis goes over twice); the park names stay for anything else
function pipeTrickName(rot,deg,flips,fl,ps){ const dir=S.spin>0?'Left':'Right', oop=ps.oop?'Alley-oop ':'', nf=['','','Double ','Triple '][Math.min(3,flips)];
  if(S.cork&&deg>=180){const k=Math.max(1,Math.round(fl/Math.PI)); return `${oop}${dir} ${['','','Double ','Triple '][Math.min(3,k)]}${S.cork>0?'Cork':'Bio'} ${deg}`;}
  if(flips>=1&&deg>=360)return `${oop}${dir} ${nf}${S.flip<0?'Rodeo':'Misty'} ${deg}`;
  if(flips>=1)return `${oop}${nf}${S.flip<0?'Flair':'Michalchuk'}${deg>=180?' '+deg:''}`;
  if(deg>=360&&fl>Math.PI*0.35)return `${oop}${dir} Cork ${deg}`;
  if(deg>=180)return `${oop}${dir} ${deg}`;
  return rot;}
system('pipe',{step:12,name:'Superpipe',status:'live: Dollar superpipe + test map lane 11',live:true,
  settings:[['drift','Superpipe: least drift back into the pipe off the vert (m/s)',0,1.5,0.05],['land','Superpipe: how far below the coping you come back in (m)',0.2,3,0.05],['inset','Superpipe: how far inside the coping you fly (m)',0.1,0.8,0.05],['pump','Superpipe: how well you time the pump (1 = all of the stroke goes into speed)',0,1.5,0.05],
    ['swing','Superpipe: body swings from the climb to the drop in the air (0 = off, you land backwards)',0,1.5,0.05],['line','Superpipe: floor line help toward the next wall (0 = off)',0,1,0.05],['lineAng','Superpipe: line help heading across the floor (° off straight down)',30,85,1],['upAng','Superpipe: line help heading up the walls (°)',30,89,1],['stroke','Superpipe: leg stroke you pump with on each wall (m)',0,0.8,0.01],['ice','Superpipe: wall snow friction (hard pipe snow is slick)',0.3,2,0.05],['grip','Superpipe: edge grip on the walls',0.3,2,0.05],['stance','Superpipe: pipe stance (hands forward, poles up)',0,1.5,0.05],['drag','Superpipe: hand drag when laid over high on the wall (0 = off)',0,1,0.05],['amp','Superpipe: points per metre above the coping',0,200,5]]
    .map(([k,lab,mn,mx,st])=>({g:'Superpipe',lab,mn,mx,st,get:()=>PIPEF[k],set:v=>{PIPEF[k]=v;PIPEF.save();},def:PIPE_DEF[k]}))});
