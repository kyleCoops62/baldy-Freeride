// ---------- EDITOR (F4 or menu): place cliffs, kickers, hills, rocks and trees; click any one to change just that one; sculpt the snow ----------
// Every placed object is its own record {id,t,x,z,rot,p}; its height is added straight into H(), so the physics rides exactly what you built.
const ED_TYPES={
  kicker:{n:'Kicker',crisp:true,p:{lip:[2.6,0.5,10,0.1,'Lip height (m)'],ang:[28,10,45,1,'Takeoff angle (°)'],gap:[9,0,45,0.5,'Deck length (m)'],width:[8,3,30,0.5,'Width (m)'],landAng:[13,6,30,0.5,'Landing steepness (°)']}},
  cliff:{n:'Cliff',crisp:true,p:{h:[8,1,40,0.5,'Drop height (m)'],w:[22,4,140,1,'Width (m)'],face:[78,40,89,1,'Face steepness (°)'],top:[22,4,120,1,'Top length (m)'],rough:[0.5,0,1,0.05,'Rock roughness'],curve:[0,-1,1,0.05,'Lip curve']}},
  hill:{n:'Hill / pillow',p:{h:[3,-12,25,0.1,'Height (m, below 0 = hole)'],r:[10,2,90,0.5,'Radius (m)'],sharp:[1,0.3,3,0.05,'Shape (round to pointy)'],stretch:[1,0.3,4,0.05,'Stretch']}},
  rock:{n:'Rock',p:{size:[2,0.4,12,0.1,'Size (m)'],tall:[0.8,0.3,2.5,0.05,'Height ratio'],seed:[1,1,99,1,'Shape']}},
  tree:{n:'Tree',p:{size:[1,0.4,2.6,0.05,'Size'],kind:[0,0,2,1,'Kind (fir, pine, snowy)']}}
};
const ED={on:false,objs:[],nextId:1,sel:null,tool:'select',mode:'raise',brushR:12,brushS:0.6,sculpt:new Map(),grid:new Map(),meshes:new Map(),undo:[],redo:[],
  cam:{x:0,y:0,z:0,yaw:0,pitch:-0.35},keys:{},drag:null,dirty:0,patchT:0,wasRunning:false};
const EDK=(i,j)=>(i+4096)*8192+(j+4096);
function edLocal(o,x,z){const dx=x-o.x,dz=z-o.z,s=Math.sin(o.rot),c=Math.cos(o.rot);return [dx*s+dz*c,dx*c-dz*s];} // u along the object's facing, v across
function edDims(o){const p=o.p;
  if(o.t==='kicker'){const K=o.K||(o.K={}); const t=Math.tan(p.ang*Math.PI/180); K.lip=p.lip;K.Lt=2*p.lip/t;K.deck=p.lip*0.9;K.Lw=1.2;K.gap=p.gap;K.land=K.deck/Math.tan(p.landAng*Math.PI/180);K.hw=p.width/2;K.end=K.Lt+K.Lw+K.gap+K.land+8;
    o.box=[-1,K.end-5,-(K.hw+1.8),K.hw+1.8]; o.R=Math.hypot(K.end,K.hw+2)+2;}
  else if(o.t==='cliff'){const f=p.h/Math.tan(p.face*Math.PI/180), ramp=p.h*3, e=Math.max(4,p.h*0.8); o.c={f,ramp,e}; o.box=[-p.top-ramp-2,Math.max(2,f*0.3)+2,-(p.w/2+e+1),p.w/2+e+1]; o.R=Math.hypot(p.top+ramp+3,p.w/2+e+2)+2;}
  else if(o.t==='hill'){o.R=p.r*Math.max(1,p.stretch)+2;}
  else if(o.t==='rock'){o.R=p.size*1.6+1;}
  else o.R=3;}
function edObjH(o,x,z){const p=o.p; const [u,v]=edLocal(o,x,z);
  if(o.t==='kicker'){const K=o.K; const av=Math.abs(v); if(u<0||u>K.end||av>K.hw+1.6)return 0; let h=kickerProfile(K,u); if(av>K.hw)h*=1-sstep(0,1,(av-K.hw)/1.6); return h;}
  if(o.t==='cliff'){const {f,ramp,e}=o.c, uu=u+p.curve*(v*v)/Math.max(8,p.w)*0.5, av=Math.abs(v); if(uu<-p.top-ramp||uu>0||av>p.w/2+e)return 0;
    let h=uu<-p.top?p.h*sstep(-p.top-ramp,-p.top,uu):uu<-f?p.h:p.h*Math.pow((-uu)/Math.max(0.05,f),0.85);
    if(p.rough>0)h+=p.rough*p.h*0.06*(vnoise(u*0.45+o.id*3.1,v*0.45)*2-1)*Math.min(1,(-uu)/2+0.2);
    if(av>p.w/2)h*=1-sstep(0,1,(av-p.w/2)/e); return h;}
  if(o.t==='hill'){const d=Math.hypot(u/p.stretch,v)/p.r; if(d>=1)return 0; return p.h*Math.pow(1-d*d,1+p.sharp);}
  if(o.t==='rock'){const d=Math.hypot(u,v)/(p.size*1.05); if(d>=1)return 0; return p.size*p.tall*0.55*Math.pow(1-d*d,1.5);}
  return 0;}
function edRegrid(){ED.grid.clear(); for(const o of ED.objs){edDims(o); const r=o.R, i0=Math.floor((o.x-r)/32), i1=Math.floor((o.x+r)/32), j0=Math.floor((o.z-r)/32), j1=Math.floor((o.z+r)/32);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=EDK(i,j);(ED.grid.get(k)||ED.grid.set(k,[]).get(k)).push(o);}}}
function edSculptAt(x,z){ if(!ED.sculpt.size)return 0; const gx=x/2, gz=z/2, i=Math.floor(gx), j=Math.floor(gz), fx=gx-i, fz=gz-j, S2=ED.sculpt;
  const a=S2.get(EDK(i,j))||0,b=S2.get(EDK(i+1,j))||0,c=S2.get(EDK(i,j+1))||0,d=S2.get(EDK(i+1,j+1))||0; return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz;}
function editH(x,z){ let h=edSculptAt(x,z); if(!ED.grid.size)return h; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(l)for(const o of l)h+=edObjH(o,x,z); return h;}
// under crisp objects the 1.5 m detail patch drops out of the way so the object's own 25 cm mesh shows
function edCover(x,z){ if(!ED.grid.size)return 0; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return 0; let c=0;
  for(const o of l){if(!ED_TYPES[o.t].crisp)continue; const [u,v]=edLocal(o,x,z), b=o.box; if(u>b[0]&&u<b[1]&&v>b[2]&&v<b[3])c+=Math.max(0,edObjH(o,x,z))+0.25;} return c;}

// ---- meshes: one per object, rebuilt when that object changes ----
const edRockMat=new THREE.MeshStandardMaterial({color:0x6a645e,roughness:0.95,envMapIntensity:0.5});
const edTreeMats=[new THREE.MeshStandardMaterial({color:0x1f3d2b,roughness:0.9}),new THREE.MeshStandardMaterial({color:0x2b4a2a,roughness:0.9}),new THREE.MeshStandardMaterial({color:0xe9eef4,roughness:0.8})];
const edTrunk=new THREE.MeshStandardMaterial({color:0x4a3a2c,roughness:0.9});
const edSelMat=new THREE.MeshBasicMaterial({color:0xeea93a,wireframe:true,transparent:true,opacity:0.55,depthTest:false});
function edDisposeMesh(o){const m=ED.meshes.get(o.id); if(!m)return; scene.remove(m); m.traverse(c=>{if(c.geometry&&!c.geometry.userData.shared)c.geometry.dispose();}); ED.meshes.delete(o.id);
  if(o.tree){o.tree[0]=1e9;o.tree[2]=1e9;}}
function edBuildMesh(o){edDisposeMesh(o); const g=new THREE.Group(); g.userData.edId=o.id; const p=o.p;
  if(ED_TYPES[o.t].crisp){const b=o.box, du=o.t==='kicker'?0.22:0.35, nu=Math.ceil((b[1]-b[0])/du)+1, nv=Math.ceil((b[3]-b[2])/du)+1, n=nu*nv;
    const pos=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),sf=new Float32Array(n*3),cu=new Float32Array(n*2), nv3=new THREE.Vector3(), tc=new THREE.Color(), s=Math.sin(o.rot), c=Math.cos(o.rot);
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,u=b[0]+i*du,v=b[2]+j*du, x=o.x+u*s+v*c, z=o.z+u*c-v*s, oh=edObjH(o,x,z);
      pos[k*3]=x;pos[k*3+1]=H(x,z)+(Math.abs(oh)>0.04?0.045:-0.04);pos[k*3+2]=z;uv[k*2]=x/5;uv[k*2+1]=z/5;
      normalAt(x,z,nv3,0.2); terrainColor(x,z,nv3,tc,0); col[k*3]=tc.r;col[k*3+1]=tc.g;col[k*3+2]=tc.b;
      const st=1-nv3.y; sf[k*3]=o.t==='kicker'?0.9:0; sf[k*3+1]=o.t==='cliff'?Math.min(1,Math.max(0,(st-0.3)*4)):0; sf[k*3+2]=o.t==='cliff'?0.6:0; cu[k*2]=x;cu[k*2+1]=z;}
    const idx=new Uint32Array((nu-1)*(nv-1)*6); let q=0; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,bb=a+1,cc=a+nu,d=cc+1;idx[q++]=a;idx[q++]=cc;idx[q++]=bb;idx[q++]=bb;idx[q++]=cc;idx[q++]=d;}
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    geo.setAttribute('surf',new THREE.BufferAttribute(sf,3));geo.setAttribute('cuv',new THREE.BufferAttribute(cu,2));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,snowMat); m.receiveShadow=true; m.castShadow=true; m.userData.edId=o.id; g.add(m);}
  else if(o.t==='rock'){const R=rng(p.seed*7+3), geo=new THREE.IcosahedronGeometry(1,2), pa=geo.attributes.position, ph=R()*9;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),k=0.72+0.55*vnoise(x*1.7+ph,z*1.7+y*2.3+ph);pa.setXYZ(i,x*k,y*k,z*k);} geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,edRockMat); m.scale.set(p.size,p.size*p.tall,p.size*0.9); m.rotation.y=o.rot+ph; m.position.set(o.x,H(o.x,o.z)-p.size*p.tall*0.25,o.z); m.castShadow=m.receiveShadow=true; m.userData.edId=o.id; g.add(m);}
  else if(o.t==='tree'){const s=p.size*(1+0.0*p.kind), y0=H(o.x,o.z), mat=edTreeMats[p.kind|0];
    const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.2*s,0.32*s,3*s,7),edTrunk); tr.position.set(o.x,y0+1.5*s,o.z); tr.userData.edId=o.id; g.add(tr);
    for(let i=0;i<4;i++){const r=(2.6-i*0.55)*s*(p.kind==1?0.75:1), h=(3.2-i*0.4)*s; const cn=new THREE.Mesh(new THREE.ConeGeometry(r,h,9),mat); cn.position.set(o.x,y0+(2.4+i*1.9)*s+h/2-0.6*s,o.z); cn.castShadow=true; cn.userData.edId=o.id; g.add(cn);}
    if(!o.tree){o.tree=[o.x,y0,o.z,0.75*s,null,0,0]; trees.push(o.tree); const key=Math.floor(o.x/TG)+','+Math.floor(o.z/TG);(treeGrid.get(key)||treeGrid.set(key,[]).get(key)).push(trees.length-1);}
    else{ // moved or resized: retire the old collision entry and add a fresh one where it stands now
      o.tree[0]=1e9;o.tree[2]=1e9; o.tree=[o.x,y0,o.z,0.75*s,null,0,0]; trees.push(o.tree); const key=Math.floor(o.x/TG)+','+Math.floor(o.z/TG);(treeGrid.get(key)||treeGrid.set(key,[]).get(key)).push(trees.length-1);}}
  scene.add(g); ED.meshes.set(o.id,g); return g;}
// an object's height change reaches its neighbours' meshes too, so rebuild everything it overlaps
function edRefresh(o){edRegrid(); const hit=new Set([o]); for(const q of ED.objs)if(q!==o&&Math.hypot(q.x-o.x,q.z-o.z)<q.R+o.R)hit.add(q); for(const q of hit)if(ED.objs.includes(q))edBuildMesh(q); edPatchSoon(); edSave(); edSelBox();}
function edRebuildAll(){edRegrid(); for(const o of ED.objs)edBuildMesh(o); edPatchSoon(); edSelBox();}
function edPatchSoon(){ED.patchT=0.12;}

// ---- save, undo, export ----
function edState(){return JSON.stringify({v:1,objs:ED.objs.map(o=>({id:o.id,t:o.t,x:+o.x.toFixed(2),z:+o.z.toFixed(2),rot:+o.rot.toFixed(4),p:o.p})),sculpt:[...ED.sculpt].filter(e=>Math.abs(e[1])>0.005).map(([k,v])=>[k,+v.toFixed(3)])});}
function edApply(str){let d; try{d=JSON.parse(str);}catch(e){return false;} if(!d||!Array.isArray(d.objs))return false;
  for(const o of ED.objs)edDisposeMesh(o); ED.objs=d.objs.filter(o=>ED_TYPES[o.t]).map(o=>({id:o.id,t:o.t,x:+o.x,z:+o.z,rot:+o.rot||0,p:Object.assign(edDefaults(o.t),o.p||{})}));
  ED.nextId=Math.max(1,...ED.objs.map(o=>o.id+1)); ED.sculpt=new Map(d.sculpt||[]); ED.sel=null; edRebuildAll(); edPanel(); return true;}
function edDefaults(t){const r={}; for(const [k,a] of Object.entries(ED_TYPES[t].p))r[k]=a[0]; return r;}
let edSaveT=0; function edSave(){clearTimeout(edSaveT); edSaveT=setTimeout(()=>{try{localStorage.setItem('baldy.edits',edState());}catch(e){}},400);}
function edPush(){ED.undo.push(edState()); if(ED.undo.length>80)ED.undo.shift(); ED.redo.length=0;}
function edUndo(){if(!ED.undo.length)return; ED.redo.push(edState()); edApply(ED.undo.pop()); edSave();}
function edRedo(){if(!ED.redo.length)return; ED.undo.push(edState()); edApply(ED.redo.pop()); edSave();}
async function edExport(){const name='baldy-edits-'+new Date().toISOString().slice(0,10)+'.json', data=JSON.stringify(JSON.parse(edState()),null,1);
  let dl=null; try{dl=window.claude&&await window.claude.use('downloads');}catch(e){}
  if(dl){try{await dl.save({filename:name,data}); edToast('Exported. Upload the file in the chat to bake it in.');}catch(e){edToast(e&&e.code==='declined'?'Export cancelled':'Export failed: '+(e&&e.code||''));} return;}
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:'application/json'})); a.download=name; a.click(); edToast('Exported');}

// ---- enter / exit ----
function edEnter(){ if(!hgt)return; ED.on=true; ED.wasRunning=running; menu.hidden=true; paused=true; document.body.classList.add('editing'); document.getElementById('edui').hidden=false;
  const p=running?S.pos:camera.position; const fx=running?Math.sin(S.psi):0, fz=running?Math.cos(S.psi):1;
  ED.cam.x=p.x-fx*30; ED.cam.z=p.z-fz*30; ED.cam.y=Math.max(p.y,H(ED.cam.x,ED.cam.z))+22; ED.cam.yaw=Math.atan2(fx,fz); ED.cam.pitch=-0.42;
  camera.fov=TER.fov; camera.near=0.1; camera.layers.enable(3); camera.updateProjectionMatrix(); if(fishPass)fishPass.enabled=false; head.visible=goggles.visible=true;
  edPanel(); edToast('Editor: WASD fly · Q/E down/up · right-drag look · click to place or select');}
function edExit(play){ED.on=false; document.body.classList.remove('editing'); document.getElementById('edui').hidden=true; edSelBox(true); if(edBrushM)edBrushM.visible=false;
  if(play){const t=edPick(innerWidth/2,innerHeight/2)||{x:ED.cam.x,z:ED.cam.z}; placeAt(t.x,t.z); S.psi=ED.cam.yaw; S.vert=0; camInit=false; running=true; setPaused(false);}
  else if(ED.wasRunning){setPaused(false);} else {setPaused(true);}
  updatePatch(running?S.pos.x:camera.position.x,running?S.pos.z:camera.position.z,true);}
// ---- picking: march the ray against the real height field (edits included) ----
const edRay=new THREE.Raycaster(), edV=new THREE.Vector2();
function edPick(mx,my){edV.set(mx/innerWidth*2-1,-(my/innerHeight)*2+1); edRay.setFromCamera(edV,camera); const o=edRay.ray.origin, d=edRay.ray.direction;
  let t=0, prev=0; for(let i=0;i<900;i++){t+=2+t*0.01; const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t; if(y<H(x,z)){let a=prev,b=t; for(let k=0;k<14;k++){const m=(a+b)/2;(o.y+d.y*m<H(o.x+d.x*m,o.z+d.z*m))?b=m:a=m;} return {x:o.x+d.x*b,y:o.y+d.y*b,z:o.z+d.z*b};} prev=t;} return null;}
function edPickObj(mx,my){edV.set(mx/innerWidth*2-1,-(my/innerHeight)*2+1); edRay.setFromCamera(edV,camera); const list=[...ED.meshes.values()]; const h=edRay.intersectObjects(list,true)[0];
  if(h){let n=h.object; while(n&&n.userData.edId===undefined)n=n.parent; if(n)return ED.objs.find(o=>o.id===n.userData.edId)||null;}
  const p=edPick(mx,my); if(!p)return null; let best=null,bd=1e9; for(const o of ED.objs){if(!ED_TYPES[o.t].crisp&&o.t!=='hill')continue; const [u,v]=edLocal(o,p.x,p.z); const b=o.box; const inside=b?(u>b[0]&&u<b[1]&&v>b[2]&&v<b[3]):Math.hypot(u,v)<o.p.r; if(inside){const d=Math.hypot(o.x-p.x,o.z-p.z); if(d<bd){bd=d;best=o;}}} return best;}
// ---- selection outline + brush ring ----
let edSelM=null, edBrushM=null;
function edSelBox(hide){if(edSelM){scene.remove(edSelM);edSelM.geometry.dispose();edSelM=null;} const o=ED.sel; if(hide||!o||!ED.on)return;
  const pts=[], r=o.box?null:(o.R-1); const s=Math.sin(o.rot),c=Math.cos(o.rot), P=(u,v)=>{const x=o.x+u*s+v*c,z=o.z+u*c-v*s;pts.push(new THREE.Vector3(x,H(x,z)+0.3,z));};
  if(o.box){const b=o.box, N=24; for(let i=0;i<=N;i++)P(b[0]+(b[1]-b[0])*i/N,b[2]); for(let i=0;i<=N;i++)P(b[1],b[2]+(b[3]-b[2])*i/N); for(let i=0;i<=N;i++)P(b[1]-(b[1]-b[0])*i/N,b[3]); for(let i=0;i<=N;i++)P(b[0],b[3]-(b[3]-b[2])*i/N);}
  else for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;P(Math.cos(a)*r,Math.sin(a)*r);}
  P(0,0); P((o.box?Math.min(6,o.box[1]):r),0); // arrow: which way it faces
  edSelM=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xeea93a,depthTest:false,transparent:true})); edSelM.renderOrder=9; scene.add(edSelM);}
function edBrushRing(p){ if(!edBrushM){edBrushM=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:65},()=>new THREE.Vector3())),new THREE.LineBasicMaterial({color:0x245d96,depthTest:false,transparent:true,opacity:0.9})); edBrushM.renderOrder=9; scene.add(edBrushM);}
  edBrushM.visible=!!p&&ED.tool==='sculpt'; if(!edBrushM.visible)return; const a=edBrushM.geometry.attributes.position;
  for(let i=0;i<65;i++){const t=i/64*Math.PI*2,x=p.x+Math.cos(t)*ED.brushR,z=p.z+Math.sin(t)*ED.brushR;a.setXYZ(i,x,H(x,z)+0.25,z);} a.needsUpdate=true;}
// ---- sculpt ----
function edSculpt(p,dt,start){const r=ED.brushR, s=ED.brushS, i0=Math.floor((p.x-r)/2), i1=Math.ceil((p.x+r)/2), j0=Math.floor((p.z-r)/2), j1=Math.ceil((p.z+r)/2);
  if(start)ED.flatY=H(p.x,p.z);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const x=i*2,z=j*2,d=Math.hypot(x-p.x,z-p.z)/r; if(d>=1)continue; const w=(1-d*d)**2, k=EDK(i,j), cur=ED.sculpt.get(k)||0; let nv=cur;
    if(ED.mode==='raise')nv=cur+s*w*dt*6; else if(ED.mode==='lower')nv=cur-s*w*dt*6;
    else {const hz=H(x,z), tgt=ED.mode==='flatten'?ED.flatY:(H(x+2,z)+H(x-2,z)+H(x,z+2)+H(x,z-2))/4; nv=cur+(tgt-hz)*Math.min(1,w*s*dt*6);}
    ED.sculpt.set(k,Math.max(-60,Math.min(60,nv)));}
  edPatchSoon();}
// ---- per-frame ----
function edFrame(dt){const C=ED.cam, k=ED.keys, sp=(k.ShiftLeft||k.ShiftRight?90:28)*dt, f=[Math.sin(C.yaw),Math.cos(C.yaw)], r=[f[1],-f[0]];
  if(!document.activeElement||!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){
    if(k.KeyW){C.x+=f[0]*sp;C.z+=f[1]*sp;} if(k.KeyS){C.x-=f[0]*sp;C.z-=f[1]*sp;} if(k.KeyD){C.x-=r[0]*sp;C.z-=r[1]*sp;} if(k.KeyA){C.x+=r[0]*sp;C.z+=r[1]*sp;}
    if(k.KeyE||k.Space)C.y+=sp; if(k.KeyQ)C.y-=sp;}
  C.x=Math.max(-W/2+40,Math.min(W/2-40,C.x)); C.z=Math.max(-Hd/2+40,Math.min(Hd/2-40,C.z)); C.y=Math.max(C.y,H(C.x,C.z)+1.5);
  camera.position.set(C.x,C.y,C.z); camera.quaternion.setFromEuler(new THREE.Euler(C.pitch,C.yaw+Math.PI,0,'YXZ'));
  if(ED.drag&&ED.drag.kind==='sculpt'&&ED.mouse){const p=edPick(ED.mouse[0],ED.mouse[1]); if(p)edSculpt(p,dt,false);}
  const look=edPick(innerWidth/2,innerHeight/2)||{x:C.x,z:C.z};
  if(ED.patchT>0){ED.patchT-=dt; if(ED.patchT<=0){updatePatch(look.x,look.z,true); if(ED.drag&&ED.drag.kind==='sculpt')ED.patchT=0.15;}} else updatePatch(look.x,look.z);
  updateChunks(dt,C.x,C.z); updateLifts(dt);
  sun.position.set(look.x,H(look.x,look.z),look.z).addScaledVector(SUNDIR,200); sun.target.position.set(look.x,H(look.x,look.z),look.z);
  if(ED.mouse&&ED.tool==='sculpt')edBrushRing(edPick(ED.mouse[0],ED.mouse[1])); else if(edBrushM)edBrushM.visible=false;}
// ---- UI ----
let edToastT=0; function edToast(t){const el=document.getElementById('edtoast'); el.textContent=t; el.classList.add('on'); clearTimeout(edToastT); edToastT=setTimeout(()=>el.classList.remove('on'),2600);}
function edPanel(){const tb=document.getElementById('edtools'); if(!tb.childElementCount){
    const tools=[['select','Select / move'],...Object.entries(ED_TYPES).map(([k,v])=>[k,v.n]),['sculpt','Sculpt snow']];
    for(const [k,n] of tools){const b=document.createElement('button');b.className='ghost';b.dataset.tool=k;b.textContent=n;b.onclick=()=>{ED.tool=k;edPanel();};tb.appendChild(b);}}
  for(const b of tb.children)b.setAttribute('aria-pressed',b.dataset.tool===ED.tool);
  const sc=document.getElementById('edsculpt'); sc.hidden=ED.tool!=='sculpt'; for(const b of sc.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===ED.mode);
  document.getElementById('edbr').value=ED.brushR; document.getElementById('edbs').value=ED.brushS;
  const pr=document.getElementById('edprops'), o=ED.sel; pr.innerHTML=''; pr.hidden=!o; if(!o)return;
  const h=document.createElement('header'); h.innerHTML=`<h3></h3><span class="eyebrow">#${o.id}</span>`; h.querySelector('h3').textContent=ED_TYPES[o.t].n; pr.appendChild(h);
  const row=(lab,val,mn,mx,st,set)=>{const r=document.createElement('div');r.className='srow';r.innerHTML=`<label><span></span><input type="range" min="${mn}" max="${mx}" step="${st}" value="${val}"></label><input type="number" min="${mn}" max="${mx}" step="${st}" value="${+(+val).toFixed(3)}"><span></span>`;
    r.querySelector('label span').textContent=lab; const [rg,nb]=r.querySelectorAll('input'); let pushed=false;
    const up=v=>{v=Math.min(mx,Math.max(mn,+v)); if(!isFinite(v))return; if(!pushed){edPush();pushed=true;} rg.value=v; nb.value=+v.toFixed(3); set(v); edRefresh(o);};
    rg.oninput=()=>up(rg.value); rg.onchange=()=>{pushed=false;}; nb.onchange=()=>{up(nb.value);pushed=false;}; pr.appendChild(r);};
  for(const [k,a] of Object.entries(ED_TYPES[o.t].p))row(a[4],o.p[k],a[1],a[2],a[3],v=>{o.p[k]=v;});
  row('Facing (°)',Math.round(((o.rot*180/Math.PI)%360+360)%360),0,359,1,v=>{o.rot=v*Math.PI/180;});
  const f=document.createElement('div');f.className='edrow'; f.innerHTML='<button class="ghost" data-a="dup">Duplicate</button><button class="ghost" data-a="def">Reset shape</button><button class="ghost go" data-a="del">Delete</button>'; pr.appendChild(f);
  f.querySelector('[data-a=dup]').onclick=()=>{edPush(); const n={id:ED.nextId++,t:o.t,x:o.x+(o.R||6)*0.8,z:o.z,rot:o.rot,p:{...o.p}}; ED.objs.push(n); ED.sel=n; edRefresh(n); edPanel();};
  f.querySelector('[data-a=def]').onclick=()=>{edPush(); o.p=edDefaults(o.t); edRefresh(o); edPanel();};
  f.querySelector('[data-a=del]').onclick=()=>edDelete(o);}
function edDelete(o){edPush(); edDisposeMesh(o); ED.objs=ED.objs.filter(q=>q!==o); ED.sel=null; edRegrid(); for(const q of ED.objs)if(Math.hypot(q.x-o.x,q.z-o.z)<q.R+o.R)edBuildMesh(q); edPatchSoon(); edSave(); edSelBox(); edPanel();}
(function edWire(){const cv=renderer.domElement;
  addEventListener('keydown',e=>{ if(e.code==='F4'){e.preventDefault(); if(ED.on)edExit(false); else edEnter(); return;}
    if(!ED.on)return; if(/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||''))return; ED.keys[e.code]=true;
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault(); e.shiftKey?edRedo():edUndo(); return;}
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyY'){e.preventDefault(); edRedo(); return;}
    if((e.code==='Delete'||e.code==='Backspace')&&ED.sel){e.preventDefault(); edDelete(ED.sel); return;}
    if(e.code==='KeyR'&&ED.sel){edPush(); ED.sel.rot+=(e.shiftKey?-1:1)*Math.PI/12; edRefresh(ED.sel); edPanel(); return;}
    if(e.code==='Escape'){e.preventDefault(); if(ED.sel){ED.sel=null;edSelBox();edPanel();} else edExit(false);} },true);
  addEventListener('keyup',e=>{ED.keys[e.code]=false;});
  addEventListener('blur',()=>{ED.keys={};});
  cv.addEventListener('contextmenu',e=>{if(ED.on)e.preventDefault();});
  cv.addEventListener('pointerdown',e=>{ if(!ED.on)return; ED.mouse=[e.clientX,e.clientY];
    if(e.button===2||e.button===1){ED.drag={kind:'look',x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); return;}
    if(e.button!==0)return; cv.setPointerCapture(e.pointerId);
    if(ED.tool==='sculpt'){const p=edPick(e.clientX,e.clientY); if(p){edPush(); ED.drag={kind:'sculpt'}; edSculpt(p,1/60,true);} return;}
    if(ED.tool==='select'){const o=edPickObj(e.clientX,e.clientY); ED.sel=o; edSelBox(); edPanel(); if(o){const p=edPick(e.clientX,e.clientY); ED.drag={kind:'move',o,ox:p?o.x-p.x:0,oz:p?o.z-p.z:0,pushed:false};} return;}
    const p=edPick(e.clientX,e.clientY); if(!p)return; edPush(); const n={id:ED.nextId++,t:ED.tool,x:p.x,z:p.z,rot:ED.cam.yaw,p:edDefaults(ED.tool)};
    if(n.t==='tree'||n.t==='rock')n.rot=Math.random()*Math.PI*2; ED.objs.push(n); ED.sel=n; edRefresh(n); edPanel();
    if(!e.shiftKey&&n.t!=='tree'&&n.t!=='rock'){ED.tool='select'; edPanel();} });
  cv.addEventListener('pointermove',e=>{ if(!ED.on)return; const d=ED.drag; ED.mouse=[e.clientX,e.clientY]; if(!d)return;
    if(d.kind==='look'){ED.cam.yaw-=(e.clientX-d.x)*0.004; ED.cam.pitch=Math.max(-1.5,Math.min(1.2,ED.cam.pitch-(e.clientY-d.y)*0.004)); d.x=e.clientX; d.y=e.clientY;}
    else if(d.kind==='move'){const p=edPick(e.clientX,e.clientY); if(!p)return; if(!d.pushed){edPush();d.pushed=true;} d.o.x=p.x+d.ox; d.o.z=p.z+d.oz; edRegrid(); edBuildMesh(d.o); edSelBox(); edPatchSoon();} });
  cv.addEventListener('pointerup',e=>{ if(!ED.on)return; const d=ED.drag; ED.drag=null; if(d&&d.kind==='move'&&d.pushed)edRefresh(d.o); if(d&&d.kind==='sculpt')edSave(); });
  cv.addEventListener('wheel',e=>{ if(!ED.on)return; e.preventDefault(); if(ED.tool==='sculpt'&&e.altKey){ED.brushR=Math.max(2,Math.min(80,ED.brushR*(e.deltaY>0?0.9:1.1)));edPanel();return;}
    const C=ED.cam, s=-e.deltaY*0.05*Math.max(1,(C.y-H(C.x,C.z))/30), q=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion); C.x+=q.x*s; C.y+=q.y*s; C.z+=q.z*s;},{passive:false});
  for(const b of document.querySelectorAll('#edsculpt [data-mode]'))b.onclick=()=>{ED.mode=b.dataset.mode;edPanel();};
  document.getElementById('edbr').oninput=e=>{ED.brushR=+e.target.value;}; document.getElementById('edbs').oninput=e=>{ED.brushS=+e.target.value;};
  document.getElementById('edundo').onclick=edUndo; document.getElementById('edredo').onclick=edRedo; document.getElementById('edexport').onclick=edExport;
  document.getElementById('edimport').onclick=()=>document.getElementById('edfile').click();
  document.getElementById('edfile').onchange=async e=>{const f=e.target.files[0]; if(!f)return; const t=await f.text(); edPush(); if(edApply(t)){edSave();edToast('Imported '+ED.objs.length+' objects');}else{ED.undo.pop();edToast('That file is not a Baldy edits file');} e.target.value='';};
  document.getElementById('edclear').onclick=()=>{if(!ED.objs.length&&!ED.sculpt.size)return; edPush(); edApply('{"objs":[],"sculpt":[]}'); edSave(); edToast('Cleared. Undo brings it back.');};
  document.getElementById('edplay').onclick=()=>edExit(true); document.getElementById('edexit').onclick=()=>edExit(false);
  document.getElementById('b-edit').onclick=()=>edEnter();
})();
function edLoad(){let s=null; try{s=localStorage.getItem('baldy.edits');}catch(e){} if(s)edApply(s);}
