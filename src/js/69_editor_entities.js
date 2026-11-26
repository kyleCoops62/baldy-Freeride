// ---------- editor entities: every tree and boulder the map placed, and every real lidar cliff, can be picked up in F4 and moved ----------
// Trees and boulders stay instanced (one draw per chunk); clicking one makes a stand-in selection {t:'scat'} and its changes are an
// override on that instance (dx, dz, dyaw, s, del), keyed by where the map put it, so they survive reloads and ride along in exports.
// Lidar cliffs are "relief stamps": the cliff's relief (the lidar minus a smooth membrane fill of the slope around it) is lifted out
// of the bare DEM and added back wherever you drop it. It lives in Hb() (13_height) so physics, the near patch, the far terrain and the
// rock texture (ROCKM, 12_terrain_data) all see the cliff in its new place.

// ---- trees and boulders ----
const SCAT={live:new Map(), pending:null, world:new Map(), wlive:new Map()}; // world: overrides of trees outside the Baldy box (key -> [dx,dz,dyaw,s,del]); their chunks stream in and out, the overrides stay
const scatIsTree=r=>r.ti!==undefined||!!r.wc;
function scatKey(r){return (r.wc?'w':r.ti!==undefined?'t':'r')+Math.round(r.ox*10)+'_'+Math.round(r.oz*10);}
function scatModded(r){return !!(r.dx||r.dz||r.dyaw||(r.s!=null&&r.s!==1)||r.del);}
function treeName(t){return t[5]===CWV?'Cottonwood':t[5]>=9?'Dead snag':['Subalpine fir','Douglas fir','Lodgepole pine'][Math.floor(t[5]/3)]||'Tree';}
function treeGridMove(t,fn){const l0=treeGrid.get(Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG)); if(l0){const i=l0.indexOf(t.ti); if(i>=0)l0.splice(i,1);}
  fn(); if(!t.del){const k=Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG); (treeGrid.get(k)||treeGrid.set(k,[]).get(k)).push(t.ti);}} // a deleted tree is no longer something to hit
function rockGridMove(r,fn){const l0=ROCKG.get(Math.floor(r[0]/32)+','+Math.floor(r[1]/32)); if(l0){const i=l0.indexOf(r); if(i>=0)l0.splice(i,1);}
  fn(); const k=Math.floor(r[0]/32)+','+Math.floor(r[1]/32); (ROCKG.get(k)||ROCKG.set(k,[]).get(k)).push(r);}
function wTreeGridMove(t,fn){const g=t.wc.grid, l0=g.get(Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG)); if(l0){const i=l0.indexOf(t); if(i>=0)l0.splice(i,1);}
  fn(); if(!t.del){const k=Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG); (g.get(k)||g.set(k,[]).get(k)).push(t);}}
const scatMod=r=>[+(r.dx||0).toFixed(2),+(r.dz||0).toFixed(2),+(r.dyaw||0).toFixed(4),+(r.s??1).toFixed(3),r.del?1:0];
function scatSet(r,e){r.dx=+e[0]||0; r.dz=+e[1]||0; r.dyaw=+e[2]||0; r.s=e[3]==null?1:+e[3]; r.del=e[4]?1:0;}
function scatApply(r){
  if(r.wc){wTreeGridMove(r,()=>{r[0]=r.ox+(r.dx||0); r[2]=r.oz+(r.dz||0); r[3]=r.b3*(r.s??1); r[1]=H(r[0],r[2]);}); treeWrite(r); const k=scatKey(r);
    if(scatModded(r)){SCAT.world.set(k,scatMod(r)); SCAT.wlive.set(k,r);} else{SCAT.world.delete(k); SCAT.wlive.delete(k);} return;}
  if(r.ti!==undefined){treeGridMove(r,()=>{r[0]=r.ox+(r.dx||0); r[2]=r.oz+(r.dz||0); r[3]=r.b3*(r.s??1); r[1]=H(r[0],r[2]);}); treeWrite(r);}
  else{rockGridMove(r,()=>{r[0]=r.ox+(r.dx||0); r[1]=r.oz+(r.dz||0); r[2]=r.b*(r.s??1);}); rockWrite(r);}
  const k=scatKey(r); if(scatModded(r))SCAT.live.set(k,r); else SCAT.live.delete(k);}
function scatState(){if(SCAT.pending&&!SCAT.live.size&&!SCAT.world.size)return SCAT.pending; return [...[...SCAT.live].map(([k,r])=>[k,...scatMod(r)]),...[...SCAT.world].map(([k,e])=>[k,...e])];}
// a tree chunk outside the Baldy box was just generated / is about to be freed
function scatWorldChunk(c){if(!SCAT.world.size)return; for(const t of [...c.list,...c.cwl]){const k=scatKey(t), e=SCAT.world.get(k); if(e){scatSet(t,e); t[0]=t.ox+t.dx; t[2]=t.oz+t.dz; t[3]=t.b3*t.s; SCAT.wlive.set(k,t);}}}
function scatWorldFree(c){for(const [k,t] of SCAT.wlive)if(t.wc===c)SCAT.wlive.delete(k);}
function scatFind(k){const ox=+k.slice(1).split('_')[0]/10, oz=+k.split('_')[1]/10; if(!isFinite(ox)||!isFinite(oz))return null;
  if(k[0]==='w'){const c=WTREES.get(Math.floor((ox+W/2)/CH)+','+Math.floor((oz+Hd/2)/CH)); if(c)for(const t of [...c.list,...c.cwl])if(Math.abs(t.ox-ox)<0.06&&Math.abs(t.oz-oz)<0.06)return t; return null;}
  if(k[0]==='t'){const gx=Math.floor(ox/TG), gz=Math.floor(oz/TG); for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=treeGrid.get((gx+a)+','+(gz+b)); if(l)for(const i of l){const t=trees[i]; if(t&&t.ti===i&&Math.abs(t.ox-ox)<0.06&&Math.abs(t.oz-oz)<0.06)return t;}}}
  else{const gx=Math.floor(ox/32), gz=Math.floor(oz/32); for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=ROCKG.get((gx+a)+','+(gz+b)); if(l)for(const r of l)if(Math.abs(r.ox-ox)<0.06&&Math.abs(r.oz-oz)<0.06)return r;}}
  return null;}
// a saved state: put every changed tree/boulder back where the map had it, then apply the saved overrides
function scatLoad(arr){ if(!trees.length&&!ROCKG.size){SCAT.pending=arr; return;}
  for(const r of [...SCAT.live.values(),...SCAT.wlive.values()]){scatSet(r,[0,0,0,1,0]); scatApply(r);} SCAT.world.clear();
  let miss=0; for(const e of arr){if(e[0][0]==='w')SCAT.world.set(e[0],e.slice(1)); const r=scatFind(e[0]); if(!r){if(e[0][0]!=='w')miss++; continue;} scatSet(r,e.slice(1)); scatApply(r);} // a world tree whose chunk isn't loaded gets it when the chunk streams in
  if(miss)console.warn('editor: '+miss+' saved tree/boulder changes no longer match the map');}
function scatProxy(r,dist){const tree=scatIsTree(r), s=r.s??1;
  return {t:'scat',ref:r,dist,x:r[0],z:tree?r[2]:r[1],rot:r.dyaw||0,s,del:0,name:tree?treeName(r):'Boulder',tag:tree?'tree on the map':'boulder on the map',
    R:tree?2.6*r.b3*s+1:r.b*s*1.3+1};}
function scatUpdate(o){const r=o.ref; r.dx=o.x-r.ox; r.dz=o.z-r.oz; r.dyaw=o.rot; r.s=o.s; r.del=o.del?1:0; scatApply(r); o.R=scatIsTree(r)?2.6*r.b3*o.s+1:r.b*o.s*1.3+1;}
// click: the nearest tree or boulder instance under the cursor (only what is drawn near the camera)
function scatPick(ray){const cp=camera.position, cand=[], near=c=>Math.hypot(c.x-cp.x,c.z-cp.z)<700;
  for(const c of chunks){if(!near(c))continue; if(c.hi)for(const m of c.hi)if(m.visible)cand.push(m); if(c.m&&c.m.visible){c.m.userData.list=c.list; cand.push(c.m);} if(c.cw&&c.cw.visible){c.cw.userData.list=c.cwl||[]; cand.push(c.cw);}}
  for(const ch of ROCKCH){if(!near(ch))continue; for(const m of [...ch.hi,...ch.lo,...ch.lo2])if(m.visible)cand.push(m);}
  if(!cand.length)return null;
  for(const h of ray.intersectObjects(cand,false)){const l=h.object.userData.list, r=l&&h.instanceId!=null?l[h.instanceId]:null; if(r&&r.ox!==undefined&&!r.del)return scatProxy(r,h.distance);}
  return null;}
function scatPanel(o,pr,row){
  row('Size (× as the map had it)',o.s,0.3,2.5,0.05,v=>{o.s=v;});
  row('Turn (°)',Math.round(((o.rot*180/Math.PI)%360+360)%360),0,359,1,v=>{o.rot=v*Math.PI/180;});
  const f=document.createElement('div'); f.className='edrow'; f.innerHTML='<button class="ghost" data-a="back">Put it back</button><button class="ghost go" data-a="del">Delete</button>'; pr.appendChild(f);
  f.querySelector('[data-a=back]').onclick=()=>{edPush(); o.x=o.ref.ox; o.z=o.ref.oz; o.rot=0; o.s=1; o.del=0; scatUpdate(o); edSave(); edSelBox(); edPanel();};
  f.querySelector('[data-a=del]').onclick=()=>edDelete(o);}

// ---- lidar cliffs ----
const RLF_WIN=150, RLF_REACH=110; // a click grows the piece along the steep band up to RLF_REACH m (radius ~135 m); the Size slider then goes up to 280 m
const RLF_ST=2;
function relT(x,z){return Hb0(x,z)+RES(x,z);} // the real surface: DEM + 1 m lidar relief, before any editor change
// click on a cliff: grow the connected steep/rocky area around the click (2 m cells, small gaps bridged) and take a circle around it
function reliefGrab(o,p){const R0=RLF_WIN, st=RLF_ST, n=Math.round(R0*2/st)+1, x0=p.x-R0, z0=p.z-R0, T=new Float32Array(n*n), steep=new Uint8Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)T[j*n+i]=relT(x0+i*st,z0+j*st);
  for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const k=j*n+i, sl=Math.hypot(T[k+1]-T[k-1],T[k+n]-T[k-n])/(2*st); if(sl>0.7||(sl>0.45&&ROCKM0(x0+i*st,z0+j*st)>0.5))steep[k]=1;} // 35°, or 24° on mapped rock
  const c0=(n-1)/2; let seed=-1, bd=1e9; for(let j=c0-10;j<=c0+10;j++)for(let i=c0-10;i<=c0+10;i++){const d=Math.hypot(i-c0,j-c0); if(steep[j*n+i]&&d<bd){bd=d;seed=j*n+i;}}
  if(seed<0){edToast("That spot isn't a cliff. Click on the rock face itself"); return false;}
  const seen=new Uint8Array(n*n), q=[seed], cells=[]; seen[seed]=1; const si=seed%n, sj=(seed/n)|0;
  while(q.length){const k=q.pop(), i=k%n, j=(k/n)|0; cells.push(k);
    for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const ii=i+a, jj=j+b; if(ii<1||jj<1||ii>=n-1||jj>=n-1)continue; const kk=jj*n+ii; if(seen[kk]||!steep[kk]||Math.hypot(ii-si,jj-sj)*st>RLF_REACH)continue; seen[kk]=1; q.push(kk);}}
  if(cells.length<8){edToast("That's only a small steep patch, not a cliff"); return false;}
  let cx=0, cz=0; for(const k of cells){cx+=x0+(k%n)*st; cz+=z0+((k/n)|0)*st;} cx/=cells.length; cz/=cells.length;
  let r=0; for(const k of cells)r=Math.max(r,Math.hypot(x0+(k%n)*st-cx,z0+((k/n)|0)*st-cz)); r=Math.round(Math.max(12,r/0.85+6)); // a longer band: drag Size up, or grab the rest as another piece (a huge piece also flattens the valleys and ridges inside it) along
  cx=Math.round(cx*10)/10; cz=Math.round(cz*10)/10; o.x=cx; o.z=cz; o.rot=0; o.name='Lidar cliff'; Object.assign(o.p,{sx:cx,sz:cz,r,r0:r}); return true;}
// the cliff's own relief inside its circle: the real surface minus a membrane (Laplace) fill pinned to the ring at 0.85 r, i.e. the
// slope as it would run without the cliff. The ring keeps zero relief, so lifting it out or dropping it in leaves no step.
function reliefData(sx,sz,r){const key=sx.toFixed(1)+','+sz.toFixed(1)+','+r, c=RLF.cache.get(key); if(c)return c;
  const st=RLF_ST, n=Math.ceil(2*r/st)+1, x0=sx-r, z0=sz-r, N=n*n, T=new Float32Array(N), L=new Float32Array(N), fix=new Uint8Array(N), Rk=new Float32Array(N), rin=r*0.85;
  let s=[0,0,0,0,0,0,0,0,0,0]; // plane fit on the ring (sums for least squares), the membrane's starting guess
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i, x=x0+i*st, z=z0+j*st, d=Math.hypot(x-sx,z-sz); T[k]=relT(x,z); fix[k]=d>=rin?1:0; Rk[k]=fix[k]?0:ROCKM0(x,z);
    if(fix[k]&&d<r){const u=x-sx, v=z-sz; s[0]++; s[1]+=u; s[2]+=v; s[3]+=u*u; s[4]+=u*v; s[5]+=v*v; s[6]+=T[k]; s[7]+=u*T[k]; s[8]+=v*T[k];}}
  // solve [n Σu Σv; Σu Σuu Σuv; Σv Σuv Σvv][a b c] = [Σh Σuh Σvh]
  const A=[[s[0],s[1],s[2]],[s[1],s[3],s[4]],[s[2],s[4],s[5]]], B=[s[6],s[7],s[8]], det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const D0=det(A), col=(c)=>A.map((row,ri)=>row.map((v,ci)=>ci===c?B[ri]:v)), pa=Math.abs(D0)>1e-6?[det(col(0))/D0,det(col(1))/D0,det(col(2))/D0]:[s[0]?s[6]/s[0]:T[0],0,0];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i; L[k]=fix[k]?T[k]:pa[0]+pa[1]*(x0+i*st-sx)+pa[2]*(z0+j*st-sz);}
  const w=2/(1+Math.sin(Math.PI/n)); // near-optimal over-relaxation for this grid size, so big pieces settle as fast as small ones
  for(let it=0,itN=Math.max(500,n*4);it<itN;it++){let ch=0; for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const k=j*n+i; if(fix[k])continue; const dl=w*((L[k-1]+L[k+1]+L[k-n]+L[k+n])*0.25-L[k]); L[k]+=dl; if(Math.abs(dl)>ch)ch=Math.abs(dl);} if(ch<0.002)break;}
  const D=new Float32Array(N); for(let k=0;k<N;k++)D[k]=fix[k]?0:T[k]-L[k];
  const dat={key,sx,sz,r,n,x0,z0,st,D,Rk}; RLF.cache.set(key,dat); if(RLF.cache.size>24)RLF.cache.delete(RLF.cache.keys().next().value); return dat;}
function relSamp(A,d,x,z){const gx=(x-d.x0)/d.st, gz=(z-d.z0)/d.st, i=Math.floor(gx), j=Math.floor(gz); if(i<0||j<0||i>=d.n-1||j>=d.n-1)return 0;
  const fx=gx-i, fz=gz-j, k=j*d.n+i; return (A[k]*(1-fx)+A[k+1]*fx)*(1-fz)+(A[k+d.n]*(1-fx)+A[k+d.n+1]*fx)*fz;}
const RLFK=(x,z)=>EDK(Math.floor(x/64),Math.floor(z/64));
// where a dropped cliff's point (x,z) comes from in the original
function relSrc(e,x,z){const dx=x-e.x, dz=z-e.z; return [e.dat.sx+dx*e.c+dz*e.s, e.dat.sz-dx*e.s+dz*e.c];}
function reliefH(x,z){const l=RLF.grid.get(RLFK(x,z)); if(!l)return 0; let h=0;
  for(const e of l){if(e.cut)h-=relSamp(e.dat.D,e.dat,x,z); else{const [u,v]=relSrc(e,x,z); h+=e.lift*relSamp(e.dat.D,e.dat,u,v);}} return h;}
function reliefRock(x,z,r){const l=RLF.grid.get(RLFK(x,z)); if(!l)return r; let keep=1, add=0;
  for(const e of l){if(e.cut){const d=Math.hypot(x-e.dat.sx,z-e.dat.sz); keep=Math.min(keep,Math.min(1,Math.max(0,(d-e.dat.r*0.85)/4+1)));} else{const [u,v]=relSrc(e,x,z); add=Math.max(add,relSamp(e.dat.Rk,e.dat,u,v));}}
  return Math.max(r*keep,add);}
// rebuild the stamp list from the editor's relief objects (called from edRegrid); far terrain and the trees/boulders on top follow shortly after
function reliefSync(){const objs=ED.objs.filter(o=>o.t==='relief'&&o.p.sx!=null);
  const sig=objs.map(o=>[o.p.sx,o.p.sz,Math.round(o.p.r),o.x.toFixed(2),o.z.toFixed(2),o.rot.toFixed(4),o.p.lift,o.p.keep].join()).join('|'); if(sig===RLF.sig)return;
  const old=RLF.boxes||[], src=new Map(), dst=[];
  for(const o of objs){const dat=reliefData(o.p.sx,o.p.sz,Math.round(o.p.r)); if(!src.has(dat.key))src.set(dat.key,{dat,cut:true,on:false}); if(!o.p.keep)src.get(dat.key).on=true; // two copies of one cliff cut the original once
    dst.push({dat,cut:false,x:o.x,z:o.z,c:Math.cos(o.rot),s:Math.sin(o.rot),lift:o.p.lift});}
  RLF.src=[...src.values()].filter(e=>e.on); RLF.dst=dst; RLF.grid.clear();
  const add=(e,cx,cz,r)=>{for(let i=Math.floor((cx-r)/64);i<=Math.floor((cx+r)/64);i++)for(let j=Math.floor((cz-r)/64);j<=Math.floor((cz+r)/64);j++){const k=EDK(i,j);(RLF.grid.get(k)||RLF.grid.set(k,[]).get(k)).push(e);}};
  for(const e of RLF.src)add(e,e.dat.sx,e.dat.sz,e.dat.r); for(const e of dst)add(e,e.x,e.z,e.dat.r);
  RLF.n=RLF.src.length+dst.length; RLF.sig=sig; RLF.boxes=[...RLF.src.map(e=>[e.dat.sx,e.dat.sz,e.dat.r]),...dst.map(e=>[e.x,e.z,e.dat.r])];
  reliefFarSoon([...old,...RLF.boxes]);}
let relFarT=0, relFarB=[];
function reliefFarSoon(b){relFarB.push(...b); clearTimeout(relFarT); relFarT=setTimeout(()=>{const B=relFarB; relFarB=[]; reliefFar(B);},350);}
function reliefFar(B){ if(!B.length)return; const hit=(x0,z0,x1,z1,m)=>B.some(([x,z,r])=>x+r+m>x0&&x-r-m<x1&&z+r+m>z0&&z-r-m<z1);
  // open-world terrain nodes over the old and new spots
  if(typeof WT!=='undefined'&&WT.root){const walk=nd=>{if(!hit(nd.x0,nd.z0,nd.x0+nd.size,nd.z0+nd.size,nd.size/WT.cells*2))return;
      if(nd.mesh){const vis=nd.mesh.visible; scene.remove(nd.mesh); nd.mesh.geometry.dispose(); nd.mesh=null; WT.nodes--; wtBuild(nd); nd.mesh.visible=vis;} if(nd.kids)nd.kids.forEach(walk);}; walk(WT.root);}
  if(typeof farMesh!=='undefined'&&farMesh){const a=farMesh.geometry.attributes.position, rl=farMesh.userData.rl||(farMesh.userData.rl=new Float32Array(a.count)), y0=farMesh.userData.y0; let ch=false;
    for(let k=0;k<a.count;k++){const x=a.getX(k), z=a.getZ(k); if(!hit(x,z,x,z,2))continue; const v=RLF.n?reliefH(x,z):0, d=v-rl[k]; if(d){a.setY(k,a.getY(k)+d); if(y0)y0[k]+=d; rl[k]=v; ch=true;}}
    if(ch){a.needsUpdate=true; farMesh.geometry.computeBoundingSphere();}}
  // trees, boulders and editor objects standing on the changed ground sit back down on it
  const bound=new Set(); for(const [x,z,r] of B){
    for(let gx=Math.floor((x-r)/TG);gx<=Math.floor((x+r)/TG);gx++)for(let gz=Math.floor((z-r)/TG);gz<=Math.floor((z+r)/TG);gz++){const l=treeGrid.get(gx+','+gz); if(l)for(const i of l){const t=trees[i]; if(t&&t.ch){t[1]=H(t[0],t[2]); treeWrite(t,bound);}}}
    for(let gx=Math.floor((x-r)/32);gx<=Math.floor((x+r)/32);gx++)for(let gz=Math.floor((z-r)/32);gz<=Math.floor((z+r)/32);gz++){const l=ROCKG.get(gx+','+gz); if(l)for(const rk of l)rockWrite(rk,bound);}}
  bound.forEach(m=>m.computeBoundingSphere());
  for(const o of ED.objs)if(o.t!=='relief'&&B.some(([x,z,r])=>Math.hypot(o.x-x,o.z-z)<r+(o.R||4)))edBuildMesh(o);
  if(ED.on)edPatchSoon(); else updatePatch(camera.position.x,camera.position.z,true);}
