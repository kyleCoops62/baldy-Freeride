// ---------- close-up detail on the Blender lift and park models (tex/m_*.webp, mn_*.jpg from tools/blender/make_textures.py) ----------
// Lift towers, chairs, rails and boxes keep their glTF colours; this lays Blender-baked wear on top: chipped and rust-streaked
// paint, galvanised spangle and scratches, board-formed concrete, scratched HDPE box tops, vinyl seat grain. Their UVs are
// Blender's per-part defaults (uneven, box tops have none), so the maps go on in model space three ways at once (triplanar):
// u runs along the model (z) on its sides and top, v is up on the sides. Model space, so the wear moves with an object you move.
const DMAT_DEF={on:1,bump:1,wear:1};
const DMAT=sysStore('baldy.detailmats',DMAT_DEF);
// kind: textures, tile (m), wear colour (linear) + metalness where the wear shows (paint chipped to galvanised steel, scratched plastic)
const DMAT_KIND={paint:{tile:1.0,wear:[0.30,0.30,0.31],wm:0.75}, metal:{tile:0.6,wear:[0,0,0],wm:-1}, concrete:{tile:2.0,wear:[0,0,0],wm:-1},
  hdpe:{tile:1.0,wear:[0.22,0.22,0.23],wm:-1}, pad:{tile:0.3,wear:[0,0,0],wm:-1}};
// glTF material name -> kind (lift/lift_tower, lift/lift_chair, park/*): anything else (rocks' own baked maps, Rubber) is left as it is
const DMAT_NAMES={TowerPaint:'paint',Safety:'paint',LegPaint:'paint',BoxSide:'paint',Steel:'metal',Grate:'metal',Grip:'metal',RailSteel:'metal',
  BoxEdge:'metal',Concrete:'concrete',BoxTop:'hdpe',SeatPad:'pad'};
const DMAT_U={bump:{value:1},wear:{value:1}}, _dmTex={};
function dmatSync(){DMAT_U.bump.value=DMAT.on?DMAT.bump:0; DMAT_U.wear.value=DMAT.on?DMAT.wear:0;}
dmatSync();
function dmatTex(k){ if(_dmTex[k])return _dmTex[k];
  const ld=(n,e)=>{const t=texLoader.load('tex/'+n+'_'+k+e); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.NoColorSpace; t.anisotropy=8; return t;};
  return _dmTex[k]={c:ld('m','.webp'),n:ld('mn','.jpg')}; }
function detailMat(mat){ const k=mat&&DMAT_NAMES[mat.name]; if(!k||!mat.isMeshStandardMaterial||mat.userData.dmat)return mat;
  const K=DMAT_KIND[k], T=dmatTex(k); mat.userData.dmat=k;
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{dCol:{value:T.c},dNrm:{value:T.n},dS:{value:1/K.tile},dWear:{value:new THREE.Color(...K.wear)},dWM:{value:K.wm},dBump:DMAT_U.bump,dWearK:DMAT_U.wear});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDP,vDN,vDM0,vDM1,vDM2;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  vDP=position; vDN=objectNormal;
  #ifdef USE_INSTANCING
  mat3 dM=normalMatrix*mat3(instanceMatrix);
  #else
  mat3 dM=normalMatrix;
  #endif
  vDM0=dM[0]; vDM1=dM[1]; vDM2=dM[2];`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D dCol,dNrm; uniform float dS,dWM,dBump,dWearK; uniform vec3 dWear; varying vec3 vDP,vDN,vDM0,vDM1,vDM2;
vec3 dTN(vec4 t){vec2 xy=(t.rg*2.-1.)*dBump; return vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
  vec3 dn0=normalize(vDN), dW=pow(abs(dn0),vec3(4.)); dW/=dW.x+dW.y+dW.z;
  vec2 dUX=vDP.zy*dS, dUY=vDP.zx*dS, dUZ=vDP.xy*dS;                      // sides: u along z / x, v up; top: u along z
  vec4 dc=texture2D(dCol,dUX)*dW.x+texture2D(dCol,dUY)*dW.y+texture2D(dCol,dUZ)*dW.z;
  vec4 dnX=texture2D(dNrm,dUX), dnY=texture2D(dNrm,dUY), dnZ=texture2D(dNrm,dUZ);
  float dA=clamp(2.-2.*dc.a,0.,1.)*dWearK, dR=mix(0.5,dnX.b*dW.x+dnY.b*dW.y+dnZ.b*dW.z,dWearK);
  diffuseColor.rgb=mix(diffuseColor.rgb,dWear,dA)*mix(vec3(1.),dc.rgb*2.,dWearK);
  vec3 tX=dTN(dnX), tY=dTN(dnY), tZ=dTN(dnZ);                             // whiteout blend in model space
  tX=vec3(tX.xy+dn0.zy,abs(tX.z)*dn0.x); tY=vec3(tY.xy+dn0.zx,abs(tY.z)*dn0.y); tZ=vec3(tZ.xy+dn0.xy,abs(tZ.z)*dn0.z);
  vec3 dNo=normalize(tX.zyx*dW.x+tY.yzx*dW.y+tZ.xyz*dW.z);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=clamp(roughnessFactor*dR*2.,0.04,1.);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n  if(dWM>=0.)metalnessFactor=mix(metalnessFactor,dWM,dA);')
      .replace('#include <normal_fragment_maps>',`normal=normalize(mat3(vDM0,vDM1,vDM2)*dNo);
  #ifdef DOUBLE_SIDED
  normal*=faceDirection;
  #endif`);
  };
  mat.customProgramCacheKey=()=>'dmat'; mat.needsUpdate=true; return mat; }

system('detailMats',{step:0,name:'Lift and park close-up wear (Blender baked)',status:'live',live:true,
  settings:[['on','Lift towers, chairs, rails and boxes: Blender wear and scratches (0 off)',0,1,1],
    ['bump','Their bumps and scratches catch the light (0 flat, 1 as baked)',0,2,0.05],
    ['wear','Their paint chips, rust streaks and scuffs (0 clean, 1 as baked)',0,1,0.05]]
   .map(([k,lab,mn,mx,st])=>({g:'Graphics',lab,mn,mx,st,get:()=>DMAT[k],set:v=>{DMAT[k]=v;DMAT.save();dmatSync();},def:DMAT_DEF[k]}))});
