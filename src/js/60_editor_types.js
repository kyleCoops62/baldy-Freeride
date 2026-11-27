// ---------- EDITOR (F4 or menu): place cliffs, kickers, hills, rocks and trees; click any one to change just that one; sculpt the snow ----------
// Every placed object is its own record {id,t,x,z,rot,p}; its height is added straight into H(), so the physics rides exactly what you built.
const ED_TYPES={
  kicker:{n:'Kicker',crisp:true,p:{lip:[2.6,0.5,10,0.1,'Lip height (m)'],ang:[28,10,45,1,'Takeoff angle (°)'],gap:[9,0,45,0.5,'Deck length (m)'],width:[8,3,30,0.5,'Width (m)'],landAng:[20,6,30,0.5,'Landing steepness (°)'],vIn:[0,0,30,0.5,'Run-in speed check (m/s, 0 = off)'],auto:[1,0,1,1,'Speed check fits itself to this jump (1 = on, 0 = use the number above)'],knuckle:[-1,-1,8,0.1,'Knuckle radius (m, -1 = auto 0.8 × lip)'],cut:[-1,-1,8,0.1,'Landing cut into the slope (m, -1 = auto: deep enough for the straight and the bottom)'],straight:[-1,-1,30,0.5,'Landing straight past the knuckle (m, -1 = auto 5.5 + 0.7 × lip)'],bottom:[-1,-1,30,0.5,'Landing bottom length (m, -1 = auto 4 + 1.3 × lip)'],cutRun:[-1,-1,30,1,'Landing runout climb (m of runout per m of cut, -1 = auto from the slope: the climb back stays ~3° downhill)'],wallAng:[58,25,80,1,'Side wall steepness (°)']}},
  cliff:{n:'Cliff',crisp:true,p:{h:[8,1,40,0.5,'Drop height (m)'],w:[22,4,140,1,'Width (m)'],face:[78,40,89,1,'Face steepness (°)'],top:[22,4,120,1,'Top length (m)'],rough:[0.5,0,1,0.05,'Rock roughness'],curve:[0,-1,1,0.05,'Lip curve']}},
  deck:{n:'Start deck',p:{len:[14,4,60,0.5,'Platform length (m)'],width:[16,4,60,0.5,'Platform width (m)'],raise:[0,-8,12,0.1,'Platform height over the ground at its back (m)'],tilt:[2.5,0,8,0.5,'Platform tilt toward the drop-in (°, so you roll off)'],drop:[22,8,40,0.5,'Drop-in steepness (°)'],bank:[4,1,15,0.5,'Side banks (m)']}},
  hill:{n:'Hill / pillow',p:{h:[3,-12,25,0.1,'Height (m, below 0 = hole)'],r:[10,2,90,0.5,'Radius (m)'],sharp:[1,0.3,3,0.05,'Shape (round to pointy)'],stretch:[1,0.3,4,0.05,'Stretch']}},
  rock:{n:'Rock',p:{size:[2,0.4,12,0.1,'Size (m)'],tall:[0.8,0.3,2.5,0.05,'Height ratio'],seed:[1,1,99,1,'Shape']}},
  tree:{n:'Tree',p:{size:[1,0.4,2.6,0.05,'Size'],kind:[0,0,2,1,'Kind (fir, pine, snowy)']}},
  pipe:{n:'Superpipe',p:{len:[150,40,240,1,'Length (m)'],wall:[6.7,2,8,0.1,'Wall height (m, 6.7 = 22 ft)'],trans:[6.2,2,9,0.1,'Transition radius (m)'],vert:[90,60,90,1,'Vert at the top of the wall (°, 90 = true vert)'],lip:[0.15,0,0.4,0.01,'Coping lip overhang (m)'],flat:[8,3,20,0.5,'Flat bottom width (m)'],deck:[4,1.5,10,0.5,'Deck width (m)'],pitch:[0,0,24,0.5,'Pitch (°, 0 = follow the slope)'],dig:[3,0,6,0.1,'Floor dug into the slope (m)'],entry:[22,10,40,1,'Drop-in ramp length (m)'],berm:[34,20,60,1,'Outer berm steepness (°)']}},
  relief:{n:'Lidar cliff',grab:true,hint:'Click a real cliff on the mountain to pick it up, then drag it',p:{r:[40,12,280,1,'Size of the piece you picked up (m)'],lift:[1,0.2,2,0.05,'Height (× the real cliff)'],keep:[0,0,1,1,'Leave the original in place (1 = copy, 0 = move)']}},
  rail:{n:'Rail / box',p:{kind:[0,0,6,1,'Model: 0 flat rail · 1 down rail · 2 kink · 3 rainbow · 4 flat box · 5 rainbow box · 6 wide down box'],lift:[0,-0.6,1.5,0.05,'Raise (m)'],follow:[1,0,1,1,'Follow the slope (1 on, 0 level)']}}
};
const ED={on:false,objs:[],nextId:1,sel:null,tool:'select',mode:'raise',brushR:12,brushS:0.6,sculpt:new Map(),grid:new Map(),meshes:new Map(),undo:[],redo:[],
  cam:{x:0,y:0,z:0,yaw:0,pitch:-0.35},keys:{},drag:null,dirty:0,patchT:0,wasRunning:false};
const EDK=(i,j)=>(i+4096)*8192+(j+4096);
function edLocal(o,x,z){const dx=x-o.x,dz=z-o.z,s=Math.sin(o.rot),c=Math.cos(o.rot);return [dx*s+dz*c,dx*c-dz*s];} // u along the object's facing, v across
// runout climb for a kicker on this slope (m of runout per m of cut): steep enough to keep the landing compact, gentle enough that the
// floor climbing back up to the slope still leaves ~3° of fall (v28: a flat 12 made big landings ~20 m longer than they need on 18° Baldy)
function kickAutoRun(o,K){const s=Math.sin(o.rot||0), c=Math.cos(o.rot||0), u=K.Lt+K.Lw+K.gap; let t=NaN;
  try{t=(Hb(o.x+s*u,o.z+c*u)-Hb(o.x+s*(u+30),o.z+c*(u+30)))/30;}catch(e){}
  K.nat=isFinite(t)?Math.atan(t)*57.3:12; return isFinite(t)?Math.max(5,Math.min(12,1/Math.max(1e-3,t-0.0524))):12;} // K.nat: the slope (deg) under the landing, for kickCut's auto straight
function edDims(o){const p=o.p;
  if(o.t==='kicker'){const K=o.K||(o.K={}); const t=Math.tan(p.ang*Math.PI/180); K.lip=p.lip;K.Lt=2*p.lip/t;K.deck=p.lip*0.9;K.Lw=1.2;K.gap=p.gap;K.land=K.deck/Math.tan(p.landAng*Math.PI/180);K.hw=p.width/2;kickCut(K,p.cut==null?-1:p.cut,p.wallAng||58,p.cutRun>0?p.cutRun:kickAutoRun(o,K),p.knuckle,p.straight,p.bottom);K.vs=0;
    o.box=[-1,K.end-5,-(K.hw+K.ww+0.2),K.hw+K.ww+0.2]; o.R=Math.hypot(K.end,K.hw+K.ww+0.4)+2;}
  else if(o.t==='cliff'){const f=p.h/Math.tan(p.face*Math.PI/180), ramp=p.h*3, e=Math.max(4,p.h*0.8); o.c={f,ramp,e}; o.box=[-p.top-ramp-2,Math.max(2,f*0.3)+2,-(p.w/2+e+1),p.w/2+e+1]; o.R=Math.hypot(p.top+ramp+3,p.w/2+e+2)+2;}
  else if(o.t==='deck'){o.Y0=undefined; o.box=[-p.bank,p.len+4,-(p.width/2+p.bank),p.width/2+p.bank]; o.R=Math.hypot(p.len+82,p.width/2+p.bank+16)+2;}
  else if(o.t==='hill'){o.R=p.r*Math.max(1,p.stretch)+2;}
  else if(o.t==='rock'){o.R=p.size*1.6+1;}
  else if(o.t==='rail'){o.R=14; railWorld(o);}
  else if(o.t==='relief'){o.R=o.p.r+2;}
  else if(o.t==='pipe')pipeDims(o);
  else o.R=3;}
function edObjH(o,x,z){const p=o.p; const [u,v]=edLocal(o,x,z);
  if(o.t==='kicker'){const K=o.K; const av=Math.abs(v); if(u<0||u>K.end||av>K.hw+K.ww)return 0; let h=kickerProfile(K,u); if(av>K.hw)h*=kickWall(K,av-K.hw); return h;}
  if(o.t==='cliff'){const {f,ramp,e}=o.c, uu=u+p.curve*(v*v)/Math.max(8,p.w)*0.5, av=Math.abs(v); if(uu<-p.top-ramp||uu>0||av>p.w/2+e)return 0;
    let h=uu<-p.top?p.h*sstep(-p.top-ramp,-p.top,uu):uu<-f?p.h:p.h*Math.pow((-uu)/Math.max(0.05,f),0.85);
    if(p.rough>0)h+=p.rough*p.h*0.06*(vnoise(u*0.45+o.id*3.1,v*0.45)*2-1)*Math.min(1,(-uu)/2+0.2);
    if(av>p.w/2)h*=1-sstep(0,1,(av-p.w/2)/e); return h;}
  if(o.t==='deck')return 0; /* decks replace the snow instead (deckApply) */
  if(o.t==='hill'){const d=Math.hypot(u/p.stretch,v)/p.r; if(d>=1)return 0; return p.h*Math.pow(1-d*d,1+p.sharp);}
  if(o.t==='rock'){const d=Math.hypot(u,v)/(p.size*1.05); if(d>=1)return 0; return p.size*p.tall*0.55*Math.pow(1-d*d,1.5);}
  return 0;}
// start decks (v50): a flat platform that replaces the snow under it (like the superpipe: H() calls deckApply last), level with the nearest
// lift-station pad (within 60 m) + p.raise, else with the ground at its back; tilted p.tilt toward a drop-in ramp at p.drop that runs out onto the slope
function deckLevel(o){ if(o.Y0!==undefined&&o.Y0n===PAD.list.length)return o.Y0; let y=null,bd=60; for(const P of PAD.list){const d=Math.hypot(P.x-o.x,P.z-o.z); if(d<bd){bd=d;y=P.h;}}
  if(y==null){try{y=Hb(o.x,o.z);}catch(e){y=0;}} o.Y0n=PAD.list.length; return o.Y0=y+o.p.raise;}
function deckApply(x,z,h){ for(const o of DECKS){const p=o.p, dx=x-o.x, dz=z-o.z; if(dx*dx+dz*dz>o.R*o.R)continue; const [u,v]=edLocal(o,x,z), av=Math.abs(v), hw=p.width/2, BM=p.bank+16;
    if(u<-BM||av>hw+BM||u>p.len+80)continue; const Y=deckLevel(o)-Math.tan(p.tilt*Math.PI/180)*Math.max(0,Math.min(u,p.len));
    const T=u<=p.len?Y:Y-Math.tan(p.drop*Math.PI/180)*(u-p.len); if(u>p.len&&T<=h)continue; // the drop-in ramp only fills, it ends where it meets the slope
    const bk=Math.min(BM,Math.max(p.bank,Math.abs(T-h)*2.5)); // side and back banks widen with the cut or fill (~22°), so a tall ramp never stands on a wall
    let w=1; if(u<0)w*=1-sstep(0,1,-u/bk); if(av>hw)w*=1-sstep(0,1,(av-hw)/bk); if(w<=0)continue;
    if(u>p.len)w*=sstep(0,1,Math.min(1,(T-h)/0.3)); h+=(T-h)*w;}
  return h;}
function edRegrid(){ED.grid.clear(); PIPE.list=ED.objs.filter(o=>o.t==='pipe'); DECKS.length=0; for(const o of ED.objs)if(o.t==='deck')DECKS.push(o); for(const o of ED.objs){edDims(o); if(o.t==='relief')continue; const r=o.R, i0=Math.floor((o.x-r)/32), i1=Math.floor((o.x+r)/32), j0=Math.floor((o.z-r)/32), j1=Math.floor((o.z+r)/32);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=EDK(i,j);(ED.grid.get(k)||ED.grid.set(k,[]).get(k)).push(o);}} pipeTerrainSync(); reliefSync();}
function edSculptAt(x,z){ if(!ED.sculpt.size)return 0; const gx=x/2, gz=z/2, i=Math.floor(gx), j=Math.floor(gz), fx=gx-i, fz=gz-j, S2=ED.sculpt;
  const a=S2.get(EDK(i,j))||0,b=S2.get(EDK(i+1,j))||0,c=S2.get(EDK(i,j+1))||0,d=S2.get(EDK(i+1,j+1))||0; return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz;}
function editH(x,z){ let h=edSculptAt(x,z); if(!ED.grid.size)return h; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(l)for(const o of l)h+=edObjH(o,x,z); return h;}
// under crisp objects the 1.5 m detail patch drops out of the way so the object's own 25 cm mesh shows
function edCover(x,z){ if(!ED.grid.size)return 0; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return 0; let c=0;
  for(const o of l){if(!ED_TYPES[o.t].crisp)continue; const [u,v]=edLocal(o,x,z), b=o.box; if(u>b[0]&&u<b[1]&&v>b[2]&&v<b[3]){const h=edObjH(o,x,z), m=Math.min(u-b[0],b[1]-u,v-b[2],b[3]-v); c+=Math.abs(h)>0.04?Math.max(0,h)+0.6:0.6*Math.min(1,m/1.5);}} return c;} // flat edge of the box: the patch eases down under the object's mesh instead of a 0.6 m step (read as a seam line)
const _kWall=new THREE.Color(0x9fb2c8);

// ---- meshes: one per object, rebuilt when that object changes ----
const edSelMat=new THREE.MeshBasicMaterial({color:0xeea93a,wireframe:true,transparent:true,opacity:0.5});
function edDisposeMesh(o){const m=ED.meshes.get(o.id); if(!m)return; scene.remove(m); m.traverse(c=>{if(c.geometry&&!c.geometry.userData.shared)c.geometry.dispose();}); ED.meshes.delete(o.id);
  if(o.tree){o.tree[0]=1e9;o.tree[2]=1e9;}}
function edBuildMesh(o){edDisposeMesh(o); const g=new THREE.Group(); g.userData.edId=o.id; const p=o.p;
  if(ED_TYPES[o.t].crisp){const b=o.box, du=o.t==='kicker'?0.22:0.35, nu=Math.ceil((b[1]-b[0])/du)+1, nv=Math.ceil((b[3]-b[2])/du)+1, n=nu*nv;
    const fn=normalAt(o.x,o.z,new THREE.Vector3(),30), fl=Math.atan2(fn.x,fn.z), fc=Math.cos(fl), fs=Math.sin(fl); const pos=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),sf=new Float32Array(n*3),cu=new Float32Array(n*2), nv3=new THREE.Vector3(), tc=new THREE.Color(), s=Math.sin(o.rot), c=Math.cos(o.rot);
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,u=b[0]+i*du,v=b[2]+j*du, x=o.x+u*s+v*c, z=o.z+u*c-v*s, oh=edObjH(o,x,z);
      pos[k*3]=x;pos[k*3+1]=H(x,z)+0.045*Math.min(1,Math.abs(oh)/0.04);pos[k*3+2]=z;uv[k*2]=x/5;uv[k*2+1]=z/5;
      normalAt(x,z,nv3,0.2); terrainColor(x,z,nv3,tc,0); if(o.t==='kicker'&&Math.abs(oh)>0.04){const wall=Math.min(1,Math.max(0,(0.85-nv3.y)*3)); tc.lerp(_kWall,0.55*wall).multiplyScalar(0.94);} col[k*3]=tc.r;col[k*3+1]=tc.g;col[k*3+2]=tc.b; // kickers read as solid shaped snow: walls a shade darker, the deck a touch grey
      const gr=GROOM(x,z), st=1-nv3.y; sf[k*3]=o.t==='kicker'?0.9:Math.max(0,(gr-0.6)/0.4); sf[k*3+1]=o.t==='cliff'?Math.min(1,Math.max(0,(st-0.3)*4)):o.t==='kicker'?0:Math.max(ROCKM(x,z),Math.min(1,Math.max(0,(st-0.32)*6))); sf[k*3+2]=o.t==='kicker'?0:(1-Math.min(1,gr*1.6))*(1-0.75*Math.min(1,POW(x,z)/0.45)); const rx=x-o.x, rz=z-o.z; cu[k*2]=(rx*fc-rz*fs)/0.9; cu[k*2+1]=(rx*fs+rz*fc)/6;}
    const idx=new Uint32Array((nu-1)*(nv-1)*6); let q=0; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,bb=a+1,cc=a+nu,d=cc+1;idx[q++]=a;idx[q++]=bb;idx[q++]=cc;idx[q++]=bb;idx[q++]=d;idx[q++]=cc;} // wound so normals face up (were facing down: crisp objects lit only by the blue sky fill)
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    geo.setAttribute('surf',new THREE.BufferAttribute(sf,3));geo.setAttribute('cuv',new THREE.BufferAttribute(cu,2));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,snowMat); m.receiveShadow=true; m.castShadow=true; m.userData.edId=o.id; g.add(m);}
  else if(o.t==='rock'){const A=rockAssets(), ph=rng(p.seed*7+3)()*9;
    const v=(p.seed|0)%A.geos.length, m=new THREE.Mesh(A.geos[v],A.mats?A.mats[v]:A.mat); m.scale.set(p.size,p.size*p.tall,p.size*0.9); m.rotation.y=o.rot+ph; m.position.set(o.x,groundY(o.x,o.z)-p.size*p.tall*0.22,o.z); m.castShadow=m.receiveShadow=true; m.userData.edId=o.id; g.add(m);}
  else if(o.t==='tree'){const s=p.size*(1+0.0*p.kind), y0=groundY(o.x,o.z);
    // same branch-card conifers as the forest (kind 0 fir, 1 lodgepole, 2 Douglas fir), so placed trees match the mountain
    if(!TREEGEO)makeTreeAssets(); const v=[0,6,3][p.kind|0]+((o.id|0)%3), m=new THREE.Mesh(TREEGEO[Math.min(8,v)],TREEMAT[0]);
    m.scale.setScalar(0.75*s); m.rotation.y=o.rot; m.position.set(o.x,y0-0.2,o.z); m.castShadow=m.receiveShadow=true; m.userData.edId=o.id; g.add(m);
    if(!o.tree){o.tree=[o.x,y0,o.z,0.75*s,null,0,0]; trees.push(o.tree); const key=Math.floor(o.x/TG)+','+Math.floor(o.z/TG);(treeGrid.get(key)||treeGrid.set(key,[]).get(key)).push(trees.length-1);}
    else{ // moved or resized: retire the old collision entry and add a fresh one where it stands now
      o.tree[0]=1e9;o.tree[2]=1e9; o.tree=[o.x,y0,o.z,0.75*s,null,0,0]; trees.push(o.tree); const key=Math.floor(o.x/TG)+','+Math.floor(o.z/TG);(treeGrid.get(key)||treeGrid.set(key,[]).get(key)).push(trees.length-1);}}
  else if(o.t==='pipe'){const m=pipeMesh(o); m.userData.edId=o.id; g.add(m);}
  else if(o.t==='rail'){railWorld(o); const M=RAILM[p.kind|0];
    if(M&&M.parts)for(const pt of M.parts){const m=new THREE.Mesh(pt.geo,pt.mat); m.matrixAutoUpdate=false; m.matrix.copy(o.rail.M); m.castShadow=m.receiveShadow=true; m.userData.edId=o.id; g.add(m);}
    else{const P=o.rail.pts; for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=a.distanceTo(b); const c=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,L,8),edRailMat); c.position.addVectors(a,b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(Y,_rv.subVectors(b,a).normalize()); c.userData.edId=o.id; g.add(c);}}}
  scene.add(g); ED.meshes.set(o.id,g); return g;}
