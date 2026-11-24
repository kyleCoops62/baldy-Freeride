// ---------- rider model (shared materials, so the menu preview and the game always match) ----------
const MAT={
  // nylon shells: soft sheen plus a faint coated gloss; fleece and knits stay matte; lenses are mirrored and reflect the sky
  jacket:new THREE.MeshPhysicalMaterial({roughness:0.58,sheen:0.7,sheenRoughness:0.45,sheenColor:new THREE.Color(0xffffff),clearcoat:0.12,clearcoatRoughness:0.55}),
  pants:new THREE.MeshPhysicalMaterial({roughness:0.7,sheen:0.5,sheenRoughness:0.6,sheenColor:new THREE.Color(0xdddddd)}),
  helmet:new THREE.MeshPhysicalMaterial({roughness:0.35,clearcoat:0.9,clearcoatRoughness:0.12}),
  lens:new THREE.MeshPhysicalMaterial({roughness:0.03,metalness:1,envMapIntensity:1.8,iridescence:0.55,iridescenceIOR:1.6,clearcoat:1}),
  gloves:new THREE.MeshStandardMaterial({roughness:0.72}), skin:new THREE.MeshPhysicalMaterial({roughness:0.62,sheen:0.25,sheenColor:new THREE.Color(0xffd8c8)}),
  fleece:new THREE.MeshPhysicalMaterial({roughness:1,sheen:1,sheenRoughness:0.9,sheenColor:new THREE.Color(0xffffff)}),
  buckle:new THREE.MeshStandardMaterial({color:0xc9ced4,roughness:0.25,metalness:0.95}),
  boot:new THREE.MeshPhysicalMaterial({color:0x22262c,roughness:0.35,clearcoat:0.6,clearcoatRoughness:0.25}), strap:new THREE.MeshStandardMaterial({color:0x15171a,roughness:0.9}),
  pole:new THREE.MeshStandardMaterial({color:0xb9c4d0,roughness:0.3,metalness:0.8}), ski:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.35,metalness:0.1}),
  zip:new THREE.MeshStandardMaterial({color:0x22262c,roughness:0.6}),
  puff:new THREE.MeshPhysicalMaterial({roughness:0.38,sheen:0.6,sheenRoughness:0.35,sheenColor:new THREE.Color(0xffffff),clearcoat:0.35,clearcoatRoughness:0.3}), beanie:new THREE.MeshStandardMaterial({roughness:0.95}),
};
{const TXC={weave:ntex('n_weave',7),knit:ntex('n_knit',5),nylon:ntex('n_nylon',5)}, ns=v=>new THREE.Vector2(v,v);
 MAT.jacket.normalMap=TXC.weave;MAT.jacket.normalScale=ns(0.35); MAT.pants.normalMap=TXC.weave;MAT.pants.normalScale=ns(0.45);
 MAT.puff.normalMap=TXC.nylon;MAT.puff.normalScale=ns(0.4); MAT.beanie.normalMap=TXC.knit;MAT.beanie.normalScale=ns(0.9);
 MAT.gloves.normalMap=TXC.knit;MAT.gloves.normalScale=ns(0.35); MAT.fleece.normalMap=TXC.knit;MAT.fleece.normalScale=ns(0.6);}
// the body of the jacket gets its own material so its hem can flutter in the wind at speed
MAT.jacketBody=MAT.jacket.clone(); MAT.puffBody=MAT.puff.clone(); const FLAP={value:0}, FLAPT={value:0};
for(const m of [MAT.jacketBody,MAT.puffBody])m.onBeforeCompile=sh=>{sh.uniforms.uFlap=FLAP;sh.uniforms.uT=FLAPT;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uFlap; uniform float uT;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      { float hem=clamp((0.1-position.y)/0.3,0.0,1.0); float back=clamp(-position.z*6.0+0.4,0.0,1.0);
        float w=sin(uT*19.0+position.x*23.0+position.y*9.0)*0.6+sin(uT*31.0+position.x*41.0)*0.4;
        transformed+=normal*w*0.014*uFlap*hem*(0.4+back); transformed.z-=0.03*uFlap*hem*back; }`);};
function applyColors(){for(const k of ['jacket','pants','helmet','lens','gloves','skin'])MAT[k].color.setHex(prefs[k]);MAT.puff.color.setHex(prefs.jacket);MAT.beanie.color.setHex(prefs.helmet);
  if(MAT.jacketBody){MAT.jacketBody.color.setHex(prefs.jacket);MAT.puffBody.color.setHex(prefs.jacket);} MAT.fleece.color.setHex(prefs.gloves===0x111418?0x2a2d33:prefs.gloves);}
applyColors();
function roundBox(w,h,d,r){const s=new THREE.Shape(),x=-w/2,y=-d/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const g=new THREE.ExtrudeGeometry(s,{depth:h-2*Math.min(r,h/3),bevelEnabled:true,bevelThickness:Math.min(r,h/3),bevelSize:r*0.5,bevelSegments:3,curveSegments:4});g.rotateX(Math.PI/2);g.center();return g;}
function capsule(r,len,mat,parent,seg=14){const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,6,seg),mat);m.castShadow=true;parent.add(m);return m;}
function mesh(geo,mat,parent){const m=new THREE.Mesh(geo,mat);m.castShadow=true;parent.add(m);return m;}
function skiGeometry(T){
  // top-view outline with real sidecut, extruded, then the tip (and tail on twin tips) bent upward
  const L=T.len, n=40, shape=new THREE.Shape(), pts=[];
  for(let i=0;i<=n;i++){const u=i/n, y=-L/2+u*L; // u=0 tail, u=1 tip
    let w; if(u<0.5){const t=u/0.5;w=T.tail+(T.waist-T.tail)*Math.sin(t*Math.PI/2);} else {const t=(u-0.5)/0.5;w=T.waist+(T.tip-T.waist)*(1-Math.cos(t*Math.PI/2));}
    if(u>0.93)w*=Math.cos((u-0.93)/0.07*Math.PI/2)*0.6+0.4; if(u<0.04&&T.twin>0.5)w*=Math.cos((0.04-u)/0.04*Math.PI/2)*0.6+0.4;
    pts.push([w/2,y]);}
  shape.moveTo(pts[0][0],pts[0][1]); for(const [x,y] of pts)shape.lineTo(x,y); for(let i=pts.length-1;i>=0;i--)shape.lineTo(-pts[i][0],pts[i][1]);
  const g=new THREE.ExtrudeGeometry(shape,{depth:0.018,bevelEnabled:true,bevelThickness:0.004,bevelSize:0.004,bevelSegments:3,curveSegments:6});
  g.rotateX(-Math.PI/2); // shape y (along ski) -> -z ; thickness -> +y
  g.rotateY(Math.PI);    // tip toward +z
  const pos=g.attributes.position, uvA=new Float32Array(pos.count*2), cWhite=new THREE.Color(1,1,1), col=new Float32Array(pos.count*3), cTop=new THREE.Color(T.top), cAcc=new THREE.Color(T.acc), cBase=new THREE.Color(0x15181c), cSide=new THREE.Color(0x2b2f35), cEdge=new THREE.Color(0xaeb6bf), c=new THREE.Color();
  for(let i=0;i<pos.count;i++){const z=pos.getZ(i), u=(z+L/2)/L; let rise=0;
    if(u>0.86)rise+=Math.pow((u-0.86)/0.14,2)*0.075; if(u<0.12)rise+=Math.pow((0.12-u)/0.12,2)*0.06*T.twin;
    pos.setY(i,pos.getY(i)+rise);
    const top=pos.getY(i)-rise>0.012;
    const xw=Math.abs(pos.getX(i)), yy=pos.getY(i)-rise;
    const side=!top&&yy>0.002, base=yy<=0.002;
    const stripe=(u>0.7&&u<0.8)||(u>0.2&&u<0.26)||(Math.abs(xw-0.018)<0.006&&u>0.3&&u<0.68);
    c.copy(top?cWhite:side?cSide:cBase); uvA[i*2]=top?Math.min(0.98,Math.max(0.02,pos.getX(i)/0.075*0.5+0.5)):0.01; uvA[i*2+1]=top?Math.min(0.995,Math.max(0.005,u)):0.002;
    if(base&&xw>0.03)c.copy(cEdge); // steel edges show along the base
    col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(col,3)); g.setAttribute('uv',new THREE.BufferAttribute(uvA,2));
  MAT.ski.map=skiTopsheet(T); MAT.ski.needsUpdate=true;
  g.computeVertexNormals(); g.userData.base=pos.array.slice(); g.userData.len=L; return g;
}
// original topsheet art per ski model: base colour, accent chevrons, a ridge-line motif and the model name along the ski
const _skiTex={};
function skiTopsheet(T){const key=T.name+T.top+T.acc; if(_skiTex[key])return _skiTex[key];
  const W=96,Hh=1536,c=document.createElement('canvas'); c.width=W; c.height=Hh; const x=c.getContext('2d');
  const hx=v=>'#'+new THREE.Color(v).getHexString(), top=hx(T.top), acc=hx(T.acc);
  x.fillStyle='#ffffff'; x.fillRect(0,0,W,Hh); // v=0 corner stays white for the sidewalls and base (their vertex colours show)
  const g=x.createLinearGradient(0,0,0,Hh); g.addColorStop(0,top); g.addColorStop(0.5,top); g.addColorStop(1,acc); x.fillStyle=g; x.fillRect(4,8,W-8,Hh-12);
  x.globalAlpha=0.9; x.fillStyle=acc; for(let i=0;i<6;i++){const y=Hh*0.74+i*26; x.beginPath(); x.moveTo(4,y+18); x.lineTo(W/2,y); x.lineTo(W-4,y+18); x.lineTo(W-4,y+28); x.lineTo(W/2,y+10); x.lineTo(4,y+28); x.fill();}
  x.globalAlpha=0.55; x.strokeStyle='#ffffff'; x.lineWidth=3; x.beginPath(); for(let i=0;i<=24;i++){const y=Hh*0.2+i*18, xx=W/2+Math.sin(i*1.7)*W*0.28*(1-Math.abs(i-12)/14); i?x.lineTo(xx,y):x.moveTo(xx,y);} x.stroke(); // ridge line
  x.globalAlpha=1; x.save(); x.translate(W/2+10,Hh*0.47); x.rotate(-Math.PI/2); x.fillStyle='#ffffff'; x.font='bold 34px Georgia,serif'; x.textAlign='center'; x.fillText((T.name||'Baldy').toUpperCase(),0,0); x.restore();
  x.fillStyle='#111418'; x.fillRect(4,Hh*0.5-30,W-8,4); x.fillRect(4,Hh*0.5+30,W-8,4);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return _skiTex[key]=t;}
// Rider: one continuous, semi-realistic body. Arms and legs are soft tubes re-shaped every frame
// through hip-knee-ankle and shoulder-elbow-wrist (simple 2-bone IK), so there are no visible joints or boxes.
function makeTube(segs,rad){const g=new THREE.BufferGeometry(),n=(segs+1)*(rad+1);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3));
  const idx=[];for(let i=0;i<segs;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=a+rad+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const uv=new Float32Array(n*2);for(let i=0;i<=segs;i++)for(let j=0;j<=rad;j++){const k=(i*(rad+1)+j)*2;uv[k]=j/rad*2;uv[k+1]=i/segs*3;}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.userData={segs,rad};return g;}
const _tc=new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],false,'centripetal');
const _tp=new THREE.Vector3(),_tt=new THREE.Vector3(),_tn=new THREE.Vector3(),_tb=new THREE.Vector3();
function setTube(g,pts,radius,ref){
  _tc.points=pts; const {segs,rad}=g.userData, P=g.attributes.position.array, Nn=g.attributes.normal.array;
  for(let i=0;i<=segs;i++){const t=i/segs; _tc.getPoint(t,_tp); _tc.getTangent(t,_tt);
    _tn.crossVectors(_tt,ref); if(_tn.lengthSq()<1e-6)_tn.set(1,0,0); _tn.normalize(); _tb.crossVectors(_tn,_tt).normalize();
    const r=radius(t);
    for(let j=0;j<=rad;j++){const an=j/rad*Math.PI*2, ca=Math.cos(an), sa=Math.sin(an), k=(i*(rad+1)+j)*3;
      const nx=_tn.x*ca+_tb.x*sa, ny=_tn.y*ca+_tb.y*sa, nz=_tn.z*ca+_tb.z*sa;
      P[k]=_tp.x+nx*r; P[k+1]=_tp.y+ny*r; P[k+2]=_tp.z+nz*r; Nn[k]=nx; Nn[k+1]=ny; Nn[k+2]=nz;}}
  g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true; g.computeBoundingSphere();
}
function ik(root,end,L1,L2,hint,out){ // knee/elbow position
  const d=_ik1.subVectors(end,root), dist=Math.min(d.length(),L1+L2-1e-4); d.normalize();
  const a=(L1*L1-L2*L2+dist*dist)/(2*dist), h=Math.sqrt(Math.max(0,L1*L1-a*a));
  const perp=_ik2.copy(hint).addScaledVector(d,-hint.dot(d)).normalize();
  return out.copy(root).addScaledVector(d,a).addScaledVector(perp,h);
}
const _ik1=new THREE.Vector3(),_ik2=new THREE.Vector3();
function buildRider(){
  const root=new THREE.Group(); const R={root,skis:[],legs:[],arms:[],bind:[],feet:[]};
  for(const sx of [-0.13,0.13]){
    const ski=mesh(skiGeometry(SK),MAT.ski,root); ski.position.set(sx,0.005,0.04); R.skis.push(ski);
    // binding: toe piece, heel piece with its lever, a track plate and the brake arms
    const foot=new THREE.Group(); root.add(foot); R.feet.push(foot); const nb=root.children.length; // boot parts go in their own group so walking can step each foot
    const toe=mesh(roundBox(0.082,0.05,0.1,0.015),MAT.strap,root); toe.position.set(sx,0.045,0.2);
    const toeCap=mesh(roundBox(0.06,0.022,0.05,0.008),MAT.buckle,root); toeCap.position.set(sx,0.075,0.215);
    const heel=mesh(roundBox(0.08,0.07,0.12,0.018),MAT.strap,root); heel.position.set(sx,0.05,-0.17);
    const lever=mesh(roundBox(0.03,0.014,0.13,0.006),MAT.buckle,root); lever.position.set(sx,0.08,-0.22); lever.rotation.x=-0.35;
    const plate=mesh(roundBox(0.07,0.012,0.44,0.004),MAT.buckle,root); plate.position.set(sx,0.026,0.01);
    for(const bs of [-1,1]){const br=mesh(new THREE.CylinderGeometry(0.004,0.004,0.11,5),MAT.buckle,root); br.position.set(sx+bs*0.045,0.03,-0.1); br.rotation.x=Math.PI/2-0.3;}
    R.bind.push(...root.children.slice(nb));
    const boot=new THREE.Mesh(new THREE.CapsuleGeometry(0.064,0.19,8,16),MAT.boot); boot.rotation.x=Math.PI/2; boot.scale.set(1.12,1,0.9); boot.position.set(sx,0.085,0.035); boot.castShadow=true; root.add(boot); const nf=root.children.length-1;
    const cuff=mesh(new THREE.CylinderGeometry(0.07,0.075,0.2,24),MAT.boot,root); cuff.position.set(sx,0.19,0.0); cuff.rotation.x=0.25;
    const sole=mesh(roundBox(0.09,0.028,0.31,0.01),MAT.strap,root); sole.position.set(sx,0.045,0.03);
    // four buckles and a power strap, like a real alpine boot
    for(const [y,z] of [[0.1,0.13],[0.13,0.06],[0.2,0.06],[0.27,0.04]]){const bk=mesh(roundBox(0.012,0.016,0.05,0.004),MAT.buckle,root); bk.position.set(sx+Math.sign(sx)*0.075,y,z-0.03);}
    const pstrap=mesh(new THREE.TorusGeometry(0.074,0.012,6,24),MAT.strap,root); pstrap.position.set(sx,0.29,0.0); pstrap.rotation.x=Math.PI/2+0.25;
    for(const m of root.children.slice(nf))foot.add(m);
    const leg=mesh(makeTube(48,24),MAT.pants,root); leg.frustumCulled=false;
    R.legs.push({mesh:leg,ankle:new THREE.Vector3(sx,0.26,0.03),ank0:new THREE.Vector3(sx,0.26,0.03),pv:new THREE.Vector3(sx,0.1,0.03),foot,hip:new THREE.Vector3(),knee:new THREE.Vector3(),sx});
  }
  const pelvis=mesh(new THREE.SphereGeometry(0.15,24,16),MAT.pants,root); pelvis.scale.set(1.2,0.8,0.95); R.pelvis=pelvis;
  // jacket: a lathed shell, roomy at the hem, sloping shoulders, high collar
  const torso=new THREE.Group(); root.add(torso); R.torso=torso;
  const prof=[[0.001,-0.1],[0.2,-0.1],[0.215,-0.04],[0.205,0.08],[0.198,0.2],[0.205,0.32],[0.198,0.42],[0.165,0.5],[0.11,0.56],[0.085,0.6],[0.08,0.66],[0.001,0.66]].map(([r,y])=>new THREE.Vector2(r,y));
  const jk=mesh(new THREE.LatheGeometry(prof,48),MAT.jacketBody,torso); jk.scale.set(1.08,1,0.78);
  const zip=mesh(new THREE.BoxGeometry(0.012,0.6,0.012),MAT.zip,torso); zip.position.set(0,0.3,0.16);
  // puffer: quilted baffles, a bit bigger all round
  const pprof=[[0.001,-0.08]]; for(let i=0;i<=26;i++){const y=-0.08+i*0.02; const base=y<0.4?0.225:0.225-(y-0.4)*0.9; pprof.push([Math.max(0.09,base+0.014*Math.abs(Math.sin((y+0.08)/0.09*Math.PI))),y]);}
  pprof.push([0.095,0.6],[0.092,0.68],[0.001,0.68]);
  const pjk=mesh(new THREE.LatheGeometry(pprof.map(([r,y])=>new THREE.Vector2(r,y)),48),MAT.puffBody,torso); pjk.scale.set(1.08,1,0.8);
  const pzip=mesh(new THREE.BoxGeometry(0.012,0.64,0.012),MAT.zip,torso); pzip.position.set(0,0.3,0.185);
  // anorak: longer, half zip, kangaroo pocket
  const aprof=[[0.001,-0.2],[0.215,-0.2],[0.222,-0.1],[0.21,0.06],[0.2,0.2],[0.207,0.32],[0.2,0.42],[0.166,0.5],[0.112,0.56],[0.088,0.6],[0.083,0.66],[0.001,0.66]].map(([r,y])=>new THREE.Vector2(r,y));
  const ajk=mesh(new THREE.LatheGeometry(aprof,48),MAT.jacketBody,torso); ajk.scale.set(1.1,1,0.8);
  const azip=mesh(new THREE.BoxGeometry(0.012,0.2,0.012),MAT.zip,torso); azip.position.set(0,0.5,0.15);
  const kanga=mesh(new THREE.BoxGeometry(0.26,0.13,0.03),MAT.jacket,torso); kanga.position.set(0,0.05,0.168);
  // tall tee: long, loose, past the hips
  const tprof=[[0.001,-0.24],[0.222,-0.24],[0.226,-0.14],[0.222,0.0],[0.215,0.2],[0.215,0.32],[0.205,0.42],[0.172,0.5],[0.12,0.555],[0.09,0.57],[0.001,0.57]].map(([r,y])=>new THREE.Vector2(r,y));
  const tjk=mesh(new THREE.LatheGeometry(tprof,48),MAT.jacketBody,torso); tjk.scale.set(1.1,1,0.82);
  const pocket=mesh(new THREE.BoxGeometry(0.11,0.012,0.012),MAT.zip,torso); pocket.position.set(0.11,0.14,0.155); pocket.rotation.z=0.35;
  const pocket2=pocket.clone(); pocket2.position.x=-0.11; pocket2.rotation.z=-0.35; torso.add(pocket2);
  const hood=mesh(new THREE.SphereGeometry(0.12,20,14),MAT.jacket,torso); hood.scale.set(1.35,0.75,0.95); hood.position.set(0,0.57,-0.11);
  const pack=mesh(new THREE.CapsuleGeometry(0.11,0.18,6,16),MAT.strap,torso); pack.scale.set(1.25,1,0.55); pack.position.set(0,0.32,-0.21);
  const packParts=[pack]; for(const sx of [-1,1]){const st=mesh(new THREE.BoxGeometry(0.035,0.42,0.012),MAT.strap,torso); st.position.set(sx*0.1,0.3,0.17); st.rotation.x=-0.12; packParts.push(st);}
  // head: helmet, big curved goggles, neck gaiter pulled over the nose
  const headG=new THREE.Group(); root.add(headG); R.headG=headG;
  const head=mesh(new THREE.SphereGeometry(0.1,24,18),MAT.skin,headG); head.position.y=0.1; head.scale.set(0.92,1.05,1); R.head=head;
  const helm=mesh(new THREE.SphereGeometry(0.128,32,18,0,Math.PI*2,0,Math.PI*0.56),MAT.helmet,headG); helm.position.set(0,0.12,-0.005); helm.scale.set(1,1,1.1);
  const brim=mesh(new THREE.TorusGeometry(0.124,0.008,6,32,Math.PI*2),MAT.helmet,headG); brim.rotation.x=Math.PI/2+0.12; brim.position.set(0,0.115,0); brim.scale.set(1,1.1,1);
  const lens=mesh(new THREE.CylinderGeometry(0.122,0.118,0.07,28,1,true,-Math.PI*0.4,Math.PI*0.8),MAT.lens,headG); lens.position.set(0,0.105,0.018); lens.scale.set(1,1,1.08);
  const gframe=mesh(new THREE.CylinderGeometry(0.119,0.116,0.082,28,1,true,-Math.PI*0.44,Math.PI*0.88),MAT.strap,headG); gframe.position.set(0,0.105,0.012); gframe.scale.set(1,1,1.06);
  const strap=mesh(new THREE.CylinderGeometry(0.13,0.13,0.035,28,1,true,Math.PI*0.56,Math.PI*0.88),MAT.strap,headG); strap.position.set(0,0.11,-0.005); strap.scale.set(1,1,1.1);
  const gaiter=mesh(new THREE.CylinderGeometry(0.088,0.095,0.12,24,1,false),MAT.fleece,headG); gaiter.position.set(0,0.03,0.008); gaiter.scale.set(1,1,1.05);
  const bean=mesh(new THREE.SphereGeometry(0.112,28,16,0,Math.PI*2,0,Math.PI*0.55),MAT.beanie,headG); bean.position.set(0,0.13,-0.005); bean.scale.set(1,1.12,1.08);
  const beanCuff=mesh(new THREE.TorusGeometry(0.108,0.016,8,28),MAT.beanie,headG); beanCuff.rotation.x=Math.PI/2+0.1; beanCuff.position.set(0,0.13,-0.003); beanCuff.scale.set(1,1.1,1);
  const pom=mesh(new THREE.SphereGeometry(0.035,12,10),MAT.beanie,headG); pom.position.set(0,0.265,-0.01);
  const hoodUp=mesh(new THREE.SphereGeometry(0.142,28,18,Math.PI/2+0.62,Math.PI*2-1.24,0,Math.PI*0.66),MAT.jacket,headG); hoodUp.position.set(0,0.11,-0.02); hoodUp.scale.set(1.05,1.12,1.12);
  const sph=mesh(new THREE.SphereGeometry(0.128,28,10,Math.PI/2-1.25,2.5,Math.PI*0.4,Math.PI*0.17),MAT.lens,headG); sph.position.set(0,0.112,0.022); sph.scale.set(1,1,1.08);
  R.headParts=[head,helm,brim,lens,gframe,strap,gaiter];
  R.st={jstyle:{shell:[jk,zip,pocket,pocket2,hood],puffer:[pjk,pzip,hood],anorak:[ajk,azip,kanga,hood],tall:[tjk,hood]},
        hat:{helmet:[helm,brim],beanie:[bean,beanCuff,pom],hood:[hoodUp]},gog:{cyl:[lens],sph:[sph]},pack:{on:packParts,off:[]}, hoodDown:hood};
  for(const sx of [-1,1]){
    const arm=mesh(makeTube(44,20),MAT.jacket,root); arm.frustumCulled=false;
    const glove=new THREE.Group(); root.add(glove);
    const mitt=mesh(new THREE.SphereGeometry(0.052,16,12),MAT.gloves,glove); mitt.scale.set(0.85,1.25,0.95); mitt.position.y=0.045;
    const thumb=mesh(new THREE.CapsuleGeometry(0.017,0.035,4,8),MAT.gloves,glove); thumb.position.set(-0.035*sx,0.03,0.03); thumb.rotation.z=0.6*sx;
    const cuffG=mesh(new THREE.CylinderGeometry(0.055,0.06,0.05,14),MAT.gloves,glove); cuffG.position.y=-0.01;
    const pole=new THREE.Group(); root.add(pole);
    const shaft=mesh(new THREE.CylinderGeometry(0.009,0.007,1.12,8),MAT.pole,pole); shaft.position.y=-0.56;
    const grip=mesh(new THREE.CylinderGeometry(0.019,0.016,0.14,12),MAT.strap,pole); grip.position.y=-0.02;
    const basket=mesh(new THREE.TorusGeometry(0.035,0.006,6,16),MAT.strap,pole); basket.rotation.x=Math.PI/2; basket.position.y=-1.02;
    R.arms.push({mesh:arm,glove,pole,sx,sh:new THREE.Vector3(),el:new THREE.Vector3(),wr:new THREE.Vector3()});
  }
  applyStyle(R);
  return R;
}
function applyStyle(R){if(!R||!R.st)return;
  for(const k of ['jstyle','hat','gog','pack'])for(const [id,parts] of Object.entries(R.st[k]))if(id!==prefs[k])parts.forEach(m=>m.visible=false);
  for(const k of ['jstyle','hat','gog','pack'])R.st[k][prefs[k]].forEach(m=>m.visible=true);
  if(prefs.hat==='hood')R.st.hoodDown.visible=false;
  const puffy=prefs.jstyle==='puffer';
  R.arms.forEach(A=>A.mesh.material=puffy?MAT.puff:MAT.jacket);
  if(R.mix){dressMix(R); for(const parts of Object.values(R.st.jstyle))parts.forEach(m=>{if(m!==R.st.hoodDown)m.visible=false;}); R.torso.visible=false;}
  R.armK={shell:1,puffer:1.22,anorak:1.08,tall:1.12}[prefs.jstyle]; R.legK={slim:0.84,regular:1,baggy:1.28}[prefs.fit]; R.flare=prefs.fit==='baggy'?0.035:0;
}
const _q=new THREE.Quaternion(),_e=new THREE.Euler(),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_hint=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0),_xax=new THREE.Vector3(1,0,0);
const GRABT={Safety:[1,0.13,0.2,0.0],Mute:[-1,-0.13,0.18,0.35],Tail:[1,0.15,0.16,-0.5],Japan:[-1,0.13,0.3,0.25],Blunt:[1,0.13,0.14,-0.75]};
const _gt=new THREE.Vector3();
function poseRider(R,c,fore,lean,t=0,grab=null,B=null){
  const gA=grab&&GRABT[grab.type]?grab.amt:0; if(gA>0)c=Math.max(c,1+0.3*gA);
  const armK=R.armK||1, legK=R.legK||1, flare=R.flare||0;
  // hips drop and move back as you crouch, forward when you drive your shins
  const ang=B?B.ang:0, tw=B?B.tw:0, sw=B?B.sw:0;
  // angulation: hips move into the hill and the upper body stays more upright than the legs
  const P=_v1.set(lean*(0.05+0.07*ang),0.98-0.42*c,-0.07-0.14*c+fore*0.08);
  const pitch=0.22+c*0.62+fore*0.28+sw*0.5, roll=-lean*0.2+lean*0.32*ang+sw*0.4;
  _q.setFromEuler(_e.set(0.22+c*0.5+fore*0.2,0,-lean*0.2));
  R.pelvis.position.copy(P); R.pelvis.quaternion.copy(_q);
  const _qp=_q.clone();
  _q.setFromEuler(_e.set(pitch,tw,roll,'YXZ'));
  R.torso.position.copy(P); R.torso.quaternion.copy(_q);
  // legs
  for(const L of R.legs){
    L.hip.set(L.sx*0.78,0,0).applyQuaternion(_qp).add(P);
    _hint.set(L.sx*-0.15,0.1,1);
    ik(L.hip,L.ankle,0.45,0.46,_hint,L.knee);
    const bend=c; setTube(L.mesh.geometry,[L.hip,L.knee,L.ankle],u=>(0.092-0.018*u+0.012*Math.exp(-(((u-0.5)/0.08)**2))+0.006*bend*Math.exp(-(((u-0.5)/0.12)**2))*Math.sin(u*70))*legK+(u>0.78?(0.02+flare)*(u-0.78)/0.22:0)+0.004*Math.sin(u*31+L.sx*9)*legK,_xax);
  }
  // head looks down the hill even when the body bends over
  R.headG.position.set(0,0.62,0.0).applyQuaternion(_q).add(P);
  R.headG.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set(-pitch*0.85+0.08,-tw*0.75,-roll*0.6)));
  // arms: hands forward and wide, elbows soft, poles trailing behind
  for(const A of R.arms){const sx=A.sx;
    A.sh.set(sx*0.2,0.5,-0.01).applyQuaternion(_q).add(P);
    A.wr.set(sx*(0.3+0.04*c),0.17+Math.sin(t*2+sx)*0.01,0.3+0.06*c);
    if(R.walk&&R.walk.amp>0.005){const w=R.walk, ph=w.ph+(sx<0?Math.PI:0); A.wr.z+=-Math.cos(ph)*w.amp*0.9*BOOTF.arms-0.1; A.wr.y-=0.05+0.04*Math.abs(Math.sin(ph))*BOOTF.arms; A.wr.x-=sx*0.06;} // arms swing opposite the legs
    if(B){const ar=B.ar; A.wr.x+=sx*0.22*ar; A.wr.y+=0.2*ar+sx*lean*0.06; A.wr.z-=0.12*ar;
      if(B.wob>0){A.wr.y+=Math.sin(B.wob*17+sx*2)*0.12; A.wr.z+=Math.cos(B.wob*13+sx)*0.1;}
      if(B.pole>=0){const p=B.pole; // reach forward and up, plant, drive down and back past the hips, swing through
        const reach=p<0.28?p/0.28:p<0.62?1-(p-0.28)/0.34*1.6:-0.6+(p-0.62)/0.38*0.6;
        A.wr.z=0.3+0.32*reach; A.wr.y=0.17+0.22*Math.max(0,reach)-0.1*Math.max(0,-reach); A.wr.x=sx*(0.26+0.04*Math.max(0,-reach));}
      else if(B.tp>=0&&Math.sign(sx)===Math.sign(B.tpS)){const p=B.tp, sw=p<0.3?p/0.3:1-(p-0.3)/0.7, pl=(FEEL.plant||1); // flick the wrist forward, plant, let the pole drag back
        A.wr.z+=0.2*sw*pl; A.wr.y+=0.06*sw*pl; A.wr.x+=sx*0.04*sw*pl;}}
    A.wr.applyQuaternion(_q).add(P);
    if(gA>0){const g=GRABT[grab.type];
      if(Math.sign(sx)===g[0])A.wr.lerp(_gt.set(g[1],g[2],g[3]),Math.min(1,gA*1.4));
      else A.wr.lerp(_gt.set(sx*0.62,0.95,0.05),gA*0.8);}
    _hint.set(sx*0.7,-0.3,-1).applyQuaternion(_q);
    ik(A.sh,A.wr,0.29,0.27,_hint,A.el);
    setTube(A.mesh.geometry,[A.sh,A.el,A.wr],u=>(0.074-0.016*u+0.006*Math.exp(-(((u-0.5)/0.1)**2))+0.005*Math.exp(-(((u-0.52)/0.12)**2))*Math.sin(u*62))*armK+(u>0.86?0.012*(u-0.86)/0.14:0),_xax);
    const dir=_v2.subVectors(A.wr,A.el).normalize();
    A.glove.position.copy(A.wr); A.glove.quaternion.setFromUnitVectors(_up,dir);
    const hand=_ik1.copy(A.wr).addScaledVector(dir,0.05);
    const tip=_ik2.set(sx*0.48,0.0,-0.5-0.15*c);
    if(R.walk&&R.walk.amp>0.005){const ph=R.walk.ph+(sx<0?Math.PI:0); tip.set(sx*0.36,-0.92+0.3*c,0.15-Math.cos(ph)*R.walk.amp*1.4*BOOTF.arms);} // poles swing and plant with each stride
    else if(B&&B.pole>=0){const p=B.pole; if(p>0.2&&p<0.66)tip.set(sx*0.36,-0.97+0.42*c,0.55-1.3*(p-0.2));else if(p<=0.2)tip.set(sx*0.4,-0.4,0.75);}
    else if(B&&B.tp>=0&&Math.sign(sx)===Math.sign(B.tpS)){const p=B.tp, pl=Math.min(1,FEEL.plant||1);
      const T=p<0.25?_gt.set(sx*0.55,-0.5+0.4*c,0.8):p<0.7?_gt.set(sx*0.6,-0.97+0.42*c,0.85-1.6*(p-0.25)):_gt.set(sx*0.48,0,-0.5-0.15*c); tip.lerp(T,pl*(p<0.85?1:(1-p)/0.15));}
    if(B&&B.ar>0.3&&B.pole<0)tip.lerp(_gt.set(sx*0.7,-0.2,-0.6),Math.min(1,(B.ar-0.3)*1.2));
    A.tip=(A.tip||new THREE.Vector3()).copy(tip);
    const pd=tip.sub(hand).normalize();
    A.pole.position.copy(hand); A.pole.quaternion.setFromUnitVectors(_up,pd.negate());
  }
}
