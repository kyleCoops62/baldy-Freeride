// ---------- ICE RINK (valley life, v76): the outdoor rink behind the Sun Valley Lodge. Walk on with your skis off (B) and you skate ----------
// Placed in the open ground between the lodge and the Sun Valley Indoor Ice Rink (OSM footprints): approximate, there's no
// outdoor-rink footprint in the map data. Rounded-corner sheet, boards with a wood cap and two gates on the lodge side.
// rinkAt() feeds rdAt() (25_towns), so H(), the terrain mesh and the world terrain all grade the ground under it flat.
const RINK={ok:false,cx:3900,cz:-2709,ang:0,a:30,b:13,r:8,gate:[-19.2,19.2],gw:1.7,board:1.07,h:0,ice:0,fade:9,mesh:null};
const SKATE_DEF={push:3,top:6,sprint:8.5,glide:0.05,drag:0.012,grip:6,carry:0.8,turn:2.2,brake:6,bounce:0.35,stride:1,lean:1};
const SKATE_F=sysStore('baldy.skate',SKATE_DEF);
const SKATE={on:false,t:0,amp:0,roll:0,stop:0,blades:null,pushing:false};
function rinkLocal(x,z){const dx=x-RINK.cx,dz=z-RINK.cz,c=Math.cos(RINK.ang),s=Math.sin(RINK.ang); return [dx*c-dz*s,dx*s+dz*c];}
// signed distance to the inside face of the boards (negative = on the ice)
function rinkSdf(x,z){const [u,v]=rinkLocal(x,z), r=RINK.r, qx=Math.abs(u)-(RINK.a-r), qz=Math.abs(v)-(RINK.b-r);
  return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-r;}
function rinkGate(x,z){const [u,v]=rinkLocal(x,z); return v<-RINK.b+2&&RINK.gate.some(g=>Math.abs(u-g)<RINK.gw/2-0.25);}
function rinkAt(x,z){ if(!RINK.ok)return 0; const d=rinkSdf(x,z); if(d>RINK.fade+1.5)return 0; if(d<=1.5)return 1; const u=1-(d-1.5)/RINK.fade; return u*u*(3-2*u);}
function rinkIn(x,z){return RINK.ok&&rinkSdf(x,z)<-0.05;}
function rinkInit(){ if(RINK.ok||TESTMAP)return; let s=0,n=0,lo=1e9; for(let u=-RINK.a;u<=RINK.a;u+=3)for(let v=-RINK.b;v<=RINK.b;v+=3){const c=Math.cos(RINK.ang),sn=Math.sin(RINK.ang), x=RINK.cx+u*c+v*sn, z=RINK.cz-u*sn+v*c, h=Hb(x,z)+RES(x,z); s+=h; n++; lo=Math.min(lo,h);}
  RINK.h=s/n; RINK.ice=RINK.h+0.12; RINK.ok=true; rinkMesh();
  {const c=Math.cos(RINK.ang),sn=Math.sin(RINK.ang), u=RINK.gate[0], v=-RINK.b-2.5; starts.rink=[RINK.cx+u*c+v*sn, RINK.cz-u*sn+v*c];}} /* start just outside the west gate, facing the ice */
// ice texture: skate scratches run round the sheet (everyone skates the same loop), a few hockey-stop scuffs, cleaner centre
function rinkTex(){ const W2=1024,H2=448, cv=document.createElement('canvas'); cv.width=W2; cv.height=H2; const g=cv.getContext('2d');
  g.fillStyle='#d8dde0'; g.fillRect(0,0,W2,H2); let sd=7; const rnd=()=>{sd=(sd*16807)%2147483647; return sd/2147483647;};
  for(let i=0;i<2600;i++){const k=0.35+rnd()*0.62, rx=W2/2*k, ry=H2/2*k, a0=rnd()*6.283, al=0.2+rnd()*0.9; g.strokeStyle=`rgba(255,255,255,${0.04+rnd()*0.1})`; g.lineWidth=0.6+rnd()*1.4;
    g.beginPath(); g.ellipse(W2/2+(rnd()-0.5)*20,H2/2+(rnd()-0.5)*12,rx,ry,0,a0,a0+al); g.stroke();}
  for(let i=0;i<70;i++){const x=rnd()*W2,y=rnd()*H2,a=rnd()*6.283,l=12+rnd()*30; g.strokeStyle=`rgba(255,255,255,${0.15+rnd()*0.2})`; g.lineWidth=3+rnd()*5; g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); g.stroke();}
  const gr=g.createRadialGradient(W2/2,H2/2,10,W2/2,H2/2,W2/2); gr.addColorStop(0,'rgba(170,190,205,0.25)'); gr.addColorStop(1,'rgba(170,190,205,0)'); g.fillStyle=gr; g.fillRect(0,0,W2,H2);
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t;}
// perimeter of the inside face, counter-clockwise, as local [u,v,nu,nv] (normal points onto the ice)
function rinkLoop(step){ const P=[], r=RINK.r, A=RINK.a-r, B=RINK.b-r, cs=[[A,B,0],[-A,B,Math.PI/2],[-A,-B,Math.PI],[A,-B,Math.PI*1.5]];
  for(const [ox,oz,a0] of cs){const n=Math.max(6,Math.ceil(r*Math.PI/2/step)); for(let i=0;i<=n;i++){const a=a0+i/n*Math.PI/2, c=Math.cos(a), s=Math.sin(a); P.push([ox+c*r,oz+s*r,-c,-s]);}
    const nx=cs[(cs.indexOf(cs.find(q=>q[2]===a0))+1)%4], ex=nx[0]-ox, ez=nx[1]-oz, L=Math.hypot(ex,ez), m=Math.floor(L/step); /* straight to the next corner */
    for(let i=1;i<m;i++){const t=i/m, lu=ox+ex*t, lv=oz+ez*t, a=a0+Math.PI/2, c=Math.cos(a), s=Math.sin(a); P.push([lu+c*r,lv+s*r,-c,-s]);}}
  return P;}
function rinkMesh(){ if(RINK.mesh)return; const G=new THREE.Group(); G.position.set(RINK.cx,0,RINK.cz); G.rotation.y=RINK.ang; G.name='iceRink';
  // ice sheet
  const sh=new THREE.Shape(), r=RINK.r, A=RINK.a, B=RINK.b; sh.moveTo(-A+r,-B); sh.lineTo(A-r,-B); sh.quadraticCurveTo(A,-B,A,-B+r); sh.lineTo(A,B-r); sh.quadraticCurveTo(A,B,A-r,B); sh.lineTo(-A+r,B); sh.quadraticCurveTo(-A,B,-A,B-r); sh.lineTo(-A,-B+r); sh.quadraticCurveTo(-A,-B,-A+r,-B);
  const ig=new THREE.ShapeGeometry(sh,12); ig.rotateX(-Math.PI/2); const uv=ig.attributes.uv, pp=ig.attributes.position; for(let i=0;i<uv.count;i++)uv.setXY(i,(pp.getX(i)+A)/(2*A),(pp.getZ(i)+B)/(2*B));
  const tex=rinkTex(), im=new THREE.MeshPhysicalMaterial({color:0xb4c3cc,map:tex,roughness:0.16,metalness:0,clearcoat:1,clearcoatRoughness:0.02,envMapIntensity:1.6,specularIntensity:1,ior:1.31});
  const ice=new THREE.Mesh(ig,im); ice.position.y=RINK.ice; ice.receiveShadow=true; G.add(ice);
  // boards: white HDPE face, kick plate, wood cap; gaps at the gates
  const L=rinkLoop(0.5), pos=[], nor=[], col=[], bw=0.09, hb=RINK.board, y0=RINK.h, kick=0.22;
  const gateAt=(u,v)=>v<-RINK.b+0.5&&RINK.gate.some(g=>Math.abs(u-g)<RINK.gw/2);
  const quad=(a,b,c,d,n,cl)=>{for(const p of [a,b,c,a,c,d]){pos.push(...p); nor.push(...n); col.push(...cl);}};
  const W=[0.93,0.94,0.93], K=[0.08,0.16,0.32], Wd=[0.42,0.27,0.15];
  for(let i=0;i<L.length;i++){const p=L[i], q=L[(i+1)%L.length]; if(gateAt((p[0]+q[0])/2,(p[1]+q[1])/2))continue;
    const pi=[p[0],p[1]], qi=[q[0],q[1]], po=[p[0]-p[2]*bw,p[1]-p[3]*bw], qo=[q[0]-q[2]*bw,q[1]-q[3]*bw], n=[(p[2]+q[2])/2,0,(p[3]+q[3])/2], no=[-n[0],0,-n[2]];
    const V=(e,y)=>[e[0],y,e[1]];
    quad(V(pi,y0+kick),V(qi,y0+kick),V(qi,y0+hb),V(pi,y0+hb),n,W); quad(V(pi,y0),V(qi,y0),V(qi,y0+kick),V(pi,y0+kick),n,K); // inside face + kick plate
    quad(V(qo,y0),V(po,y0),V(po,y0+hb),V(qo,y0+hb),no,W);  // outside face
    const ci=[p[0]+p[2]*0.03,p[1]+p[3]*0.03], cq=[q[0]+q[2]*0.03,q[1]+q[3]*0.03], co=[po[0]-p[2]*0.03,po[1]-p[3]*0.03], cr=[qo[0]-q[2]*0.03,qo[1]-q[3]*0.03];
    quad(V(ci,y0+hb+0.05),V(cq,y0+hb+0.05),V(cr,y0+hb+0.05),V(co,y0+hb+0.05),[0,1,0],Wd); quad(V(ci,y0+hb),V(cq,y0+hb),V(cq,y0+hb+0.05),V(ci,y0+hb+0.05),n,Wd); quad(V(cr,y0+hb),V(co,y0+hb),V(co,y0+hb+0.05),V(cr,y0+hb+0.05),no,Wd);}
  // gate posts
  for(const g of RINK.gate)for(const e of [-1,1]){const u=g+e*RINK.gw/2, v=-RINK.b, V=(du,dv,y)=>[u+du,y,v+dv];
    quad(V(0,0,y0),V(0,-bw,y0),V(0,-bw,y0+hb+0.05),V(0,0,y0+hb+0.05),[-e,0,0],Wd);}
  const bg=new THREE.BufferGeometry(); bg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); bg.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); bg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const bm=new THREE.Mesh(bg,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.45,side:THREE.DoubleSide})); bm.castShadow=true; bm.receiveShadow=true; G.add(bm);
  // light poles at the corners, warm lamps (the rink is a night-skating spot)
  const pm=new THREE.MeshStandardMaterial({color:0x2a2c2e,roughness:0.6,metalness:0.6}), lm=new THREE.MeshStandardMaterial({color:0xfff1d0,emissive:0xffd9a0,emissiveIntensity:2});
  for(const [su,sv] of [[1,1],[-1,1],[1,-1],[-1,-1]]){const x=su*(RINK.a+1.6), z=sv*(RINK.b+1.6), p=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,7,10),pm); p.position.set(x,y0+3.5,z); p.castShadow=true; G.add(p);
    const l=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.18,0.35),lm); l.position.set(x-su*0.25,y0+7,z-sv*0.15); l.rotation.y=Math.atan2(-x,-z); G.add(l);}
  scene.add(G); RINK.mesh=G;}
// skate blades clipped under the boots while you're on the ice
function skateBlades(on){ if(!SKATE.blades&&on){SKATE.blades=[]; const m=new THREE.MeshStandardMaterial({color:0xc9ced3,metalness:1,roughness:0.25});
    for(const L of rider.legs){const b=new THREE.Group(), bl=new THREE.Mesh(new THREE.BoxGeometry(0.006,0.035,0.33),m); bl.position.y=-0.03; const hl=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.05,0.26),new THREE.MeshStandardMaterial({color:0x1d1f22,roughness:0.5})); hl.position.y=0.005; b.add(bl,hl); bl.castShadow=true; scene.add(b); SKATE.blades.push({g:b,L});}}
  if(SKATE.blades)for(const B of SKATE.blades)B.g.visible=on; for(const a of rider.arms||[])if(a.pole)a.pole.visible=!on;} /* poles stay stowed on the ice */
const _skq=new THREE.Quaternion(), _skv=new THREE.Vector3(), _skq2=new THREE.Quaternion();
// stride pose: each foot pushes out to the side and back, lifts, and comes back under you; you skate low with your weight forward
function skatePose(sp,dt){return skateLegs(rider,SKATE,sp,SKATE.pushing,RINK.ice-S.pos.y,dt);}
// the stride on any rider R (you, or the rink's other skaters, 56c): st keeps the stride phase t and size amp; y0 = ice height in R's frame
function skateLegs(R,st,sp,push,y0,dt){ const w=R.walk||(R.walk={ph:0,amp:0});
  const om=(2.2+Math.min(sp,8)*0.35)*SKATE_F.stride; st.amp+=((push?0.32:Math.min(0.06,sp*0.02))-st.amp)*Math.min(1,dt*5);
  if(push)st.t+=om*dt; else st.t+=(Math.round(st.t/Math.PI)*Math.PI-st.t)*Math.min(1,dt*3);
  w.ph=st.t*0.5; w.amp=st.amp*0.6; const A=st.amp;
  for(const L of R.legs){const ph=st.t+(L.sx<0?Math.PI:0), s=Math.sin(ph), stroke=Math.max(0,s); /* push while s>0, recover while s<0 */
    const x=L.sx>0?stroke*A*0.9:-stroke*A*0.9, z=-stroke*A*0.55+Math.max(0,-s)*A*0.25, y=y0+Math.max(0,-s)*0.07*A/0.32;
    const yaw=(L.sx>0?-1:1)*(0.12+stroke*0.5)*A/0.32, roll=(L.sx>0?1:-1)*stroke*0.35*A/0.32;
    _skq.setFromAxisAngle(Y,yaw); _skq2.setFromAxisAngle(Zv,roll); _skq.multiply(_skq2); _skv.copy(L.pv).applyQuaternion(_skq);
    L.foot.quaternion.copy(_skq); L.foot.position.set(x,y,z).add(L.pv).sub(_skv); L.ankle.copy(L.ank0).sub(L.pv).applyQuaternion(_skq).add(L.pv); L.ankle.x+=x; L.ankle.y+=y; L.ankle.z+=z;}
  return 0.17+0.06*A;}
function skateEnter(on){ if(SKATE.on===on)return; SKATE.on=on; skateBlades(on); if(on)flash('On the ice','W stride · A/D turn · S stop · Shift sprint',2000); }
// on-foot step when you're on the rink: glide, blades grip sideways, push strides, hockey stop, bounce off the boards
function skateStep(dt,fw,tr,sprint){ const F=SKATE_F, f0=Math.sin(S.psi), f1=Math.cos(S.psi); let vx=S.vel.x, vz=S.vel.z;
  let vf=vx*f0+vz*f1, vl=vx*f1-vz*f0; const sp=Math.hypot(vx,vz);
  S.psi-=tr*F.turn*(0.55+0.45*Math.min(1,sp/3))*dt;
  SKATE.pushing=fw>0; if(fw>0){const top=sprint?F.sprint:F.top, surge=0.55+0.9*Math.max(0,Math.sin(SKATE.t)); vf+=F.push*surge*Math.max(0,1-vf/top)*dt*fw*(sprint?1.25:1);}
  else if(fw<0){const d=Math.min(Math.abs(vf),F.brake*dt); vf-=Math.sign(vf)*d; if(Math.abs(vf)<0.2&&sp<0.4)vf=Math.max(-1.2,vf-1.2*dt);} // S: hockey stop, then a slow backwards glide
  SKATE.stop=fw<0&&sp>1.5?Math.min(1,SKATE.stop+dt*6):Math.max(0,SKATE.stop-dt*4);
  const e=Math.exp(-F.grip*dt*(1-0.7*SKATE.stop)), vl2=vl*vl; vl*=e; if(Math.abs(vf)>0.1)vf=Math.sign(vf)*Math.sqrt(vf*vf+(vl2-vl*vl)*F.carry*(1-SKATE.stop)); // blades turn your momentum with you
  const k=Math.exp(-(F.glide+F.drag*sp)*dt); vf*=k; vl*=k;
  vx=vf*f0+vl*f1; vz=vf*f1-vl*f0; let nx=S.pos.x+vx*dt, nz=S.pos.z+vz*dt;
  const d=rinkSdf(nx,nz); if(d>-0.35&&!rinkGate(nx,nz)){const e2=0.05, gx=(rinkSdf(nx+e2,nz)-rinkSdf(nx-e2,nz))/(2*e2), gz=(rinkSdf(nx,nz+e2)-rinkSdf(nx,nz-e2))/(2*e2), gl=Math.hypot(gx,gz)||1, ux=gx/gl, uz=gz/gl, vn=vx*ux+vz*uz;
    if(vn>0){vx-=(1+F.bounce)*vn*ux; vz-=(1+F.bounce)*vn*uz; if(vn>2.5)flash('Boards!','',600);} nx=S.pos.x; nz=S.pos.z;} // off the boards
  S.pos.set(nx,RINK.ice,nz); S.vel.set(vx,0,vz); S.ground=true; S.sink=0;
  const latA=sp*tr*F.turn*0.55; SKATE.roll+=((Math.max(-0.5,Math.min(0.5,latA*0.09))*F.lean+(SKATE.stop?-0.25*Math.sign(vl||1):0))-SKATE.roll)*Math.min(1,dt*6);
  S.fore=0.6+0.3*Math.min(1,sp/5); S.lean=0; S.crouch=skatePose(sp,dt);
  if(SKATE.blades)for(const B of SKATE.blades){B.L.foot.updateWorldMatrix(true,false); B.g.position.setFromMatrixPosition(B.L.foot.matrixWorld); B.g.quaternion.setFromRotationMatrix(B.L.foot.matrixWorld); B.g.position.y=Math.max(B.g.position.y-0.02,RINK.ice+0.03);}}
