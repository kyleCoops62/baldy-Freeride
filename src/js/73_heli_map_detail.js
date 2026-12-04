// ---------- 3D map close-up detail (Kyle 11-26: "make the 3d map even more detailed especially when you zoom in and rework the way the runs look") ----------
// Quadtree tiles stream in as you zoom: each tile is a finer piece of the real terrain (MAPD.grid² heights from H, so lidar relief,
// park builds and the superpipe show) wearing its own baked map texture (MAPD.px²): the topo palette of the far map (hillshade, forest,
// groomed snow, rock, red cliff bands), contours that get finer per level, water, streets, building footprints, trail-map runs and lifts.
// Level 1 tiles are 1024 m (2 m/px), each level halves them, down to MAPD.maxLvl (4: 128 m tiles, 0.25 m/px). Line widths are fixed in
// pixels per level, so lines keep their size on screen as tiles refine while run corridors grow to their real width. The far relief is
// cut away under drawn tiles (mdMaskMat: a 128 m coverage mask), and tile skirts hide the seams between levels.
// Near the camera, trees, buildings and park builds switch to detailed 3D (cells of MD_CELL m), lifts get towers, two ropes and chairs.
// Memory (Fix list 1.6.6): every tile shares one uv buffer and one triangle list on the GPU, normals are 4 normalized shorts, and the cache
// keeps only as many tiles as fit in MAPD.memMB (88 MiB, about 52 tiles; 90 tiles used to be ~190 MB). Tiles on screen or fading out are never dropped.
const MAPD_DEF={on:1,px:512,grid:128,maxLvl:4,split:2.3,ms:12,cache:90,memMB:88,fade:220,prefetch:1,worker:1,runW:1,runFill:0.55,runLine:1,arrows:1,contour:1,trees3d:1,treeNear:1800,bld3d:1,bldNear:2600,chairs:1,minD:110};
const MAPD=sysStore('baldy.mapdetail',MAPD_DEF);
const MD={stepT:0,slice:2,park:[],wkJobs:new Map(),wkId:0,wkN:0,wkTimeout:4000,featV:0,tiles:new Map(),drawn:new Set(),linger:new Set(),fading:0,grp:null,job:null,jobT:null,frame:0,bakeMs:0,baked:0,mask:null,maskTex:null,maskKey:'',uMO:null,uOn:null,T1:1024,TX:128,
  feat:null,sat:null,cells:[],bcells:[],mats:null,want:[],stat:{}};
const MD_CELL=512;
// trail-map styles: colour [r,g,b], label class, symbol. Difficulty comes from OpenStreetMap (tools/run_difficulty.py writes it into lines.json)
const MD_DIFF={easy:{c:[22,150,72],cls:'lb-green'},intermediate:{c:[28,92,206],cls:'lb-blue'},advanced:{c:[22,24,30],cls:'lb-black'},expert:{c:[22,24,30],cls:'lb-dbl'},freeride:{c:[222,100,36],cls:'lb-free'}};
function mdDiff(r){ let d=r.d==='novice'?'easy':r.d; if(!MD_DIFF[d])d=r.k==='chute'?'expert':(r.k==='bowl'||r.drop>380)?'advanced':/Lane|Road/.test(r.n)?'easy':'intermediate'; return d;}
function mdRunStyle(r){ const d=mdDiff(r), lane=/Lane|Road|Trip|Cut ?Off|Pass$/.test(r.n)&&r.k==='run'&&(r.pitch||20)<17;
  // real-world corridor widths (m): groomed runs ~30, bowls are open faces, chutes narrow, cat tracks a groomer wide
  const w=(r.k==='bowl'?75:r.k==='chute'?16:r.k==='glade'?36:lane?9:30)*MAPD.runW;
  const c=MD_DIFF[d].c, fc=r.k==='glade'?[196,222,200]:c.map(v=>Math.round(v+(255-v)*0.7)); // fc: pale corridor tint
  return {d,c,fc,cls:MD_DIFF[d].cls,w,glade:r.k==='glade',lane,bowl:r.k==='bowl',free:d==='freeride'||/Out of Bounds/.test(r.n)};}
function mdCss(c,a=1){return `rgba(${c[0]},${c[1]},${c[2]},${a})`;}

// ---- far relief: cut away where a detail tile is drawn ----
// safety net: if a GPU ever rejects the masked shaders, drop the mask (tiles then just sit in front of the far relief by polygon offset)
function mdMaskGuard(r){ if(!r||!r.debug)return; r.debug.onShaderError=(gl,prog,vs,fs)=>{ console.error('heli map shader error',gl.getShaderInfoLog(vs)||'',gl.getShaderInfoLog(fs)||'',gl.getProgramInfoLog(prog)||'');
  if(MD.maskBad)return; MD.maskBad=true; const M=THREE.Material.prototype; const ms=[...(MD.maskMats||[])]; for(const t of MD.tiles.values())if(t.mesh){ms.push(t.mesh.material); t.uF=null;}
  for(const m of ms){m.onBeforeCompile=M.onBeforeCompile; m.customProgramCacheKey=M.customProgramCacheKey; m.needsUpdate=true;}};}
function mdMaskMat(m){ if(MD.maskBad)return m; (MD.maskMats||(MD.maskMats=[])).push(m);
  if(!MD.uMO){MD.uMO={value:new THREE.Vector4(0,0,1,1)}; MD.uOn={value:0}; const b=mapBox(), nx=Math.ceil((b[2]-b[0])/MD.TX)+1, nz=Math.ceil((b[3]-b[1])/MD.TX)+1;
    MD.mask=new Uint8Array(nx*nz*4); MD.maskTex=new THREE.DataTexture(MD.mask,nx,nz); MD.maskTex.magFilter=MD.maskTex.minFilter=THREE.NearestFilter; MD.maskTex.generateMipmaps=false; MD.maskTex.needsUpdate=true;
    MD.mn=[nx,nz]; MD.uMO.value.set(b[0],b[1],1/(MD.TX*nx),1/(MD.TX*nz)); MD.uMask={value:MD.maskTex};}
  m.onBeforeCompile=sh=>{ sh.uniforms.mdMask=MD.uMask; sh.uniforms.mdMO=MD.uMO; sh.uniforms.mdOn=MD.uOn;
    sh.vertexShader='varying vec2 vMdW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n\tvMdW=(modelMatrix*vec4(transformed,1.0)).xz;');
    sh.fragmentShader='uniform sampler2D mdMask;\nuniform vec4 mdMO;\nuniform float mdOn;\nvarying vec2 vMdW;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n\tif(mdOn>0.5&&texture2D(mdMask,(vMdW-mdMO.xy)*mdMO.zw).r>0.5)discard;');};
  m.customProgramCacheKey=()=>'mdmask'; return m;}
function mdMaskOn(){ const o=[]; for(const t of MD.drawn)if(!t.uF||t.uF.value>=1)o.push(t); for(const t of MD.linger)o.push(t); return o;}
function mdMaskUpdate(){ const on=mdMaskOn(), key=on.map(t=>t.k).sort().join('|'); if(key===MD.maskKey)return; MD.maskKey=key; MD.mask.fill(0);
  const b=mapBox(), [nx,nz]=MD.mn; for(const t of on){const i0=Math.round((t.x0-b[0])/MD.TX), j0=Math.round((t.z0-b[1])/MD.TX), n=Math.round(t.s/MD.TX);
    for(let j=j0;j<j0+n;j++)for(let i=i0;i<i0+n;i++)if(i>=0&&j>=0&&i<nx&&j<nz)MD.mask[(j*nx+i)*4]=255;}
  MD.maskTex.needsUpdate=true; MD.uOn.value=on.length?1:0;}
// depth bias: drawn tiles sit in front of the far map and its overlay; a tile being replaced sits a little behind the one dissolving in over it
function mdOffset(t,lin){ const m=t.mesh.material; m.polygonOffsetFactor=lin?-2.5:-3; m.polygonOffsetUnits=lin?-5:-6;}
// the dissolve: interleaved-gradient-noise dither, so the tile stays opaque (no sorting, no blending) while it comes in
function mdFadeMat(t,m){ if(MD.maskBad)return m; t.uF={value:1};
  m.onBeforeCompile=sh=>{ sh.uniforms.mdFade=t.uF; sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform float mdFade;\nvoid main() {\n\tif(mdFade<1.0&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))>mdFade)discard;');};
  m.customProgramCacheKey=()=>'mdfade'; return m;}

function mdClearTiles(){ for(const t of MD.tiles.values())mdFree(t); MD.tiles.clear(); MD.drawn.clear(); MD.linger=new Set(); MD.park=[]; MD.wkJobs.clear(); MD.job=null; MD.jobT=null; MD.maskKey=''; MD.want=[]; if(MD.mask){MD.mask.fill(0); MD.maskTex.needsUpdate=true; MD.uOn.value=0;}
  if(MD.tpl){const g=new THREE.BufferGeometry(); g.setAttribute('uv',MD.tpl.uvA); g.setIndex(MD.tpl.idxA); g.dispose(); MD.tpl=null;}} // no tile left: free the shared buffers too
function mdReset(){ mdClearTiles(); MD.maskMats=[]; MD.grp=new THREE.Group(); MD.grp.name='mapDetail'; MD.feat=null; MD.cells=[]; MD.bcells=[]; MD.objs=null;}
function mdFree(t){ if(t.mesh){const g=t.mesh.geometry; g.deleteAttribute('uv'); g.setIndex(null); g.dispose(); /* the shared uv and triangle buffers stay for the other tiles */ t.mesh.material.map.dispose(); t.mesh.material.dispose(); if(t.mesh.parent)t.mesh.parent.remove(t.mesh);} t.mesh=null; t.ok=false;}

// GPU bytes of one tile (texture with its mip chain + its own position and normal buffers), and how many tiles MAPD.memMB holds (never more than MAPD.cache)
function mdTileBytes(){ const G1=(MAPD.grid|0)+1, nv=G1*G1+4*G1, px=MAPD.px|0; return px*px*4*4/3+nv*(12+8);}
function mdCap(){ return Math.max(8,Math.min(MAPD.cache,Math.floor((MAPD.memMB||88)*1048576/mdTileBytes())));}
// what the cached tiles hold on the GPU now, shared buffers counted once (the map's own stat, and tests/node/mapmem.mjs)
function mdGpuBytes(){ const seen=new Set(); let b=0; for(const t of MD.tiles.values()){ if(!t.mesh)continue; const g=t.mesh.geometry, m=t.mesh.material.map;
    for(const a of [...Object.values(g.attributes),g.index])if(a&&!seen.has(a)){seen.add(a); b+=a.count*a.itemSize*(a.array?a.array.BYTES_PER_ELEMENT:a.bpe||4);}
    if(m&&!seen.has(m)){seen.add(m); b+=m.image.width*m.image.height*4*(m.generateMipmaps?4/3:1);}} return b;}

// ---- tile selection (every frame): split by camera distance, parents stand in until all four children are ready ----
const _mdF=new THREE.Frustum(), _mdM=new THREE.Matrix4(), _mdB=new THREE.Box3();
function mdFrame(){
  MD.frame++; if(!H3.built)return; const tf=performance.now(); if(!MAPD.on){if(MD.drawn.size||MD.linger.size){for(const t of [...MD.drawn,...MD.linger])if(t.mesh)t.mesh.visible=false; MD.drawn.clear(); MD.linger.clear(); mdMaskUpdate();} mdNear(); return;}
  const cam=h3Cam.position, b=mapBox(), s1=MD.T1, mode=H3.mode==='sat'?'sat':'topo';
  _mdM.multiplyMatrices(h3Cam.projectionMatrix,h3Cam.matrixWorldInverse); _mdF.setFromProjectionMatrix(_mdM);
  const want=[], draw=new Set(), far=MAPD.split*s1*1.35;
  const dist=(x0,z0,s)=>{const dx=Math.max(x0-cam.x,0,cam.x-x0-s), dz=Math.max(z0-cam.z,0,cam.z-z0-s), dy=Math.max(0,cam.y-H(x0+s/2,z0+s/2)-s*0.15); return Math.hypot(dx,dy,dz);};
  const seen=(x0,z0,s)=>{const hc=H(x0+s/2,z0+s/2); _mdB.min.set(x0,hc-s*0.7-60,z0); _mdB.max.set(x0+s,hc+s*0.7+60,z0+s); return _mdF.intersectsBox(_mdB);};
  // returns true when its whole square is covered by ready tiles in draw
  // priority p: tiles with nothing of their own under them first (coarse first: the whole view gets map quickly), then refinements, biggest on screen (d/s small) first
  const visit=(L,i,j,anc)=>{ const s=s1/2**(L-1), x0=b[0]+i*s, z0=b[1]+j*s; if(x0>=b[2]||z0>=b[3]||!seen(x0,z0,s))return true;
    const d=dist(x0,z0,s), k=mode+L+'/'+i+'/'+j, t=MD.tiles.get(k), ok=!!(t&&t.ok), p=d/s+(anc?MAPD.split*2:0);
    if(L<MAPD.maxLvl&&d<MAPD.split*s){ const sub=new Set(draw); let all=true; for(let q=0;q<4;q++)all=visit(L+1,i*2+(q&1),j*2+(q>>1),anc||ok)&&all;
      if(all)return true; if(ok){ for(const c of [...draw])if(!sub.has(c))draw.delete(c); draw.add(t); t.last=MD.frame; return true;}
      if(!anc&&!t)want.push({k,L,i,j,x0,z0,s,d,p:p-1,mode}); // nothing under this square yet: bake it whole first, its children refine it after
      return false;}
    if(ok){draw.add(t); t.last=MD.frame; return true;}
    if(!t)want.push({k,L,i,j,x0,z0,s,d,p,mode}); return false;};
  // prefetch (only when nothing on screen is waiting): squares just off screen and one split further in, so a small pan or zoom finds them ready
  const pre=(L,i,j,out)=>{ const s=s1/2**(L-1), x0=b[0]+i*s, z0=b[1]+j*s; if(x0>=b[2]||z0>=b[3])return; const d=dist(x0,z0,s);
    if(!seen(x0-s*0.6,z0-s*0.6,s*2.2)&&d>s)return; const k=mode+L+'/'+i+'/'+j;
    if(!MD.tiles.has(k))out.push({k,L,i,j,x0,z0,s,d,p:d/s,mode,pre:true});
    if(L<MAPD.maxLvl&&d<MAPD.split*1.35*s)for(let q=0;q<4;q++)pre(L+1,i*2+(q&1),j*2+(q>>1),out);};
  if(H3.d<far*1.6){ const i0=Math.max(0,Math.floor((cam.x-far-b[0])/s1)), i1=Math.floor((Math.min(b[2]-1,cam.x+far)-b[0])/s1), j0=Math.max(0,Math.floor((cam.z-far-b[1])/s1)), j1=Math.floor((Math.min(b[3]-1,cam.z+far)-b[1])/s1);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x0=b[0]+i*s1,z0=b[1]+j*s1; if(dist(x0,z0,s1)<far)visit(1,i,j,false);}
    if(!want.length&&!MD.job&&!MD.park.length&&MAPD.prefetch>0&&MD.tiles.size<mdCap()-4){ const out=[]; for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x0=b[0]+i*s1,z0=b[1]+j*s1; if(dist(x0,z0,s1)<far*1.2)pre(1,i,j,out);}
      out.sort((a,b)=>a.p-b.p); want.push(...out.slice(0,Math.max(0,mdCap()-4-MD.tiles.size)));}}
  // a tile that comes on screen dissolves in over MAPD.fade ms; the tiles it replaces stay under it until it is solid
  const now=performance.now(), fd=MD.maskBad?0:MAPD.fade, fading=[];
  for(const t of draw){ if(!MD.drawn.has(t)&&!MD.linger.has(t))t.f0=now; const f=fd>0?Math.min(1,(now-t.f0)/fd):1; if(t.uF)t.uF.value=f; if(f<1)fading.push(t);
    t.mesh.visible=true; if(!t.mesh.parent)MD.grp.add(t.mesh); mdOffset(t,0);}
  const lin=new Set(); for(const t of [...MD.drawn,...MD.linger]){ if(draw.has(t)||!t.mesh)continue;
    if(fading.some(f=>f.x0<t.x0+t.s&&t.x0<f.x0+f.s&&f.z0<t.z0+t.s&&t.z0<f.z0+f.s)){lin.add(t); t.last=MD.frame; mdOffset(t,1);} else t.mesh.visible=false;}
  MD.drawn=draw; MD.linger=lin; MD.fading=fading.length; mdMaskUpdate(); want.sort((a,b)=>a.p-b.p); MD.want=want;
  // bake within the frame budget, nearest first
  const t0=performance.now(); let n=0;
  while(performance.now()-tf<MAPD.ms-MD.slice*0.5){ // the whole of mdFrame keeps to MAPD.ms; a step can run MD.slice past where it starts
    if(!MD.job){ const k=MD.park.findIndex(p=>p.t.wres||p.t.wfail); if(k>=0){MD.job=MD.park[k].g; MD.jobT=MD.park[k].t; MD.park.splice(k,1);}} // a tile back from the worker: finish its mesh
    if(!MD.job){ if(MD.park.length>=3)break; // worker busy enough; keep the main thread free
      const w=MD.want.shift(); if(!w)break; if(MD.tiles.has(w.k))continue; if(w.pre&&MD.tiles.size>=mdCap()-4){MD.want.length=0; break;} const t=Object.assign({ok:false,mesh:null,last:MD.frame},w); MD.tiles.set(w.k,t); MD.jobT=t; MD.job=mdBake(t);}
    MD.stepT=performance.now(); const r=MD.job.next(); if(r.done){if(MD.jobT)MD.jobT.last=MD.frame; /* just finished: it counts as used now, not when it was queued */ MD.job=null; MD.baked++; n++;} else if(r.value==='wait'){MD.park.push({g:MD.job,t:MD.jobT}); MD.job=null;}}
  for(const p of MD.park)if(!p.t.wres&&!p.t.wfail&&performance.now()-p.t.wt0>MD.wkTimeout){mdWkBad('no answer in '+MD.wkTimeout+' ms'); break;}
  MD.bakeMs=performance.now()-t0;
  // forget the oldest tiles past the cache size (mdCap: what fits in MAPD.memMB); never one this frame used or just finished (a refinement
  // waiting for its siblings), or a busy view would bake and drop the same tiles over and over
  const cap=mdCap(); if(MD.tiles.size>cap){const old=[...MD.tiles.values()].filter(t=>t.ok&&!MD.drawn.has(t)&&!MD.linger.has(t)&&t.last<MD.frame).sort((a,b)=>a.last-b.last); for(const t of old.slice(0,MD.tiles.size-cap)){mdFree(t); MD.tiles.delete(t.k);}}
  mdNear(tf); MD.stat={drawn:MD.drawn.size,fading:MD.fading,linger:MD.linger.size,queue:MD.want.length,tiles:MD.tiles.size,baked:MD.baked,ms:Math.round(MD.bakeMs*10)/10};
}

// pixels: the topo palette (same formula as buildMap, so tiles match the far map) + contours, or the satellite photo.
// Self-contained (no THREE, no world data) so it also runs in the bake worker (mdWk); sat is the main thread's photo or null.
function* mdPixels(t,lay,img,G,PX,sat,RV,RD){
  const s=t.s, x0=t.x0, z0=t.z0, G1=G+1, mpp=s/PX, cpx=PX/G, I=Math.max(10,40/2**(t.L-1))/Math.max(0.25,MAPD.contour), idx=5; // RV/RD: this pixel row, blended between its two grid rows once (then only across)
  for(let pj=0;pj<PX;pj++){ const fv=(pj+0.5)/cpx, j=Math.min(G-1,Math.floor(fv)), b=fv-j, r0=j*G1*6, r1=r0+G1*6;
    for(let i=0;i<G1*6;i++)RV[i]=lay[r0+i]*(1-b)+lay[r1+i]*b; for(let i=0;i<G1;i++)RD[i]=lay[r1+i*6+1]-lay[r0+i*6+1];
    for(let pi=0;pi<PX;pi++){ const fu=(pi+0.5)/cpx, i=Math.min(G-1,Math.floor(fu)), a=fu-i, k0=i*6, k1=k0+6;
      const a1=1-a, sh=RV[k0]*a1+RV[k1]*a, ft=RV[k0+1]*a1+RV[k1+1]*a, f=RV[k0+2]*a1+RV[k1+2]*a, rk=RV[k0+3]*a1+RV[k1+3]*a, gr=RV[k0+4]*a1+RV[k1+4]*a, sl=RV[k0+5]*a1+RV[k1+5]*a, x=x0+(pi+0.5)*mpp, z=z0+(pj+0.5)*mpp; let r,g,bb;
      if(sat&&inB(x,z)){const c=mdSatAt(sat,x,z); r=c[0]; g=c[1]; bb=c[2];}
      else{ const e=(ft-5700)/3500; r=150+sh*95+e*12; g=165+sh*82+e*10; bb=190+sh*60;
        if(gr>0.35){const q=gr>=0.85?1:(gr-0.35)*2, w=q*q*(3-2*q); r+=8*w;g+=10*w;bb+=12*w;} /* groomed snow: a soft ramp, not a hard 0.6 cut that steps along the groom raster */
        r=r*(1-f)+70*f; g=g*(1-f)+104*f; bb=bb*(1-f)+80*f;
        if(rk>0.35){const q=Math.min(1,(rk-0.35)*2)*0.75; r=r*(1-q)+150*q; g=g*(1-q)+112*q; bb=bb*(1-q)+96*q;}
        if(rk>0.5&&sl>0.6){const q=Math.min(1,(rk-0.5)*4)*Math.min(1,(sl-0.6)*4)*0.7; r=r*(1-q)+222*q; g=g*(1-q)+38*q; bb=bb*(1-q)+30*q;}}
      if(MAPD.contour>0){ // anti-aliased contour line: distance to the nearest interval in pixels (bilinear gradient)
        const gu=(RV[k1+1]-RV[k0+1])/cpx, gv=(RD[i]*(1-a)+RD[i+1]*a)/cpx;
        const gp=Math.sqrt(gu*gu+gv*gv)/I+1e-6, v=ft/I, n=Math.round(v), ix=((n%idx)+idx)%idx===0, d=Math.abs(v-n)/gp, lw=ix?1.5:0.9;
        let q=Math.min(1,Math.max(0,lw*0.5+0.5-d))*(ix?0.6:0.34)*(sat?0.6:1); if(gp>0.45)q*=0.45/gp; // cliffs: lines crowd, fade them
        r=r*(1-q)+92*q; g=g*(1-q)+70*q; bb=bb*(1-q)+50*q;}
      const o=(pj*PX+pi)*4; img[o]=r<0?0:r>255?255:r; img[o+1]=g<0?0:g>255?255:g; img[o+2]=bb<0?0:bb>255?255:bb; img[o+3]=255;} // clamp: a Uint8Array wraps, it does not clamp
    if((pj&31)===31)yield;}
}

// ---- one tile: heights -> layers -> pixels -> vectors -> mesh (a generator, stepped inside the frame budget) ----
function* mdBake(t){
  const G=MAPD.grid|0, PX=MAPD.px|0, s=t.s, dx=s/G, x0=t.x0, z0=t.z0, G3=G+3;
  const Q=MD.pool&&MD.pool.G===G?MD.pool:(MD.pool={G,hg:new Float32Array(G3*G3),nrm:new Float32Array((G+1)**2*3),lay:new Float32Array((G+1)**2*6)}); // scratch reused tile to tile (less garbage, fewer GC pauses)
  const own=MD.keepImg||mdWk(), hg=own?new Float32Array(G3*G3):Q.hg; // one extra ring each side for normals; a parked job (worker) keeps its own arrays
  for(let j=0;j<G3;j++){ for(let i=0;i<G3;i++)hg[j*G3+i]=H(x0+(i-1)*dx,z0+(j-1)*dx); if((j&15)===15)yield;}
  const G1=G+1, nrm=own?new Float32Array(G1*G1*3):Q.nrm, lay=own?new Float32Array(G1*G1*6):Q.lay; // sh, feet, forest, rock, groom, slope
  const Lx=-0.6,Ly=0.7,Lz=-0.4, Ll=Math.hypot(Lx,Ly,Lz);
  // the forest and groom rasters step along cut lines (one source pixel each): soften them with a 2x2 box of samples, on every level a step could show (same filter on neighbours: no seams)
  const fr=inB(x0+s/2,z0+s/2)?W/RW:(WLD.fs||30), fo=fr*0.55, FOR=dx<fr*4?(x,z)=>(FOREST(x-fo,z-fo)+FOREST(x+fo,z-fo)+FOREST(x-fo,z+fo)+FOREST(x+fo,z+fo))*0.25:FOREST, GRM=dx<fr*4?(x,z)=>(GROOM(x-fo,z-fo)+GROOM(x+fo,z-fo)+GROOM(x-fo,z+fo)+GROOM(x+fo,z+fo))*0.25:GROOM; // (an early out on all-forest/no-forest brings the steps back)
  for(let j=0;j<G1;j++){ for(let i=0;i<G1;i++){const k=j*G1+i, c=(j+1)*G3+i+1, hx=(hg[c+1]-hg[c-1])/(2*dx), hz=(hg[c+G3]-hg[c-G3])/(2*dx), nl=Math.hypot(hx,1,hz);
      nrm[k*3]=-hx/nl; nrm[k*3+1]=1/nl; nrm[k*3+2]=-hz/nl; const x=x0+i*dx, z=z0+j*dx;
      lay[k*6]=Math.max(0,(-hx*Lx+Ly-hz*Lz)/Ll/nl); lay[k*6+1]=(hg[c]+BASE)*3.28084; lay[k*6+2]=FOR(x,z)*0.8; lay[k*6+3]=ROCKM(x,z); lay[k*6+4]=GRM(x,z); lay[k*6+5]=Math.hypot(hx,hz);}
    if((j&15)===15)yield;}
  const sat=t.mode==='sat'?mdSatPx():null, W2=!sat&&mdWk();
  let img=null;
  if(W2){ mdWkPost(W2,t,lay,G,PX); while(!t.wres&&!t.wfail)yield 'wait'; img=t.wres; t.wres=null;} // pixels + vectors off the main thread
  if(!img){ img=new Uint8Array(PX*PX*4); yield* mdPixels(t,lay,img,G,PX,sat,Q.rv||(Q.rv=new Float32Array(G1*6)),Q.rd||(Q.rd=new Float32Array(G1))); yield* mdVectors(t,img,PX);}
  // mesh: (G+1)² grid + skirts hanging under every edge
  const nv=G1*G1+4*G1, pos=new Float32Array(nv*3), nor=new Int16Array(nv*4), sk=Math.max(4,s*0.03); // normals: 4 normalized shorts (8 bytes, 4-byte aligned for Metal; 1/32767 steps, no visible change)
  const M=mdMeshTpl(G), ring=M.ring, v=G1*G1; for(let k=0;k<v;k++){nor[k*4]=Math.round(nrm[k*3]*32767); nor[k*4+1]=Math.round(nrm[k*3+1]*32767); nor[k*4+2]=Math.round(nrm[k*3+2]*32767);}
  for(let j=0;j<G1;j++)for(let i=0;i<G1;i++){const k=j*G1+i; pos[k*3]=x0+i*dx; pos[k*3+1]=hg[(j+1)*G3+i+1]; pos[k*3+2]=z0+j*dx;}
  for(let q=0;q<ring.length;q++){const k=ring[q], o=v+q; pos[o*3]=pos[k*3]; pos[o*3+1]=pos[k*3+1]-sk; pos[o*3+2]=pos[k*3+2]; nor[o*4]=nor[k*4]; nor[o*4+1]=nor[k*4+1]; nor[o*4+2]=nor[k*4+2];}
  yield; // the mesh's GPU objects next, in a step of their own
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,4,true));
  g.computeBoundingSphere(); g.computeBoundingBox(); for(const k in g.attributes)g.attributes[k].onUpload(mdDropArray);
  g.setAttribute('uv',M.uvA); g.setIndex(M.idxA); // the same uvs and triangles for every tile: one GPU buffer each (mdMeshTpl), kept when a tile is freed (mdFree)
  const tex=new THREE.DataTexture(img,PX,PX); tex.colorSpace=THREE.SRGBColorSpace; tex.generateMipmaps=true; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.magFilter=THREE.LinearFilter;
  tex.anisotropy=h3Tex.topo?h3Tex.topo.anisotropy:4; tex.needsUpdate=true; tex.onUpdate=()=>{if(tex.image)tex.image.data=null;};
  t.mesh=new THREE.Mesh(g,mdFadeMat(t,new THREE.MeshLambertMaterial({map:tex,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}))); /* in front of the far relief and its overlay even without the mask */ t.mesh.visible=false; t.mesh.name='mapTile '+t.k; t.img=MD.keepImg?img:null; t.hg=MD.keepImg?hg:null; t.ok=true;
}
function mdDropArray(){this.bpe=this.array.BYTES_PER_ELEMENT; this.array=null;}
// what every (G+1)² tile mesh shares: uvs, the border ring and the triangle list (grid + skirts, both windings), built once per grid size
function mdMeshTpl(G){ if(MD.tpl&&MD.tpl.G===G)return MD.tpl; const G1=G+1, v=G1*G1, ring=[], edge=[[0,0,1,0],[G,0,0,1],[G,G,-1,0],[0,G,0,-1]]; // walk the border once round
  for(const [si,sj,di,dj] of edge)for(let q=0;q<G;q++)ring.push((sj+dj*q)*G1+si+di*q);
  const uv=new Float32Array((v+ring.length)*2), idx=new (v+ring.length>65535?Uint32Array:Uint16Array)(G*G*6+ring.length*12); let n=0;
  for(let j=0;j<G1;j++)for(let i=0;i<G1;i++){const k=j*G1+i; uv[k*2]=i/G; uv[k*2+1]=j/G;}
  for(let q=0;q<ring.length;q++){const k=ring[q], o=v+q; uv[o*2]=uv[k*2]; uv[o*2+1]=uv[k*2+1];}
  for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=j*G1+i,b2=a+1,c=a+G1,d=c+1; idx[n++]=a; idx[n++]=c; idx[n++]=b2; idx[n++]=b2; idx[n++]=c; idx[n++]=d;}
  for(let q=0;q<ring.length;q++){const a=ring[q], b2=ring[(q+1)%ring.length], c=v+q, d=v+(q+1)%ring.length; for(const x of [a,b2,c,b2,d,c,a,c,b2,b2,c,d])idx[n++]=x;}
  return MD.tpl={G,ring,uv,idx,uvA:new THREE.BufferAttribute(uv,2),idxA:new THREE.BufferAttribute(idx,1)};}
function mdSatPx(){ if(MD.sat)return MD.sat; try{const im=h3Tex.sat&&h3Tex.sat.image; if(!im||!im.width)return null; const cv=document.createElement('canvas'); cv.width=im.width; cv.height=im.height; const c=cv.getContext('2d'); c.drawImage(im,0,0);
  MD.sat={w:im.width,h:im.height,d:c.getImageData(0,0,im.width,im.height).data};}catch(e){return null;} return MD.sat;}
const _mdSC=[0,0,0];
function mdSatAt(S2,x,z){ const fu=(x+W/2)/W*S2.w-0.5, fv=(z+Hd/2)/Hd*S2.h-0.5, i=Math.max(0,Math.min(S2.w-2,Math.floor(fu))), j=Math.max(0,Math.min(S2.h-2,Math.floor(fv))), a=Math.min(1,Math.max(0,fu-i)), b=Math.min(1,Math.max(0,fv-j));
  for(let q=0;q<3;q++){const o=(j*S2.w+i)*4+q, w2=S2.w*4; _mdSC[q]=(S2.d[o]*(1-a)+S2.d[o+4]*a)*(1-b)+(S2.d[o+w2]*(1-a)+S2.d[o+w2+4]*a)*b;} return _mdSC;}

// ---- vector layers, rasterized in tile pixels (anti-aliased by distance, masks so translucent strokes never double up) ----
// a run's line drawn as a smooth curve through its own points (centripetal Catmull-Rom, a point every ~MD_SMOOTH m), so up close it bends instead of kinking.
// It passes through every original point and the ends stay where they were. A real corner (a bend sharper than MD_CORNER degrees, like a
// traverse that doubles back) stays a corner: the line is split there and each side is smoothed on its own, so it never loops past the turn.
const MD_SMOOTH=5, MD_CORNER=75;
function mdTurn(a,b,c){ const u=Math.atan2(b[1]-a[1],b[0]-a[0]), v=Math.atan2(c[1]-b[1],c[0]-b[0]); let d=Math.abs(v-u); if(d>Math.PI)d=2*Math.PI-d; return d*180/Math.PI;}
function mdSmooth(P){ const out=[]; let s=0;
  for(let i=1;i<P.length;i++)if(i===P.length-1||mdTurn(P[i-1],P[i],P[i+1])>MD_CORNER){ const q=mdSmooth1(P.slice(s,i+1)); for(let j=out.length?1:0;j<q.length;j++)out.push(q[j]); s=i;}
  return out.length?out:P.map(p=>[p[0],p[1]]);}
function mdSmooth1(P){ const n=P.length; if(n<3)return P.map(p=>[p[0],p[1]]); const out=[[P[0][0],P[0][1]]];
  const at=i=>i<0?[2*P[0][0]-P[1][0],2*P[0][1]-P[1][1]]:i>=n?[2*P[n-1][0]-P[n-2][0],2*P[n-1][1]-P[n-2][1]]:P[i];
  for(let i=0;i<n-1;i++){ const p0=at(i-1),p1=P[i],p2=P[i+1],p3=at(i+2), L=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]), k=Math.min(24,Math.max(1,Math.ceil(L/MD_SMOOTH),Math.ceil((mdTurn(p0,p1,p2)+mdTurn(p1,p2,p3))/12))); /* enough points that no step bends much, even on a short tight segment */
    const d=(a,b)=>Math.max(1e-4,Math.sqrt(Math.hypot(b[0]-a[0],b[1]-a[1]))), t1=d(p0,p1), t2=t1+d(p1,p2), t3=t2+d(p2,p3);
    for(let j=1;j<=k;j++){ if(j===k){out.push([p2[0],p2[1]]); break;} const t=t1+(t2-t1)*j/k, r=[0,1].map(c=>{
        const A1=((t1-t)*p0[c]+t*p1[c])/t1, A2=((t2-t)*p1[c]+(t-t1)*p2[c])/(t2-t1), A3=((t3-t)*p2[c]+(t-t2)*p3[c])/(t3-t2);
        const B1=((t2-t)*A1+t*A2)/t2, B2=((t3-t)*A2+(t-t1)*A3)/(t3-t1); return ((t2-t)*B1+(t-t1)*B2)/(t2-t1);}); out.push(r);}}
  return out;}
function mdFeatures(){ if(MD.feat)return MD.feat; const F={runs:[],lifts:[],roads:[],rivers:[],water:[],bld:[],objs:[]};
  const bb=pts=>{let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const [x,z] of pts){if(x<a)a=x; if(z<b)b=z; if(x>c)c=x; if(z>d)d=z;} return [a,b,c,d];};
  for(const r of LINES.runs){const st=mdRunStyle(r); for(const sg of r.segs)if(sg.length>1){const q=mdSmooth(sg); F.runs.push({r,st,pts:q,bb:bb(q)});}}
  for(const L of liftW)F.lifts.push({L,pts:L.p,bb:bb(L.p),tw:towers.filter(t=>mdNearLine(L.p,t[0],t[2])<10)});
  const O=WLD.on?WLD.osm:null, P=p=>{const o=[]; for(let i=0;i<p.length;i+=2)o.push([p[i]/10,p[i+1]/10]); return o;};
  if(O){ for(const r of O.roads){const pts=P(r.p); F.roads.push({w:r.w||6,main:MAINROADS.includes(r.k),pts,bb:bb(pts)});}
    for(const r of O.rivers){const pts=P(r.p); F.rivers.push({w:r.w||4,pts,bb:bb(pts)});}
    for(const w of O.water){const pts=P(w.p); F.water.push({pts,bb:bb(pts)});}}
  for(const B of (TT.bld||[]))if(B&&B.p&&B.p.length>2)F.bld.push({B,pts:B.p,bb:bb(B.p)});
  for(const o of ED.objs){if(o.t==='relief')continue; const q=mdObjQuad(o); if(q)F.objs.push({o,pts:q,bb:bb(q)});}
  MD.featV=(MD.featV||0)+1; return MD.feat=F;}
// ---- bake worker: pixels + vectors of topo tiles run in a Web Worker built from mdPixels/mdVectors' own source (MAPD.worker).
// Any failure (no Worker, blocked by the page, an error, no answer in MD.wkTimeout ms) turns it off for good and those tiles bake here.
function mdFeatWire(){ const F=mdFeatures(); return {runs:F.runs.map(f=>({st:f.st,pts:f.pts,bb:f.bb})), lifts:F.lifts.map(f=>({L:{c:f.L.c},pts:f.pts,bb:f.bb,tw:f.tw})),
  roads:F.roads, rivers:F.rivers, water:F.water, bld:F.bld.map(f=>({pts:f.pts,bb:f.bb})), objs:F.objs.map(f=>({pts:f.pts,bb:f.bb}))};}
const MD_WK_TAIL=`
const MD={stepT:0,slice:1e9}; let MAPD={}, MD_DIFF={}, FEAT=null; function mdFeatures(){return FEAT;} function inB(){return false;} function mdSatAt(){return [0,0,0];}
onmessage=e=>{ const m=e.data; if(m.init){FEAT=m.F; MD_DIFF=m.MD_DIFF; return;}
  try{ MAPD=m.MAPD; const img=new Uint8Array(m.PX*m.PX*4), G1=m.G+1; for(const _ of mdPixels(m.t,m.lay,img,m.G,m.PX,null,new Float32Array(G1*6),new Float32Array(G1))); for(const _ of mdVectors(m.t,img,m.PX));
    postMessage({id:m.id,img},[img.buffer]);}catch(err){postMessage({id:m.id,err:String(err&&err.message||err)});}};`;
function mdWk(){ if(MD.wk!==undefined)return MD.wk; MD.wk=null; if(!MAPD.worker||typeof Blob==='undefined'||(typeof Worker==='undefined'&&!globalThis.__mdWorker))return null;
  try{ const src=[mdPixels,mdVectors,mdEach,mdStroke,mdStrokeG,mdSimp,mdFill,mdPaint,mdBuf].map(f=>f.toString()).join('\n')+MD_WK_TAIL;
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})), w=globalThis.__mdWorker?globalThis.__mdWorker(url,src):new Worker(url);
    w.onmessage=e=>{ const m=e.data, t=MD.wkJobs.get(m.id); MD.wkJobs.delete(m.id); if(!t)return; if(m.err){mdWkBad('tile '+m.err); return;} t.wres=m.img; MD.wkN++;};
    w.onerror=e=>{ mdWkBad((e&&e.message)||'worker error'); if(e&&e.preventDefault)e.preventDefault();};
    MD.wk=w; MD.wkFeat=-1;}catch(e){ console.warn('heli map bake worker unavailable, baking on the main thread',e); MD.wk=null;}
  return MD.wk;}
function mdWkPost(w,t,lay,G,PX){ if(MD.wkFeat!==MD.featV){ w.postMessage({init:1,F:mdFeatWire(),MD_DIFF}); MD.wkFeat=MD.featV;}
  const id=++MD.wkId, M={}; for(const k in MAPD)if(typeof MAPD[k]!=='function')M[k]=MAPD[k]; MD.wkJobs.set(id,t); t.wt0=performance.now();
  try{ const L2=lay.slice(); w.postMessage({id,t:{L:t.L,s:t.s,x0:t.x0,z0:t.z0,mode:t.mode},lay:L2,G,PX,MAPD:M},[L2.buffer]); /* a copy: lay stays here in case the worker fails */}catch(e){ mdWkBad('post '+e.message);}}
function mdWkBad(why){ console.warn('heli map bake worker off ('+why+'), baking on the main thread'); try{MD.wk&&MD.wk.terminate();}catch(e){}
  MD.wk=null; MD.wkDead=why; for(const t of MD.wkJobs.values())t.wfail=true; MD.wkJobs.clear();}
function mdNearLine(P,x,z){let best=1e9; for(let i=0;i<P.length-1;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],ux=bx-ax,uz=bz-az,l2=ux*ux+uz*uz||1,t=Math.max(0,Math.min(1,((x-ax)*ux+(z-az)*uz)/l2)); best=Math.min(best,Math.hypot(ax+ux*t-x,az+uz*t-z));} return best;}
// a park build's footprint corners in the world (its local box, through the inverse of edLocal)
function mdObjQuad(o){ if(!o.box&&!o.R)return null; try{ const p0=edLocal(o,o.x,o.z), pu=edLocal(o,o.x+1,o.z), pv=edLocal(o,o.x,o.z+1); const a=pu[0]-p0[0],c=pu[1]-p0[1],b=pv[0]-p0[0],d=pv[1]-p0[1],det=a*d-b*c; if(Math.abs(det)<1e-9)return null;
    const bx=o.box||[-o.R,o.R,-o.R,o.R], W2=(u,v)=>{const du=u-p0[0],dv=v-p0[1]; return [o.x+(d*du-b*dv)/det,o.z+(-c*du+a*dv)/det];};
    return [W2(bx[0],bx[2]),W2(bx[1],bx[2]),W2(bx[1],bx[3]),W2(bx[0],bx[3])];}catch(e){return null;}}
function mdBuf(PX){ if(!MD.mA||MD.mA.length!==PX*PX){MD.mA=new Float32Array(PX*PX); MD.mB=new Float32Array(PX*PX);} return [MD.mA,MD.mB];}
// stroke a polyline (pixel coords) into mask M at full width w px; dash=[on,off] px; returns along-length
function mdStroke(M,PX,pts,w,dash,bb,s0=0,butt=false,n0=0,n1=pts.length-1){ const h=w/2+0.75; let sAcc=s0;
  // butt: the line stops flat across its two ends (joins stay round). The cut planes use the direction over the first/last half width, so a short
  // first or last segment cannot leave a round cap from the next joint sticking out past the end.
  let SA=null, EA=null; if(butt&&pts.length>1){ const ax=(k0,dk)=>{ const p0=pts[k0]; let k=k0+dk; while(k>0&&k<pts.length-1&&Math.hypot(pts[k][0]-p0[0],pts[k][1]-p0[1])<w*0.5)k+=dk;
      const dx=pts[k][0]-p0[0], dy=pts[k][1]-p0[1], l=Math.hypot(dx,dy); return l>1e-6?[p0[0],p0[1],dx/l,dy/l]:null;}; SA=ax(0,1); EA=ax(pts.length-1,-1);}
  for(let n=n0;n<n1;n++){ const ax=pts[n][0],ay=pts[n][1],bx=pts[n+1][0],by=pts[n+1][1], ux=bx-ax, uy=by-ay, L2=ux*ux+uy*uy, len=Math.sqrt(L2);
    if(len<1e-6){continue;} const y0=Math.max(0,Math.floor(Math.min(ay,by)-h)), y1=Math.min(PX-1,Math.ceil(Math.max(ay,by)+h)); if(y0>y1){sAcc+=len; continue;}
    const xa=Math.max(0,Math.floor(Math.min(ax,bx)-h)), xb=Math.min(PX-1,Math.ceil(Math.max(ax,bx)+h)); if(xa>xb){sAcc+=len; continue;}
    bb[0]=Math.min(bb[0],xa); bb[1]=Math.min(bb[1],y0); bb[2]=Math.max(bb[2],xb); bb[3]=Math.max(bb[3],y1);
    const steep=Math.abs(uy)>1e-3, ext=steep?h*len/Math.abs(uy):0;
    for(let py=y0;py<=y1;py++){ const cy=py+0.5; let x0=xa,x1=xb;
      if(steep){const tc=(cy-ay)/uy, xc=ax+ux*Math.max(0,Math.min(1,tc)); x0=Math.max(xa,Math.floor(xc-ext-h)); x1=Math.min(xb,Math.ceil(xc+ext+h));}
      for(let px=x0;px<=x1;px++){ const cx=px+0.5, tr=((cx-ax)*ux+(cy-ay)*uy)/L2, t=Math.max(0,Math.min(1,tr)), ex=ax+ux*t-cx, ey=ay+uy*t-cy, d=Math.sqrt(ex*ex+ey*ey);
        let cov=w*0.5+0.5-d; if(cov<=0)continue; if(cov>1)cov=1;
        if(SA){const a=(cx-SA[0])*SA[2]+(cy-SA[1])*SA[3]; if(a<0.5){cov*=Math.max(0,0.5+a); if(cov<=0)continue;}}
        if(EA){const a=(cx-EA[0])*EA[2]+(cy-EA[1])*EA[3]; if(a<0.5){cov*=Math.max(0,0.5+a); if(cov<=0)continue;}}
        if(dash){const P2=dash[0]+dash[1], m=((sAcc+t*len)%P2+P2)%P2; cov*=Math.max(0,Math.min(1,Math.min(m+0.5,dash[0]-m+0.5)));}
        const k=py*PX+px; if(cov>M[k])M[k]=cov;}}
    sAcc+=len;}
  return sAcc;}
// mdStroke a few segments at a time, handing the frame back once this step has run past MD.slice ms (a wide run corridor up close is too
// big to stroke in one go inside the frame budget). Returns the along-length, like mdStroke.
function* mdStrokeG(M,PX,pts,w,dash,bb,s0=0,butt=false){ let s=s0; const N=pts.length-1, k=w>40?1:w>12?4:16;
  for(let n=0;n<N;n+=k){ s=mdStroke(M,PX,pts,w,dash,bb,s,butt,n,Math.min(N,n+k)); if(performance.now()-MD.stepT>MD.slice)yield;} return s;}
// drop points a line doesn't need at this tile's scale (Douglas-Peucker, tol px): the smooth run lines carry a point every few metres, which
// far out is several per pixel and up close makes a wide corridor restroke the same disc over and over
function mdSimp(P,tol){ const n=P.length; if(n<3)return P; const keep=new Uint8Array(n); keep[0]=keep[n-1]=1; const st=[[0,n-1]], t2=tol*tol;
  while(st.length){ const [a,b]=st.pop(), ax=P[a][0],ay=P[a][1], dx=P[b][0]-ax, dy=P[b][1]-ay, L2=dx*dx+dy*dy; let m=-1, md=t2;
    for(let i=a+1;i<b;i++){ const ex=P[i][0]-ax, ey=P[i][1]-ay; let d; if(L2<1e-9)d=ex*ex+ey*ey; else{const c=ex*dy-ey*dx; d=c*c/L2; const t=(ex*dx+ey*dy)/L2; if(t<0)d=ex*ex+ey*ey; else if(t>1){const fx=P[i][0]-P[b][0], fy=P[i][1]-P[b][1]; d=fx*fx+fy*fy;}} if(d>md){md=d; m=i;}}
    if(m>0){keep[m]=1; st.push([a,m],[m,b]);}}
  const out=[]; for(let i=0;i<n;i++)if(keep[i])out.push(P[i]); return out;}
// fill a polygon (even-odd, pixel centres) into mask M
function mdFill(M,PX,pts,bb){ let ya=1e9,yb=-1e9; for(const p of pts){ya=Math.min(ya,p[1]); yb=Math.max(yb,p[1]);}
  const y0=Math.max(0,Math.floor(ya)), y1=Math.min(PX-1,Math.ceil(yb)); const xs=[];
  for(let py=y0;py<=y1;py++){ const cy=py+0.5; xs.length=0;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j]; if((yi>cy)!==(yj>cy))xs.push(xi+(cy-yi)/(yj-yi)*(xj-xi));}
    xs.sort((a,b)=>a-b); for(let q=0;q+1<xs.length;q+=2){const xa=Math.max(0,Math.ceil(xs[q]-0.5)), xb=Math.min(PX-1,Math.floor(xs[q+1]-0.5)); for(let px=xa;px<=xb;px++)M[py*PX+px]=1;
      if(xa<=xb){bb[0]=Math.min(bb[0],xa); bb[2]=Math.max(bb[2],xb); bb[1]=Math.min(bb[1],py); bb[3]=Math.max(bb[3],py);}}}}
// paint mask M onto the image in colour c at opacity a, then clear the mask; inner mask N (optional) gets opacity a2 instead
function mdPaint(img,PX,M,bb,c,a,N,a2,c2){ if(bb[0]>bb[2])return; c2=c2||c; for(let py=bb[1];py<=bb[3];py++)for(let px=bb[0];px<=bb[2];px++){const k=py*PX+px, m=M[k], nn=N?N[k]:0; if(m<=0&&nn<=0)continue;
    M[k]=0; if(N)N[k]=0; const o=k*4, qi=nn*(a2||0), qe=Math.max(0,m-nn)*a;
    if(qi>0){img[o]+=(c2[0]-img[o])*qi; img[o+1]+=(c2[1]-img[o+1])*qi; img[o+2]+=(c2[2]-img[o+2])*qi;}
    if(qe>0){img[o]+=(c[0]-img[o])*qe; img[o+1]+=(c[1]-img[o+1])*qe; img[o+2]+=(c[2]-img[o+2])*qe;}}
  bb[0]=bb[1]=1e9; bb[2]=bb[3]=-1e9;}
// step through a feature list, handing the frame back whenever this step has run past MD.slice ms
function* mdEach(list,fn){ for(const x of list){ fn(x); if(performance.now()-MD.stepT>MD.slice)yield; } }
function* mdVectors(t,img,PX){
  const F=mdFeatures(), [MA,MB]=mdBuf(PX), mpp=t.s/PX, x0=t.x0, z0=t.z0, x1=x0+t.s, z1=z0+t.s, bb=[1e9,1e9,-1e9,-1e9];
  const near=(f,pad)=>f.bb[2]>=x0-pad&&f.bb[0]<=x1+pad&&f.bb[3]>=z0-pad&&f.bb[1]<=z1+pad, toPx=pts=>pts.map(([x,z])=>[(x-x0)/mpp,(z-z0)/mpp]), px=m=>m/mpp;
  // water, rivers, streets, buildings
  yield* mdEach(F.water,w=>{if(near(w,0))mdFill(MA,PX,toPx(w.pts),bb);}); mdPaint(img,PX,MA,bb,[95,143,184],1); yield;
  yield* mdEach(F.rivers,r=>{if(near(r,r.w))mdStroke(MA,PX,toPx(r.pts),Math.max(1.6,px(r.w)),null,bb);}); mdPaint(img,PX,MA,bb,[79,134,181],1); yield;
  const roads=F.roads.filter(r=>near(r,r.w+4));
  yield* mdEach(roads,r=>{mdStroke(MA,PX,toPx(r.pts),Math.max(px(r.w),r.main?2.6:1.8)+1.6,null,bb);}); mdPaint(img,PX,MA,bb,[80,70,60],0.55); yield;
  yield* mdEach(roads,r=>{if(!r.main)mdStroke(MA,PX,toPx(r.pts),Math.max(px(r.w),1.8),null,bb);}); mdPaint(img,PX,MA,bb,[253,250,242],1); yield;
  yield* mdEach(roads,r=>{if(r.main)mdStroke(MA,PX,toPx(r.pts),Math.max(px(r.w),2.6),null,bb);}); mdPaint(img,PX,MA,bb,[246,215,126],1);
  yield;
  const bl=F.bld.filter(f=>near(f,2)); for(const f of bl)mdFill(MA,PX,toPx(f.pts),bb); mdPaint(img,PX,MA,bb,[154,122,98],1); yield;
  if(t.L>=2){yield* mdEach(bl,f=>{{const q=toPx(f.pts); q.push(q[0]); mdStroke(MA,PX,q,0.9,null,bb);};}); mdPaint(img,PX,MA,bb,[60,40,30],0.55); yield;}
  // park builds: orange footprints
  yield* mdEach(F.objs,f=>{if(near(f,4)){const q=toPx(f.pts); mdFill(MA,PX,q,bb); q.push(q[0]); mdStroke(MB,PX,q,1.6,null,bb);};}); mdPaint(img,PX,MA,bb,[238,150,48],0.45,MB,0.95);
  yield;
  // runs: translucent corridor at the run's real width with a crisp edge, then a white casing and the difficulty line on top
  const runs=F.runs.filter(f=>near(f,f.st.w)), RQ=new Map(), rq=f=>{let q=RQ.get(f); if(!q){q=mdSimp(toPx(f.pts),0.3); RQ.set(f,q);} return q;};
  // corridors that share a look are painted as one union, so where two runs overlap the tint doesn't double and neither edge line shows inside the other
  const cg=new Map(); for(const f of runs){ if(px(f.st.w)<7)continue; const ec=f.st.glade?[38,110,62]:f.st.d==='advanced'||f.st.d==='expert'?[70,74,84]:f.st.c, a2=MAPD.runFill*(f.st.bowl?0.7:1), k=ec+'|'+f.st.fc+'|'+a2;
    if(!cg.has(k))cg.set(k,{ec,a2,fc:f.st.fc,l:[]}); cg.get(k).l.push(f);}
  for(const g of cg.values()){ for(const f of g.l){const q=rq(f), w=Math.max(2,px(f.st.w)); yield* mdStrokeG(MA,PX,q,w,f.st.glade?[px(7),px(5)]:null,bb,0,true); yield* mdStrokeG(MB,PX,q,Math.max(1,w-2.6),null,bb,0,true);}
    mdPaint(img,PX,MA,bb,g.ec,0.6,MB,g.a2,g.fc); yield; } /* corridor: a pale, snow-like tint of the run's colour, edged in it */
  if(MAPD.runLine>0){ const lw=3.2*MAPD.runLine;
    yield* mdEach(runs,f=>{mdStroke(MA,PX,rq(f),(f.st.lane?2.2:lw)+2.6,null,bb);}); mdPaint(img,PX,MA,bb,[255,255,255],0.92); yield;
    for(const st of ['easy','intermediate','advanced','expert','freeride']){ let any=false;
      for(const f of runs)if(f.st.d===st){any=true; mdStroke(MA,PX,rq(f),f.st.lane?2.2:st==='expert'?lw+0.8:lw,f.st.glade||f.st.free?[9,6]:null,bb);}
      if(any)mdPaint(img,PX,MA,bb,MD_DIFF[st].c,1); yield;}
    yield* mdEach(runs,f=>{if(f.st.d==='expert')mdStroke(MA,PX,rq(f),1,[3,4],bb);}); mdPaint(img,PX,MA,bb,[255,255,255],0.9); yield; // double black: a white stitch down the middle
    if(MAPD.arrows>0&&t.L>=3){ // downhill chevrons every ~110 px
      for(const f of runs){const q=rq(f); let acc=55; for(let n=0;n<q.length-1;n++){const [ax,ay]=q[n],[bx,by]=q[n+1], l=Math.hypot(bx-ax,by-ay); if(l<1e-6)continue; const ux=(bx-ax)/l, uy=(by-ay)/l;
          while(acc<l){const cx=ax+ux*acc, cy=ay+uy*acc, a=6; mdStroke(MA,PX,[[cx-ux*a-uy*a*0.8,cy-uy*a+ux*a*0.8],[cx,cy],[cx-ux*a+uy*a*0.8,cy-uy*a-ux*a*0.8]],1.4,null,bb); acc+=110;} acc-=l;}}
      mdPaint(img,PX,MA,bb,[255,255,255],0.95); yield;}}
  yield;
  // lifts: white casing, red line, towers and stations
  const lifts=F.lifts.filter(f=>near(f,10));
  yield* mdEach(lifts,f=>{mdStroke(MA,PX,toPx(f.pts),f.L.c==='carpet'?3:6.5,null,bb);}); mdPaint(img,PX,MA,bb,[255,255,255],0.95); yield;
  yield* mdEach(lifts,f=>{mdStroke(MA,PX,toPx(f.pts),f.L.c==='carpet'?1.4:2.8,f.L.c==='carpet'?[4,3]:null,bb);}); mdPaint(img,PX,MA,bb,[200,38,27],1); yield;
  for(const f of lifts)for(const tw of f.tw){const [u,v]=[(tw[0]-x0)/mpp,(tw[2]-z0)/mpp], r=tw[4]==='station'?Math.max(4,px(5)):Math.max(1.8,px(1.4)); mdStroke(MA,PX,[[u-0.01,v],[u+0.01,v]],r*2,null,bb);}
  mdPaint(img,PX,MA,bb,[52,44,40],1); yield;
}

// ---- 3D close-up: tree / building cells swap to detailed models near the camera ----
function mdMerge(parts){ let n=0; for(const p of parts)n+=p.g.index?p.g.index.count:p.g.attributes.position.count; const pos=new Float32Array(n*3), nor=new Float32Array(n*3), col=new Float32Array(n*3); let o=0;
  for(const {g,c} of parts){const G2=g.index?g.toNonIndexed():g; G2.computeVertexNormals(); const P=G2.attributes.position.array, N=G2.attributes.normal.array; pos.set(P,o*3); nor.set(N,o*3); for(let i=0;i<P.length/3;i++)col.set(c,(o+i)*3); o+=P.length/3;}
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3)); return g;}
function mdTreeGeos(){ if(MD.geo)return MD.geo; const C=(h,a)=>new THREE.Color().setHSL(h,0.32,a), tr=[0.29,0.21,0.15];
  const trunk=new THREE.CylinderGeometry(0.22,0.32,3,6); trunk.translate(0,1.5,0);
  const tier=(r,h,y)=>{const g=new THREE.ConeGeometry(r,h,8,1); g.translate(0,y+h/2,0); return g;};
  const fir=mdMerge([{g:trunk,c:tr},{g:tier(2.7,5.2,1.6),c:C(0.38,0.17).toArray()},{g:tier(2.1,4.4,4.2),c:C(0.38,0.2).toArray()},{g:tier(1.4,3.8,6.6),c:C(0.37,0.23).toArray()},{g:tier(0.7,2.4,9.2),c:C(0.37,0.26).toArray()}]);
  const tr2=new THREE.CylinderGeometry(0.25,0.42,5,6); tr2.translate(0,2.5,0); const crown=new THREE.IcosahedronGeometry(3.2,1); crown.scale(1,1.25,1); crown.translate(0,7.6,0);
  const cw=mdMerge([{g:tr2,c:[0.34,0.29,0.24]},{g:crown,c:[0.55,0.5,0.45]}]); // winter cottonwood: bare grey-brown crown
  const far=new THREE.ConeGeometry(3.2,11,5); far.translate(0,5.5,0);
  return MD.geo={fir,cw,far};}
function mdBuildCells(scene){
  MD.cells=[]; MD.bcells=[]; const geo=mdTreeGeos(), b=mapBox(), byC=new Map(), key=(x,z)=>Math.floor((x-b[0])/MD_CELL)+','+Math.floor((z-b[1])/MD_CELL);
  const matF=MD.matF||(MD.matF=new THREE.MeshLambertMaterial({color:0x2c4a33})), matN=MD.matN||(MD.matN=new THREE.MeshLambertMaterial({vertexColors:true}));
  if(MAP3D.trees>0){const live=trees.filter(t=>t[0]<1e8), step=Math.max(1,Math.round(1/MAP3D.trees)); for(let i=0;i<live.length;i+=step){const t=live[i], k=key(t[0],t[2]); (byC.get(k)||byC.set(k,[]).get(k)).push(t);}}
  const m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), v4=new THREE.Vector3(), s4=new THREE.Vector3(), Y=new THREE.Vector3(0,1,0);
  for(const [k,list] of byC){ const far=new THREE.InstancedMesh(geo.far,matF,list.length); let cx=0,cz=0;
    list.forEach((t,i)=>{const sc=Math.max(0.6,t[3]*1.6); m4.compose(v4.set(t[0],t[1],t[2]),q4.identity(),s4.set(sc,sc,sc)); far.setMatrixAt(i,m4); cx+=t[0]; cz+=t[2];});
    far.computeBoundingSphere(); scene.add(far); MD.cells.push({far,near:null,list,cx:cx/list.length,cz:cz/list.length,y:list[0][1]});}
  // buildings: one box each far away, real footprints with walls and a roof up close
  if(TT.bld&&TT.bld.length){const by2=new Map(); for(const B of TT.bld){if(!B)continue; const k=key(B.cx,B.cz); (by2.get(k)||by2.set(k,[]).get(k)).push(B);}
    const bg=new THREE.BoxGeometry(1,1,1); bg.translate(0,0.5,0); const bm=MD.matB||(MD.matB=new THREE.MeshLambertMaterial({color:0x8a6a52}));
    for(const [k,list] of by2){const far=new THREE.InstancedMesh(bg,bm,list.length); let cx=0,cz=0;
      list.forEach((B,i)=>{const O=bOBB(B.p)||{cx:B.cx,cz:B.cz,ux:1,uz:0,hu:4,hv:4}; q4.setFromAxisAngle(Y,Math.atan2(-O.uz,O.ux)); m4.compose(v4.set(O.cx,H(O.cx,O.cz)-1,O.cz),q4,s4.set(O.hu*2,(B.h||6)+2,O.hv*2)); far.setMatrixAt(i,m4); cx+=B.cx; cz+=B.cz;});
      far.computeBoundingSphere(); scene.add(far); MD.bcells.push({far,near:null,list,cx:cx/list.length,cz:cz/list.length});}}
}
function mdNear(tf){ const cam=h3Cam.position, tn=MAPD.trees3d>0?MAPD.treeNear:-1, bn=MAPD.bld3d>0?MAPD.bldNear:-1; let built=0;
  const room=()=>built===0||tf===undefined||performance.now()-tf<MAPD.ms; // one detailed cell a frame always, more only inside the frame budget
  for(const c of MD.cells){const d=Math.hypot(c.cx-cam.x,c.y-cam.y,c.cz-cam.z), on=d<tn; if(on&&!c.near&&built<2&&room()){c.near=mdTreeCell(c); MD.grp.add(c.near); built++;}
    if(c.near)c.near.visible=on; c.far.visible=!(on&&c.near);}
  for(const c of MD.bcells){const d=Math.hypot(c.cx-cam.x,cam.y-H(c.cx,c.cz),c.cz-cam.z), on=d<bn; if(on&&!c.near&&built<3&&room()){c.near=mdBldCell(c); MD.grp.add(c.near); built++;}
    if(c.near)c.near.visible=on; c.far.visible=!(on&&c.near);}
  if(MD.objs)for(const o of MD.objs)o.visible=H3.d>900;}
function mdTreeCell(c){ const geo=mdTreeGeos(), g=new THREE.Group(), fir=c.list.filter(t=>t[5]!==CWV), cw=c.list.filter(t=>t[5]===CWV), m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), v4=new THREE.Vector3(), s4=new THREE.Vector3(), Y=new THREE.Vector3(0,1,0);
  for(const [list,gg,k] of [[fir,geo.fir,1.05],[cw,geo.cw,1.1]]){ if(!list.length)continue; const im=new THREE.InstancedMesh(gg,MD.matN,list.length);
    list.forEach((t,i)=>{const sc=Math.max(0.55,t[3]*k), r=t[6]||0.5; q4.setFromAxisAngle(Y,r*6.283); m4.compose(v4.set(t[0],t[1]-0.4,t[2]),q4,s4.set(sc*(0.9+r*0.2),sc*(0.92+(1-r)*0.25),sc*(0.9+r*0.2))); im.setMatrixAt(i,m4);});
    im.computeBoundingSphere(); g.add(im);}
  return g;}
function mdBldCell(c){ const pos=[], col=[], wall=[[0.71,0.6,0.5],[0.64,0.55,0.47],[0.76,0.68,0.58],[0.58,0.47,0.4]], roof=[0.33,0.3,0.29];
  for(const B of c.list){ const p=B.p; if(!p||p.length<3)continue; let gmin=1e9; for(const [x,z] of p)gmin=Math.min(gmin,H(x,z)); const y0=gmin-1, y1=gmin+(B.h||6), wc=wall[(B.id||Math.round(B.cx))&3];
    for(let i=0;i<p.length;i++){const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length]; pos.push(ax,y0,az,bx,y0,bz,bx,y1,bz, ax,y0,az,bx,y1,bz,ax,y1,az); for(let q=0;q<6;q++)col.push(...wc);}
    let tri=[]; try{tri=THREE.ShapeUtils.triangulateShape(p.map(([x,z])=>new THREE.Vector2(x,z)),[]);}catch(e){} for(const [a,b,d] of tri){for(const q of [a,b,d])pos.push(p[q][0],y1,p[q][1]); for(let q=0;q<3;q++)col.push(...roof);}}
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.computeVertexNormals();
  const m=MD.matBN||(MD.matBN=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})); return new THREE.Mesh(g,m);}
// lifts in 3D: towers with a cross arm, an up and a down rope that sag between towers, chairs (or cabins) hanging off them, station houses
function mdBuildLifts(scene){
  const twr=[], sta=[], ropes=[], chairs=[], cab=[], Y=new THREE.Vector3(0,1,0);
  for(const L of liftW){ if(L.c==='carpet'||L.p.length<2)continue; const P=L.p, segL=[0]; for(let i=1;i<P.length;i++)segL.push(segL[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])); const len=segL[segL.length-1]; if(len<30)continue;
    const at=s=>{let i=1; while(i<P.length-1&&segL[i]<s)i++; const f=Math.max(0,Math.min(1,(s-segL[i-1])/((segL[i]-segL[i-1])||1))); return [P[i-1][0]+(P[i][0]-P[i-1][0])*f,P[i-1][1]+(P[i][1]-P[i-1][1])*f,Math.atan2(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])];};
    const proj=(x,z)=>{let best=1e9,bs=0; for(let i=0;i<P.length-1;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],ux=bx-ax,uz=bz-az,l2=ux*ux+uz*uz||1,t=Math.max(0,Math.min(1,((x-ax)*ux+(z-az)*uz)/l2)), d=Math.hypot(ax+ux*t-x,az+uz*t-z); if(d<best){best=d; bs=segL[i]+t*Math.sqrt(l2);}} return [best,bs];};
    const gond=/gondola/.test(L.c||''), th=gond?16:12, arm=gond?3.4:2.6;
    // tower tops along the line (towers from 24_lifts within 8 m of this line), stations at both ends
    const tops=[[0,H(P[0][0],P[0][1])+(gond?6:4.5)]]; for(const t of towers){if(t[4]!=='tower')continue; const [d,s]=proj(t[0],t[2]); if(d<8&&s>15&&s<len-15)tops.push([s,t[1]+th]);}
    tops.push([len,H(P[P.length-1][0],P[P.length-1][1])+(gond?6:4.5)]); tops.sort((a,b)=>a[0]-b[0]);
    for(const [s,y] of tops.slice(1,-1)){const [x,z,a]=at(s); twr.push([x,y-th,z,a,th,arm]);}
    for(const s of [0,len]){const [x,z,a]=at(s); sta.push([x,H(x,z),z,a,gond]);}
    const ropeY=s=>{let i=1; while(i<tops.length-1&&tops[i][0]<s)i++; const [s0,y0]=tops[i-1],[s1,y1]=tops[i], f=(s-s0)/((s1-s0)||1); return y0+(y1-y0)*f-(s1-s0)*0.035*4*f*(1-f);};
    for(const side of [-1,1]){const pts=[]; for(let s=0;s<=len;s+=Math.max(8,len/300)){const [x,z,a]=at(s); pts.push(new THREE.Vector3(x+Math.cos(a)*arm*side,ropeY(s),z-Math.sin(a)*arm*side));} ropes.push(pts);
      if(MAPD.chairs>0){const gap=gond?70:42; for(let s=gap*(side>0?0.5:1);s<len-6;s+=gap){const [x,z,a]=at(s); (gond?cab:chairs).push([x+Math.cos(a)*arm*side,ropeY(s)-(gond?3.4:2.4),z-Math.sin(a)*arm*side,a]);}}}}
  const m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), v4=new THREE.Vector3(), s4=new THREE.Vector3(1,1,1), add=(geo,mat,list,f)=>{if(!list.length)return; const im=new THREE.InstancedMesh(geo,mat,list.length); list.forEach((e,i)=>{f(e); im.setMatrixAt(i,m4);}); im.computeBoundingSphere(); scene.add(im); return im;};
  const steel=new THREE.MeshLambertMaterial({color:0x5d636c}), red=new THREE.MeshLambertMaterial({color:0xb8321f}), dark=new THREE.MeshLambertMaterial({color:0x34373c});
  const pole=new THREE.CylinderGeometry(0.45,0.65,1,8); pole.translate(0,0.5,0); const armG=new THREE.BoxGeometry(1,0.55,0.7);
  add(pole,steel,twr,([x,y,z,a,h])=>{q4.setFromAxisAngle(Y,a); m4.compose(v4.set(x,y,z),q4,s4.set(1,h,1));});
  add(armG,steel,twr,([x,y,z,a,h,arm])=>{q4.setFromAxisAngle(Y,a); m4.compose(v4.set(x,y+h-0.2,z),q4,s4.set(arm*2+1,1,1));});
  const hut=new THREE.BoxGeometry(1,1,1); hut.translate(0,0.5,0);
  add(hut,dark,sta,([x,y,z,a,g])=>{q4.setFromAxisAngle(Y,a); m4.compose(v4.set(x,y-0.5,z),q4,s4.set(g?16:9,g?9:6,g?22:14));});
  const seat=new THREE.BoxGeometry(2.2,0.7,1.1); add(seat,dark,chairs,([x,y,z,a])=>{q4.setFromAxisAngle(Y,a); m4.compose(v4.set(x,y,z),q4,s4.set(1,1,1));});
  const cabG=new THREE.BoxGeometry(2.3,2.5,2.3); add(cabG,red,cab,([x,y,z,a])=>{q4.setFromAxisAngle(Y,a); m4.compose(v4.set(x,y,z),q4,s4.set(1,1,1));});
  const rm=new THREE.LineBasicMaterial({color:0x2a2622}); for(const pts of ropes)scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),rm));
  MD.liftStat={towers:twr.length,stations:sta.length,ropes:ropes.length,chairs:chairs.length,cabins:cab.length};
}
