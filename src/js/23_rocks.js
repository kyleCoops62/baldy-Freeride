// ---------- rocks: fractured granite boulders (shared by the mountain scatter and the F4 editor) ----------
// each shape is a sphere pushed in by a handful of random cut planes (soft-min, so the fracture faces meet in slightly
// rounded edges instead of razor facets), then roughened with two octaves of noise. Welded so normals stay smooth.
const ROCK_DEF={variants:5, detail:4, loDetail:2, hiDist:180, lo2Dist:600, cuts:9, round:0.07, rough:0.06}; // lo2Dist: past this the boulders use an 80-tri shape (a boulder is a few px there)
let ROCKGEO=null; const ROCKCH=[];
function weldGeo(g){const p=g.attributes.position, map=new Map(), P=[], idx=[];
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);
    let j=map.get(k); if(j===undefined){j=P.length/3; map.set(k,j); P.push(p.getX(i),p.getY(i),p.getZ(i));} idx.push(j);}
  const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); o.setIndex(idx); return o;}
function rockGeo(seed,flat=0.7,detail=ROCK_DEF.detail){
  const R=rng(seed*7919+13), cuts=[];
  for(let i=0;i<ROCK_DEF.cuts;i++){const n=new THREE.Vector3(R()*2-1,(R()*2-1)*0.8,R()*2-1).normalize(); cuts.push([n,0.62+R()*0.3]);}
  cuts.push([new THREE.Vector3(0,1,0),0.55+R()*0.25]); // a flatter top, like a weathered boulder
  const g=weldGeo(new THREE.IcosahedronGeometry(1,detail)), pa=g.attributes.position, d=new THREE.Vector3(), k=ROCK_DEF.round, ph=R()*50;
  for(let i=0;i<pa.count;i++){d.fromBufferAttribute(pa,i).normalize();
    let s=Math.exp(-1.25/k); for(const [n,c] of cuts){const dn=d.dot(n); if(dn>0.02)s+=Math.exp(-(c/dn)/k);} let r=-k*Math.log(s);
    r*=1+ROCK_DEF.rough*(vnoise(d.x*3+ph,d.z*3+d.y*2.1)*2-1)+ROCK_DEF.rough*0.45*(vnoise(d.x*9+ph,d.y*9-d.z*4)*2-1);
    pa.setXYZ(i,d.x*r*1.15,d.y*r*flat,d.z*r);}
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;}
function rockAssets(){ if(ROCKGEO)return ROCKGEO;
  const geos=[], lo=[], lo2=[]; for(let v=0;v<ROCK_DEF.variants;v++){const g=rockGeo(v+1,0.62+0.12*(v%3)), l=rockGeo(v+1,0.62+0.12*(v%3),ROCK_DEF.loDetail), l2=rockGeo(v+1,0.62+0.12*(v%3),1); g.userData.shared=l.userData.shared=l2.userData.shared=true; geos.push(g); lo.push(l); lo2.push(l2);}
  // granite: grey with a warm lichen tint in the cracks (darker where the surface faces away from the sky)
  const mat=new THREE.MeshStandardMaterial({color:0x7a746c,roughness:0.93,normalMap:TX.rock,normalScale:new THREE.Vector2(1.3,1.3),envMapIntensity:0.5});
  mat.name='RockProc'; rockSnow(mat);
  return ROCKGEO={geos,lo,lo2,mat};}
  // per-pixel: smooth value-noise mottling, lichen-brown underneath, and snow settled on every upward face
function rockSnow(mat,mottle=1){ mat.customProgramCacheKey=()=>'rock'+mottle;
  mat.onBeforeCompile=sh=>{ sh.fragmentShader='#define MOTTLE '+mottle+'\n'+sh.fragmentShader;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRk; varying float vUpR;').replace('#include <defaultnormal_vertex>',`#include <defaultnormal_vertex>
      #ifdef USE_INSTANCING
        vUpR=normalize((modelMatrix*instanceMatrix*vec4(objectNormal,0.0)).xyz).y;
      #else
        vUpR=normalize((modelMatrix*vec4(objectNormal,0.0)).xyz).y;
      #endif
      vRk=position;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRk; varying float vUpR;\nfloat rkH(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\nfloat rkN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(rkH(i),rkH(i+vec3(1,0,0)),f.x),mix(rkH(i+vec3(0,1,0)),rkH(i+vec3(1,1,0)),f.x),f.y),mix(mix(rkH(i+vec3(0,0,1)),rkH(i+vec3(1,0,1)),f.x),mix(rkH(i+vec3(0,1,1)),rkH(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
      { float n=rkN(vRk*3.0)*0.6+rkN(vRk*9.0)*0.4;
        diffuseColor.rgb*=mix(1.0-0.22*float(MOTTLE),1.0+0.15*float(MOTTLE),n);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.45,0.39,0.29),smoothstep(0.55,0.8,rkN(vRk*5.0+7.0))*0.35*float(MOTTLE));
        float sn=smoothstep(0.5+0.12*float(1-MOTTLE),0.97,vUpR+0.25*(rkN(vRk*4.0)-0.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9,0.93,0.98),sn*0.9); }`);};}
// Blender boulders (models/rock_a..e + _lod1, PBR granite with lichen): swapped in when loaded; the procedural shapes stand in until then
async function rockModels(){ const A=rockAssets(), hi=[], lo=[], mats=[];
  try{ const t0=performance.now(), all=await Promise.all([...'abcde'].flatMap(c=>['','_lod1'].map(suf=>gltfParts('models/rock_'+c+suf+'.json'))));
    all.forEach((P,i)=>{const g=P[0].geo; g.translate(0,-0.32,0); g.scale(1.15,0.85,1.05); g.computeBoundingSphere(); g.userData.shared=true;
      if(i%2){lo.push(g); const m=P[0].mat; for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(m[k]&&m[k]!==mats[mats.length-1][k])m[k].dispose(); m.dispose();}
      else{hi.push(g); const m=P[0].mat; m.side=THREE.FrontSide; m.envMapIntensity=0.5; rockSnow(m,0); mats.push(m);}});
    window.__rocksReady=1; console.log('rock models ready',Math.round(performance.now()-t0)+' ms'); }catch(e){console.warn('rock models not loaded',e); return;}
  const old=new Set([...A.geos,...A.lo]);
  for(const ch of ROCKCH){ch.hi.forEach(m=>{const v=A.geos.indexOf(m.geometry); m.geometry=hi[v]; m.material=mats[v];}); ch.lo.forEach(m=>{const v=A.lo.indexOf(m.geometry); m.geometry=lo[v]; m.material=mats[v];});}
  try{for(const g of ED.meshes.values())g.traverse(m=>{if(m.isMesh&&old.has(m.geometry)){const v=Math.max(0,A.geos.indexOf(m.geometry)); m.geometry=hi[v]; m.material=mats[v];}});}catch(e){}
  A.geos=hi; A.lo=lo; A.mats=mats; old.forEach(g=>g.dispose());}
// one boulder's instance matrix; dx/dz/dyaw/s/del are F4 editor overrides (69_editor_entities)
const _rkq=new THREE.Quaternion(), _rke=new THREE.Euler(), _rkS=new THREE.Vector3(), _rkP=new THREE.Vector3(), _rkwM=new THREE.Matrix4(), ROCKG=new Map();
function rockMat(rk,M){const x=rk[0], z=rk[1], s=rk.del?0:rk[2], r=rk[3]; _rkq.setFromEuler(_rke.set((r-0.5)*0.5,r*9+(rk.dyaw||0),(r*3%1-0.5)*0.4)); _rkS.set(s,s*(0.85+0.3*(r*7%1)),s*(0.85+0.3*(r*5%1))); return M.compose(_rkP.set(x,groundY(x,z,1.5)-s*0.22,z),_rkq,_rkS);}
function rockWrite(rk,defer){if(!rk.mh)return; const B=defer||new Set(); rockMat(rk,_rkwM); for(const m of [rk.mh,rk.ml]){m.setMatrixAt(rk.ix,_rkwM); m.instanceMatrix.needsUpdate=true; B.add(m);} B.add(rk.ml2); if(!defer)B.forEach(m=>m.computeBoundingSphere());}
function buildRocks(){
  const R=rng(5), list=[], step=7;
  for(let z=-Hd/2+30;z<Hd/2-30;z+=step)for(let x=-W/2+30;x<W/2-30;x+=step){
    const px=x+(R()-0.5)*step, pz=z+(R()-0.5)*step, r=ROCKM(px,pz); if(r<0.45||R()>r*0.8)continue; list.push([px,pz,0.8+R()*2.6*r,R()]);}
  // 256 m chunks: full-detail rocks (~5k tris) near you, the same shapes at ~300 tris further out
  list.forEach(rk=>{rk.ox=rk[0]; rk.oz=rk[1]; rk.b=rk[2]; const k=Math.floor(rk[0]/32)+','+Math.floor(rk[1]/32); (ROCKG.get(k)||ROCKG.set(k,[]).get(k)).push(rk);}); // ox/oz/b: where the map put it (editor overrides are relative)
  const A=rockAssets(), byC=new Map(); list.forEach(t=>{const k=Math.floor((t[0]+W/2)/CH)+','+Math.floor((t[1]+Hd/2)/CH);(byC.get(k)||byC.set(k,[]).get(k)).push(t);});
  const M=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), sc=new THREE.Vector3(), pv=new THREE.Vector3();
  for(const [k,L] of byC){const byV=A.geos.map(()=>[]); L.forEach(t=>byV[Math.floor(t[3]*977)%A.geos.length].push(t)); const ch={hi:[],lo:[],lo2:[]};
    byV.forEach((VL,v)=>{if(!VL.length)return; const hi=new THREE.InstancedMesh(A.geos[v],A.mat,VL.length), lo=new THREE.InstancedMesh(A.lo[v],A.mat,VL.length), lo2=new THREE.InstancedMesh(A.lo2[v],A.mat,VL.length); lo2.instanceMatrix=lo.instanceMatrix;
      VL.forEach((rk,i)=>{rockMat(rk,M); hi.setMatrixAt(i,M); lo.setMatrixAt(i,M); rk.mh=hi; rk.ml=lo; rk.ml2=lo2; rk.ix=i;}); hi.userData.list=lo.userData.list=lo2.userData.list=VL;
      for(const m of [hi,lo]){m.castShadow=m.receiveShadow=true; m.computeBoundingSphere(); m.visible=false; scene.add(m);} lo2.castShadow=false; lo2.receiveShadow=true; lo2.computeBoundingSphere(); lo2.visible=false; scene.add(lo2); ch.hi.push(hi); ch.lo.push(lo); ch.lo2.push(lo2);});
    const [ci,cj]=k.split(',').map(Number); ch.x=(ci+0.5)*CH-W/2; ch.z=(cj+0.5)*CH-Hd/2; ROCKCH.push(ch);}
  window._rocks=list; rockModels(); return list.length;
}
let rockC=[1e9,1e9];
function updateRocks(cx,cz,force){ if(!force&&Math.hypot(cx-rockC[0],cz-rockC[1])<20)return; rockC=[cx,cz];
  for(const c of ROCKCH){const d=Math.hypot(c.x-cx,c.z-cz), hi=d<ROCK_DEF.hiDist+CH*0.5, far=d>(Q.treeFar||3000);
    const mid=d<ROCK_DEF.lo2Dist+CH*0.5, sh=d<Q.shadowR+CH; // only chunks the sun's 90 m shadow box can reach cast shadows
    c.hi.forEach(m=>{m.visible=hi; m.castShadow=sh;}); c.lo.forEach(m=>{m.visible=!hi&&mid; m.castShadow=sh;}); c.lo2.forEach(m=>m.visible=!hi&&!mid&&!far);}}
