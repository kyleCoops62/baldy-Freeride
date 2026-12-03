// ---------- your character: a rigged glTF dressed in ski gear and driven by the physics body ----------
// The procedural rider still computes the pose (springs, IK targets, grabs, pole plants); this retargets it onto the real skeleton.
// Default model: rider/bf_rider.json, built in Blender by tools/blender/make_rider.py (body, rig, and a jacket and pants draped
// with Blender cloth; the jacket tail hangs from 8 bone chains that 34_cloth swings). Settings > Rider · outfit movement > Rider model
// switches back to the uploaded character (rider/rider.json). Same bone names either way.
const GLOVE_CUFF=0.15, GLOVE_FLARE=0.014; /* gauntlet length up the forearm (m) and how far its top flares out over the sleeve (m) */
let MIX=null; window.__mix=()=>MIX; const MIXSRCS=['rider/rider.json','rider/bf_rider.json'];
const _mA=new THREE.Matrix4(),_mB=new THREE.Matrix4(),_va=new THREE.Vector3(),_vb=new THREE.Vector3(),_vc=new THREE.Vector3(),_mq=new THREE.Quaternion(),_mq2=new THREE.Quaternion();
const _jp=new THREE.Vector3(),_jk=new THREE.Vector3(),_jt=new THREE.Vector3(),_jh=new THREE.Vector3(),_jm=new THREE.Vector3();
async function loadMixamo(){
  try{
    const {GLTFLoader}=await gltfMod();
    const SU=await import('three/addons/utils/SkeletonUtils.js');
    const want=CLOTH.model>=0.5?1:0; let g;
    try{g=await new GLTFLoader().loadAsync(MIXSRCS[want]);}catch(e){if(!want)throw e; console.warn('Blender rider not loaded, trying the uploaded one',e); g=await new GLTFLoader().loadAsync(MIXSRCS[0]);}
    MIX={scene:g.scene,SU,shells:{},drape:{}};
    let body=null; g.scene.traverse(o=>{if(o.isSkinnedMesh&&o.name==='Body')body=o; if(o.isSkinnedMesh&&o.name==='BFJacket')MIX.drape.jacket=o; if(o.isSkinnedMesh&&o.name==='BFPants')MIX.drape.pants=o; if(o.isSkinnedMesh&&o.name==='BFPack')MIX.drape.pack=o; const v=o.isSkinnedMesh&&/^BF(Jacket|Pants)(Shell|Anorak|Puffer|Slim|Baggy)$/.exec(o.name); if(v)MIX.drape[v[1]+v[2]]=o;});
    MIX.bf=!!MIX.drape.jacket; // the Blender rider: skin all over, draped garments, its own skin tone follows the customizer
    if(!body)throw new Error('no Body mesh');
    analyzeMix(body);
    for(const R of [rider,pvRider,...((typeof NPC!=='undefined'&&NPC.pool)||[])])if(R&&!R.mix){attachMix(R); if(R.npcCol)npcColor(R);}
    console.log('rider model ready');
  }catch(e){console.warn('Rider model not loaded, using the built-in rider',e);}
}
// per-vertex regions from skin weights and bind-pose height (the model is in T-pose, so height separates arms from legs)
function srcData(mesh,bg){
  const geo=mesh.geometry, P=geo.attributes.position, SI=geo.attributes.skinIndex, SW=geo.attributes.skinWeight, n=P.count;
  const wHand=new Float32Array(n),wHead=new Float32Array(n);
  for(let i=0;i<n;i++)for(let k=0;k<4;k++){const j=SI.getComponent(i,k),w=SW.getComponent(i,k);if(bg[j]==='hand')wHand[i]+=w;else if(bg[j]==='head')wHead[i]+=w;}
  const key=new Map(), canon=new Int32Array(n);
  for(let i=0;i<n;i++){const k=Math.round(P.getX(i)*2e3)+','+Math.round(P.getY(i)*2e3)+','+Math.round(P.getZ(i)*2e3);if(!key.has(k))key.set(k,i);canon[i]=key.get(k);}
  return {mesh,geo,wHand,wHead,canon};}
function analyzeMix(body){
  const geo=body.geometry, sk=body.skeleton, names=sk.bones.map(b=>b.name);
  const grp=n=>/Hand(Thumb|Index|Middle|Ring|Pinky)|Hand$/.test(n)?'hand':/Foot|Toe/.test(n)?'foot':/^Head|Eye/.test(n)?'head':'other';
  const bg=names.map(grp);
  const P=geo.attributes.position, SI=geo.attributes.skinIndex, SW=geo.attributes.skinWeight, n=P.count;
  const wHand=new Float32Array(n),wFoot=new Float32Array(n),wHead=new Float32Array(n);
  for(let i=0;i<n;i++)for(let k=0;k<4;k++){const j=SI.getComponent(i,k),w=SW.getComponent(i,k);if(bg[j]==='hand')wHand[i]+=w;else if(bg[j]==='foot')wFoot[i]+=w;else if(bg[j]==='head')wHead[i]+=w;}
  // bind-pose joint positions (model space)
  MIX.scene.updateMatrixWorld(true);
  const bp={}; for(const b of sk.bones){const v=new THREE.Vector3();b.getWorldPosition(v);bp[b.name]=v;}
  // the body has no skin under the original clothes, so the original top and shorts are used as the base for the jacket and pants
  MIX.src={body:srcData(body,bg)}; MIX.scene.traverse(o=>{if(o.isSkinnedMesh&&(o.name==='Tops'||o.name==='Bottoms'))MIX.src[o.name]=srcData(o,bg);});
  // eye centre and head size for fitting the helmet and goggles
  let eye=new THREE.Vector3(),ne=0; MIX.scene.traverse(o=>{if(o.isMesh&&o.name==='Eyes'){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){eye.x+=p.getX(i);eye.y+=p.getY(i);eye.z+=p.getZ(i);ne++;}}});
  eye.multiplyScalar(1/Math.max(1,ne));
  const hb=new THREE.Box3(); for(let i=0;i<n;i++)if(wHead[i]>0.6)hb.expandByPoint(_va.fromBufferAttribute(P,i));
  MIX.body=body; MIX.wHand=wHand; MIX.wFoot=wFoot; MIX.wHead=wHead; MIX.bp=bp; MIX.eye=eye; MIX.headBox=hb;
  MIX.hipsY=bp.Hips.y; MIX.headY=bp.Head.y; MIX.neckY=bp.Neck.y;
}
// a garment is a shell grown out of the body along its normals, so it is skinned to the same bones and folds with them
function buildShell(src,mask,thick,tint,fill=0,rimAx=1){
  const geo=src.geo, P=geo.attributes.position, N=geo.attributes.normal, idx=geo.index.array, canon=src.canon, n=P.count;
  const tris=[]; for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2];if(mask[a]&&mask[b]&&mask[c])tris.push(a,b,c);}
  // boundary (hems and cuffs): edges used by one triangle, on welded vertices
  const ec=new Map(), ek=(a,b)=>a<b?a*1e6+b:b*1e6+a;
  for(let t=0;t<tris.length;t+=3)for(let e=0;e<3;e++){const a=canon[tris[t+e]],b=canon[tris[t+(e+1)%3]];const k=ek(a,b);ec.set(k,(ec.get(k)||0)+1);}
  const ring=new Uint8Array(n).fill(9), adj=new Map();
  for(let t=0;t<tris.length;t+=3)for(let e=0;e<3;e++){const a=canon[tris[t+e]],b=canon[tris[t+(e+1)%3]];if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);if(ec.get(ek(a,b))===1){ring[a]=0;ring[b]=0;}}
  for(let r=1;r<3;r++)for(const [a,l] of adj)if(ring[a]===r-1)for(const b of l)if(ring[b]>r)ring[b]=r;
  const used=new Int32Array(n).fill(-1); let m=0; for(const v of tris)if(used[v]<0)used[v]=m++;
  const pos=new Float32Array(m*3),nor=new Float32Array(m*3),uv=new Float32Array(m*2),si=new Uint16Array(m*4),sw=new Float32Array(m*4),col=new Float32Array(m*3);
  const UV=geo.attributes.uv,SI=geo.attributes.skinIndex,SW=geo.attributes.skinWeight;
  for(let v=0;v<n;v++){const o=used[v];if(o<0)continue;const c=canon[v];
    const nx=N.getX(c),ny=N.getY(c),nz=N.getZ(c), x=P.getX(c),y=P.getY(c),z=P.getZ(c);
    const r=ring[c], th=thick(x,y,z,c)+(r===0?0.006:r===1?0.004:0);
    pos[o*3]=x+nx*th;pos[o*3+1]=y+ny*th;pos[o*3+2]=z+nz*th; nor[o*3]=nx;nor[o*3+1]=ny;nor[o*3+2]=nz;
    uv[o*2]=UV.getX(v);uv[o*2+1]=UV.getY(v); for(let k=0;k<4;k++){si[o*4+k]=SI.getComponent(c,k);sw[o*4+k]=SW.getComponent(c,k);}
    const tc=tint(x,y,z,c,r); col[o*3]=tc;col[o*3+1]=tc;col[o*3+2]=tc;}
  const ix=new Uint32Array(tris.length); for(let i=0;i<tris.length;i++)ix[i]=used[tris[i]];
  if(fill>0||rimAx!==1){ // fabric bridges hollows (a gaiter over lips and nostrils): relax each point toward its neighbours, but only outward along its normal
    const cv=new Int32Array(m), cid=new Map(); for(let v=0;v<n;v++){const o=used[v];if(o<0)continue;const c=canon[v];if(!cid.has(c))cid.set(c,cid.size);cv[o]=cid.get(c);}
    const K=cid.size, cp=new Float32Array(K*3), cn=new Float32Array(K*3), nb=Array.from({length:K},()=>new Set());
    for(let o=0;o<m;o++){const k=cv[o];for(let j=0;j<3;j++){cp[k*3+j]=pos[o*3+j];cn[k*3+j]=nor[o*3+j];}}
    for(let t=0;t<ix.length;t+=3)for(let e=0;e<3;e++){const a=cv[ix[t+e]],b=cv[ix[t+(e+1)%3]];nb[a].add(b);nb[b].add(a);}
    const rk=new Uint8Array(K); for(let v=0;v<n;v++)if(used[v]>=0)rk[cid.get(canon[v])]=ring[canon[v]];
    const tmp=new Float32Array(K*3);
    for(let it=0;it<8;it++){tmp.set(cp); /* the cut edge follows a smooth line, not the sawtooth of the body's triangles: smoothed along rimAx (y round the face, x round the wrists in the bind pose) */
      for(let k=0;k<K;k++){if(rk[k])continue;let s=0,c=0;for(const q of nb[k])if(!rk[q]){s+=tmp[q*3+rimAx];c++;}if(c)cp[k*3+rimAx]=0.5*tmp[k*3+rimAx]+0.5*s/c;}}
    for(let it=0;it<fill;it++){tmp.set(cp);
      for(let k=0;k<K;k++){if(!nb[k].size)continue;let ax=0,ay=0,az=0;for(const q of nb[k]){ax+=tmp[q*3];ay+=tmp[q*3+1];az+=tmp[q*3+2];}const c=nb[k].size;
        const d=(ax/c-tmp[k*3])*cn[k*3]+(ay/c-tmp[k*3+1])*cn[k*3+1]+(az/c-tmp[k*3+2])*cn[k*3+2]; if(d>0)for(let j=0;j<3;j++)cp[k*3+j]+=cn[k*3+j]*d;}}
    for(let o=0;o<m;o++){const k=cv[o];for(let j=0;j<3;j++)pos[o*3+j]=cp[k*3+j];}
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setIndex(new THREE.BufferAttribute(ix,1)); g.computeVertexNormals(); return g;
}
function mixOutfit(){
  const k=prefs.jstyle+'|'+prefs.fit; if(MIX.shells[k])return MIX.shells[k];
  const M=MIX, H=M.hipsY, B=M.src.body, T=M.src.Tops, Bo=M.src.Bottoms;
  const hem=H-{shell:0.1,puffer:0.07,anorak:0.17,tall:0.27}[prefs.jstyle], waist=H+0.07, collar=M.headY-0.005, bootTop=0.235;
  const fitK={slim:0.7,regular:1,baggy:1.9}[prefs.fit];
  const jT={shell:0.017,puffer:0.032,anorak:0.021,tall:0.026}[prefs.jstyle];
  const fold=(u,amt)=>amt*Math.pow(Math.abs(Math.sin(u)),3); // soft fabric folds: thin creases between rounded bulges
  const pantsT=(y,x=0,z=0)=>(y>H-0.06?0.011:0.017*fitK+(y<0.5?0.012*(fitK-0.7)*(0.5-y)/0.26:0)
      +fold(y*58+x*14+z*9,0.0045*fitK)*(y<0.36?1.6:Math.max(0.35,1-Math.abs(y-0.5)/0.12))); // folds stack over the boots and crease behind the knees
  const isArm=(x,y)=>Math.abs(x)>0.2&&y>M.neckY-0.35;
  const mk=(src,f)=>{const P=src.geo.attributes.position,n=P.count,m=new Uint8Array(n);for(let i=0;i<n;i++)m[i]=f(P.getX(i),P.getY(i),P.getZ(i),i)?1:0;return m;};
  const jThick=(x,y,z)=>{let t=jT*(isArm(x,y)?(prefs.fit==='baggy'?1.35:1):1);
      if(prefs.jstyle==='puffer'){const u=isArm(x,y)?Math.abs(x)/0.085:y/0.085; t+=0.013*Math.pow(Math.abs(Math.sin(u*Math.PI)),0.6);} // quilted baffles
      if(isArm(x,y)){const ax=Math.abs(x); t+=fold(ax*62+z*16+y*11,0.0045*fitK)*(ax>0.55?1.5:ax>0.36&&ax<0.48?1.2:0.45);} // sleeve creases at the elbow, stacked at the cuff
      else if(y<H+0.1)t+=fold(y*40+x*25,0.003*fitK); // hem drapes in loose folds
      if(y<H-0.02)t=Math.max(t,pantsT(y)+0.012); // hem sits over the pants
      if(y>collar-0.09&&!isArm(x,y))t+=0.012*(y-(collar-0.09))/0.09; // high collar stands off the neck
      return t;};
  // only real edges get a cuff band: hem, collar and wrists (not where two base meshes meet)
  const edge=(x,y)=>y<hem+0.035||y>collar-0.05||Math.abs(x)>0.52;
  const jTint=(x,y,z,c,r)=>{if(r<=1&&edge(x,y))return r===0?0.55:0.72;
      if(!isArm(x,y)&&z>0&&Math.abs(x)<0.009&&y<collar-0.01&&(prefs.jstyle!=='anorak'||y>H+0.25))return 0.22; // zipper
      if(!isArm(x,y)&&Math.abs(Math.abs(x)-0.075)<0.006&&z>0.02&&y>H+0.18&&y<H+0.42&&prefs.jstyle!=='tall')return 0.4; // chest pocket zips
      if(isArm(x,y)&&Math.abs(z)<0.006)return 0.8; // sleeve seam
      return 1;};
  const pTint=(x,y,z,c,r)=>(r<=1&&(y<bootTop+0.05||y>waist-0.03))?(r===0?0.6:0.78):(Math.abs(x)<0.006&&z>0&&y>H-0.2?0.5:(Math.abs(z)<0.005&&y<H-0.1?0.82:1));
  const out={jacket:[],pants:[],gloves:[]};
  // Blender-draped garments: the long jacket (with its swinging tail) and the loose pants; other styles and the slim fit grow shells
  const vJ=drapeVar(M.drape,'jacket',prefs.jstyle), vP=drapeVar(M.drape,'pants',prefs.fit); out.drapeJ=!!vJ; out.drapeP=!!vP;
  const bJ=mk(B,(x,y,z,i)=>B.wHand[i]<=0.12&&y>=hem&&y<collar&&B.wHead[i]<0.5);
  const bP=mk(B,(x,y,z,i)=>y<waist&&y>bootTop-0.03&&B.wHand[i]<=0.12&&!isArm(x,y));
  // v83 (Kyle 11-28 "keep working on the quality of the character"): ski gloves are gauntlets: the cuff runs ~8 cm up the forearm and flares out
  // over the jacket sleeve, so there's no hollow sleeve end or bare wrist between them. gT[i] = 0..1 up the gauntlet for forearm verts.
  const gT=new Float32Array(B.geo.attributes.position.count); {const P=B.geo.attributes.position, n=P.count;
    for(const sd of [-1,1]){const cw=new THREE.Vector3(), ch=new THREE.Vector3(); let nw=0, nh=0;
      for(let i=0;i<n;i++){if(Math.sign(P.getX(i))!==sd)continue; const w=B.wHand[i]; if(w>0.02&&w<0.25){cw.x+=P.getX(i);cw.y+=P.getY(i);cw.z+=P.getZ(i);nw++;} else if(w>0.85){ch.x+=P.getX(i);ch.y+=P.getY(i);ch.z+=P.getZ(i);nh++;}}
      if(!nw||!nh)continue; cw.divideScalar(nw); ch.divideScalar(nh); const u=cw.clone().sub(ch).normalize(), v=new THREE.Vector3();
      for(let i=0;i<n;i++){if(Math.sign(P.getX(i))!==sd||B.wHand[i]>0.02)continue; v.set(P.getX(i),P.getY(i),P.getZ(i)).sub(cw); const a=v.dot(u), r=v.addScaledVector(u,-a).length(); if(a>-0.01&&a<GLOVE_CUFF&&r<0.075)gT[i]=Math.max(0,a)/GLOVE_CUFF;}}}
  const bG=mk(B,(x,y,z,i)=>B.wHand[i]>0.02), bGa=mk(B,(x,y,z,i)=>B.wHand[i]>0.02||gT[i]>0);
  if(!out.drapeJ)out.jacket.push(buildShell(B,bJ,jThick,jTint)); if(!out.drapeP)out.pants.push(buildShell(B,bP,(x,y,z)=>pantsT(y,x,z),pTint)); out.gloves.push(buildShell(B,bG,(x,y,z,c)=>0.006+0.016*Math.max(0,1-B.wHand[c]/0.6),(x,y,z,c,r)=>r<=1?0.6:1,0,0)); out.gaunt=[buildShell(B,bGa,(x,y,z,c)=>B.wHand[c]>0.02?0.006+0.016*Math.max(0,1-B.wHand[c]/0.6):(0.02+GLOVE_FLARE*THREE.MathUtils.smoothstep(gT[c],0,0.4))*(1-THREE.MathUtils.smoothstep(gT[c],0.55,0.92)),(x,y,z,c,r)=>r<=1?0.45:(gT[c]>0.8?0.75:1),0,0)]; // gauntlet cuff over the sleeve: flares to clear the sleeve end, darker cinch at the top
  // face mask: a fleece gaiter grown from the lower face and neck, pulled up to tuck under the goggles' foam
  const eyeY=M.eye.y; out.mask=[buildShell(B,mk(B,(x,y,z,i)=>B.wHand[i]<0.1&&y>collar-0.07&&y<eyeY-0.02&&!isArm(x,y)),(x,y,z)=>0.007+(z<0?0.004:0),(x,y,z,c,r)=>r===0?0.7:1,12)];
  if(T)out.jacket.push(buildShell(T,mk(T,(x,y)=>y>=hem&&y<collar),(x,y,z)=>jThick(x,y,z)-0.004,jTint));
  if(T&&hem<T.geo.boundingBox?.min.y){} // the jacket hem can sit lower than the shirt: the body/shorts pieces fill it
  if(Bo){out.pants.push(buildShell(Bo,mk(Bo,(x,y)=>y<waist),(x,y,z)=>pantsT(y,x,z)-0.004,pTint)); if(hem<H-0.06)out.jacket.push(buildShell(Bo,mk(Bo,(x,y)=>y>=hem),(x,y,z)=>jThick(x,y,z)-0.002,jTint));}
  // what's left of the body: the face (under goggles and gaiter) and anything not covered
  const P=B.geo.attributes.position, idx=B.geo.index.array, head=[], rest=[];
  const cover=(i)=>bJ[i]||bP[i]||bG[i]||P.getY(i)<bootTop+0.01;
  for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2];if(cover(a)&&cover(b)&&cover(c))continue;(P.getY(a)>M.neckY+0.02?head:rest).push(a,b,c);}
  return MIX.shells[k]={...out,head:new Uint32Array(head),rest:new Uint32Array(rest)};
}
function attachMix(R){
  const inst=MIX.SU.clone(MIX.scene); const bones={}; let body=null,hair=null; const meshes=[];
  const drape={}; inst.traverse(o=>{if(o.isBone)bones[o.name]=o; if(o.isSkinnedMesh){meshes.push(o);if(o.name==='Body')body=o;if(o.name==='Hair')hair=o;if(o.name==='BFJacket')drape.jacket=o;if(o.name==='BFPants')drape.pants=o;if(o.name==='BFPack')drape.pack=o;if(/^BF(Jacket|Pants)(Shell|Anorak|Puffer|Slim|Baggy)$/.test(o.name))drape[o.name.slice(2)]=o;if(o.name==='BFHoodUp')drape.hoodUp=o;if(o.name==='BFGloves')drape.gloves=o;if(/^BF(Helmet|Goggles|LensCyl|LensSph)$/.test(o.name))drape[o.name]=o;} if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
  inst.updateMatrixWorld(true);
  const bindWQ={},bindPos={}; for(const [k,b] of Object.entries(bones)){bindWQ[k]=b.getWorldQuaternion(new THREE.Quaternion());bindPos[k]=b.getWorldPosition(new THREE.Vector3());}
  const M={root:inst,b:bones,bindWQ,bindPos,body,hair,drape,WQ:{},P:{},shellMeshes:[],key:''};
  if(MIX.bf)body.material=body.geometry.attributes.color?MAT.skinV:MAT.skin; // the Blender body has no texture: its tone follows the customizer's skin colour (painted hair, brows, lips on top)
  // aim frames: primary = toward the child joint, secondary = which way the joint bends at bind
  M.aim={}; const mk=(bn,child,hint)=>{const a=bones[child].position.clone().normalize(); const s=hint.clone().applyQuaternion(bindWQ[bn].clone().invert()); s.addScaledVector(a,-s.dot(a)).normalize(); const c=new THREE.Vector3().crossVectors(a,s);
    M.aim[bn]=new THREE.Matrix4().makeBasis(a,s,c).transpose();};
  for(const S of ['Left','Right']){mk(S+'UpLeg',S+'Leg',new THREE.Vector3(0,0,1));mk(S+'Leg',S+'Foot',new THREE.Vector3(0,0,1));
    mk(S+'Arm',S+'ForeArm',new THREE.Vector3(0,0,-1));mk(S+'ForeArm',S+'Hand',new THREE.Vector3(0,0,-1));mk(S+'Hand',S+'HandMiddle1',new THREE.Vector3(0,-1,0));}
  const len=(a)=>bones[a].position.length();
  M.L={Left:[len('LeftLeg'),len('LeftFoot')],Right:[len('RightLeg'),len('RightFoot')]};
  M.A={Left:[len('LeftForeArm'),len('LeftHand')],Right:[len('RightForeArm'),len('RightHand')]};
  M.side={Left:Math.sign(bindPos.LeftUpLeg.x),Right:Math.sign(bindPos.RightUpLeg.x)};
  const legLen=M.L.Left[0]+M.L.Left[1], hipDrop=bindPos.Hips.y-bindPos.LeftUpLeg.y;
  M.ankleY=0.115; M.hipDY=M.ankleY+0.94*legLen+hipDrop-0.98;
  M.armK=(M.A.Left[0]+M.A.Left[1])/(0.29+0.27);
  // v70: the Blender rider binds with the arms bent down (A-pose); 34's collarbone drop counts from there, not from level
  M.bindDrop={}; for(const S of ['Left','Right']){const d=bindPos[S+'ForeArm'].clone().sub(bindPos[S+'Arm']).normalize(); M.bindDrop[S]=Math.asin(Math.max(-1,Math.min(1,-d.y)));}
  // fingers wrap around the pole grip
  for(const [k,b] of Object.entries(bones)){const m=/^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/.exec(k); if(!m)continue;
    const sgn=M.side[m[1]]; const dirW=bones[k].children[0]?bones[k].children[0].position.clone().applyQuaternion(bindWQ[k]).normalize():new THREE.Vector3(sgn,0,0);
    // the Blender rider's thumb lies forward and down from the palm: it opens a little at the base and closes round the grip, its tip on the
    // curled index finger (axis and angles searched offline for the tip-on-index-finger fit; the reference mirrors with the side)
    const bfT=!!drape.jacket&&m[2]==='Thumb', tRef=bfT?new THREE.Vector3(sgn,-1,-1).normalize():new THREE.Vector3(0,-0.6,0.8).normalize();
    const axisW=new THREE.Vector3().crossVectors(dirW,m[2]==='Thumb'?tRef:new THREE.Vector3(0,-1,0)).normalize();
    const axisL=axisW.applyQuaternion(bindWQ[k].clone().invert()); const ang=bfT?[0,-0.4,1.0,1.0][+m[3]]:m[2]==='Thumb'?(m[3]==='1'?0.7:0.85):(m[3]==='1'?1.25:1.35);
    b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axisL,ang));}
  if(hair)hair.visible=false;
  R.root.add(inst); R.mix=M;
  // move the helmet, goggles, gaiter, beanie and hoods onto the head bone, fitted to this head
  const hb=MIX.headBox, s=(hb.max.x-hb.min.x)/0.172, eye=MIX.eye;
  const fit=new THREE.Group(); fit.position.set(eye.x,eye.y,hb.getCenter(_va).z+0.004); fit.scale.setScalar(s);
  const fitM=new THREE.Matrix4().compose(fit.position,fit.quaternion,fit.scale).multiply(new THREE.Matrix4().makeTranslation(0,-0.105,0));
  const hg=new THREE.Group(); hg.matrixAutoUpdate=true; const hm=new THREE.Matrix4().compose(bindPos.Head,bindWQ.Head,new THREE.Vector3(1,1,1)).invert().multiply(fitM);
  hm.decompose(hg.position,hg.quaternion,hg.scale); bones.Head.add(hg);
  for(const c of [...R.headG.children])hg.add(c); M.headGroup=hg; R.head.visible=false; R.headParts=R.headParts.filter(m=>m!==R.head);
  // hood (down) and backpack onto the upper back
  const sT=(bindPos.Neck.y-bindPos.Hips.y)/0.6; const tg=new THREE.Group();
  const tm=new THREE.Matrix4().compose(bindPos.Spine1,bindWQ.Spine1,new THREE.Vector3(1,1,1)).invert().multiply(new THREE.Matrix4().compose(new THREE.Vector3(bindPos.Hips.x,bindPos.Hips.y-0.02,bindPos.Hips.z+0.02),new THREE.Quaternion(),new THREE.Vector3(sT*0.92,sT,0.74)));
  tm.decompose(tg.position,tg.quaternion,tg.scale); bones.Spine1.add(tg); M.backGroup=tg;
  const keep=new Set([R.st.hoodDown,...R.st.pack.on]); for(const c of [...R.torso.children])if(keep.has(c))tg.add(c);
  // the Blender rider brings its own pack, its straps modelled over the jacket: it replaces the built-in capsule and flat straps
  if(drape.pack){for(const m of R.st.pack.on)if(m.parent)m.parent.remove(m); R.st.pack.on=[drape.pack]; drape.pack.layers.set(3); drape.pack.visible=prefs.pack==='on';}
  // the Blender helmet, goggles (frame, foam, strap) and both lens styles replace the built-in dome, band and strap; they ride the head bone
  if(drape.BFHelmet&&drape.BFGoggles){const gg=new THREE.Group(); drape.BFHelmet.parent.add(gg); M.gear=gg;
    for(const k of ['BFHelmet','BFGoggles','BFLensCyl','BFLensSph'])if(drape[k])gg.add(drape[k]);
    drape.BFHelmet.material=MAT.helmetV; drape.BFGoggles.material=MAT.gogV; for(const k of ['BFLensCyl','BFLensSph'])if(drape[k])drape[k].material=MAT.lens;
    const old=[...R.st.hat.helmet,...R.st.gog.cyl,...R.st.gog.sph,...(R.gogParts||[])]; for(const m of old)if(m.parent)m.parent.remove(m);
    R.headParts=R.headParts.filter(m=>!old.includes(m)); R.st.hat.helmet=[drape.BFHelmet]; R.st.gog={cyl:[drape.BFLensCyl||drape.BFLensSph],sph:[drape.BFLensSph||drape.BFLensCyl]};
    drape.BFHelmet.visible=prefs.hat==='helmet'; for(const [id,parts] of Object.entries(R.st.gog))parts.forEach(m=>m.visible=false); R.st.gog[prefs.gog].forEach(m=>m.visible=true);}
  // the built-in body parts are now hidden; skis, bindings, boots and poles stay
  R.pelvis.visible=false; R.torso.visible=false; R.legs.forEach(L=>L.mesh.visible=false); R.arms.forEach(A=>{A.mesh.visible=false;A.glove.visible=false;});
  // per-instance materials (vertex colours carry the zips, cuffs and seams; colours follow the customizer)
  M.mat={jacket:MAT.jacketBody.clone(),jacketD:MAT.jacketBody.clone(),puff:MAT.puffBody.clone(),pants:MAT.pants.clone(),gloves:MAT.gloves.clone(),mask:MAT.fleece.clone()}; M.mat.mask.vertexColors=true;
  // the old cylinder gaiter is replaced by the fitted mask
  for(const c of M.headGroup.children)if(c.material===MAT.fleece)c.visible=false; R.headParts=R.headParts.filter(m=>m.material!==MAT.fleece);
  for(const m of [M.mat.jacket,M.mat.jacketD,M.mat.puff,M.mat.pants])m.vertexColors=true;
  // v91: the draped pants are a single sheet: their inside renders too (dark fabric, not the snow behind) where a view looks past a hem into them
  if(drape.gloves){M.mat.glovesD=MAT.gloves.clone(); M.mat.glovesD.vertexColors=true; M.mat.glovesD.side=THREE.DoubleSide; drape.gloves.material=M.mat.glovesD;} /* v91 Blender gauntlets (seams, leather palm, cinch strap) */
  M.mat.jacketD.normalScale=new THREE.Vector2(CLOTH.weave,CLOTH.weave); /* v91: the weave at 0.35 read as orange-peel skin on the sleeve in the chest cam; a shell is smooth nylon */
  M.mat.pants.side=THREE.DoubleSide; /* not the jacket: the chest cam sits inside it */
  M.cloth=clothState(); clothShader(M.mat.jacket,M.cloth,0); clothShader(M.mat.jacketD,M.cloth,2); clothShader(M.mat.puff,M.cloth,0); clothShader(M.mat.pants,M.cloth,1);
  for(const [k,m] of Object.entries(drape))if(/^(jacket|Jacket)/.test(k))m.material=M.mat.jacketD; else if(/^(pants|Pants)/.test(k))m.material=M.mat.pants;
  // v91: the Blender hood up (pulled over the helmet, goggles on top) replaces the procedural hood dome; the head setter hides it in the chest cam
  if(drape.hoodUp){drape.hoodUp.material=M.mat.jacketD; for(const m of R.st.hat.hood)if(m.parent)m.parent.remove(m); R.headParts=R.headParts.filter(m=>!R.st.hat.hood.includes(m)); R.st.hat.hood=[drape.hoodUp]; R.headParts.push(drape.hoodUp); drape.hoodUp.visible=prefs.hat==='hood';}
  dressMix(R);
}
// the draped garment for a style / fit: BFJacket = tall, BFJacketShell/Anorak/Puffer, BFPants = regular, BFPantsSlim/Baggy (v91 model);
// a model without the variants drapes only the tall jacket and the regular pants (baggy uses them too), the rest grow shells
function drapeVar(D,kind,id){if(kind==='jacket')return id==='tall'?D.jacket:D['Jacket'+id[0].toUpperCase()+id.slice(1)];
  if(id==='regular')return D.pants; const v=D['Pants'+id[0].toUpperCase()+id.slice(1)]; return v||(id==='baggy'&&!D.PantsSlim?D.pants:null);}
function dressMix(R){const M=R.mix; if(!M)return; const k=prefs.jstyle+'|'+prefs.fit; if(M.key===k)return; M.key=k;
  const O=mixOutfit(); for(const m of M.shellMeshes)m.parent.remove(m); M.shellMeshes=[];
  M.root.traverse(o=>{if(o.isMesh&&(o.name==='Tops'||o.name==='Bottoms'))o.visible=false;});
  const add=(geo,mat,name)=>{const m=new THREE.SkinnedMesh(geo,mat);m.name=name;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;M.body.parent.add(m);m.bind(M.body.skeleton,M.body.bindMatrix);M.shellMeshes.push(m);return m;};
  const vJ=drapeVar(M.drape,'jacket',prefs.jstyle), vP=drapeVar(M.drape,'pants',prefs.fit);
  for(const [k,m] of Object.entries(M.drape))if(/^(jacket|Jacket)/.test(k))m.visible=m===vJ; else if(/^(pants|Pants)/.test(k))m.visible=m===vP;
  O.jacket.forEach(g=>add(g,prefs.jstyle==='puffer'?M.mat.puff:M.mat.jacket,'Jacket')); O.pants.forEach(g=>add(g,M.mat.pants,'Pants')); if(!M.drape.gloves){O.gloves.forEach(g=>add(g,M.mat.gloves,'Gloves')); (O.gaunt||[]).forEach(g=>{M.gloveTP=add(g,M.mat.gloves,'GlovesTP');});} if(M.gloveTP){M.gloveFP=M.shellMeshes.find(m=>m.name==='Gloves'); if(M.gloveFP)M.gloveFP.visible=false;} /* gloves with gauntlet cuffs; the chest cam swaps back to the plain gloves (34 head setter): close up the cuffs stretch into blades */ if(prefs.hat!=='hood'||true)O.mask.forEach(g=>add(g,M.mat.mask,'Mask'));
  // the body keeps only what shows; the face is split off so first-person view can hide it
  const g=MIX.src.body.geo.clone(); g.setIndex(new THREE.BufferAttribute(O.rest,1)); M.body.geometry=g;
  const hgeo=MIX.src.body.geo.clone(); hgeo.setIndex(new THREE.BufferAttribute(O.head,1)); M.face=add(hgeo,M.body.material,'Face');
}
