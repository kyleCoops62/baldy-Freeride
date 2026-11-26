// ---------- SUPERPIPE riding: heading on the walls, wall load, pumping, launching off the coping, the air swing, pipe trick names ----------
// On a wall the skis keep their heading in the snow's own plane (the minimal tilt from level onto the wall, the same map the body
// is drawn with), so a line held straight across the pipe climbs straight up the wall instead of folding along it.
// Leaving the coping you go straight up (the vert), then your body swings round its own up axis from the climb to the drop
// back in, the way a real straight air does, so a no-spin air lands forward; spins and flips add on top of that swing.
const _pq=new THREE.Quaternion(), _pv=new THREE.Vector3(), _pw=new THREE.Vector3(), _pn=new THREE.Vector3();
// ski forward on the snow from S.psi: in a pipe the snow-plane map, elsewhere the old level heading
function skiFwd(out,nrm){ if(S.pipeZ&&nrm){_pq.setFromUnitVectors(Y,nrm); return out.set(Math.sin(S.psi),0,Math.cos(S.psi)).applyQuaternion(_pq);} return out.set(Math.sin(S.psi),0,Math.cos(S.psi));}
// heading back from a forward vector on snow with normal nrm (inverse of skiFwd)
function psiFrom(fw,nrm){ if(S.pipeZ){_pq.setFromUnitVectors(nrm,Y); _pv.copy(fw).applyQuaternion(_pq); return Math.atan2(_pv.x,_pv.z);} return Math.atan2(fw.x,fw.z);}
// copy what the ride needs from PIPE.info
function pipeKeep(I){if(!I)return null; const o=I.o; return {o,u:I.u,d:I.d,side:I.side,ang:I.ang,kap:I.kap,cop:I.cop,dTop:I.dTop,ax:Math.cos(o.rot)*I.side,az:-Math.sin(o.rot)*I.side,lx:Math.sin(o.rot),lz:Math.cos(o.rot)};}
// extra normal load from riding round the transition: v²·κ for the part of your speed going across the curve
function pipeLoad(Z,vel){ if(!Z||Z.kap<=0)return 0; const ca=Math.cos(Z.ang), sa=Math.sin(Z.ang); // across-the-curve tangent: out along the wall and up
  const t=vel.x*Z.ax*ca+vel.z*Z.az*ca+vel.y*sa; return t*t*Z.kap;}
// pumping the transition: extend as the curve loads you and you gain speed (real riders keep their height this way)
function pipePump(Z,f,dt,extending){ if(!Z||Z.kap<=0||!extending||PIPEF.pump<=0)return; const L=Math.min(30,pipeLoad(Z,S.vel)); S.vel.addScaledVector(f,L*0.06*PIPEF.pump*dt);}
// after the ground move: crossing the coping outward = air straight up the vert; crossing it inward from the deck = drop in
function pipeEdge(Z){ const Z2=pipeKeep(pipeAt(S.pos.x,S.pos.z));
  const out=Z.d<Z.dTop&&(!Z2||Z2.o!==Z.o||Z2.d>=Z.dTop-0.01)&&S.vel.y>0, dropIn=Z.d>=Z.dTop&&Z2&&Z2.o===Z.o&&Z2.d<Z.dTop;
  if(!out&&!dropIn)return false;
  if(out){const al=S.vel.x*Z.lx+S.vel.z*Z.lz, sp=S.vel.length(), vin=-PIPEF.drift, vy=Math.sqrt(Math.max(0.25,sp*sp-al*al-vin*vin));
    // the vert sends you straight up; the little bit of outward speed a heightfield wall leaves is turned up too, and you drift back in
    S.vel.set(Z.lx*al+Z.ax*vin, vy, Z.lz*al+Z.az*vin); const dd=Z.dTop-PIPEF.inset-Math.max(Z.d,Z2?Z2.d:Z.dTop); S.pos.x+=Z.ax*dd; S.pos.z+=Z.az*dd; S.pos.y=Math.max(S.pos.y,Z.cop)+0.02;}
  normalAt(S.pos.x-Z.ax*0.3,S.pos.z-Z.az*0.3,_pn,0.1);
  S.pipeAirNext={o:Z.o,n:_pn.clone(),cop:Z.cop,top:S.pos.y,h0:S.vel.clone().addScaledVector(_pn,-S.vel.dot(_pn)).normalize(),th:0,ap:0,drop:dropIn,out};
  const A=S.pipeAirNext; takeoff(out?'pipe':'lip'); S.ap0=null; A.h0.copy(S.vel).addScaledVector(S.pipeAir.n,-S.vel.dot(S.pipeAir.n)); if(A.h0.lengthSq()<1e-4)A.h0.set(Z.lx,0,Z.lz); A.h0.normalize(); return true;}
// in the air: swing about the wall normal from the climb heading to the predicted landing heading, spread over the flight
function pipeAirStep(){const A=S.pipeAir; if(!A||PIPEF.swing<=0)return; A.top=Math.max(A.top,S.pos.y); const tl=Math.max(0.02,Math.min(S.tLand||9,4));
  const nl=normalAt(S.landX,S.landZ,_pn,0.1); _pv.set(S.vel.x,S.vel.y-g*tl,S.vel.z); _pv.addScaledVector(nl,-_pv.dot(nl)); if(_pv.lengthSq()<0.25)return; _pv.normalize();
  _pw.copy(_pv).addScaledVector(A.n,-_pv.dot(A.n)); if(_pw.lengthSq()<1e-4)return; _pw.normalize(); const h0=A.h0;
  const th=Math.atan2(A.n.dot(_pv.crossVectors(h0,_pw)),h0.dot(_pw)); A.th=th; const fr=Math.min(1,S.airT/(S.airT+tl)), sm=fr*fr*(3-2*fr);
  const tgt=th*sm*Math.min(1.5,PIPEF.swing), d=tgt-A.ap; A.ap=tgt; _pq.setFromAxisAngle(A.n,d); S.qAir.premultiply(_pq);}
// line help in the pipe: a gentle pull of your heading so a steady rider keeps crossing (0 = off). On the floor and on the way down
// toward lineAng across the pipe; on the way up a wall toward straight up it, the way riders turn up the transition to go vertical
function pipeLine(Z,dt,f,n){ Z.n=n; if(!Z||PIPEF.line<=0||S.vel.length()<4||Math.abs(input.lean)>0.2||S.revT>0)return; // only when you aren't steering
  const r=Z.o.rot, ac=f.x*Math.cos(r)-f.z*Math.sin(r), al=f.x*Math.sin(r)+f.z*Math.cos(r); if(al<-0.3)return; // not while riding back up the pipe
  const up=Z.ang>0.15&&(S.vel.x*Z.ax+S.vel.z*Z.az)>0.5, now=Math.atan2(ac,al), want=Math.sign(ac||1)*(up?PIPEF.upAng:PIPEF.lineAng)*Math.PI/180;
  if(!up&&Z.d>0.5&&Math.sign(ac)===Z.side)return; // coming down a wall: let the swing's heading carry you to the floor
  let e=want-now; e=Math.atan2(Math.sin(e),Math.cos(e)); const sp=S.vel.length(), da=THREE.MathUtils.clamp(e*PIPEF.line*PIPEF.rate, -g*1.1/sp, g*1.1/sp)*dt; // no harder than a real carve could turn you
  S.psi+=da; _pq.setFromAxisAngle(_pn.copy(Z.n),da); S.vel.applyQuaternion(_pq);} // the help carves: your speed turns with the skis instead of skidding off
// the pipe's snow won't let you build speed without end: above vmax it slows you, so 18° of pitch doesn't turn every hit into a bigger one
function pipeSnow(Z,dt){ if(!Z||PIPEF.vmax<=0)return; const sp=S.vel.length(), over=sp-PIPEF.vmax; if(over>0)S.vel.multiplyScalar(1-Math.min(0.5,PIPEF.soft*over/sp*dt));}
// trick name prefix + points for pipe airs
function pipeScore(){const A=S.pipeLast; if(!A||!A.out)return null; const amp=Math.max(0,A.top-A.cop), deg=Math.round(Math.abs(S.spin)/Math.PI)*180;
  const oop=deg>=180&&Math.abs(A.th)>0.4&&Math.sign(S.spin)===-Math.sign(A.th); return {amp,oop,pts:amp*PIPEF.amp};}
system('pipe',{step:12,name:'Superpipe',status:'live: Dollar superpipe + test map lane 11',live:true,
  settings:[['drift','Superpipe: drift back into the pipe off the vert (m/s)',0,1.5,0.05],['inset','Superpipe: how far inside the coping you fly (m)',0.1,0.8,0.05],['pump','Superpipe: speed from pumping the transitions (extend as it loads you)',0,3,0.05],
    ['swing','Superpipe: body swings from the climb to the drop in the air (0 = off, you land backwards)',0,1.5,0.05],['line','Superpipe: floor line help toward the next wall (0 = off)',0,1,0.05],['lineAng','Superpipe: line help heading across the floor (° off straight down)',30,85,1],['upAng','Superpipe: line help heading up the walls (°)',30,89,1],['vmax','Superpipe: speed the pipe snow lets you hold (m/s, 0 = no limit)',0,30,0.5],['soft','Superpipe: how hard the snow slows you above that (m/s² per m/s over)',0,3,0.05],['grip','Superpipe: edge grip on the walls',0.3,2,0.05],['amp','Superpipe: points per metre above the coping',0,200,5]]
    .map(([k,lab,mn,mx,st])=>({g:'Superpipe',lab,mn,mx,st,get:()=>PIPEF[k],set:v=>{PIPEF[k]=v;PIPEF.save();},def:PIPE_DEF[k]}))});
