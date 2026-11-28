// ---------- trees ----------
let trees=[]; const treeGrid=new Map(); const TG=12;
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function vnoise(x,z){
  const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;
  const h=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
  const u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
  return (h(xi,zi)*(1-u)+h(xi+1,zi)*u)*(1-v)+(h(xi,zi+1)*(1-u)+h(xi+1,zi+1)*u)*v;
}
const CH=256, chunks=[];
function distToLifts(x,z){let best=1e9;for(const L of liftW){for(let i=0;i<L.p.length-1;i++){const [ax,az]=L.p[i],[bx,bz]=L.p[i+1];
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(ax+dx*t-x,az+dz*t-z));}}return best;}
// ---------- realistic conifers: three local species built from branch cards, plus dead snags ----------
// subalpine fir (narrow spires, high), Douglas fir (broad, drooping, mid), lodgepole pine (tall bare trunk, crown on top, low)
function pickVariant(alt,R){const r=R(); if(r<0.04)return 9+(r<0.02?0:1);
  let sp; const q=R(); if(alt>2550)sp=q<0.85?0:1; else if(alt>2150)sp=q<0.45?0:q<0.9?1:2; else sp=q<0.5?2:1;
  return sp*3+Math.floor(R()*3);}
// needle branch cards: tex/needles.webp, rendered from Blender geometry (tools/blender/make_textures.py): three 512 x 256 strips,
// v 0-1/3 subalpine fir (short dense blue-green), 1/3-2/3 Douglas fir (flat feathery sprays), 2/3-1 lodgepole pine (bottlebrush tufts)
function branchTexture(){ const t=texLoader.load('tex/needles.webp'); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; t.generateMipmaps=true; return t;}
function treeGeometry(v){
  const R=rng(500+v*17), P=[],Nn=[],U=[],idx=[];
  const snag=v>=9, sp=snag?-1:Math.floor(v/3);
  const spec=[{H:13,base:0.4,rad:1.9,dz:0.33,per:7,droop:0.38,shape:h=>Math.pow(1-h,0.95)+0.04,trunk:0.2},
              {H:20,base:1.6,rad:3.4,dz:0.5,per:8,droop:0.55,shape:h=>Math.pow(1-h,0.85)*(0.85+0.15*Math.sin(h*9))+0.05,trunk:0.32},
              {H:19,base:10,rad:1.7,dz:0.55,per:6,droop:0.1,shape:h=>Math.pow(Math.sin(Math.PI*Math.min(1,h*1.1)),0.7)*0.9+0.1,trunk:0.22}][Math.max(0,sp)];
  const Ht=(snag?11:spec.H)*(0.85+0.3*R());
  // trunk
  const tr=new THREE.CylinderGeometry(spec.trunk*0.25*(snag?2:1),spec.trunk*(snag?1.2:1),snag?Ht*0.8:Ht,10,6,true).translate(0,(snag?Ht*0.8:Ht)/2,0);
  {const a=tr.attributes.position; for(let i=0;i<a.count;i++){const y=a.getY(i); a.setX(i,a.getX(i)+Math.sin(y*0.4+v)*0.06); a.setZ(i,a.getZ(i)+Math.cos(y*0.3+v)*0.06);}
   const uv=tr.attributes.uv; for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*Ht/1.5);}
  tr.computeVertexNormals();
  const trN=tr.toNonIndexed(); const tp=trN.attributes.position.array, tn=trN.attributes.normal.array, tu=trN.attributes.uv.array;
  let nT=tp.length/3; for(let i=0;i<tp.length;i++){P.push(tp[i]);Nn.push(tn[i]);} for(let i=0;i<tu.length;i++)U.push(tu[i]);
  if(snag){ // broken stubs
    for(let i=0;i<26;i++){const y=1.5+R()*Ht*0.75, a=R()*6.28, l=0.3+R()*0.9*(1-y/Ht);
      const st=new THREE.CylinderGeometry(0.015,0.04,l,5).translate(0,l/2,0).rotateZ(-1.2-R()*0.4).rotateY(a).translate(0,y,0).toNonIndexed();
      const sp2=st.attributes.position.array,sn=st.attributes.normal.array,su=st.attributes.uv.array;for(let k=0;k<sp2.length;k++){P.push(sp2[k]);Nn.push(sn[k]);}for(let k=0;k<su.length;k++)U.push(su[k]);}
    nT=P.length/3;}
  const g=new THREE.BufferGeometry(); const cardStart=P.length/3;
  if(!snag){
    const p0=new THREE.Vector3(),p1=new THREE.Vector3(),dir=new THREE.Vector3(),side=new THREE.Vector3(),up=new THREE.Vector3();
    for(let y=spec.base;y<Ht-0.3;y+=spec.dz*(0.8+0.4*R())){
      const h=(y-spec.base)/(Ht-spec.base), L=spec.rad*spec.shape(h)*(0.8+0.4*R())*(Ht/spec.H), n=spec.per+1+(R()<0.5?0:1), a0=R()*6.28;
      for(let k=0;k<n;k++){const a=a0+k/n*6.28+(R()-0.5)*0.4, droop=spec.droop*(0.6+0.8*h<1?1-h*0.6:0.4)+(R()-0.5)*0.2;
        dir.set(Math.cos(a)*Math.cos(droop),-Math.sin(droop),Math.sin(a)*Math.cos(droop));
        side.set(-Math.sin(a),0,Math.cos(a)); up.crossVectors(side,dir).normalize(); if(up.y<0)up.negate();
        const len=Math.max(0.35,L), w=len*0.85+0.4; p0.set(0,y,0); p1.copy(p0).addScaledVector(dir,len); p1.y-=len*len*0.03*spec.droop*4; // branch tips sag
        const b=P.length/3; const fold=w*0.2; const nrm=up.clone().multiplyScalar(0.55).addScaledVector(dir,0.45); nrm.y+=0.25; nrm.normalize();
        // 6 vertices: base L/C/R, tip L/C/R, centre ridge raised for volume
        for(const [q,pt] of [[0,p0],[1,p1]])for(const s2 of [-1,0,1]){const pp=pt.clone().addScaledVector(side,s2*w*(q?0.5:0.22)).addScaledVector(up,s2===0?fold:0);
          P.push(pp.x,pp.y,pp.z); Nn.push(nrm.x,nrm.y,nrm.z); U.push(q?0.98:0.02,(sp+0.5+s2*0.47)/3);} // needles.webp: one strip per species
        idx.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5);}}
    // leader at the top
    }
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  const all=[]; for(let i=0;i<cardStart;i++)all.push(i); for(const i of idx)all.push(i); g.setIndex(all);
  g.addGroup(0,cardStart,0); if(idx.length)g.addGroup(cardStart,idx.length,1);
  g.computeBoundingSphere(); return g;}
let TREEGEO=null, TREEMAT=null;
// winter cottonwood / aspen (the valley floor and the river): a bare, forking crown of tapered limbs, no needles
function cottonwoodGeometry(seed){ const R=rng(seed), parts=[];
  const limb=(p,dir,len,r0,depth)=>{ const r1=r0*0.6, c=new THREE.CylinderGeometry(r1,r0,len,depth<2?6:depth<4?4:3,1,true); c.translate(0,len/2,0);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize()); c.applyQuaternion(q); c.translate(p.x,p.y,p.z); parts.push(c.toNonIndexed());
    if(depth>=5||r1<0.012)return; const end=p.clone().addScaledVector(dir.clone().normalize(),len), n=depth===0?4:depth<3?3:2;
    for(let k=0;k<n;k++){const a=R()*6.28, tilt=0.35+R()*0.45+depth*0.08, d=new THREE.Vector3(Math.cos(a)*Math.sin(tilt),Math.cos(tilt),Math.sin(a)*Math.sin(tilt)).lerp(dir.clone().normalize(),0.35);
      limb(end,d,len*(depth===0?0.75:0.58+R()*0.18),r1*(depth===0?0.8:0.85),depth+1);}};
  const H0=4+R()*2; limb(new THREE.Vector3(0,0,0),new THREE.Vector3((R()-0.5)*0.12,1,(R()-0.5)*0.12),H0,0.26+R()*0.06,0);
  const g=new THREE.BufferGeometry(), P=[],N=[],U=[]; for(const c of parts){P.push(...c.attributes.position.array); N.push(...c.attributes.normal.array); U.push(...c.attributes.uv.array);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.computeBoundingSphere(); g.userData.shared=true; return g;}
const CWV=11; // tree variant id for cottonwoods
function makeTreeAssets(){
  TREEGEO=[]; for(let v=0;v<11;v++){const g=treeGeometry(v); g.userData.shared=true; TREEGEO.push(g);} TREEGEO.push(cottonwoodGeometry(77));
  const bark=ntex('n_bark'); bark.repeat.set(2,1);
  const trunk=new THREE.MeshStandardMaterial({color:0x4a3c31,roughness:0.95,normalMap:bark,normalScale:new THREE.Vector2(1.2,1.2)});
  const snag=new THREE.MeshStandardMaterial({color:0x8d877e,roughness:0.95,normalMap:bark,normalScale:new THREE.Vector2(1.4,1.4)});
  const needles=new THREE.MeshStandardMaterial({map:branchTexture(),alphaTest:0.38,side:THREE.DoubleSide,roughness:0.8,envMapIntensity:1.0});
  // snow loading: anything facing the sky carries snow, the undersides stay dark green
  needles.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vUpN; varying float vSnN;')
      .replace('#include <defaultnormal_vertex>',`#include <defaultnormal_vertex>
        #ifdef USE_INSTANCING
          vUpN=normalize((modelMatrix*instanceMatrix*vec4(objectNormal,0.0)).xyz).y;
        #else
          vUpN=normalize((modelMatrix*vec4(objectNormal,0.0)).xyz).y;
        #endif
        vSnN=position.x*0.71+position.z*0.53+position.y*1.3;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vUpN; varying float vSnN;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        { float up=gl_FrontFacing?vUpN:-vUpN; float sn=smoothstep(-0.05,0.55,up)*(0.55+0.45*sin(vSnN*5.0))*smoothstep(0.15,0.5,diffuseColor.g+0.25);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.86,0.9,0.97),clamp(sn,0.0,1.0)*0.8); }`);};
  TREEMAT=[[trunk,needles],[snag,snag]];}
// one tree's instance matrix at each LOD. ox/oz/b3 are where and how big the map put it; dx/dz/dyaw/s/del are F4 editor
// overrides (69_editor_entities), so a moved tree keeps its own shape and tilt
const _trq=new THREE.Quaternion(), _tre=new THREE.Euler(), _trS=new THREE.Vector3(), _trP=new THREE.Vector3(), _trY=new THREE.Vector3(0,1,0);
function treeHiMat(t,M){const r=t[6]??0.5; _tre.set((r-0.5)*0.09,(t.ox??t[0])*7.1+(t.dyaw||0),(Math.sin(t.oz??t[2])*0.5)*0.08); _trq.setFromEuler(_tre);
  const sc=t.del?0:(0.75+(t.b3??t[3])*0.35)*(t.s??1); _trS.set(sc,sc*(0.92+0.16*r),sc); _trP.set(t[0],groundY(t[0],t[2])-0.2,t[2]); return M.compose(_trP,_trq,_trS);}
function treeMidMat(t,M){_trq.setFromAxisAngle(_trY,(t.ox??t[0])*7.1+(t.dyaw||0)); const b=t.del?0:(t.b3??t[3])*(t.s??1); _trS.set(b,b*(0.9+0.3*Math.sin(t.oz??t[2])),b); _trP.set(t[0],groundY(t[0],t[2])-0.25,t[2]); return M.compose(_trP,_trq,_trS);}
function treeCwMat(t,M){_trq.setFromAxisAngle(_trY,(t.ox??t[0])*5.3+(t.dyaw||0)); const s=t.del?0:(t.b3??t[3])*(t.s??1)*1.6; _trS.set(s,s*(0.9+0.25*Math.sin(t.oz??t[2])),s); _trP.set(t[0],groundY(t[0],t[2])-0.2,t[2]); return M.compose(_trP,_trq,_trS);}
// rewrite one tree in every LOD it is drawn in (after the editor moves, turns, resizes or deletes it)
const _twM=new THREE.Matrix4();
function treeWrite(t,defer){const c=t.ch; if(!c)return; const B=defer||new Set();
  if(t[5]===CWV){if(c.cw){c.cw.setMatrixAt(t.ci,treeCwMat(t,_twM)); c.cw.instanceMatrix.needsUpdate=true; B.add(c.cw);}}
  else{ if(c.m){c.m.setMatrixAt(t.ci,treeMidMat(t,_twM)); c.m.instanceMatrix.needsUpdate=true; for(const m of [c.m,c.lo,c.vlo])if(m)B.add(m);}
    if(t.hm){t.hm.setMatrixAt(t.hix,typeof TBM!=='undefined'&&TBM.cur.has(t)?_tbZ:treeHiMat(t,_twM)); t.hm.instanceMatrix.needsUpdate=true; B.add(t.hm);}}
  if(!defer)B.forEach(m=>m.computeBoundingSphere());} // defer: a Set the caller fills and bounds once (many trees at a time)
function buildHiChunk(c){
  if(!TREEGEO)makeTreeAssets();
  const byV=new Map(); for(const t of c.list){const v=t[5]??0;(byV.get(v)||byV.set(v,[]).get(v)).push(t);}
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),S2=new THREE.Vector3(),Pv=new THREE.Vector3(),col=new THREE.Color();
  c.hi=[];
  for(const [v,list] of byV){const m=new THREE.InstancedMesh(TREEGEO[v],v>=9?TREEMAT[1]:TREEMAT[0],list.length);
    list.forEach((t,i)=>{const r=t[6]??0.5; treeHiMat(t,M); m.setMatrixAt(i,M); t.hm=m; t.hix=i;
      col.setRGB(0.85+0.25*r,0.9+0.18*((r*7)%1),0.85+0.2*((r*13)%1)); m.setColorAt(i,col);}); m.userData.list=list;
    m.castShadow=true; m.receiveShadow=true; m.computeBoundingSphere(); scene.add(m); c.hi.push(m);}
}
// mid/far forest LOD: layered drooping skirts (lathe rings with clumped, scalloped edges) instead of stacked cones.
// Vertex colours carry the snow: upward faces whiten, the shadowed undersides stay dark green.
function skirtTree(tiers,seg,H0,base,rad,trunk,under=true){
  const P=[],C=[],idx=[], g1=new THREE.Color(0x0a2213), g2=new THREE.Color(0x15381f), snow=new THREE.Color(0xdde6ef), c=new THREE.Color();
  const ring=(y,r,k,wob,col)=>{const b=P.length/3; for(let i=0;i<=seg;i++){const a=i/seg*6.283, rr=r*(1+wob*Math.sin(a*5+k*1.7)+wob*0.5*Math.sin(a*3-k));
    const j=1+wob*0.9*Math.sin(a*11+k*3.1); P.push(Math.cos(a)*rr,y,Math.sin(a)*rr); C.push(col.r*j,col.g*j,col.b*j);} return b;};
  const strip=(r0,r1)=>{for(let i=0;i<seg;i++)idx.push(r0+i,r0+i+1,r1+i,r0+i+1,r1+i+1,r1+i);};
  // trunk
  if(trunk){const t0=ring(0,trunk,0,0,c.setHex(0x4a3a2c)), t1=ring(base+1,trunk*0.6,0,0,c); strip(t0,t1);}
  for(let k=0;k<tiers;k++){const h=k/tiers, yb=base+(H0-base)*h*0.94, th=(H0-base)/tiers, yt=yb+th*1.35, R=rad*Math.pow(1-h,0.85)+0.3;
    // skirt: tight at the top of the tier, flaring out and sagging at the tips, lip curls back under (distinct whorls of branches)
    const top=ring(yt,R*0.14,k,0,c.copy(g2).lerp(snow,0.32)), mid=ring(yt-(yt-yb)*0.55,R*0.66,k,0.1,c.copy(g2).lerp(snow,0.18)),
      tip=ring(yb,R,k,0.2,c.copy(g1).lerp(snow,0.06)), und=ring(yb+th*0.4,R*0.45,k,0.12,c.copy(g1).multiplyScalar(0.55));
    strip(top,mid); strip(mid,tip); if(under)strip(tip,und);}
  const tipY=H0+0.6, tb=ring(H0-1.2,0.35,9,0,c.copy(g2).lerp(snow,0.5)), tt=ring(tipY,0.02,9,0,c.copy(snow)); strip(tb,tt);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;}
function treeMidGeo(){return skirtTree(5,10,12.8,1.4,2.6,0.3);} // 520-900 m: ~35 px tall, 10 sides is plenty (was 6x14, 730 tris)
function treeFarGeo(){return skirtTree(3,6,12.2,1.8,2.5,0,false);}
// very far (> TREEVF of the far limit, a tree is under ~10 px): one 5-sided skirt + tip with the same colours, 30 tris instead of 84
function treeVFarGeo(){return skirtTree(1,5,11.5,1.5,2.4,0,false);}
const TREEVF={at:0.5}; // fraction of Q.treeFar where the very-far trees take over
function buildTrees(avoid){
  // forest density comes from ESA WorldCover (Sentinel satellite land cover, 10 m): one candidate every 8 m
  const R=rng(42), step=8;
  for(let z=-Hd/2+20;z<Hd/2-20;z+=step)for(let x=-W/2+20;x<W/2-20;x+=step){
    const px=x+(R()-0.5)*step, pz=z+(R()-0.5)*step;
    const c=Math.min(1,FOREST(px,pz)*1.3); if(c<0.08){R();continue;}
    // never on a groomer: the trunk spot and the canopy edge (~2.5 m) must both be off the groomed run
    if(GROOM(px,pz)>0.2||GROOM(px+2.5,pz)>0.2||GROOM(px-2.5,pz)>0.2||GROOM(px,pz+2.5)>0.2||GROOM(px,pz-2.5)>0.2){R();continue;}
    if(R()>c*0.42*TER.treeDensity) continue;
    if(avoid.some(a=>Math.hypot(a[0]-px,a[1]-pz)<TER.treeClear)) continue;
    if(nearLiftBox(px,pz)&&distToLifts(px,pz)<9) continue; // lift lines are cut through the forest
    if(roadMask(px,pz)||rvAt(px,pz)>0.4||rinkAt(px,pz)>0||nearBuilding(px,pz)||nearBuilding(px+3,pz)||nearBuilding(px-3,pz)||nearBuilding(px,pz+3)||nearBuilding(px,pz-3)) continue; // Ketchum's streets and houses
    const yy=H(px,pz), low=WLD.on&&yy+BASE<1850&&(roadMask(px,pz)||rvAt(px,pz)>0||rvNear(px,pz,70)); // Ketchum's streets and the river: bare cottonwoods
    trees.push([px,yy,pz,(0.7+R()*0.7)*TER.treeSize*(low?1.25:1),null,low&&R()<0.9?CWV:pickVariant(yy+BASE,R),R()]);
  }
  trees.forEach((t,i)=>{const key=Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG);(treeGrid.get(key)||treeGrid.set(key,[]).get(key)).push(i); t.ti=i; t.ox=t[0]; t.oz=t[2]; t.b3=t[3];}); // ox/oz/b3: where the map put it (the editor's overrides are relative to this)
  const tg=treeMidGeo(), tgLo=treeFarGeo(), tgV=treeVFarGeo();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,envMapIntensity:0.25}); mat.name='TreeLOD';
  // needle clumps: world-space noise darkens/lightens the skirts so they read as foliage, not plastic
  // (per vertex: same clumps at mid/far range for a fraction of the cost; per-pixel noise over the whole far forest cost ~3 fps on the Mac)
  mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vNz;').replace('#include <begin_vertex>',`#include <begin_vertex>
      { vec3 q=position*vec3(1.6,0.96,1.6); vec3 wq=q; 
        #ifdef USE_INSTANCING
          wq+=instanceMatrix[3].xyz*0.37;
        #endif
        vec3 i=floor(wq), f=fract(wq); f=f*f*(3.0-2.0*f);
        #define TH(p) fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5)
        vNz=mix(mix(mix(TH(i),TH(i+vec3(1,0,0)),f.x),mix(TH(i+vec3(0,1,0)),TH(i+vec3(1,1,0)),f.x),f.y),mix(mix(TH(i+vec3(0,0,1)),TH(i+vec3(1,0,1)),f.x),mix(TH(i+vec3(0,1,1)),TH(i+vec3(1,1,1)),f.x),f.y),f.z); }`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vNz;').replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(0.7,1.15,vNz);');};
  // split the forest into 256 m chunks and only draw the ones near the camera
  const byChunk=new Map();
  const cwBy=new Map(); trees.forEach(t=>{const k=Math.floor((t[0]+W/2)/CH)+','+Math.floor((t[2]+Hd/2)/CH); const m=t[5]===CWV?cwBy:byChunk; (m.get(k)||m.set(k,[]).get(k)).push(t);});
  if(cwBy.size){ if(!TREEGEO)makeTreeAssets(); const M=new THREE.Matrix4(),q=new THREE.Quaternion(),S=new THREE.Vector3(),Pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
    for(const [k,l] of cwBy){const im=new THREE.InstancedMesh(TREEGEO[CWV],TREEMAT[0][0],l.length), [ci,cj]=k.split(',').map(Number), c={cw:im,cwl:l,list:[],hi:null,m:null,x:(ci+0.5)*CH-W/2,z:(cj+0.5)*CH-Hd/2}; l.forEach((t,i)=>{im.setMatrixAt(i,treeCwMat(t,M)); t.ch=c; t.ci=i;});
      im.castShadow=true; im.receiveShadow=true; im.computeBoundingSphere(); im.visible=false; scene.add(im); chunks.push(c);}}
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),S=new THREE.Vector3(),Pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
  for(const [k,list] of byChunk){
    const tm=new THREE.InstancedMesh(tg,mat,list.length);
    list.forEach((t,i)=>{tm.setMatrixAt(i,treeMidMat(t,M)); t.ci=i;});
    tm.castShadow=true; tm.computeBoundingSphere(); tm.visible=false; scene.add(tm);
    const lo=new THREE.InstancedMesh(tgLo,mat,list.length); lo.instanceMatrix=tm.instanceMatrix; lo.castShadow=false; lo.computeBoundingSphere(); lo.visible=false; scene.add(lo);
    const vlo=new THREE.InstancedMesh(tgV,mat,list.length); vlo.instanceMatrix=tm.instanceMatrix; vlo.castShadow=false; vlo.computeBoundingSphere(); vlo.visible=false; scene.add(vlo);
    const [ci,cj]=k.split(',').map(Number), c={m:tm,lo,vlo,list,hi:null,x:(ci+0.5)*CH-W/2,z:(cj+0.5)*CH-Hd/2}; for(const t of list)t.ch=c; chunks.push(c);
  }
  TREELOD={tg,tgLo,tgV,mat};
}
// ----- open world: forest chunks outside Baldy's box are generated from the valley canopy map as you approach, freed behind you -----
let TREELOD=null; const WTREES=new Map();
function worldTreeChunk(ci,cj){ const key=ci+','+cj, x0=ci*CH-W/2, z0=cj*CH-Hd/2, R=rng(ci*92821+cj*68917+7), step=8, grid=new Map(); let list=[];
  for(let z=z0;z<z0+CH;z+=step)for(let x=x0;x<x0+CH;x+=step){ const px=x+R()*step, pz=z+R()*step, a=R(), b=R(), cR=R();
    if(inB(px,pz)||outOfWorld(px,pz,40))continue; const c=Math.min(1,FOREST(px,pz)*1.3); if(c<0.12)continue;
    if(GROOM(px,pz)>0.2||a>c*0.42*TER.treeDensity)continue;
    if(roadMask(px,pz)||rvAt(px,pz)>0.4||nearBuilding(px,pz)||nearBuilding(px+3,pz)||nearBuilding(px-3,pz)||nearBuilding(px,pz+3)||nearBuilding(px,pz-3))continue;
    if(nearLiftBox(px,pz)&&distToLifts(px,pz)<9)continue;
    const y=H(px,pz), riverside=rvAt(px,pz)>0||rvNear(px,pz,70), lowland=y+BASE<1850&&(roadMask(px,pz)||riverside);
    list.push([px,y,pz,(0.7+b*0.7)*TER.treeSize*(lowland?1.25:1),null,lowland&&R()<0.9?CWV:pickVariant(y+BASE,R),cR]);}
  const cwl=list.filter(t=>t[5]===CWV); list=list.filter(t=>t[5]!==CWV); // bare cottonwoods: one instanced mesh, no conifer LODs
  const c={world:true,key,list,cwl,hi:null,x:x0+CH/2,z:z0+CH/2,m:null,lo:null,vlo:null,cw:null,grid};
  for(const t of [...list,...cwl]){t.ox=t[0]; t.oz=t[2]; t.b3=t[3]; t.wc=c; t.ch=c;} if(typeof scatWorldChunk==='function')scatWorldChunk(c); // F4 editor moves of trees out here are kept while the chunk is freed (69_editor_entities)
  if(cwl.length){if(!TREEGEO)makeTreeAssets(); const im=new THREE.InstancedMesh(TREEGEO[CWV],TREEMAT[0][0],cwl.length), M=new THREE.Matrix4(),q=new THREE.Quaternion(),S=new THREE.Vector3(),Pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
    cwl.forEach((t,i)=>{im.setMatrixAt(i,treeCwMat(t,M)); t.ci=i;});
    im.castShadow=true; im.receiveShadow=true; im.computeBoundingSphere(); im.visible=false; scene.add(im); c.cw=im; if(!list.length)chunks.push(c);}
  [...list,...c.cwl].forEach(t=>{if(t.del)return; const k=Math.floor(t[0]/TG)+','+Math.floor(t[2]/TG);(grid.get(k)||grid.set(k,[]).get(k)).push(t);});
  if(list.length&&TREELOD){const {tg,tgLo,tgV,mat}=TREELOD, M=new THREE.Matrix4(),q=new THREE.Quaternion(),S=new THREE.Vector3(),Pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
    const tm=new THREE.InstancedMesh(tg,mat,list.length);
    list.forEach((t,i)=>{tm.setMatrixAt(i,treeMidMat(t,M)); t.ci=i;});
    tm.castShadow=true; tm.computeBoundingSphere(); tm.visible=false; scene.add(tm);
    const lo=new THREE.InstancedMesh(tgLo,mat,list.length); lo.instanceMatrix=tm.instanceMatrix; lo.castShadow=false; lo.boundingSphere=tm.boundingSphere; lo.visible=false; scene.add(lo);
    const vlo=new THREE.InstancedMesh(tgV,mat,list.length); vlo.instanceMatrix=tm.instanceMatrix; vlo.castShadow=false; vlo.boundingSphere=tm.boundingSphere; vlo.visible=false; scene.add(vlo);
    Object.assign(c,{m:tm,lo,vlo}); chunks.push(c);}
  WTREES.set(key,c); return c;}
function worldTreeFree(c){ if(typeof scatWorldFree==='function')scatWorldFree(c); for(const m of [c.m,c.lo,c.vlo,c.cw,...(c.hi||[])])if(m){scene.remove(m); if(m.dispose)m.dispose();} const i=chunks.indexOf(c); if(i>=0)chunks.splice(i,1); WTREES.delete(c.key);}
function updateWorldTrees(cx,cz,force){ if(!WLD.on||!TREELOD)return; const R=Q.treeFar+CH, i0=Math.floor((cx-R+W/2)/CH), i1=Math.floor((cx+R+W/2)/CH), j0=Math.floor((cz-R+Hd/2)/CH), j1=Math.floor((cz+R+Hd/2)/CH);
  const t0=performance.now(), need=[];
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=(i+0.5)*CH-W/2, z=(j+0.5)*CH-Hd/2, d=Math.hypot(x-cx,z-cz); if(d>R||WTREES.has(i+','+j))continue;
    if(inB(x-CH/2,z-CH/2)&&inB(x+CH/2,z+CH/2))continue; if(outOfWorld(x,z,-CH))continue; need.push([d,i,j]);}
  need.sort((a,b)=>a[0]-b[0]); for(const [d,i,j] of need){ if(!force&&streamLeft()<=0)break; worldTreeChunk(i,j);}
  for(const c of [...WTREES.values()])if(Math.hypot(c.x-cx,c.z-cz)>R+900)worldTreeFree(c);}
function nearWorldTree(x,z){ if(!WTREES.size)return null; const c=WTREES.get(Math.floor((x+W/2)/CH)+','+Math.floor((z+Hd/2)/CH)); if(!c)return null;
  const gx=Math.floor(x/TG),gz=Math.floor(z/TG);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=c.grid.get((gx+a)+','+(gz+b)); if(!l)continue; for(const t of l){if(Math.hypot(t[0]-x,t[2]-z)<0.75*t[3]+0.35)return t;}}
  if(SCAT.wlive.size)for(const t of SCAT.wlive.values())if(!t.del&&Math.hypot(t[0]-x,t[2]-z)<0.75*t[3]+0.35)return t; // a tree the editor moved into the next chunk
  return null;}
let chunkT=0;
function updateChunks(dt,cx,cz,force){chunkT+=dt;if(chunkT<0.4&&!force)return;chunkT=0; updateRocks(cx,cz,force); updateWorldTrees(cx,cz,force); if(typeof treeNearUpdate==='function')treeNearUpdate(cx,cz);
  // level of detail: full branch-card trees near you, simple cones further out, nothing past the far limit
  let built=0;
  for(const sg of signs){const v=Math.hypot(sg.x-cx,sg.z-cz)<260;sg.sp.visible=sg.post.visible=v;}
  for(const c of chunks){const d=Math.hypot(c.x-cx,c.z-cz), hi=d<Q.treeHi+CH*0.5;
    if(hi&&!c.hi&&(force||(built<2&&streamLeft()>0))){buildHiChunk(c);built++;}
    const F=window.__treeLOD; // test hook: 'mid' or 'far' forces that LOD everywhere
    const useHi=hi&&c.hi&&!F; if(c.hi)c.hi.forEach(m=>m.visible=useHi); if(c.cw){c.cw.visible=d<Math.max(Q.treeMid??Q.treeFar,1200); c.cw.castShadow=d<Q.shadowR+CH;} if(!c.m){continue;}
    const mid=F==='mid'?1e9:F==='far'?0:Q.treeMid??Q.treeFar; c.m.visible=!useHi&&d<mid; c.m.castShadow=d<Q.shadowR+CH; const vf=Q.treeFar*TREEVF.at; if(c.lo)c.lo.visible=!useHi&&d>=mid&&d<Math.max(mid,vf); if(c.vlo)c.vlo.visible=!useHi&&d>=Math.max(mid,vf)&&d<Q.treeFar;
    const X=window.__treeHide; if(X){if(X.mid)c.m.visible=false; if(X.far&&c.lo){c.lo.visible=false;c.vlo.visible=false;} if(X.hi&&c.hi)c.hi.forEach(m=>m.visible=false); if(X.shadow)c.m.castShadow=false;}}} // test hook: hide LOD bands for perf attribution
function nearTree(x,z){
  const gx=Math.floor(x/TG),gz=Math.floor(z/TG);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=treeGrid.get((gx+a)+','+(gz+b));if(!l)continue;
    for(const i of l){const t=trees[i];const d=Math.hypot(t[0]-x,t[2]-z);if(d<0.75*t[3]+0.35)return t;}}
  for(const t of towers){const r=t[4]==='station'?5.5:1.0;if(Math.abs(t[0]-x)<r&&Math.abs(t[2]-z)<r)return t;}
  return nearBuilding(x,z)||nearWorldTree(x,z);
}

