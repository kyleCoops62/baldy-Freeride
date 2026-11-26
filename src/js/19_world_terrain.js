// ---------- WORLD TERRAIN: streamed quadtree over the whole valley (replaces the single 15 m Baldy mesh in the open world) ----------
// Every node is the same 64×64-cell grid; a node splits into four when the camera is closer than WT.split × its size, down to
// 256 m leaves (4 m cells, lidar relief included). So detail is dense only near you and the far valley costs a few big nodes.
// A parent stays drawn until all four children are built (no holes); builds run in the background under a per-frame time budget,
// closest first; nodes nobody has drawn for a while are freed (LRU). Skirts hide cracks between neighbours of different detail.
// The 1.5 m detail patch (18_terrain_mesh) still rides on top near you; these nodes discard inside it (farMat's patch hole).
const WT={cells:64, leaf:256, split:1.5, budget:4, keep:20, maxNodes:420, root:null, nodes:0, built:0, ms:0, drawn:0, queue:[], idx:null, mat:null, t:0};
function wtMat(){ if(WT.mat)return WT.mat;
  // farMat minus the per-vertex uv/cuv attributes (derived from position here, saving 16 bytes a vertex across hundreds of nodes)
  const m=farMat.clone(), fb=farMat.onBeforeCompile;
  m.onBeforeCompile=sh=>{fb(sh); sh.vertexShader=sh.vertexShader.replace('vSurf=surf; vCuv=cuv; vWuv=uv;','vSurf=surf; vCuv=position.xz; vWuv=position.xz/5.0;\n #ifdef USE_NORMALMAP\n vNormalMapUv=(normalMapTransform*vec3(position.xz/5.0,1.0)).xy;\n #endif');};
  m.customProgramCacheKey=()=>'worldSnow'; WT.mat=m; return m;}
function wtIndex(){ if(WT.idx)return WT.idx; const n=WT.cells, v=n+1, I=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*v+i,b=a+1,c=a+v,d=c+1; I.push(a,c,b,b,c,d);}
  // skirts: one ring of extra vertices (after the grid) hanging under each edge, in edge order N, S, W, E
  const s0=v*v;
  const sk=(list)=>{for(let q=0;q<list.length-1;q++){const [a,A]=list[q],[b,B]=list[q+1]; I.push(a,A,b,b,A,B, a,b,A,b,B,A);}}; // both windings: seen from either side
  const N=[],S=[],Wl=[],E=[]; for(let i=0;i<v;i++){N.push([i,s0+i]); S.push([n*v+i,s0+v+i]); Wl.push([i*v,s0+2*v+i]); E.push([i*v+n,s0+3*v+i]);}
  sk(N); sk(S); sk(Wl); sk(E);
  WT.idx=new THREE.BufferAttribute(new Uint32Array(I),1); return WT.idx;}
function wtNode(lv,x0,z0,size,parent){return {lv,x0,z0,size,parent,kids:null,mesh:null,used:0,queued:false,cx:x0+size/2,cz:z0+size/2,y:0};}
function wtInit(){ system('worldTerrain',{step:6,name:'Open-world terrain streaming (detail near you, coarse far away)',status:'live',live:true,settings:[   {g:'Performance',lab:'Terrain detail distance (node splits at this × its size)',mn:1,mx:3,st:0.1,get:()=>WT.split,set:v=>{WT.split=v;},def:1.5},   {g:'Performance',lab:'World streaming budget per frame (ms: terrain, towns, forest)',mn:1,mx:12,st:0.5,get:()=>STREAM.budget,set:v=>{STREAM.budget=v;},def:4}]});
  const cx=(WLD.x0+WLD.x1)/2, cz=(WLD.z0+WLD.z1)/2, S0=WT.leaf*128; WT.root=wtNode(0,cx-S0/2,cz-S0/2,S0,null); wtBuild(WT.root);}
// height of a world node's snow at (x,z): bare DEM (+ lidar relief, cat tracks, streets on fine nodes), rivers carved, 0.45 m under (the detail
// patch fades onto this at its edge). Shared with snowSurfY (18_terrain_mesh), which puts far NPC skiers on it.
function wtY(x,z,fine){let y=padGround(x,z,Hb(x,z)+(fine?RES(x,z):0)); if(fine){const cw=ctAt(x,z); if(cw>0)y+=(CT.h-y)*cw;} y=rvCarve(x,z,y); if(fine){const rw=rdAt(x,z); if(rw>0)y+=(RD.h-y)*rw;} if(PIPE.list.length){const pp=pipePatch(x,z,y); if(pp!=null)y=Math.min(y,pp);} return y-0.45;} // a superpipe is dug into the slope: the far snow drops under it too
// build one node's mesh: heights (+lidar relief on fine nodes), normals from the node's own grid, colour from the snow model
function wtBuild(nd){ const t0=performance.now(), n=WT.cells, v=n+1, st=nd.size/n, fine=st<=8.01, G=v+2;
  const h=new Float32Array(G*G);
  for(let j=0;j<G;j++)for(let i=0;i<G;i++){const x=nd.x0+(i-1)*st, z=nd.z0+(j-1)*st; h[j*G+i]=wtY(x,z,fine);}
  const nv=v*v+4*v, P=new Float32Array(nv*3), Nn=new Int8Array(nv*3), C=new Uint8Array(nv*3), SF=new Uint8Array(nv*3), nrm=new THREE.Vector3(), col=new THREE.Color();
  let ymin=1e9,ymax=-1e9;
  for(let j=0;j<v;j++)for(let i=0;i<v;i++){const k=j*v+i, x=nd.x0+i*st, z=nd.z0+j*st, g=(j+1)*G+i+1, y=h[g];
    P[k*3]=x; P[k*3+1]=y; P[k*3+2]=z; ymin=Math.min(ymin,y); ymax=Math.max(ymax,y);
    nrm.set(-(h[g+1]-h[g-1])/(2*st),1,-(h[g+G]-h[g-G])/(2*st)).normalize(); Nn[k*3]=nrm.x*127; Nn[k*3+1]=nrm.y*127; Nn[k*3+2]=nrm.z*127;
    // colour: coarse nodes average a few samples so 30-120 m cells don't alias the forest/run pattern into noise
    if(st<=12){terrainColor(x,z,nrm,col,TER.satBlend);} else {let r=0,gg=0,b=0; const o=st*0.3;
      for(const [a,c] of [[0,0],[o,o],[-o,o],[o,-o],[-o,-o]]){terrainColor(x+a,z+c,nrm,col,TER.satBlend); r+=col.r; gg+=col.g; b+=col.b;} col.setRGB(r/5,gg/5,b/5);}
    C[k*3]=Math.min(255,col.r*255); C[k*3+1]=Math.min(255,col.g*255); C[k*3+2]=Math.min(255,col.b*255);
    const gr=GROOM(x,z); SF[k*3]=0; SF[k*3+1]=Math.min(255,ROCKM(x,z)*255); SF[k*3+2]=Math.min(255,(1-Math.min(1,gr*1.6))*(1-0.75*Math.min(1,POW(x,z)/0.45))*255);}
  // skirts copy their edge vertex, dropped by a few cells' worth of height
  const drop=Math.max(3,st*1.2); const edges=[i=>i, i=>n*v+i, i=>i*v, i=>i*v+n];
  edges.forEach((f,e)=>{for(let i=0;i<v;i++){const a=f(i), b=v*v+e*v+i; for(let c=0;c<3;c++){P[b*3+c]=P[a*3+c]; Nn[b*3+c]=Nn[a*3+c]; C[b*3+c]=C[a*3+c]; SF[b*3+c]=SF[a*3+c];} P[b*3+1]-=drop;}});
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',new THREE.BufferAttribute(Nn,3,true));
  g.setAttribute('color',new THREE.BufferAttribute(C,3,true)); g.setAttribute('surf',new THREE.BufferAttribute(SF,3,true)); g.setIndex(wtIndex());
  g.boundingBox=new THREE.Box3(new THREE.Vector3(nd.x0,ymin-drop,nd.z0),new THREE.Vector3(nd.x0+nd.size,ymax,nd.z0+nd.size)); g.boundingSphere=g.boundingBox.getBoundingSphere(new THREE.Sphere());
  for(const k in g.attributes)g.attributes[k].onUpload(ttDrop); // the GPU has it: free the JS copy (hundreds of nodes)
  const m=new THREE.Mesh(g,wtMat()); m.receiveShadow=true; m.matrixAutoUpdate=false; m.visible=false; scene.add(m);
  nd.mesh=m; nd.y=(ymin+ymax)/2; nd.queued=false; WT.nodes++; WT.built++; WT.ms+=performance.now()-t0;}
function wtFree(nd){ if(nd.mesh){scene.remove(nd.mesh); nd.mesh.geometry.dispose(); nd.mesh=null; WT.nodes--;} if(nd.kids)for(const k of nd.kids)wtFree(k); nd.kids=null;}
function wtWant(nd,cx,cy,cz){ if(nd.size<=WT.leaf)return false;
  const dx=Math.max(nd.x0-cx,0,cx-nd.x0-nd.size), dz=Math.max(nd.z0-cz,0,cz-nd.z0-nd.size), dy=Math.max(0,cy-nd.y-nd.size*0.1);
  return Math.hypot(dx,dz,dy)<WT.split*nd.size;}
// pick what to draw this frame; queue missing children nearest-first
function wtSelect(nd,cx,cy,cz,now,out){
  if(wtWant(nd,cx,cy,cz)){
    if(!nd.kids){const s=nd.size/2; nd.kids=[0,1,2,3].map(q=>wtNode(nd.lv+1,nd.x0+(q&1)*s,nd.z0+(q>>1)*s,s,nd));}
    if(nd.kids.every(k=>k.mesh)){for(const k of nd.kids)wtSelect(k,cx,cy,cz,now,out); return;}
    for(const k of nd.kids)if(!k.mesh&&!k.queued){k.queued=true; WT.queue.push(k);}
  }
  nd.used=now; out.push(nd);}
let wtShown=[];
function updateWorldTerrain(cx,cy,cz,force){ if(!WT.root)return; const now=performance.now();
  for(const nd of WT.queue)nd.queued=false; WT.queue.length=0; // rebuilt every frame: only what is wanted right now
  const out=[]; wtSelect(WT.root,cx,cy,cz,now,out);
  for(const nd of wtShown)if(nd.mesh)nd.mesh.visible=false; for(const nd of out)nd.mesh.visible=true; wtShown=out; WT.drawn=out.length;
  // build queue: nearest (relative to size) first, within the frame budget (forced: build everything needed now, e.g. teleports)
  if(WT.queue.length){ WT.queue.sort((a,b)=>Math.hypot(a.cx-cx,a.cz-cz)/a.size-Math.hypot(b.cx-cx,b.cz-cz)/b.size);
    const t0=performance.now(); while(WT.queue.length&&(force||streamLeft()>0)){const nd=WT.queue.shift(); if(!nd.mesh&&nd.parent&&nd.parent.kids&&nd.parent.kids.includes(nd))wtBuild(nd); else nd.queued=false;}
    if(force&&!WT.queue.length){updateWorldTerrain(cx,cy,cz,true);return;} } // a forced pass keeps going until nothing is missing
  // free whole subtrees that have not been drawn for WT.keep seconds (or the oldest when over the cap)
  if(++WT.t%30===0){ const prune=(nd)=>{ if(!nd.kids)return; for(const k of nd.kids)prune(k);
      const stale=nd.kids.every(k=>!k.kids&&now-k.used>WT.keep*1000&&(!k.mesh||!k.mesh.visible)); if(stale&&WT.nodes>WT.maxNodes*0.5){for(const k of nd.kids)wtFree(k); nd.kids=null;}}; prune(WT.root);}
}
