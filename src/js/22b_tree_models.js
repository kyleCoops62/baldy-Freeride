// 22b_tree_models: Blender trees (v48, tools/blender/make_trees.py -> models/trees.json + trees_lod1.json): subalpine fir, Engelmann spruce,
// Douglas fir, lodgepole pine and snags built from curved branches carrying needle-spray cards. LOD1 (~1k tris, fewer larger cards)
// replaces the procedural branch-card trees in every near forest chunk (TREEGEO 0-10); the full model (~5-11k tris) is drawn for the
// trees within TREEB.near m of the camera from a shared pool (one InstancedMesh per variant), and those trees' LOD1 instances are
// scaled to nothing meanwhile. Card normals point out from the trunk (and a little up), so a crown is lit as one rounded mass,
// and the needle material keeps them on both faces (three's double-sided flip would darken half the cards).
const TREEB_DEF={near:60,on:1}; const TREEB=Object.assign({},TREEB_DEF); try{Object.assign(TREEB,JSON.parse(localStorage.getItem('baldy.treeb')||'{}'));}catch(e){}
const TBM={full:null,lod:null,mat:null,pool:null,cur:new Set(),n:0,ms:0};
const _tbZ=new THREE.Matrix4().makeScale(0,0,0), _tbM=new THREE.Matrix4(), _tbC=new THREE.Color();
function treeBGeos(g){ // glTF scene -> per variant one geometry: group 0 bark/wood, group 1 needles (index order: wood then needles)
  const out=[]; g.scene.updateMatrixWorld(true);
  for(let v=0;v<12;v++){const node=g.scene.getObjectByName('tree_'+v); if(!node){out.push(null); continue;} /* 11 = cottonwood (v79) */
    const parts=[]; node.traverse(o=>{if(o.isMesh)parts.push(o);}); parts.sort((a,b)=>(a.material.name==='Needles')-(b.material.name==='Needles'));
    const P=[],N=[],U=[],I=[],G=[]; let base=0;
    for(const o of parts){const ge=o.geometry.clone(); ge.applyMatrix4(o.matrixWorld); const p=ge.attributes.position, n=ge.attributes.normal, uv=ge.attributes.uv, nd=o.material.name==='Needles';
      for(let i=0;i<p.count;i++){const x=p.getX(i), y=p.getY(i), z=p.getZ(i); P.push(x,y,z);
        if(nd){const r=Math.hypot(x,z); let nx=r>0.05?x/r*0.8:0, nz=r>0.05?z/r*0.8:0, ny=r>0.05?0.55:1; const l=Math.hypot(nx,ny,nz); N.push(nx/l,ny/l,nz/l);}
        else N.push(n.getX(i),n.getY(i),n.getZ(i));
        U.push(uv?uv.getX(i):0,uv?1-uv.getY(i):0);} /* glTF v runs down the image; the needle texture is loaded flipY */
      const ix=ge.index, st=I.length; for(let i=0;i<ix.count;i++)I.push(ix.getX(i)+base); base+=p.count; G.push([st,I.length-st,nd?1:0]);}
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); geo.setIndex(I);
    for(const [s,c,m] of G)geo.addGroup(s,c,m); geo.computeBoundingSphere(); geo.userData.shared=true; out.push(geo);}
  return out;}
function treeBNeedles(){ // TREEMAT's needle look (snow on what faces the sky), without the back-face normal flip
  const m=new THREE.MeshStandardMaterial({map:branchTexture(),alphaTest:0.38,side:THREE.DoubleSide,roughness:0.8,envMapIntensity:1.0});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vUpN; varying float vSnN; varying vec3 vTwp;')
      .replace('#include <defaultnormal_vertex>',`#include <defaultnormal_vertex>
        #ifdef USE_INSTANCING
          vUpN=normalize((modelMatrix*instanceMatrix*vec4(objectNormal,0.0)).xyz).y;
        #else
          vUpN=normalize((modelMatrix*vec4(objectNormal,0.0)).xyz).y;
        #endif
        vSnN=position.x*0.71+position.z*0.53+position.y*1.3;
        #ifdef USE_INSTANCING
          vTwp=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;
        #else
          vTwp=(modelMatrix*vec4(position,1.0)).xyz;
        #endif`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vUpN; varying float vSnN; varying vec3 vTwp;')
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED
          normal*=faceDirection; /* undo three's flip: the rounded crown normal holds on both faces */
        #endif`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        { vec3 gn=normalize(cross(dFdx(vTwp),dFdy(vTwp))); if(dot(gn,cameraPosition-vTwp)<0.0)gn=-gn; /* the card face you see: snow lies on the ones facing the sky */
          float sn=smoothstep(0.15,0.75,gn.y)*(0.55+0.45*sin(vSnN*5.0))*smoothstep(0.15,0.5,diffuseColor.g+0.25)*(0.6+0.4*smoothstep(0.0,0.6,vUpN));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.86,0.9,0.97),clamp(sn,0.0,1.0)*0.75); }`);};
  m.customProgramCacheKey=()=>'treeB2'; return m;}
async function treeModels(){ if(!TREEB.on)return; const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'), L=new GLTFLoader();
  const [F,Lo]=await Promise.all([L.loadAsync('models/trees.json'),L.loadAsync('models/trees_lod1.json')]);
  if(!TREEGEO)makeTreeAssets(); TBM.full=treeBGeos(F); TBM.lod=treeBGeos(Lo); const nd=treeBNeedles();
  TBM.mat=[[TREEMAT[0][0],nd],[TREEMAT[1][0],TREEMAT[1][1]]]; TREEMAT[0]=TBM.mat[0];
  for(let v=0;v<11;v++)if(TBM.lod[v])TREEGEO[v]=TBM.lod[v];
  if(TBM.lod[CWV]){TREEGEO[CWV]=TBM.lod[CWV]; for(const c of chunks)if(c.cw)c.cw.geometry=TBM.lod[CWV]; if(TBM.full[CWV])TBM.full[CWV]=null;} // v79 Blender cottonwood (make_trees.py deciduous) replaces the procedural one; LOD1 everywhere (towns have hundreds)
  for(const c of chunks)if(c.hi)for(const m of c.hi){const v=m.userData.list?.[0]?.[5]??0; if(v<11&&TBM.lod[v]){m.geometry=TBM.lod[v]; m.material=v>=9?TBM.mat[1]:TBM.mat[0];}}
  window._TBM=TBM; TBM.pool=TBM.full.map((g,v)=>{if(!g)return null; const m=new THREE.InstancedMesh(g,v>=9?TBM.mat[1]:TBM.mat[0],400); m.count=0; m.castShadow=true; m.receiveShadow=true; m.frustumCulled=false;
    m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(400*3).fill(1),3); m.userData.list=[]; scene.add(m); return m;});}
// every chunk update (0.4 s): the trees within TREEB.near get the full model, the rest of the hi chunk keeps LOD1
function treeNearUpdate(cx,cz){ if(!TBM.pool)return; const t0=performance.now(), R=TREEB.near, R2=R*R, now=new Set();
  for(const m of TBM.pool)if(m){m.count=0; m.userData.list.length=0;}
  for(const c of chunks){ if(!c.hi||!c.hi[0]?.visible||Math.abs(c.x-cx)>R+CH/2||Math.abs(c.z-cz)>R+CH/2)continue;
    for(const t of c.list){ if(t.del||!t.hm)continue; const v=t[5]??0, P=TBM.pool[v]; if(!P||P.count>=400)continue; if((t[0]-cx)**2+(t[2]-cz)**2>R2)continue;
      now.add(t); const k=P.count++; P.setMatrixAt(k,treeHiMat(t,_tbM)); const r=t[6]??0.5; _tbC.setRGB(0.85+0.25*r,0.9+0.18*((r*7)%1),0.85+0.2*((r*13)%1)); P.setColorAt(k,_tbC); P.userData.list.push(t);
      if(!TBM.cur.has(t)){t.hm.setMatrixAt(t.hix,_tbZ); t.hm.instanceMatrix.needsUpdate=true;}}}
  for(const t of TBM.cur)if(!now.has(t)&&t.hm){t.hm.setMatrixAt(t.hix,treeHiMat(t,_tbM)); t.hm.instanceMatrix.needsUpdate=true;}
  TBM.cur=now; TBM.n=now.size; for(const m of TBM.pool)if(m){m.instanceMatrix.needsUpdate=true; if(m.instanceColor)m.instanceColor.needsUpdate=true; m.visible=m.count>0;}
  TBM.ms=performance.now()-t0;}
