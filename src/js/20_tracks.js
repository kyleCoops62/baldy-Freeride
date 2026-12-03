// ski tracks: two thin grooves laid behind the skis
// Kyle 11-26 "the carve groove is drawn on the snow, not dented into it": a carving ski now leaves a real V-notch trench. Each ski's cut is a
// cross-section of 5 lit strips: a ridge of displaced snow outside the cut, the floor the ski base pressed (slope = edge angle), the bottom at
// the buried edge (depth = (FEEL.carveDepth + FEEL.bite) cm x FEEL.carveGroove x carve engagement: where the ski's low edge sits, 40_body_pose), the steep
// inside wall back up to the surface, and a fade strip. The strips carry their real normals and snow material, so the sun shades the walls like
// the slope around them (no painted colours). Points below the drawn snow are moved toward the camera along their view ray in the vertex shader
// until they sit just above the snow: they project exactly where a sunken point would and still pass the depth test against the terrain
// (parallax dent). Skids keep the old soft trail; deep powder gets the lasting trench of 20b_powder_tracks instead. Live head segment under the ski; ring buffer writes only new segments.
const TN=900, TQ=12, TV=TQ*4; // slots, quads per slot (per ski: soft trail + 5 cut strips), vertices per slot
const track={last:null,slot:0};
const trackGeo=new THREE.BufferGeometry();
{const nv=(TN+1)*TV; trackGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(nv*3),3)); trackGeo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(nv*3),3));
 trackGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(nv*4),4)); trackGeo.setAttribute('snrm',new THREE.BufferAttribute(new Float32Array(nv*3),3)); trackGeo.setAttribute('sdep',new THREE.BufferAttribute(new Float32Array(nv),1));}
{const idx=[];for(let q=0;q<(TN+1)*TQ;q++){const b=q*4;idx.push(b,b+1,b+2,b+1,b+3,b+2);}trackGeo.setIndex(idx);}
const trackMat=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:0.7,metalness:0,emissive:0xffffff,emissiveIntensity:0.2,envMapIntensity:0.6,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
// trkShift below is the JS twin of the GLSL shift (tests/carvegroove.mjs checks it); keep the two in step
const TRK_LIFT=0.012, TRK_CLEAR=0.004, TRK_MAXS=0.15;
trackMat.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 snrm; attribute float sdep;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      if(sdep>0.0){ vec3 vd=normalize(cameraPosition-transformed); float c=max(dot(vd,snrm),0.12); transformed+=vd*min((sdep+${TRK_CLEAR.toFixed(4)})/c,${TRK_MAXS.toFixed(3)}); }`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');};
// sdep = how far a vertex sits below the drawn snow (m); the shader slides it toward the camera along its view ray until it is TRK_CLEAR above
function trkShift(P,cam,n,dep){if(dep<=0)return P; const vx=cam.x-P.x, vy=cam.y-P.y, vz=cam.z-P.z, l=Math.hypot(vx,vy,vz)||1, c=Math.max((vx*n.x+vy*n.y+vz*n.z)/l,0.12), s=Math.min((dep+TRK_CLEAR)/c,TRK_MAXS);
  return {x:P.x+vx/l*s,y:P.y+vy/l*s,z:P.z+vz/l*s};}
const trackMesh=new THREE.Mesh(trackGeo,trackMat); trackMesh.receiveShadow=true;
trackMesh.frustumCulled=false; scene.add(trackMesh);
// strip tints: lip = loose bright snow, floor = ski-polished, bottom = ambient occlusion in the corner (it sees about half the sky), soft = old skid trail
const TCOL={trail:new THREE.Color(0x93a9c4),lip:new THREE.Color(0xffffff),floor:new THREE.Color(0xf2f5fb),bot:new THREE.Color(0xa7b6cb),wall:new THREE.Color(0xdde4ef)};
function trackBreak(){track.last=null;}
const _tkn=new THREE.Vector3(), _tkc=new THREE.Color();
// one track point: boot position, sideways axis (made level with the snow), snow normal, soft-trail width, and the carve cut (e = how much it
// shows 0..1, es = side of the buried edge, half = ski centre offset on the snow, hw = projected half base width, th = edge angle, d = depth m)
function trackPoint(x,z){const fx=Math.sin(S.psi), fz=Math.cos(S.psi), tilt=Math.min(1.1,Math.max(-1.1,S.visLean||0))*MAXEDGE*bodyTiltNow(), ed=S.carveEdge||Math.abs(tilt);
  const n=normalAt(x,z,_tkn,1); let rx=-fz, ry=0, rz=fx; const rd=rx*n.x+rz*n.z; rx-=n.x*rd; ry-=n.y*rd; rz-=n.z*rd; const rl=Math.hypot(rx,ry,rz)||1;
  terrainColor(x,z,n,_tkc); const G=Math.max(0,FEEL.carveGroove), e=Math.min(1,(S.carveEng||0)*(S.carving?1:0.35))*Math.min(1,G*4);
  return {x,z,rx:rx/rl,ry:ry/rl,rz:rz/rl,nx:n.x,ny:n.y,nz:n.z,cr:_tkc.r,cg:_tkc.g,cb:_tkc.b,w:S.sink>0.08?0.06+S.sink*0.12:S.carving?0.018:0.03+Math.min(0.14,S.skid*0.035),
    e, es:Math.sign(S.visLean||0)||1, half:Math.min(0.2,0.13/Math.max(0.6,Math.cos(tilt))), hw:SK.waist*0.5*Math.cos(ed), th:Math.min(1.25,Math.max(0.2,ed)),
    pt:typeof PTR!=="undefined"&&PTR.on>0&&ptInPow()?1:0, /* deep snow: the lasting trench (20b) takes the place of the soft trail */
    d:0.01*(FEEL.carveDepth+Math.max(0,FEEL.bite||0))*Math.min(2,G)*Math.min(1,(S.carveEng||0)*(S.carving?1:0.35))};}
// cross-section of one ski's cut at point p, as [offset along p's right axis (m), height above the drawn snow along its normal (m), tint, alpha]
// sun shadows inside the notch: a profile point is in shadow when the line toward the sun (in the cut's cross-section plane) hits the profile
// again (the far rim and its ridge shade the floor or the wall when the sun is low or comes from the side). Baked at write time (the sun moves
// slowly). Returns a light factor per profile point: 1 lit, 1-TSHADE shaded. Night (sun below the snow): no change.
const TSHADE=0.42;
function trackShade(p,pr){const sr=SUNDIR.x*p.rx+SUNDIR.y*p.ry+SUNDIR.z*p.rz, sn=SUNDIR.x*p.nx+SUNDIR.y*p.ny+SUNDIR.z*p.nz; if(sn<=0.02)return pr.map(()=>1);
  const l=Math.hypot(sr,sn), dx=sr/l, dy=sn/l;
  return pr.map((q,i)=>{for(let j=0;j<pr.length-1;j++){if(j===i||j+1===i)continue; const ax=pr[j][0]-q[0], ay=pr[j][1]-q[1], bx=pr[j+1][0]-pr[j][0], by=pr[j+1][1]-pr[j][1], den=dx*by-dy*bx; if(Math.abs(den)<1e-12)continue;
    const t=(ax*by-ay*bx)/den, u=(ax*dy-ay*dx)/den; if(t>1e-5&&u>=0&&u<=1)return 1-TSHADE;} return 1;});}
function trackProfile(p,sd){const E=sd*p.half+p.es*p.hw, es=p.es, d=p.d, t=Math.tan(p.th);
  const wf=Math.min(d/Math.max(t,0.05),SK.waist*Math.cos(p.th)), ww=Math.min(d*t,0.06), lw=0.012+0.5*d, lh=d*0.35*(FEEL.grooveLip??1);
  return [[E-es*(wf+lw*2.2),0,TCOL.lip,0],[E-es*(wf+lw*0.8),lh,TCOL.lip,1],[E-es*wf,0,TCOL.floor,1],[E,-d,TCOL.bot,1],[E+es*ww,0,TCOL.wall,1],[E+es*(ww+0.02),0,TCOL.wall,0]];}
// write segment a->b into slot q
function trackSeg(q,a,b){
  // winding: each quad is (a lo, a hi, b lo, b hi); it faces up only when a->b runs forward along the right axis' left-hand side. Riding switch,
  // sliding sideways or a 180 reverses that, so swap lo/hi there (front faces only: the trench's hidden walls must be culled)
  const ddx=b.x-a.x, ddz=b.z-a.z, flip=(a.ny*(a.rz*ddx-a.rx*ddz)+a.nx*(a.ry*ddz)-a.nz*(a.ry*ddx))<0;
  const A=trackGeo.attributes, P=A.position.array, N=A.normal.array, C=A.color.array, SN=A.snrm.array, SD=A.sdep.array; let v=q*TV;
  // one vertex: offset o along the point's right axis, height h along its snow normal, normal (nx,ny,nz) in the (right, normal) plane
  const vert=(p,o,h,cr,cn,col,al,lt=1)=>{const x=p.x+p.rx*o, z=p.z+p.rz*o, y=Hdisp(x,z)+(h<0?0:TRK_LIFT), i3=v*3; // the cut is measured from the drawn snow itself; flat and raised parts sit TRK_LIFT above it
    P[i3]=x+p.nx*h; P[i3+1]=y+p.ny*h; P[i3+2]=z+p.nz*h;
    let nx=p.nx*cn+p.rx*cr, ny=p.ny*cn+p.ry*cr, nz=p.nz*cn+p.rz*cr; const nl=Math.hypot(nx,ny,nz)||1; N[i3]=nx/nl; N[i3+1]=ny/nl; N[i3+2]=nz/nl;
    SN[i3]=p.nx; SN[i3+1]=p.ny; SN[i3+2]=p.nz; SD[v]=Math.max(0,-h); C[v*4]=col.r*p.cr*lt; C[v*4+1]=col.g*p.cg*lt; C[v*4+2]=col.b*p.cb*lt; C[v*4+3]=al; v++;};
  const flat=(lo,hi,col,al)=>{for(const p of [a,b]){const l=lo(p), h=hi(p); vert(p,flip?h:l,0,0,1,col,al(p)); vert(p,flip?l:h,0,0,1,col,al(p));}};
  for(const sd of [-1,1]){
    flat(p=>sd*p.half-p.w,p=>sd*p.half+p.w,TCOL.trail,p=>0.32*(1-p.e)*(1-p.pt)); // old soft trail, fades out as the edge locks into a carve
    const pa=trackProfile(a,sd), pb=trackProfile(b,sd), sa=trackShade(a,pa), sb=trackShade(b,pb); pa.forEach((q,i)=>q[4]=sa[i]); pb.forEach((q,i)=>q[4]=sb[i]);
    for(let k=0;k<5;k++){ // strip k from profile point k to k+1, lit by its own slope
      for(const [p,pr] of [[a,pa],[b,pb]]){const [u,w]=pr[k][0]<=pr[k+1][0]?[pr[k],pr[k+1]]:[pr[k+1],pr[k]], dO=w[0]-u[0], dH=w[1]-u[1], sg=Math.sign(dO)||1, cr=-sg*dH, cn=Math.abs(dO)+1e-6;
        const [m1,m2]=flip?[w,u]:[u,w]; vert(p,m1[0],m1[1],cr,cn,m1[2],m1[3]*p.e,m1[4]); vert(p,m2[0],m2[1],cr,cn,m2[2],m2[3]*p.e,m2[4]);}}}
  for(const k of ['position','normal','snrm'])A[k].addUpdateRange(q*TV*3,TV*3); A.color.addUpdateRange(q*TV*4,TV*4); A.sdep.addUpdateRange(q*TV,TV);
  for(const k of ['position','normal','color','snrm','sdep'])A[k].needsUpdate=true;}
function trackClear(q){const cs=trackGeo.attributes.color, C=cs.array; for(let i=q*TV*4+3;i<(q+1)*TV*4;i+=4)C[i]=0; cs.addUpdateRange(q*TV*4,TV*4); cs.needsUpdate=true;}
function updateTracks(){
  if(!S.ground||S.crashed){if(track.last){trackBreak(); trackClear(TN);}return;}
  const p=S.pos, cur=trackPoint(p.x,p.z);
  if(!track.last||Math.hypot(p.x-track.last.x,p.z-track.last.z)>=0.45){if(track.last){trackSeg(track.slot,track.last,cur); track.slot=(track.slot+1)%TN;} track.last=cur;}
  // live head: last stored point -> under the ski toward its tip while carving (the ski hides most of it; the cut shows where the edge enters)
  const ext=0.85*Math.min(1,cur.e); trackSeg(TN,track.last,trackPoint(p.x+Math.sin(S.psi)*ext,p.z+Math.cos(S.psi)*ext)); // to the shovel: the skis' buried strip shows through this open trench (skiDent, 40_body_pose)
}
