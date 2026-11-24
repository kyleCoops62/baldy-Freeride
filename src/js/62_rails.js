// ---------- rails and boxes: Blender models + their slide line, ridden by railStep() ----------
const RAIL_FILES=['rail_flat_8m','rail_flatdown_10m','rail_kink_12m','rail_rainbow_9m','box_flat_8m','box_rainbow_10m','box_wide_flatdown_12m'];
const RAIL_NAMES=['Flat rail','Down rail','Kink rail','Rainbow rail','Flat box','Rainbow box','Wide down box'];
const RAILM=RAIL_FILES.map((f,i)=>({box:i>=4,prof:[[0,0.55],[8,0.55]],hw:i>=4?0.3:0.05,len:8}));
const edRailMat=new THREE.MeshStandardMaterial({color:0x9aa3ad,metalness:0.8,roughness:0.3}); const _rv=new THREE.Vector3();
async function loadRailModels(){await Promise.all(RAIL_FILES.map(async(f,i)=>{try{const parts=await gltfParts('park/'+f+'.json'); const R=RAILM[i];
    const sz=parts.nodes.slide?parts.nodes.slide.position.z:0; let hw=0, zmax=0; const bins=new Map();
    // the slide surface is the top of the mesh: highest vertex in each 20 cm slice along the feature
    for(const pt of parts){const a=pt.geo.attributes.position; for(let k=0;k<a.count;k++){const x=a.getX(k),y=a.getY(k),z=a.getZ(k); zmax=Math.max(zmax,z); if(z<sz-0.01)continue; const b=Math.round(z/0.2); if(!bins.has(b)||bins.get(b).y<y)bins.set(b,{y,x:Math.abs(x)});}}
    for(const pt of parts){const a=pt.geo.attributes.position; for(let k=0;k<a.count;k++){const b=Math.round(a.getZ(k)/0.2), t=bins.get(b); if(t&&a.getY(k)>t.y-0.02)hw=Math.max(hw,Math.abs(a.getX(k)));}}
    R.prof=[...bins.entries()].sort((a,b)=>a[0]-b[0]).map(([b,v])=>[b*0.2,v.y]); R.hw=Math.max(0.04,hw); R.len=zmax; R.parts=parts;}catch(e){console.warn('rail model',f,e);}}));
  for(const o of ED.objs)if(o.t==='rail')edBuildMesh(o);}
// world transform: placed on the snow, turned to face o.rot, sheared to follow the slope so posts stay vertical
function railWorld(o){const p=o.p, M=RAILM[p.kind|0], fx=Math.sin(o.rot), fz=Math.cos(o.rot), L=M.len||8, y0=H(o.x,o.z)+p.lift;
  const y1=H(o.x+fx*L,o.z+fz*L)+p.lift, pr=M.prof, k=p.follow?((y1-y0)-(pr[pr.length-1][1]-pr[0][1]))/L:0;
  const sh=new THREE.Matrix4().set(1,0,0,0, 0,1,k,0, 0,0,1,0, 0,0,0,1);
  const m=new THREE.Matrix4().makeRotationY(o.rot).setPosition(o.x,y0,o.z).multiply(sh);
  const pts=pr.map(([z,y])=>new THREE.Vector3(0,y,z).applyMatrix4(m)); const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+pts[i].distanceTo(pts[i-1]));
  o.rail={M:m,pts,cum,len:cum[cum.length-1],hw:M.hw,box:M.box,kink:(p.kind|0)===2||(p.kind|0)===6};}
const _rt=new THREE.Vector3(),_rq2=new THREE.Vector3(),_rb=new THREE.Matrix4(),_rn=new THREE.Vector3(),_rx=new THREE.Vector3();
function railAt(r,u,outP,outT){let i=1; while(i<r.cum.length-1&&r.cum[i]<u)i++; const a=r.pts[i-1],b=r.pts[i],f=(u-r.cum[i-1])/Math.max(1e-6,r.cum[i]-r.cum[i-1]);
  outP.copy(a).lerp(b,Math.min(1,Math.max(0,f))); outT.subVectors(b,a).normalize(); return i;}
// lock onto a rail when your skis come down onto it (or you pop up onto it) while moving along it
function railTry(){ if(!ED.grid.size||S.crashed)return false; const l=ED.grid.get(EDK(Math.floor(S.pos.x/32),Math.floor(S.pos.z/32))); if(!l)return false;
  for(const o of l){if(o.t!=='rail'||!o.rail)continue; const r=o.rail;
    for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i]; _rt.subVectors(b,a); const L2=_rt.x*_rt.x+_rt.z*_rt.z; if(L2<1e-6)continue;
      const f=((S.pos.x-a.x)*_rt.x+(S.pos.z-a.z)*_rt.z)/L2; if(f<0||f>1)continue;
      const px=a.x+_rt.x*f, pz=a.z+_rt.z*f, py=a.y+_rt.y*f, lat=Math.hypot(S.pos.x-px,S.pos.z-pz);
      if(lat>r.hw+0.28*FEEL.railCatch)continue; const dy=S.pos.y-py; if(dy<-0.22||dy>0.3)continue; if(!S.ground&&S.vel.y>1.5)continue;
      _rt.normalize(); const va=S.vel.dot(_rt); if(Math.abs(va)<1.2)continue;
      const dir=Math.sign(va), yaw=Math.atan2(_rt.x*dir,_rt.z*dir); let rel=S.psi-yaw; rel=Math.atan2(Math.sin(rel),Math.cos(rel)); rel=Math.round(rel/(Math.PI/2))*(Math.PI/2);
      S.rail={o,u:r.cum[i-1]+f*a.distanceTo(b),v:va,dir,rel,t:0,fromAir:!S.ground}; S.railBal=(Math.random()-0.5)*0.3; S.railDrift=(Math.random()-0.5)*1.5;
      S.ground=false; S.airT=0; S.yawRate=0; S.spin=0; S.flip=0; S.spinV=0; S.flipV=0; S.grab=null; S.grabAmt=0; S.crouchHeld=false; S.crouch=Math.min(S.crouch,0.3); S.landImp=(S.landImp||0)+Math.max(0,-S.vel.y)*0.6;
      flash(RAIL_NAMES[o.p.kind|0],'Lean A/D to balance · Space to pop off',900,'var(--accent)'); return true;}}
  return false;}
function railStep(dt){const R=S.rail, r=R.o.rail; R.t+=dt; const P=_rq2; const segI=railAt(r,R.u,P,_rt);
  // gravity along the rail, slide friction (boxes are grippier than steel), a bit of air drag
  const slope=_rt.y, mu=(r.box?0.09:0.05)*FEEL.railFric;
  R.v+=(-g*slope-mu*g*Math.sign(R.v))*dt; R.v-=R.v*Math.abs(R.v)*dragK()*dt;
  if(Math.abs(R.v)<0.4){return railOff('Ran out of speed on the rail',true);}
  R.u+=R.v*dt;
  // balance: the slide keeps nudging you off; lean to stay over it (lean too hard and you fall the other way)
  S.railDrift+=(Math.random()-0.5)*dt*6-S.railDrift*0.6*dt; const kinkJolt=r.kink&&segI!==R.seg&&R.seg!==undefined?(Math.random()-0.5)*1.2:0; R.seg=segI;
  S.railBal+=((S.railDrift+kinkJolt/dt*0.05)*(1+Math.abs(R.v)/14)+(-input.lean*2.4))*dt*0.9; S.railBal*=1-dt*0.8;
  if(Math.abs(S.railBal)>FEEL.railBal){railOff('Lost your balance on the '+(r.box?'box':'rail'),true);return;}
  S.wobT=Math.max(S.wobT,0.15+Math.abs(S.railBal)*0.4);
  if(R.u<0||R.u>r.len){railOff();return;}
  railAt(r,R.u,P,_rt); S.pos.copy(P); S.vel.copy(_rt).multiplyScalar(R.v);
  const yaw=Math.atan2(_rt.x*R.dir,_rt.z*R.dir); S.psi=yaw+R.rel;
  // body frame: up is square to the rail, skis turned by the slide angle, rolled by your balance
  _rn.set(0,1,0).addScaledVector(_rt,-_rt.y).normalize(); const fw=_rx.set(Math.sin(S.psi),0,Math.cos(S.psi)); fw.addScaledVector(_rn,-fw.dot(_rn)).normalize();
  const xx=tmp.crossVectors(_rn,fw); _rb.makeBasis(xx,_rn,fw); S.qAir.setFromRotationMatrix(_rb); S.qAir.multiply(qa.setFromAxisAngle(Zv,S.railBal*0.35));
  // pop off the end or mid-rail: lean while popping to spin out
  if(input.crouch){S.crouch=Math.min(1,S.crouch+dt*3);S.crouchHeld=true;} else if(S.crouchHeld){S.crouchHeld=false; railOff(null,false,true);}
}
function railOff(why,fall,pop){const R=S.rail; if(!R)return; const r=R.o.rail; S.rail=null;
  const yaw=Math.atan2(_rt.x*R.dir,_rt.z*R.dir); S.psi=yaw; // slide out: skis swing back in line with your travel
  S.pos.y+=0.03; S.ground=true; S.wind=pop?S.lean*0.6:0;
  if(pop)S.vel.y+=3.2*FEEL.pop*(0.5+0.5*S.crouch);
  S.crouch=0; takeoff(pop?'pop':'lip'); S.ground=false;
  if(fall){S.vel.addScaledVector(tmp.set(Math.cos(yaw),0,-Math.sin(yaw)),Math.sign(S.railBal||1)*1.5); if(why)crash(why); return;}
  const deg=Math.round(Math.abs(R.rel)*180/Math.PI), kind=r.box?'Box ':'', name=deg===90?`${kind}Boardslide`:deg===180?`Switch ${kind}50-50`:`${kind}50-50`;
  const len=Math.abs(R.t);
  if(len>0.25)awardTrick(name+(r.kink?' through the kink':''),150+len*380+(deg===90?150:0)+(r.kink?200:0),false,`${len.toFixed(1)}s slide`);}
