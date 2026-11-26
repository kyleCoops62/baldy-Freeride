// ---------- life on the hill (v38, audit item 10): ravens soaring over the ridges, little birds bursting out of the trees as you ski past,
// mule deer in the low timber that look up at you and bound off, and people walking the streets in town ----------
// Kyle: "make the game look crisp and fun to play". Everything here is instanced (11 draw calls in all), drawn only near you, and none of it
// touches your physics. Settings > Wildlife and town.
const WILD_DEF={ravens:10,flush:1,deer:4,walkers:40,sound:1};
const WILDF=sysStore('baldy.wild',WILD_DEF);
const WILD={birds:[],deer:[],walk:[],herds:[],mesh:null,t:0,flT:0,flushed:new Set(),town:null,segs:null,R:rng(9137),cawT:6};
const _wlm=new THREE.Matrix4(),_wlm2=new THREE.Matrix4(),_wlq=new THREE.Quaternion(),_wlq2=new THREE.Quaternion(),_wlp=new THREE.Vector3(),_wls=new THREE.Vector3(),
  _wle=new THREE.Euler(),_wlc=new THREE.Color(),_wln=new THREE.Vector3(),_wly=new THREE.Vector3(0,1,0);
const wildDay=()=>typeof SKYS==='undefined'?1:SKYS.day;
const wildGround=(x,z)=>typeof snowSurfY==='function'?snowSurfY(x,z):H(x,z);

// ---- shapes (all face +z, origin at the feet / the bird's centre) ----
function wildGeoFrom(parts){const g=mergeColored(parts); g.computeBoundingSphere(); return g;}
function birdBodyGeo(){const C=(r,l)=>new THREE.CapsuleGeometry(r,l,3,8);
  return wildGeoFrom([[C(0.075,0.26).rotateX(Math.PI/2),0xffffff],[new THREE.SphereGeometry(0.06,8,6).translate(0,0.03,0.22),0xffffff],
    [new THREE.ConeGeometry(0.022,0.09,6).rotateX(Math.PI/2).translate(0,0.025,0.3),0x333333],
    [new THREE.BoxGeometry(0.15,0.015,0.2).translate(0,0,-0.27),0xffffff]]);}
// one wing, root at the origin, out along +x (s=1) or -x (s=-1): a tapered, slightly swept flat panel with fingered tip feathers
function birdWingGeo(s){const P=[], q=(ax,az,bx,bz,cx,cz)=>P.push(ax*s,0,az,bx*s,0,bz,cx*s,0,cz);
  q(0,0.1,0.62,-0.02,0,-0.12); q(0.62,-0.02,0.5,-0.1,0,-0.12); q(0.62,-0.02,0.74,-0.06,0.5,-0.1);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals();
  g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(P.length).fill(1),3)); g.computeBoundingSphere(); return g;}
// mule deer in winter coat: grey-brown, a white rump patch and a black-tipped tail; the neck and head are their own mesh so it can graze
function deerBodyGeo(){const C=(r,l,rs=8)=>new THREE.CapsuleGeometry(r,l,3,rs), coat=0x7a6857, leg=0x5e4e40, parts=[];
  parts.push([C(0.23,0.72,12).rotateX(Math.PI/2).scale(1,1.05,1).translate(0,0.98,0),coat],[C(0.16,0.3).rotateX(Math.PI/2).translate(0,0.86,0.05),0xb8aa97],
    [new THREE.SphereGeometry(0.19,10,8).scale(1,1.05,0.6).translate(0,1.0,-0.5),0xece6d8],[new THREE.ConeGeometry(0.05,0.18,6).rotateX(-2.4).translate(0,1.04,-0.6),0xf2eee4],
    [new THREE.SphereGeometry(0.03,6,4).translate(0,0.96,-0.68),0x151515]);
  for(const [x,z] of [[-0.12,0.36],[0.12,0.36],[-0.12,-0.36],[0.12,-0.36]])
    parts.push([new THREE.CylinderGeometry(0.04,0.028,0.82,6).translate(x,0.45,z),leg],[new THREE.CylinderGeometry(0.03,0.03,0.06,6).translate(x,0.03,z),0x222222]);
  return wildGeoFrom(parts);}
const DEER_NECK=[0,1.12,0.4]; // the neck's pivot on the body
function deerHeadGeo(){const C=(r,l,rs=8)=>new THREE.CapsuleGeometry(r,l,3,rs), a=0.55, dy=Math.cos(a), dz=Math.sin(a), face=0x8b7764;
  const tip=[0,dy*0.4,dz*0.4]; const parts=[[C(0.1,0.3).rotateX(a).translate(0,dy*0.18,dz*0.18),0x7a6857],
    [C(0.085,0.17).rotateX(1.9).translate(tip[0],tip[1]+0.02,tip[2]+0.08),face],[new THREE.SphereGeometry(0.05,8,6).translate(tip[0],tip[1]-0.06,tip[2]+0.2),0x2c2420],
    [new THREE.SphereGeometry(0.06,8,6).scale(1,0.7,0.8).translate(0,tip[1]+0.08,tip[2]+0.04),0x4a3d33]];
  for(const s of [-1,1])parts.push([new THREE.SphereGeometry(0.1,8,6).scale(0.75,1.3,0.22).rotateZ(-s*0.9).translate(s*0.13,tip[1]+0.13,tip[2]-0.02),0x8b7764]); // big mule-deer ears
  return wildGeoFrom(parts);}
// a person walking in town: jacket (coloured per person), head and hat, and two legs that swing from the hip
function walkTopGeo(){const C=(r,l)=>new THREE.CapsuleGeometry(r,l,3,10);
  return wildGeoFrom([[C(0.17,0.38).scale(1.1,1,0.8).translate(0,1.2,0),0xffffff],[C(0.055,0.42).rotateZ(0.12).rotateX(-0.1).translate(-0.23,1.13,0.02),0xffffff],
    [C(0.055,0.42).rotateZ(-0.12).rotateX(-0.1).translate(0.23,1.13,0.02),0xffffff],[C(0.13,0.08).translate(0,0.95,0),0xffffff]]);}
function walkHeadGeo(){return wildGeoFrom([[new THREE.SphereGeometry(0.105,10,8).translate(0,1.62,0.01),0xd6a585],[new THREE.SphereGeometry(0.112,10,6,0,Math.PI*2,0,Math.PI*0.55).translate(0,1.65,0),0x2b2b30],
  [new THREE.CylinderGeometry(0.06,0.07,0.1,8).translate(0,1.47,0),0x3a3a40],[new THREE.SphereGeometry(0.05,6,5).translate(-0.25,0.88,0.05),0x1d1d1d],[new THREE.SphereGeometry(0.05,6,5).translate(0.25,0.88,0.05),0x1d1d1d]]);}
const WALK_HIP=0.92;
function walkLegGeo(){return wildGeoFrom([[new THREE.CapsuleGeometry(0.068,0.68,3,8).translate(0,-0.42,0),0x2d3440],[new THREE.BoxGeometry(0.12,0.13,0.27).translate(0,-0.86,0.04),0x3b2c22]]);}

function wildMeshes(){ if(WILD.mesh)return WILD.mesh; const M={}, mk=(k,geo,n,o={})=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:o.r??0.85,side:o.ds?THREE.DoubleSide:THREE.FrontSide}),Math.max(1,n));
    m.frustumCulled=false; m.castShadow=!!o.sh; m.receiveShadow=!!o.sh; m.count=0; if(o.col){m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,n)*3).fill(1),3);} scene.add(m); M[k]=m;};
  const nb=Math.max(1,WILD_DEF.ravens*3)+36, nd=8*6, nw=Math.max(1,WILD_DEF.walkers*2);
  mk('bird',birdBodyGeo(),nb,{col:1,r:0.6}); mk('wingL',birdWingGeo(-1),nb,{col:1,r:0.6,ds:1}); mk('wingR',birdWingGeo(1),nb,{col:1,r:0.6,ds:1});
  mk('deer',deerBodyGeo(),nd,{sh:1}); mk('deerHead',deerHeadGeo(),nd,{sh:1});
  mk('walkTop',walkTopGeo(),nw,{col:1,sh:1}); mk('walkHead',walkHeadGeo(),nw,{sh:1}); mk('legL',walkLegGeo(),nw,{sh:1}); mk('legR',walkLegGeo(),nw,{sh:1});
  return WILD.mesh=M;}

// ---- birds: ravens circling on the ridge winds, and small birds flushed from the trees ----
function wildRavenNest(B,cx,cz){const R=WILD.R; let bx=cx, bz=cz, bh=-1e9;
  for(let k=0;k<14;k++){const a=R()*6.283, d=300+R()*1100, x=cx+Math.cos(a)*d, z=cz+Math.sin(a)*d, h=H(x,z); if(Number.isFinite(h)&&h>bh){bh=h; bx=x; bz=z;}}
  return {x:bx,z:bz,h:bh+55+R()*70,r:45+R()*45,dir:R()<0.5?-1:1};}
function wildRavens(cx,cz){const R=WILD.R, want=Math.round(WILDF.ravens); let have=WILD.birds.filter(b=>b.kind==='raven');
  while(have.length>want){const b=have.pop(); WILD.birds.splice(WILD.birds.indexOf(b),1);}
  while(have.length<want){const nest=have.length%2&&have.length?have[have.length-1].nest:wildRavenNest(null,cx,cz);
    const b={kind:'raven',nest,a:R()*6.283,v:9+R()*3,flap:0,fT:R()*4,ph:R()*6,sc:1,col:0x17181c,p:new THREE.Vector3(),yaw:0,bank:0,pitch:0,wing:0,up:R()*6}; WILD.birds.push(b); have.push(b);}
  for(const b of have)if(Math.hypot(b.nest.x-cx,b.nest.z-cz)>2000)b.nest=wildRavenNest(null,cx,cz);}
function wildRavenStep(b,dt){const N=b.nest; b.a+=N.dir*b.v/N.r*dt; b.up+=dt*0.3;
  const x=N.x+Math.cos(b.a)*N.r, z=N.z+Math.sin(b.a)*N.r; let y=N.h+4*Math.sin(b.up+b.a); y=Math.max(y,H(x,z)+25);
  if(b.p.lengthSq()===0)b.p.set(x,y,z); const vy=(y-b.p.y)/Math.max(dt,1e-3); b.p.set(x,b.p.y+(y-b.p.y)*Math.min(1,dt*3),z);
  b.yaw=Math.atan2(-Math.sin(b.a)*N.dir,Math.cos(b.a)*N.dir); b.bank=N.dir*Math.atan(b.v*b.v/(N.r*9.81)); b.pitch=THREE.MathUtils.clamp(-vy/b.v,-0.3,0.3);
  b.fT-=dt; if(b.fT<0){b.flap=b.flap?0:1; b.fT=b.flap?0.8+WILD.R()*1.2:3+WILD.R()*6;} // ravens mostly soar, with a few deep wingbeats now and then
  b.ph+=dt*6.283*3.4*b.flap; const tw=b.flap?0.15+0.55*Math.sin(b.ph):0.12; b.wing+=(tw-b.wing)*Math.min(1,dt*(b.flap?30:4));}
// small birds: 3 to 6 burst out of a tree as you pass it, fly off away from you with quick wingbeats, climb, and are gone
function wildFlush(t,ti,px,pz){const R=WILD.R, n=3+Math.floor(R()*4), ax=t[0]-px, az=t[2]-pz, l=Math.hypot(ax,az)||1, gy=H(t[0],t[2]), top=gy+3+Math.min(6,(t[3]||1)*5);
  for(let k=0;k<n;k++){const sp=0.6*(R()-0.5), c=Math.cos(sp), s=Math.sin(sp), dx=(ax*c-az*s)/l, dz=(ax*s+az*c)/l, v=6+R()*3;
    WILD.birds.push({kind:'song',p:new THREE.Vector3(t[0]+(R()-0.5)*2,top-R()*2,t[2]+(R()-0.5)*2),vel:new THREE.Vector3(dx*v,2+R()*2.5,dz*v),life:0,max:3+R()*2,
      ph:R()*6,sc:0.42+R()*0.12,col:[0x6e5c49,0x55504a,0x7b6b55,0x3d3a38][Math.floor(R()*4)],yaw:0,bank:0,pitch:0,wing:0,wob:R()*6});}
  if(WILDF.sound>0)wildFlutter(Math.min(1,14/Math.max(4,l)));}
function wildSongStep(b,dt){b.life+=dt; const v=b.vel; v.y+=(0.8-v.y)*dt*0.9; b.wob+=dt*7; b.p.addScaledVector(v,dt); b.p.y+=Math.sin(b.wob)*0.4*dt;
  const g=H(b.p.x,b.p.z)+1.2; if(b.p.y<g){b.p.y=g; v.y=Math.max(v.y,1.5);}
  b.yaw=Math.atan2(v.x,v.z); b.pitch=-Math.atan2(v.y,Math.hypot(v.x,v.z))*0.6; b.bank=0.25*Math.sin(b.wob*0.5);
  b.ph+=dt*6.283*13; b.wing=0.1+0.7*Math.sin(b.ph); return b.life<b.max;}
function wildFlushCheck(dt){ WILD.flT-=dt; if(WILD.flT>0)return; WILD.flT=0.2;
  if(!(WILDF.flush>0)||wildDay()<0.4||!S.ground||S.crashed||typeof trees==='undefined'||!trees.length)return;
  if((typeof LR!=='undefined'&&LR.on)||(typeof CAR!=='undefined'&&CAR.in))return; const sp=Math.hypot(S.vel.x,S.vel.z); if(sp<4)return;
  if(WILD.birds.length>WILD.mesh.bird.instanceMatrix.count-6)return;
  const px=S.pos.x, pz=S.pos.z, gx=Math.floor((px+S.vel.x*0.6)/TG), gz=Math.floor((pz+S.vel.z*0.6)/TG);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=treeGrid.get((gx+a)+','+(gz+b)); if(!l)continue;
    for(const i of l){if(WILD.flushed.has(i))continue; const t=trees[i], d=Math.hypot(t[0]-px,t[2]-pz); if(d<5||d>16)continue; WILD.flushed.add(i);
      const h=((i*2654435761)>>>0)/4294967296; if(h<0.12*WILDF.flush){wildFlush(t,i,px,pz); if(WILD.flushed.size>4000)WILD.flushed.clear(); return;}}}}
// ---- mule deer: small herds in the low timber, off the runs ----
function wildRunDist(x,z){let best=1e9; if(typeof NPC==='undefined')return best; for(const P of NPC.paths)for(let i=0;i<P.pts.length;i+=2){const p=P.pts[i], d=(p[0]-x)**2+(p[1]-z)**2; if(d<best)best=d;} return Math.sqrt(best);}
function wildHerdSpot(cx,cz){const R=WILD.R; let best=null;
  for(let k=0;k<40;k++){const a=R()*6.283, d=250+R()*600, x=cx+Math.cos(a)*d, z=cz+Math.sin(a)*d, h=H(x,z); if(!Number.isFinite(h))continue;
    normalAt(x,z,_wln); if(_wln.y<Math.cos(26*Math.PI/180))continue; if(wildRunDist(x,z)<40)continue; if(typeof distToLifts==='function'&&distToLifts(x,z)<35)continue;
    if(typeof nearTree==='function'&&nearTree(x,z))continue; if(typeof rdAt==='function'&&rdAt(x,z)>0)continue; if(!best||h<best.h)best={x,z,h};} // mule deer winter low: the lowest open spot that fits
  return best;}
function wildHerd(H0){const R=WILD.R, n=2+Math.floor(R()*4); H0.deer=[]; for(let k=0;k<n;k++){const a=R()*6.283, r=2+R()*7;
    const d={x:H0.x+Math.cos(a)*r,z:H0.z+Math.sin(a)*r,yaw:R()*6.283,st:'graze',neck:1.2,nT:R()*3,walk:0,hop:0,hu:0,v:0,t:0,sc:0.92+R()*0.16,herd:H0,y:0}; d.y=wildGround(d.x,d.z); H0.deer.push(d);}}
function wildHerds(cx,cz){const want=Math.round(WILDF.deer);
  while(WILD.herds.length>want)WILD.herds.pop();
  for(let i=0;i<want;i++){let h=WILD.herds[i]; if(h&&Math.hypot(h.x-cx,h.z-cz)<1600)continue; const sp=wildHerdSpot(cx,cz); if(!sp)continue; h={x:sp.x,z:sp.z}; wildHerd(h); WILD.herds[i]=h;}
  WILD.deer=WILD.herds.flatMap(h=>h.deer);}
function wildDeerStep(d,dt){const px=S.pos.x, pz=S.pos.z, dx=d.x-px, dz=d.z-pz, dist=Math.hypot(dx,dz), sp=Math.hypot(S.vel.x,S.vel.z), R=WILD.R; d.t+=dt;
  const toYou=Math.atan2(-dx,-dz), turn=(to,rate)=>{d.yaw+=THREE.MathUtils.clamp(Math.atan2(Math.sin(to-d.yaw),Math.cos(to-d.yaw)),-rate*dt,rate*dt);};
  if(d.st==='graze'){ if(dist<75||(dist<120&&sp>12)){d.st='alert'; d.t=0;}
    d.nT-=dt; if(d.nT<0){d.walk=d.walk?0:1; d.nT=d.walk?1+R()*2:3+R()*6; if(d.walk)d.wyaw=d.yaw+(R()-0.5)*1.6;} if(d.walk)turn(d.wyaw,0.8); d.v=d.walk?0.45:0; d.nk=1.2;}
  else if(d.st==='alert'){ turn(toYou,1.6); d.v=0; d.nk=-0.15; // head up, ears at you
    if(dist<40||(d.t>1.5&&dist<60&&sp>6)){for(const o of d.herd.deer)if(o.st!=='flee'){o.st='flee'; o.t=0; o.fyaw=Math.atan2(o.x-px,o.z-pz)+(R()-0.5)*0.5;}}
    else if(dist>120&&d.t>4){d.st='graze'; d.t=0;}}
  else { const away=Math.atan2(dx,dz); d.fyaw+=Math.atan2(Math.sin(away-d.fyaw),Math.cos(away-d.fyaw))*Math.min(1,dt*0.8); turn(d.fyaw,3); d.nk=-0.05;
    d.v+=(8.5-d.v)*Math.min(1,dt*3); if((dist>170&&d.t>3)||d.t>14){d.st='graze'; d.t=0; d.walk=0; d.nT=2;}}
  if(d.st!=='flee')d.v*=Math.max(0,1-dt*4);
  if(d.v>0.01){const nx=d.x+Math.sin(d.yaw)*d.v*dt, nz=d.z+Math.cos(d.yaw)*d.v*dt, ah=1.8;
    const blocked=typeof nearTree==='function'&&nearTree(d.x+Math.sin(d.yaw)*ah,d.z+Math.cos(d.yaw)*ah); normalAt(nx,nz,_wln);
    if(blocked||_wln.y<Math.cos(38*Math.PI/180)){d.yaw+=1.8*dt*(d.st==='flee'?2:1); if(d.fyaw!=null)d.fyaw+=1.8*dt;} else {d.x=nx; d.z=nz;}}
  // fleeing mule deer stot: all four feet leave the snow together, ~0.6 s a bound
  if(d.st==='flee'&&d.v>3){d.hu+=dt/0.6; if(d.hu>=1)d.hu-=1; d.hop=0.7*Math.sin(Math.PI*d.hu);} else {d.hop*=Math.max(0,1-dt*8); d.hu=0;}
  d.neck+=(d.nk-d.neck)*Math.min(1,dt*3); d.y=wildGround(d.x,d.z)-0.12+d.hop;} // hooves a little into the snow
// ---- people walking in town, on the road shoulders near the centre ----
function wildTownSegs(){ const nS=typeof RD!=='undefined'?RD.segs.length:0; if(WILD.segs&&WILD.segsN===nS)return WILD.segs; WILD.segs={}; WILD.segsN=nS; WILD.town=null; WILD.walk.length=0; // rebuilt roads: new segment numbers
  if(!nS||typeof TOWNS==='undefined')return WILD.segs;
  const core=Object.assign({village:260},typeof TCORE!=='undefined'?TCORE:{});
  for(const [k,r] of Object.entries(core)){const T=TOWNS[k]; if(!T)continue; const c=T.c||(T.c=lonlat(T.ll[0],T.ll[1])), L=[];
    RD.segs.forEach((g,i)=>{if(g.hw>=2&&g.hw<=9&&Math.hypot((g.ax+g.bx)/2-c[0],(g.az+g.bz)/2-c[1])<r)L.push(i);}); if(L.length)WILD.segs[k]={c,r,L};}
  return WILD.segs;}
function wildWalkers(cx,cz){const T=wildTownSegs(); let near=null, nd=900; for(const [k,v] of Object.entries(T)){const d=Math.hypot(v.c[0]-cx,v.c[1]-cz)-v.r; if(d<nd){nd=d; near=k;}}
  const want=near?Math.round(WILDF.walkers*(wildDay()>0.3?1:0.35)):0;
  if(near!==WILD.town){WILD.town=near; WILD.walk.length=0;}
  const R=WILD.R, V=T[near]; while(WILD.walk.length>want)WILD.walk.pop();
  while(WILD.walk.length<want){const si=V.L[Math.floor(R()*V.L.length)]; WILD.walk.push({si,t:R(),dir:R()<0.5?-1:1,side:R()<0.5?-1:1,v:1.1+R()*0.45,ph:R()*6,stop:0,
    col:[0xb03a2e,0x2a4d7a,0x2f6b45,0x6b4a8a,0xd08a2a,0x1f1f1f,0x8a8f96,0x5a3a2a][Math.floor(R()*8)],x:0,z:0,y:0,yaw:0});}}
function wildWalkStep(w,dt){const G=RD.segs; let g=G[w.si]; if(!g)return false; const R=WILD.R;
  if(w.stop>0){w.stop-=dt;} else {const L=Math.hypot(g.bx-g.ax,g.bz-g.az)||1; w.t+=w.dir*w.v*dt/L; w.ph+=w.v*dt*6.283/1.45;
    if(w.t>1||w.t<0){const ni=w.si+w.dir, n=G[ni], end=w.dir>0?[g.bx,g.bz]:[g.ax,g.az], st=n&&(w.dir>0?[n.ax,n.az]:[n.bx,n.bz]);
      if(n&&Math.hypot(st[0]-end[0],st[1]-end[1])<0.5){w.si=ni; w.t=w.dir>0?w.t-1:w.t+1; g=n;} else {w.dir=-w.dir; w.t=Math.min(1,Math.max(0,w.t));}}
    if(R()<dt/25)w.stop=2+R()*6;} // now and then they stop, as if at a shop window
  const dx=g.bx-g.ax, dz=g.bz-g.az, L=Math.hypot(dx,dz)||1, ux=dx/L, uz=dz/L, off=Math.max(0.8,g.hw-0.8)*w.side;
  w.x=g.ax+dx*w.t-uz*off; w.z=g.az+dz*w.t+ux*off; w.yaw=Math.atan2(ux*w.dir,uz*w.dir); w.y=wildGround(w.x,w.z); return true;}

// ---- draw: write the instance matrices ----
function wildDraw(){const M=WILD.mesh, cam=camera.position, day=wildDay(); let nb=0;
  for(const b of WILD.birds){ if(b.kind==='raven'&&day<0.25)continue; if(b.p.distanceToSquared(cam)>3000*3000)continue;
    _wle.set(b.pitch,b.yaw,b.bank,'YXZ'); _wlq.setFromEuler(_wle); _wls.setScalar(b.kind==='raven'?1.3:b.sc*(b.kind==='song'&&b.life>b.max-0.4?Math.max(0.01,(b.max-b.life)/0.4):1));
    _wlm.compose(b.p,_wlq,_wls); M.bird.setMatrixAt(nb,_wlm); _wlc.setHex(b.col); M.bird.setColorAt(nb,_wlc);
    for(const [k,s] of [['wingL',-1],['wingR',1]]){_wlq2.setFromAxisAngle(Zv,s*b.wing); _wlm2.compose(_wlp.set(s*0.05,0.02,0.04),_wlq2,_wls.set(1,1,1)); M[k].setMatrixAt(nb,_wlm2.premultiply(_wlm)); M[k].setColorAt(nb,_wlc);}
    nb++;}
  for(const k of ['bird','wingL','wingR']){M[k].count=nb; M[k].instanceMatrix.needsUpdate=true; if(M[k].instanceColor)M[k].instanceColor.needsUpdate=true;}
  let nd=0; for(const d of WILD.deer){ if(Math.hypot(d.x-cam.x,d.z-cam.z)>1600)continue; normalAt(d.x,d.z,_wln); _wln.lerp(_wly,0.6).normalize();
    _wlq.setFromUnitVectors(_wly,_wln).multiply(_wlq2.setFromAxisAngle(_wly,d.yaw)); if(d.hop>0.02)_wlq.multiply(_wlq2.setFromAxisAngle(Xv,-0.25*Math.cos(Math.PI*d.hu)));
    _wlm.compose(_wlp.set(d.x,d.y,d.z),_wlq,_wls.setScalar(d.sc)); M.deer.setMatrixAt(nd,_wlm);
    _wlq2.setFromAxisAngle(Xv,d.neck); _wlm2.compose(_wlp.set(DEER_NECK[0],DEER_NECK[1],DEER_NECK[2]),_wlq2,_wls.set(1,1,1)); M.deerHead.setMatrixAt(nd,_wlm2.premultiply(_wlm)); nd++;}
  M.deer.count=M.deerHead.count=nd; M.deer.instanceMatrix.needsUpdate=M.deerHead.instanceMatrix.needsUpdate=true;
  let nw=0; for(const w of WILD.walk){ if(Math.hypot(w.x-cam.x,w.z-cam.z)>700)continue; const bob=w.stop>0?0:0.035*Math.abs(Math.sin(w.ph));
    _wlq.setFromAxisAngle(_wly,w.yaw); _wlm.compose(_wlp.set(w.x,w.y+bob,w.z),_wlq,_wls.set(1,1,1)); M.walkTop.setMatrixAt(nw,_wlm); M.walkHead.setMatrixAt(nw,_wlm); _wlc.setHex(w.col); M.walkTop.setColorAt(nw,_wlc);
    const sw=w.stop>0?0:0.42*Math.sin(w.ph); for(const [k,s] of [['legL',-1],['legR',1]]){_wlq2.setFromAxisAngle(Xv,s*sw); _wlm2.compose(_wlp.set(s*0.09,WALK_HIP,0),_wlq2,_wls.set(1,1,1)); M[k].setMatrixAt(nw,_wlm2.premultiply(_wlm));}
    nw++;}
  for(const k of ['walkTop','walkHead','legL','legR']){M[k].count=nw; M[k].instanceMatrix.needsUpdate=true; if(M[k].instanceColor)M[k].instanceColor.needsUpdate=true;}}

// ---- sounds: a raven's croak now and then when one is close, and the whirr of wings when birds flush ----
function wildCaw(g){ if(typeof AC==='undefined'||!AC||!AC.world||typeof sfxOk!=='function'||!sfxOk(2))return; const t=AC.currentTime;
  for(let k=0;k<2;k++){const t0=t+k*0.34, o=AC.createOscillator(), f=AC.createBiquadFilter(), e=AC.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(470,t0); o.frequency.exponentialRampToValueAtTime(330,t0+0.22);
    f.type='bandpass'; f.frequency.value=1200; f.Q.value=2.5; e.gain.setValueAtTime(0.0001,t0); e.gain.exponentialRampToValueAtTime(g,t0+0.02); e.gain.exponentialRampToValueAtTime(0.0001,t0+0.25);
    o.connect(f); f.connect(e); e.connect(AC.world); o.start(t0); sfxEnd(o,t0+0.27);}}
function wildFlutter(k){ if(typeof AC==='undefined'||!AC||!AC.world||typeof sfxBurst!=='function')return; const g=0.05*k*(typeof SFX!=='undefined'?SFX.birds:1);
  for(let i=0;i<8;i++)setTimeout(()=>sfxBurst(g*(1-i/10),'bandpass',800+Math.random()*600,1.4,0.002,0.03,false,AC.world),i*26);}
function wildSound(dt){ if(!(WILDF.sound>0)||wildDay()<0.4)return; WILD.cawT-=dt; if(WILD.cawT>0)return; WILD.cawT=7+WILD.R()*12;
  let near=1e9; for(const b of WILD.birds)if(b.kind==='raven')near=Math.min(near,b.p.distanceTo(camera.position)); if(near<180)wildCaw(0.05*Math.min(1,60/near)*(typeof SFX!=='undefined'?SFX.birds:1));}

function wildUpdate(dt,playing){ if(!WILD.mesh)return; const pv=playing||!running?dt:0, cx=camera.position.x, cz=camera.position.z; WILD.t+=pv;
  WILD.reT=(WILD.reT||0)-dt; if(WILD.reT<=0){WILD.reT=1.5; wildRavens(cx,cz); wildHerds(cx,cz); wildWalkers(cx,cz);}
  if(pv>0){ for(let i=WILD.birds.length-1;i>=0;i--){const b=WILD.birds[i]; if(b.kind==='raven')wildRavenStep(b,pv); else if(!wildSongStep(b,pv))WILD.birds.splice(i,1);}
    for(const d of WILD.deer)wildDeerStep(d,pv); for(let i=WILD.walk.length-1;i>=0;i--)if(!wildWalkStep(WILD.walk[i],pv))WILD.walk.splice(i,1);
    if(playing){wildFlushCheck(pv); wildSound(pv);}}
  wildDraw();}
system('wildlife',{step:11,name:'Wildlife and townspeople',status:'live: ravens, flushing birds, mule deer, people walking in town',live:true,
  init(){wildMeshes(); WILD.reT=0; BUS.on('drop',()=>{WILD.reT=0; WILD.herds.length=0; WILD.flushed.clear(); WILD.birds=WILD.birds.filter(b=>b.kind==='raven'); for(const b of WILD.birds)b.nest=null;});},
  update(dt,playing){ for(const b of WILD.birds)if(b.kind==='raven'&&!b.nest)b.nest=wildRavenNest(null,camera.position.x,camera.position.z); wildUpdate(dt,playing);},
  settings:[['ravens','Ravens over the ridges',0,30,1],['flush','Birds flushing from trees (0 off)',0,3,0.1],['deer','Deer herds near you',0,8,1],['walkers','People walking in town',0,80,1],['sound','Bird and raven sounds (0 off)',0,1,1]]
    .map(([k,lab,mn,mx,st])=>({g:'Wildlife and town',lab,mn,mx,st,get:()=>WILDF[k],set:v=>{WILDF[k]=v; WILDF.save();},def:WILD_DEF[k]}))});
