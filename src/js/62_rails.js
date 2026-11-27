// ---------- rails and boxes: Blender models + their slide line, ridden by railStep() ----------
const RAIL_FILES=['rail_flat_8m','rail_flatdown_10m','rail_kink_12m','rail_rainbow_9m','box_flat_8m','box_rainbow_10m','box_wide_flatdown_12m'];
const RAIL_NAMES=['Flat rail','Down rail','Kink rail','Rainbow rail','Flat box','Rainbow box','Wide down box'];
const RAILM=RAIL_FILES.map((f,i)=>({box:i>=4,prof:[[0,0.55],[8,0.55]],hw:i>=4?0.3:0.05,len:8}));
const edRailMat=new THREE.MeshStandardMaterial({color:0x9aa3ad,metalness:0.8,roughness:0.3}); const _rv=new THREE.Vector3();
async function loadRailModels(){await Promise.all(RAIL_FILES.map(async(f,i)=>{try{const parts=await gltfParts('park/'+f+'.json'); const R=RAILM[i];
    const sz=parts.nodes.slide?parts.nodes.slide.position.z:0; let hw=0, zmax=0; const bins=new Map();
    // the slide surface is the top of the mesh: highest vertex in each 20 cm slice along the feature
    // (sampled along every triangle edge, not just at vertices: a long box top is a few big quads, so most 20 cm slices hold no vertex and picked a leg instead)
    const put=(x,y,z)=>{zmax=Math.max(zmax,z); if(z<sz-0.01)return; const b=Math.round(z/0.2); if(!bins.has(b)||bins.get(b).y<y)bins.set(b,{y,x:Math.abs(x)});};
    for(const pt of parts){const a=pt.geo.attributes.position, ix=pt.geo.index, n=ix?ix.count:a.count, I=k=>ix?ix.getX(k):k;
      for(let t=0;t+2<n;t+=3)for(let e=0;e<3;e++){const i0=I(t+e), i1=I(t+(e+1)%3), x0=a.getX(i0),y0=a.getY(i0),z0=a.getZ(i0),x1=a.getX(i1),y1=a.getY(i1),z1=a.getZ(i1), m=Math.max(1,Math.ceil(Math.abs(z1-z0)/0.1));
        for(let j=0;j<=m;j++){const f=j/m; put(x0+(x1-x0)*f,y0+(y1-y0)*f,z0+(z1-z0)*f);}}}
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
const _rqC=new THREE.Quaternion(), _rt=new THREE.Vector3(),_rq2=new THREE.Vector3(),_rb=new THREE.Matrix4(),_rn=new THREE.Vector3(),_rx=new THREE.Vector3();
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
      const dir=Math.sign(va), yaw=Math.atan2(_rt.x*dir,_rt.z*dir); let rel=S.psi-yaw; rel=Math.atan2(Math.sin(rel),Math.cos(rel)); const rel0=rel; rel=Math.round(rel/(Math.PI/2))*(Math.PI/2);
      const onDeg=!S.ground?Math.round(Math.abs(S.spin||0)/(Math.PI/2))*90:0; /* spun onto it: a 270 on (39b) */
      S.rail={o,u:r.cum[i-1]+f*a.distanceTo(b),v:va,dir,rel,relS:rel0,t:0,q0:!S.ground&&Number.isFinite(S.qAir.w)?S.qAir.clone():groundQuat(new THREE.Quaternion()),fromAir:!S.ground,onDeg:onDeg>=180?onDeg:0,ups:[],balSum:0,gPrev:!!input.grab}; S.railBal=(Math.random()-0.5)*0.3; S.railDrift=(Math.random()-0.5)*1.5;
      S.ground=false; S.airT=0; S.yawRate=0; S.spin=0; S.flip=0; S.spinV=0; S.flipV=0; S.grab=null; S.grabAmt=0; S.crouchHeld=false; S.crouch=Math.min(S.crouch,0.3); S.landImp=(S.landImp||0)+Math.max(0,-S.vel.y)*0.6;
      flash(RAIL_NAMES[o.p.kind|0],'Lean A/D to balance · Grab to switch up · Space to pop off',900,'var(--accent)'); return true;}}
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
  // switch-up: tap Grab on the rail to hop the skis a quarter turn (50-50 to boardslide and back), toward the way you lean (39b)
  R.balSum+=Math.abs(S.railBal)/FEEL.railBal*dt; {const gp=input.grab&&!R.gPrev; R.gPrev=input.grab;
   if(gp&&R.t>0.15&&R.t-(R.upT||-9)>0.3){const st=railStance(Math.round(Math.abs(R.rel)*180/Math.PI),r.box,''); let nr=R.rel+(input.lean<0?-1:1)*Math.PI/2; nr=Math.atan2(Math.sin(nr),Math.cos(nr)); if(Math.abs(Math.abs(nr)-Math.PI)<0.01)nr=Math.PI;
     R.ups.push(st); R.rel=nr; R.upT=R.t; S.railBal+=(Math.random()-0.5)*0.3; S.wobT=Math.max(S.wobT,0.35);}}
  {let d=R.rel-R.relS; d=Math.atan2(Math.sin(d),Math.cos(d)); R.relS+=d*Math.min(1,dt*14);} // the hop turns the skis in about a tenth of a second
  railAt(r,R.u,P,_rt); S.pos.copy(P); S.vel.copy(_rt).multiplyScalar(R.v);
  const yaw=Math.atan2(_rt.x*R.dir,_rt.z*R.dir); S.psi=yaw+(R.relS??R.rel);
  // body frame: up is square to the rail, skis turned by the slide angle, rolled by your balance
  _rn.set(0,1,0).addScaledVector(_rt,-_rt.y).normalize(); const fw=_rx.set(Math.sin(S.psi),0,Math.cos(S.psi)); fw.addScaledVector(_rn,-fw.dot(_rn)).normalize();
  const xx=tmp.crossVectors(_rn,fw); _rb.makeBasis(xx,_rn,fw); S.qAir.setFromRotationMatrix(_rb); S.qAir.multiply(qa.setFromAxisAngle(Zv,S.railBal*0.35));
  // presses: hold W for a nose press, S for a tail press; the skis bend and the body tips over the pressed end (a little grippier, a lot more style)
  {const pr=Math.abs(input.fore)>RAILF.press?Math.sign(input.fore):0; if(pr){R.pressT=(R.pressT||0)+dt; R.pressSide=pr;} R.pr=(R.pr||0)+((pr?input.fore:0)-(R.pr||0))*Math.min(1,dt*8);
   const a=R.pr*FEEL.pressTilt; S.qAir.multiply(qa.setFromAxisAngle(Xv,a)); S.pos.y+=RAILF.half*Math.sin(Math.abs(a)); if(pr)R.v-=Math.sign(R.v)*RAILF.pressFric*g*dt;}
  // landing on the rail from the air: the body settles onto it over a moment (Settings, Air tricks, railCatch) instead of snapping square in one frame
  {const ct=typeof TRK!=='undefined'?TRK.railCatch:0.1; if(R.q0&&R.t<ct){const u=R.t/ct; _rqC.copy(S.qAir); S.qAir.slerpQuaternions(R.q0,_rqC,u*u*(3-2*u));} else R.q0=null;} // the pressed ski end rests on the rail, the other end lifts
  // on a down rail or box you stay over your feet (upright to gravity), not square to the steel: the body leans forward down the slope
  S.railLean=THREE.MathUtils.clamp(-_rt.y*Math.sign(R.v)*RAILF.downLean,0,0.8);
  // pop off the end or mid-rail: lean while popping to spin out
  // the rail keeps its own crouch flag: step() clears S.crouchHeld on release before railStep runs (off the snow that release is no pop), so
  // with S.crouchHeld letting go of Space never popped you off a rail (v37 fix)
  if(input.crouch){S.crouch=Math.min(1,S.crouch+dt*3);R.cr=true;} else if(R.cr){R.cr=false; railOff(null,false,true);}
}
function railOff(why,fall,pop){const R=S.rail; if(!R)return; const r=R.o.rail; S.rail=null; S.railLean=0;
  const yaw=Math.atan2(_rt.x*R.dir,_rt.z*R.dir), sw=Math.abs(R.relS??R.rel)>Math.PI/2?Math.PI:0; S.psi=yaw+sw; // slide out: skis come back in line with your travel (a switch slide stays switch)
  const qR=_rqC.copy(S.qAir); // the pose on the rail, eased out of in the air below
  S.pos.y+=0.03; S.ground=true; S.wind=pop?S.lean*0.6:0;
  if(pop)S.vel.y+=3.2*FEEL.pop*(0.5+0.5*S.crouch);
  if(!pop){S.fore*=0.15; S.foreV=0;} // sliding off the end of a press is not a flip: only a pop off the rail takes your fore/aft into a rotation
  S.crouch=0; takeoff(pop?'pop':'lip'); S.ground=false; S.railOut=!!pop; // a spin off the rail is named "... out" when it lands (39b)
  if(fall){S.vel.addScaledVector(tmp.set(Math.cos(yaw),0,-Math.sin(yaw)),Math.sign(S.railBal||1)*1.5); if(why)crash(why); return;}
  // the drawn body keeps facing the way it slid and swings back in line over a moment (53_air_tricks trickStep), so a boardslide doesn't snap straight
  if(Number.isFinite(qR.w)){const D=new THREE.Quaternion().copy(qR).multiply(qa.copy(S.qAir).invert()); if(D.w<0){D.x=-D.x;D.y=-D.y;D.z=-D.z;D.w=-D.w;} if(D.w<1-1e-6){S.railUnwQ=D; S.railUnwQ0=D.clone(); S.railUnwT=0; S.qAir.copy(qR);}}
  const deg=Math.round(Math.abs(R.rel)*180/Math.PI), kind=r.box?'Box ':'', len=Math.abs(R.t), pressed=(R.pressT||0)>Math.max(0.25,0.5*len)?((R.pressSide>0)===(deg!==180)?'Nose press':'Tail press'):'';
  const name=(R.onDeg?R.onDeg+' on ':'')+(R.ups.length?R.ups[0]+' to ':'')+railStance(deg,r.box,pressed);
  if(len>0.25){const nm=name+(r.kink?' through the kink':''), st=trickStyle({kind:'rail',name:nm,len,bal:R.balSum/Math.max(0.1,len),press:!!pressed});
    awardTrick(nm,(150+len*380+(deg===90?150:0)+(r.kink?200:0)+(pressed?FEEL.pressPts:0)+R.ups.length*180+R.onDeg*0.9)*st.mult,false,`${len.toFixed(1)}s slide${FEEL.styleK>0?' · style '+st.s.toFixed(1):''}`,
      {kind:'rail',len,deg,box:!!r.box,press:!!pressed,ups:R.ups.length,on:R.onDeg,style:st.s});}}
// press tuning: input needed, body tip (rad), extra slide friction (×g), bonus points
const RAILF={press:0.5,pressFric:0.02,half:0.85,downLean:2.5}; // press body tip and bonus are settings (FEEL.pressTilt, FEEL.pressPts)
