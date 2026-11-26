// snow surface textures, generated once: a tileable crust/ripple normal map and a sparse glitter map
function periodicNoiseTex(size,cells,oct){
  const h=new Float32Array(size*size);
  for(let o=0;o<oct;o++){const c=cells<<o, amp=1/(1<<o), R=rng(7+o), lat=new Float32Array(c*c); for(let i=0;i<c*c;i++)lat[i]=R();
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const fx=x/size*c, fy=y/size*c, xi=fx|0, yi=fy|0, u=fx-xi, v=fy-yi, su=u*u*(3-2*u), sv=v*v*(3-2*v);
      const a=lat[yi*c+xi], b=lat[yi*c+(xi+1)%c], cc=lat[((yi+1)%c)*c+xi], d=lat[((yi+1)%c)*c+(xi+1)%c];
      h[y*size+x]+=amp*((a*(1-su)+b*su)*(1-sv)+(cc*(1-su)+d*su)*sv);}}
  return h;
}
function makeSnowTextures(){
  const S2=256, h=periodicNoiseTex(S2,4,5), cv=document.createElement('canvas'); cv.width=cv.height=S2;
  const cx=cv.getContext('2d'), img=cx.createImageData(S2,S2);
  for(let y=0;y<S2;y++)for(let x=0;x<S2;x++){
    const dx=(h[y*S2+(x+1)%S2]-h[y*S2+(x+S2-1)%S2])*2.2, dy=(h[((y+1)%S2)*S2+x]-h[((y+S2-1)%S2)*S2+x])*2.2;
    const l=Math.hypot(dx,dy,1), k=(y*S2+x)*4; img.data[k]=(-dx/l*0.5+0.5)*255; img.data[k+1]=(-dy/l*0.5+0.5)*255; img.data[k+2]=(1/l*0.5+0.5)*255; img.data[k+3]=255;}
  cx.putImageData(img,0,0);
  const nt=new THREE.CanvasTexture(cv); nt.wrapS=nt.wrapT=THREE.RepeatWrapping; nt.colorSpace=THREE.NoColorSpace; nt.anisotropy=8;
  const sc=document.createElement('canvas'); sc.width=sc.height=256; const sx=sc.getContext('2d'); sx.fillStyle='#000'; sx.fillRect(0,0,256,256);
  const R=rng(99); for(let i=0;i<260;i++){const v=150+R()*105|0; sx.fillStyle=`rgb(${v},${v},${v})`; sx.fillRect(R()*256|0,R()*256|0,1,1);}
  const st=new THREE.CanvasTexture(sc); st.wrapS=st.wrapT=THREE.RepeatWrapping; st.magFilter=THREE.LinearFilter;
  return {nt,st};
}
let snowMat=null;
const texLoader=new THREE.TextureLoader();
function ntex(name,rep=1){const t=texLoader.load('tex/'+name+'.webp');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;t.repeat.set(rep,rep);return t;}
const TX={cord:ntex('n_cord'),rock:ntex('n_rock'),rip:ntex('n_ripple'),crust:ntex('n_crust'),bark:ntex('n_bark'),weave:ntex('n_weave'),knit:ntex('n_knit'),nylon:ntex('n_nylon')};
const C_POW=new THREE.Color(0xffffff), C_CRUST=new THREE.Color(0xdfe6ee), C_GROOM=new THREE.Color(0xfbfdff), C_OFF=new THREE.Color(0xe3ecf7), C_DYE=new THREE.Color(0x2f6fd6), C_SNOW=new THREE.Color(0xf6f9ff), C_SHADE=new THREE.Color(0xcfdcef), C_ROCK=new THREE.Color(0x5d5853), C_FOREST=new THREE.Color(0x56705f), C_WIND=new THREE.Color(0xe8eef7);
const C_ROCK2=new THREE.Color(0x7a6e62), _rc=new THREE.Color();
function terrainColor(x,z,nv,out,satW=0){
  const steep=1-nv.y;
  out.copy(C_SNOW).lerp(C_SHADE,Math.min(1,steep*2.2));
  out.lerp(C_WIND,vnoise(x/40,z/40)*0.6); // wind-packed patches
  const gr=GROOM(x,z); if(gr>0.6)out.lerp(C_GROOM,(gr-0.6)/0.4*0.7); else out.lerp(C_OFF,(1-gr)*0.35);
  const pw=Math.min(1,POW(x,z)/0.5); out.lerp(C_POW,pw*0.55); out.lerp(C_CRUST,Math.min(1,CRUST(x,z))*0.4*(1-pw));
  const r=Math.max(Math.min(1,Math.max(0,(steep-TER.rockSlope)*6)),ROCKM(x,z));
  if(r>0.02){const y=H(x,z), band=0.5+0.5*Math.sin(y*1.7+vnoise(x/30,z/30)*6), frac=vnoise(x/3.1,z/3.1);
    _rc.copy(C_ROCK).lerp(C_ROCK2,band*0.55).multiplyScalar(0.78+0.4*frac);
    if(steep<0.75)_rc.lerp(C_SNOW,0.28*(1-steep)); // snow clinging to ledges
    out.lerp(_rc,r*TER.rockAmt);}
  out.lerp(C_FOREST,FOREST(x,z)*0.55*(1-r)); // aerial-photo tree cover darkens the snow so forests read from far away
  // Sentinel-2 winter imagery: the real mountain's look from a distance. Faded out on groomers: its 10 m pixels still carry
  // the dark of the trees we cleared off the runs (they showed as grey blocks on the snow)
  if(satW>0&&SAT(x,z,_sat))out.lerp(_sat,satW*(1-Math.min(1,gr/0.5)));
  if(parkLip(x,z))out.copy(C_DYE);
  return out;
}
function buildTerrain(){
  const T=makeSnowTextures();
  snowMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.82,metalness:0,normalMap:T.nt,normalScale:new THREE.Vector2(0.7,0.7),
    emissive:0xffffff,emissiveMap:T.st,emissiveIntensity:0.22,envMapIntensity:0.6});
  // blend CC0 normal maps per surface: corduroy on groomers, wind ripples off-piste, rock on cliffs
  snowMat.onBeforeCompile=sh=>{
    sh.uniforms.tCord={value:TX.cord}; sh.uniforms.tRock={value:TX.rock}; sh.uniforms.tRip={value:TX.rip};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 surf; attribute vec2 cuv; varying vec3 vSurf; varying vec2 vCuv; varying vec2 vWuv;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvSurf=surf; vCuv=cuv; vWuv=uv;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tCord; uniform sampler2D tRock; uniform sampler2D tRip; varying vec3 vSurf; varying vec2 vCuv; varying vec2 vWuv;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        { float dist=length(vViewPosition); float fade=1.0-smoothstep(12.0,45.0,dist);
          vec2 wp=vWuv*5.0*7.0; vec2 cell=floor(wp); float h=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
          float tw=step(0.996,fract(h*91.7+dot(normalize(vViewPosition),vec3(3.1,5.7,2.3))*1.6));
          float dotm=smoothstep(0.22,0.0,length(fract(wp)-0.5));
          float lit=clamp(dot(normal,directionalLights[0].direction),0.0,1.0)*(1.0-vSurf.y);
          reflectedLight.directSpecular+=directionalLights[0].color*(tw*dotm*lit*fade*1.2);
          float shade=1.0-clamp(dot(normal,directionalLights[0].direction),0.0,1.0);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(0.035,0.06,0.11)*(0.4+shade)*(1.0-vSurf.y); }`)
      .replace('#include <normal_fragment_maps>',`
        vec3 nC=texture2D(normalMap,vNormalMapUv).xyz*2.0-1.0;
        vec3 nR=texture2D(tRip,vWuv*0.45).xyz*2.0-1.0;
        vec3 nG=texture2D(tCord,vCuv).xyz*2.0-1.0; nG.xy*=1.6;
        vec3 nK=texture2D(tRock,vWuv*0.6).xyz*2.0-1.0; nK.xy*=2.2;
        vec3 mapN=normalize(mix(nC,nR,0.55*vSurf.z));
        mapN=normalize(mix(mapN,nG,clamp(vSurf.x,0.0,1.0)*0.85));
        mapN=normalize(mix(mapN,nK,clamp(vSurf.y,0.0,1.0)));
        mapN.xy*=normalScale;
        normal=normalize(tbn*mapN);`);
  };
  const g=new THREE.BufferGeometry();
  const pos=new Float32Array(N*N*3), col=new Float32Array(N*N*3), uv=new Float32Array(N*N*2), sf=new Float32Array(N*N*3), cu=new Float32Array(N*N*2);
  const nv=new THREE.Vector3(), tmp=new THREE.Color();
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){ if(WLD.on)break;
    const k=j*N+i, x=i*DX-W/2, z=j*DZ-Hd/2;
    pos[k*3]=x; pos[k*3+1]=hgt[k]-0.45; pos[k*3+2]=z; uv[k*2]=x/5; uv[k*2+1]=z/5;
    normalAt(x,z,nv,DX*0.8); terrainColor(x,z,nv,tmp,TER.satBlend);
    col[k*3]=tmp.r; col[k*3+1]=tmp.g; col[k*3+2]=tmp.b;
    const gr=GROOM(x,z); sf[k*3]=0; sf[k*3+1]=ROCKM(x,z); sf[k*3+2]=(1-Math.min(1,gr*1.6))*(1-0.75*Math.min(1,POW(x,z)/0.45)); cu[k*2]=x; cu[k*2+1]=z;
  }
  const idx=new Uint32Array((N-1)*(N-1)*6); let p=0;
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i,b=a+1,c=a+N,d=c+1;idx[p++]=a;idx[p++]=c;idx[p++]=b;idx[p++]=b;idx[p++]=c;idx[p++]=d;}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); g.setAttribute('surf',new THREE.BufferAttribute(sf,3)); g.setAttribute('cuv',new THREE.BufferAttribute(cu,2));
  g.setIndex(new THREE.BufferAttribute(idx,1));
  g.computeVertexNormals();
  // The 15 m far mesh sits 0.45 m under the bare DEM, but the 4 m lidar detail cuts gullies, cat-track benches and run
  // cut-ins deeper than that (9% of the map, 14% of groomers). There the far mesh poked up through the detailed snow you
  // ride, and you looked like you were skiing inside the mountain. Root fix: the far mesh is not drawn wherever the detail
  // patch is fully detailed (it only shows past the patch, where the patch fades exactly onto it).
  farMat=snowMat.clone(); const sb=snowMat.onBeforeCompile;
  farMat.onBeforeCompile=sh=>{ sb(sh); sh.uniforms.uPatch=farPatchU;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vFarXZ;').replace('#include <uv_vertex>','#include <uv_vertex>\nvFarXZ=position.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 uPatch; varying vec2 vFarXZ;')
      .replace('void main() {','void main() {\n  if(uPatch.w>0.5&&abs(vFarXZ.x-uPatch.x)<uPatch.z&&abs(vFarXZ.y-uPatch.y)<uPatch.z)discard;'); };
  farMat.customProgramCacheKey=()=>'farSnow';
  if(WLD.on){g.dispose(); wtInit();} else {const m=new THREE.Mesh(g,farMat); m.receiveShadow=true; scene.add(m); farMesh=m;} // open world: streamed quadtree (19_world_terrain)
  buildPatch();
  buildKickers(); pipeTerrainSync();
}
// crisp kicker meshes: the terrain grids are too coarse for a sharp lip, so each kicker gets its own 20 cm mesh, exactly the physics height
function buildKickers(){ if(PARK.off)return;
  const nv=new THREE.Vector3(), tmp=new THREE.Color();
  for(const K of KICK){
    const du=0.2, dv=0.25, ku0=-1, ku1=K.end-6, vw=K.hw+1.8, nu=Math.ceil((ku1-ku0)/du)+1, nvv=Math.ceil(2*vw/dv)+1;
    const pos=new Float32Array(nu*nvv*3), col=new Float32Array(nu*nvv*3), uv=new Float32Array(nu*nvv*2), sf=new Float32Array(nu*nvv*3), cu=new Float32Array(nu*nvv*2);
    for(let j=0;j<nvv;j++)for(let i=0;i<nu;i++){const k=j*nu+i, u=K.u0+ku0+i*du, v=-vw+j*dv;
      const x=PARK.a[0]+parkDir[0]*u-parkDir[1]*v, z=PARK.a[1]+parkDir[1]*u+parkDir[0]*v, ph=parkH(x,z);
      pos[k*3]=x; pos[k*3+1]=H(x,z)+(ph>0.05?0.05:-0.04); pos[k*3+2]=z; uv[k*2]=x/5; uv[k*2+1]=z/5;
      normalAt(x,z,nv,0.15); terrainColor(x,z,nv,tmp,0); col[k*3]=tmp.r; col[k*3+1]=tmp.g; col[k*3+2]=tmp.b;
      sf[k*3]=0.9; sf[k*3+1]=0; sf[k*3+2]=0; cu[k*2]=x; cu[k*2+1]=z;}
    const idx=new Uint32Array((nu-1)*(nvv-1)*6); let p=0;
    for(let j=0;j<nvv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,b=a+1,c=a+nu,d=c+1;idx[p++]=a;idx[p++]=c;idx[p++]=b;idx[p++]=b;idx[p++]=c;idx[p++]=d;}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3)); g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setAttribute('surf',new THREE.BufferAttribute(sf,3)); g.setAttribute('cuv',new THREE.BufferAttribute(cu,2)); g.setIndex(new THREE.BufferAttribute(idx,1)); g.computeVertexNormals();
    const m=new THREE.Mesh(g,snowMat); m.receiveShadow=true; m.castShadow=true; scene.add(m); kickMeshes.push(m);}
}
const kickMeshes=[];
let farMat=null, farMesh=null; const farPatchU={value:new THREE.Vector4(0,0,0,0)};
// tell the far mesh which square the visible detail patch fully covers (inside its 14-cell edge fade)
function farHole(cx,cz){farPatchU.value.set(cx,cz,PS*PSTEP/2-14*PSTEP-0.5,1);}
function rebuildPark(){kickDims(); for(const m of kickMeshes){scene.remove(m);m.geometry.dispose();} kickMeshes.length=0; buildKickers(); if(typeof updatePatch==='function')updatePatch(S.pos.x,S.pos.z,true);}
// high-detail snow patch (2 m grid) that follows the skier and shows bumps and wind ripples
const PS=Q.pr>=1.5?300:180, PSTEP=Q.pr>=1.5?1.5:2, patch={mesh:null,cx:1e9,cz:1e9};
function buildPatch(){
  const n=PS+1, g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*n*3),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*n*3),3));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*n*2),2));
  g.setAttribute('surf',new THREE.BufferAttribute(new Float32Array(n*n*3),3)); g.setAttribute('cuv',new THREE.BufferAttribute(new Float32Array(n*n*2),2));
  g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*n*3),3));
  const idx=new Uint32Array(PS*PS*6); let p=0;
  for(let j=0;j<PS;j++)for(let i=0;i<PS;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;idx[p++]=a;idx[p++]=c;idx[p++]=b;idx[p++]=b;idx[p++]=c;idx[p++]=d;}
  g.setIndex(new THREE.BufferAttribute(idx,1));
  patch.mesh=new THREE.Mesh(g,snowMat); patch.mesh.receiveShadow=true; patch.mesh.frustumCulled=false; scene.add(patch.mesh);
  patch.back=new THREE.Mesh(g.clone(),snowMat); patch.back.receiveShadow=true; patch.back.frustumCulled=false; patch.back.visible=false; scene.add(patch.back); patch.job=null;
}
function Hdisp(x,z){return H(x,z)+fineSnow(x,z)+0.02;}
// fill rows j0..j1 of a patch geometry centred on (cx,cz)
function patchRows(g,cx,cz,ca,sa,j0,j1){
  const n=PS+1, P=g.attributes.position.array, C=g.attributes.color.array, U=g.attributes.uv.array, nv=new THREE.Vector3(), tmp=new THREE.Color();
  const x0=cx-PS*PSTEP/2, z0=cz-PS*PSTEP/2, SF=g.attributes.surf.array, CU=g.attributes.cuv.array, NN=g.attributes.normal.array;
  for(let j=j0;j<j1;j++)for(let i=0;i<n;i++){const k=j*n+i, px=x0+i*PSTEP, pz=z0+j*PSTEP;
    // fade the detail out toward the edge so the patch blends into the far terrain
    const e=Math.min(i,j,PS-i,PS-j)/14, f=Math.min(1,e);
    P[k*3]=px; let hb=Hb(px,pz)+(WLD.on?RES(px,pz):0); hb=padGround(px,pz,hb); if(WLD.on){const cw=ctAt(px,pz); if(cw>0)hb+=(CT.h-hb)*cw; hb=rvCarve(px,pz,hb); const rw=rdAt(px,pz); if(rw>0)hb+=(RD.h-hb)*rw;} const rwq=WLD.on?rdAt(px,pz):0; P[k*3+1]=hb+(H(px,pz)-hb-parkH(px,pz)-edCover(px,pz)+fineSnow(px,pz)*(1-rwq)+0.02-0.12*rwq)*f-0.45*(1-f); if(PIPE.list.length){const pp=pipePatch(px,pz,hb); if(pp!=null)P[k*3+1]=Math.min(P[k*3+1],pp);} P[k*3+2]=pz; U[k*2]=px/5; U[k*2+1]=pz/5; // kickers have their own crisp mesh; the edge fades onto the world nodes (bare + lidar relief, 0.45 under)
    normalAt(px,pz,nv); NN[k*3]=nv.x; NN[k*3+1]=nv.y; NN[k*3+2]=nv.z; terrainColor(px,pz,nv,tmp,TER.satBlend*(1-f)); C[k*3]=tmp.r; C[k*3+1]=tmp.g; C[k*3+2]=tmp.b;
    const gr=GROOM(px,pz), rx=px-cx, rz=pz-cz; SF[k*3]=Math.max(0,(gr-0.6)/0.4); SF[k*3+1]=Math.max(ROCKM(px,pz),Math.min(1,Math.max(0,(1-nv.y-0.32)*6))); SF[k*3+2]=(1-Math.min(1,gr*1.6))*(1-0.75*Math.min(1,POW(px,pz)/0.45));
    CU[k*2]=(rx*ca-rz*sa)/0.9; CU[k*2+1]=(rx*sa+rz*ca)/6;}
}
function patchDone(g){g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.uv.needsUpdate=g.attributes.surf.needsUpdate=g.attributes.cuv.needsUpdate=g.attributes.normal.needsUpdate=true;}
function patchDir(cx,cz){const nv=new THREE.Vector3(); normalAt(cx,cz,nv,30); const fl=Math.atan2(nv.x,nv.z); return [Math.cos(fl),Math.sin(fl)];}
function updatePatch(x,z,force){
  const snap=32, cx=Math.round(x/snap)*snap, cz=Math.round(z/snap)*snap;
  if(force){ // immediate (editor, settings, teleports): rebuild the visible patch now and drop any background job
    patch.job=null; patch.cx=cx; patch.cz=cz; const [ca,sa]=patchDir(cx,cz); const g=patch.mesh.geometry; patchRows(g,cx,cz,ca,sa,0,PS+1); patchDone(g); farHole(cx,cz); return;}
  if(!patch.job){ if(cx===patch.cx&&cz===patch.cz)return;
    if(patch.cx>1e8){updatePatch(x,z,true);return;} // first build: do it now
    const [ca,sa]=patchDir(cx,cz); patch.job={cx,cz,ca,sa,j:0,normals:false}; }
  // background: a few rows per frame into the hidden mesh, ~3 ms budget, then normals, then swap
  const J=patch.job, g=patch.back.geometry, t0=performance.now();
  while(J.j<PS+1&&performance.now()-t0<3){const j1=Math.min(PS+1,J.j+8); patchRows(g,J.cx,J.cz,J.ca,J.sa,J.j,j1); J.j=j1;}
  if(J.j<PS+1)return;
  if(!J.normals){J.normals=true; return;} // normals on the next frame so the two costs don't stack
  patchDone(g); const f=patch.mesh; patch.mesh=patch.back; patch.back=f; patch.mesh.visible=true; patch.back.visible=false;
  patch.cx=J.cx; patch.cz=J.cz; patch.job=null; farHole(J.cx,J.cz);
}

// height of the snow as it is drawn at (x,z), for things that stand on it far from you (NPC skiers, 58_npc): inside the detail patch it reads the
// patch's own vertices (same triangles, so exact even in the patch's fade band, where Hdisp is up to 0.45 m high); past it, the world node
// height (19_world_terrain wtY) or the old far mesh (hgt, 0.45 m under the DEM). While the patch is being rebuilt (time-sliced) its rows mix old and
// new positions, so it falls back to Hdisp near the old centre. Was H + fineSnow·0.85 - 0.02: 4 cm under the patch, ~0.4 m above the far terrain.
function snowSurfY(x,z){
  if(patch.mesh&&!patch.job){const P=patch.mesh.geometry.attributes.position.array, n=PS+1, px=(x-P[0])/PSTEP, pz=(z-P[2])/PSTEP;
    if(px>=0&&pz>=0&&px<PS&&pz<PS){const i=px|0, j=pz|0, fx=px-i, fz=pz-j, k=(j*n+i)*3, a=P[k+1], b=P[k+4], c=P[k+n*3+1], d=P[k+n*3+4];
      return fx+fz<=1? a+(b-a)*fx+(c-a)*fz : d+(c-d)*(1-fx)+(b-d)*(1-fz);}}
  else if(patch.mesh&&Math.max(Math.abs(x-patch.cx),Math.abs(z-patch.cz))<(PS/2-14)*PSTEP)return Hdisp(x,z);
  if(WLD.on)return wtY(x,z,true);
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ; gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001); const i=gx|0, j=gz|0, fx=gx-i, fz=gz-j;
  const a=hgt[j*N+i], b=hgt[j*N+i+1], c=hgt[(j+1)*N+i], d=hgt[(j+1)*N+i+1]; return (fx+fz<=1? a+(b-a)*fx+(c-a)*fz : d+(c-d)*(1-fx)+(b-d)*(1-fz))-0.45;}
// test hook: the height of the snow actually drawn at (x,z) — far mesh (unless hidden under the patch) and detail patch
function drawnSnowY(x,z){
  const tri=(A,n,i,j,fx,fz,o,st)=>{const a=A[(j*n+i)*st+o],b=A[(j*n+i+1)*st+o],c=A[((j+1)*n+i)*st+o],d=A[((j+1)*n+i+1)*st+o];
    return fx+fz<=1? a+(b-a)*fx+(c-a)*fz : d+(c-d)*(1-fx)+(b-d)*(1-fz);};
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ; gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const far=tri(hgt,N,gx|0,gz|0,gx-(gx|0),gz-(gz|0),0,1)-0.45, u=farPatchU.value;
  const farShown=!(u.w>0.5&&Math.abs(x-u.x)<u.z&&Math.abs(z-u.y)<u.z);
  let pat=null; if(patch.mesh){const P=patch.mesh.geometry.attributes.position.array, n=PS+1, px=(x-P[0])/PSTEP, pz=(z-P[2])/PSTEP;
    if(px>=0&&pz>=0&&px<PS&&pz<PS)pat=tri(P,n,px|0,pz|0,px-(px|0),pz-(pz|0),1,3);}
  return {far,farShown,pat,drawn:Math.max(farShown?far:-1e9,pat??-1e9),pcx:patch.cx,pcz:patch.cz,job:!!patch.job};
}
