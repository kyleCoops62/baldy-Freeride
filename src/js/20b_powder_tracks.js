// ---------- lasting tracks in powder (v36, audit item 8) ----------
// In deep snow your skis leave a real trench, not a thin painted line: a U-shaped trough as deep as you sank plus the snow you packed (deep when slow or landing,
// shallow once you plane up), the snow you pushed aside heaped in a berm on each side, a wide gouge where your body slid in a crash and a
// crater where you lay, and they stay. Up to 4 km of them (High/Ultra) stay on the hill for the whole session and come back next time you
// play the same map (saved in this browser), so you can look back up from the lift at the lines you drew. Snowfall slowly fills them back
// in. Points are laid from the fixed physics step (the real ridden path, the same at any frame rate) and drawn with the carve groove's lit
// snow strips and parallax dent (20_tracks): sunken points are pulled toward the camera so the floor of the trench shows below the snow.
const PTR_DEF={on:1,depth:1,berm:1,fill:1,keep:1};
const PTR=sysStore('baldy.powtracks',PTR_DEF);
const PT_ST=8, PT_V=32, PT_Q=8; // floats per point, vertices per segment (8 strips x 4), quads per segment
const PT={cap:QK==='ultra'||QK==='high'?8000:QK==='medium'?5000:3000,n:0,head:0,lx:1e9,lz:1e9,brk:true,dirty:false,saveT:0,fillI:0,laid:0,craters:0,t:0,st:0,dlo:-1,dhi:-1,hd:false,cx:1e9,cz:1e9,cbrk:true};
PT.d=new Float32Array(PT.cap*PT_ST); // x, z, heading, half width, depth, starts a new line (1), time laid, snowfall clock at its last fill
const ptGeo=new THREE.BufferGeometry();
{const nv=(PT.cap+1)*PT_V; for(const [k,s] of [['position',3],['normal',3],['color',4],['snrm',3],['sdep',1]])ptGeo.setAttribute(k,new THREE.BufferAttribute(new Float32Array(nv*s),s).setUsage(THREE.DynamicDrawUsage));
 const idx=new Uint32Array((PT.cap+1)*PT_Q*6); for(let q=0,o=0;q<(PT.cap+1)*PT_Q;q++){const b=q*4; idx[o++]=b; idx[o++]=b+1; idx[o++]=b+2; idx[o++]=b+1; idx[o++]=b+3; idx[o++]=b+2;} ptGeo.setIndex(new THREE.BufferAttribute(idx,1));}
// the carve groove's material, with room for a much deeper dent (a powder trench is tens of cm, a carve a few)
const PT_MAXS=0.9;
const ptMat=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:0.85,metalness:0,emissive:0xffffff,emissiveIntensity:0.18,envMapIntensity:0.6,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
ptMat.customProgramCacheKey=()=>'powtrack';
ptMat.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 snrm; attribute float sdep;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      if(sdep>0.0){ vec3 pvd=normalize(cameraPosition-transformed); float pc=max(dot(pvd,snrm),0.1); transformed+=pvd*min((sdep+${TRK_CLEAR.toFixed(4)})/pc,${PT_MAXS.toFixed(3)}); }`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');};
const ptMesh=new THREE.Mesh(ptGeo,ptMat); ptMesh.receiveShadow=true; ptMesh.frustumCulled=false; ptMesh.renderOrder=1; scene.add(ptMesh);
// tints: heaped loose snow is brightest, the walls a little less, the packed floor sees the least sky
const PTC={berm:new THREE.Color(0xffffff),rim:new THREE.Color(0xfbfcff),wall:new THREE.Color(0xdce4ef),floor:new THREE.Color(0xc3cfdf)};
const _ptn=new THREE.Vector3(), _ptc=new THREE.Color();
// a frame on the snow at (x,z) heading psi (as 20_tracks' trackPoint): right axis made level with the snow, the snow normal, the snow's tint
function ptFrameXZ(x,z,psi,w,d){const fx=Math.sin(psi), fz=Math.cos(psi); const n=normalAt(x,z,_ptn,1);
  let rx=-fz, ry=0, rz=fx; const rd=rx*n.x+rz*n.z; rx-=n.x*rd; ry-=n.y*rd; rz-=n.z*rd; const rl=Math.hypot(rx,ry,rz)||1; terrainColor(x,z,n,_ptc);
  return {x,z,rx:rx/rl,ry:ry/rl,rz:rz/rl,nx:n.x,ny:n.y,nz:n.z,cr:_ptc.r,cg:_ptc.g,cb:_ptc.b,w,d};}
function ptFrame(i){const D=PT.d, o=i*PT_ST; return ptFrameXZ(D[o],D[o+1],D[o+2],D[o+3],D[o+4]);}
// cross-section: [offset along the right axis, height above the drawn snow, tint, alpha]. A U trough with a berm of pushed snow each side
function ptProfile(p){const w=p.w, d=p.d, bw=0.06+d*0.7, bh=d*0.3*PTR.berm, a=Math.min(1,d/0.02);
  return [[-(w+bw*1.8),0,PTC.berm,0],[-(w+bw*0.6),bh,PTC.berm,a],[-w,0,PTC.rim,a],[-w*0.6,-d*0.82,PTC.wall,a],[0,-d,PTC.floor,a],[w*0.6,-d*0.82,PTC.wall,a],[w,0,PTC.rim,a],[w+bw*0.6,bh,PTC.berm,a],[w+bw*1.8,0,PTC.berm,0]];}
// write the segment from point a to point b into geometry slot q (same strip and winding rules as 20_tracks' trackSeg)
function ptSeg(q,a,b){const A=ptGeo.attributes, P=A.position.array, N=A.normal.array, C=A.color.array, SN=A.snrm.array, SD=A.sdep.array; let v=q*PT_V;
  const ddx=b.x-a.x, ddz=b.z-a.z, flip=(a.ny*(a.rz*ddx-a.rx*ddz)+a.nx*(a.ry*ddz)-a.nz*(a.ry*ddx))<0;
  const vert=(p,o,h,cr,cn,col,al,lt)=>{const x=p.x+p.rx*o, z=p.z+p.rz*o, y=Hdisp(x,z)+(h<0?0:TRK_LIFT), i3=v*3; P[i3]=x+p.nx*h; P[i3+1]=y+p.ny*h; P[i3+2]=z+p.nz*h;
    let nx=p.nx*cn+p.rx*cr, ny=p.ny*cn+p.ry*cr, nz=p.nz*cn+p.rz*cr; const nl=Math.hypot(nx,ny,nz)||1; N[i3]=nx/nl; N[i3+1]=ny/nl; N[i3+2]=nz/nl;
    SN[i3]=p.nx; SN[i3+1]=p.ny; SN[i3+2]=p.nz; SD[v]=Math.max(0,-h); C[v*4]=col.r*p.cr*lt; C[v*4+1]=col.g*p.cg*lt; C[v*4+2]=col.b*p.cb*lt; C[v*4+3]=al; v++;};
  const pa=ptProfile(a), pb=ptProfile(b), sa=trackShade(a,pa), sb=trackShade(b,pb);
  for(let k=0;k<PT_Q;k++)for(const [p,pr,sh] of [[a,pa,sa],[b,pb,sb]]){const [u,w,lu,lw]=pr[k][0]<=pr[k+1][0]?[pr[k],pr[k+1],sh[k],sh[k+1]]:[pr[k+1],pr[k],sh[k+1],sh[k]];
    const dO=w[0]-u[0], dH=w[1]-u[1], sg=Math.sign(dO)||1, cr=-sg*dH, cn=Math.abs(dO)+1e-6; const [m1,m2,l1,l2]=flip?[w,u,lw,lu]:[u,w,lu,lw];
    vert(p,m1[0],m1[1],cr,cn,m1[2],m1[3],l1); vert(p,m2[0],m2[1],cr,cn,m2[2],m2[3],l2);}
  ptDirty(q);}
function ptHide(q){const C=ptGeo.attributes.color.array; for(let i=q*PT_V*4+3;i<(q+1)*PT_V*4;i+=4)C[i]=0; ptDirty(q);}
// changed slots are gathered into one span a frame (one upload per attribute, not one per segment); the live head slot goes up on its own
function ptDirty(q){if(q===PT.cap){PT.hd=true; return;} if(PT.dlo<0){PT.dlo=PT.dhi=q; return;} if(q<PT.dlo)PT.dlo=q; if(q>PT.dhi)PT.dhi=q;}
function ptFlush(){const A=ptGeo.attributes, up=(q0,n)=>{for(const k of ['position','normal','snrm'])A[k].addUpdateRange(q0*PT_V*3,n*PT_V*3); A.color.addUpdateRange(q0*PT_V*4,n*PT_V*4); A.sdep.addUpdateRange(q0*PT_V,n*PT_V);};
  let any=false; if(PT.dlo>=0){up(PT.dlo,PT.dhi-PT.dlo+1); PT.dlo=PT.dhi=-1; any=true;} if(PT.hd){up(PT.cap,1); PT.hd=false; any=true;}
  if(any)for(const k of ['position','normal','color','snrm','sdep'])A[k].needsUpdate=true;}
// slot i holds the segment that ends at point i (from the point before it), unless point i starts a new line
const ptPrev=i=>(i-1+PT.cap)%PT.cap;
function ptDraw(i){const D=PT.d, o=i*PT_ST; if(D[o+5]>0||D[o+4]<=0.004||D[ptPrev(i)*PT_ST+4]<=0.004){ptHide(i); return;} ptSeg(i,ptFrame(ptPrev(i)),ptFrame(i));}
// add a point; a full ring overwrites the oldest line, which then starts at its next point
function ptAdd(x,z,psi,w,d,start){const i=PT.head, D=PT.d, o=i*PT_ST; D[o]=x; D[o+1]=z; D[o+2]=psi; D[o+3]=w; D[o+4]=d; D[o+5]=start?1:0; D[o+6]=PT.t; D[o+7]=PT.st;
  PT.head=(i+1)%PT.cap; PT.n=Math.min(PT.cap,PT.n+1); if(PT.n===PT.cap){D[PT.head*PT_ST+5]=1; ptHide(PT.head);}
  ptDraw(i); PT.lx=x; PT.lz=z; PT.laid++; PT.dirty=true; if(!(PT.saveT>0))PT.saveT=10;}
// how wide and deep the trench is right now: your sink (how deep the skis ride), wider when you skid or slow down in it
// (the snow under you packs down too: even planing you leave a trench about a sixth as deep as the powder)
function ptSize(){const s=Math.max(0,S.sink||0), pd=Math.max(0,S.powder||0); return [0.2+0.2*Math.min(1,s/0.3)+Math.min(0.12,(S.skid||0)*0.03), Math.min(0.5,(0.02+s*1.1+pd*0.15)*PTR.depth)];}
const ptInPow=()=>S.ground&&!S.crashed&&!S.rail&&(S.powder||0)>0.1; /* even planing fast you leave a shallow line (2 cm and up) */
// called by the fixed physics step (82_loop_init physFrame) after each step: a point every 0.5 m while you ride in powder, and while you
// crash in it, a wide gouge every 0.6 m where your body slides
function ptStep(){if(!(PTR.on>0))return; const p=S.pos;
  if(S.crashed&&typeof CB!=='undefined'&&CB.on){PT.brk=true; const x=CB.p.x, z=CB.p.z, pw=POW(x,z); if(!(pw>0.15)||CB.p.y-H(x,z)>0.8){PT.cbrk=true; return;}
    const dd=Math.hypot(x-PT.cx,z-PT.cz); if(!PT.cbrk&&dd<0.6)return; if(dd>3)PT.cbrk=true; const psi=PT.cbrk?Math.atan2(CB.v.x,CB.v.z):Math.atan2(x-PT.cx,z-PT.cz);
    ptAdd(x,z,psi,0.38,Math.min(0.4,0.08+pw*0.25)*PTR.depth,PT.cbrk); PT.cx=x; PT.cz=z; PT.cbrk=false; return;}
  PT.cbrk=true; if(!ptInPow()){PT.brk=true; return;} const dd=Math.hypot(p.x-PT.lx,p.z-PT.lz); if(!PT.brk&&dd<0.5)return; if(dd>3)PT.brk=true;
  const [w,d]=ptSize(), sp=Math.hypot(S.vel.x,S.vel.z), psi=sp>0.5?Math.atan2(S.vel.x,S.vel.z):S.psi; ptAdd(p.x,p.z,psi,w,d,PT.brk); PT.brk=false;}
// a crater where you came to rest after a crash in powder: a short, wide, deep hole along the way you were lying
function ptCrater(x,z,psi){if(!(PTR.on>0))return; const pw=POW(x,z); if(pw<0.15)return; const fx=Math.sin(psi), fz=Math.cos(psi), d=Math.min(0.5,0.12+pw*0.3)*PTR.depth;
  ptAdd(x-fx*0.8,z-fz*0.8,psi,0.35,d*0.6,true); ptAdd(x,z,psi,0.55,d,false); ptAdd(x+fx*0.8,z+fz*0.8,psi,0.35,d*0.6,false); PT.brk=true; PT.craters++;}
// the live head: from the last laid point to under your boots, so the trench grows right behind you
function ptHead(){const q=PT.cap; if(PT.brk||!(PTR.on>0)||PT.n===0||!ptInPow()){ptHide(q); return;} const li=ptPrev(PT.head), D=PT.d, lo=li*PT_ST;
  if(D[lo+4]<=0.004||Math.hypot(S.pos.x-D[lo],S.pos.z-D[lo+1])>3){ptHide(q); return;} const [w,d]=ptSize(), sp=Math.hypot(S.vel.x,S.vel.z), psi=sp>0.5?Math.atan2(S.vel.x,S.vel.z):S.psi;
  ptSeg(q,ptFrame(li),ptFrameXZ(S.pos.x,S.pos.z,psi,w,d));}
// snowfall fills the trenches back in: while it snows a slice of the ring gets shallower each frame, the whole ring every 20 s (in a storm
// they fill in about 10 min). A few points a frame keeps it well under a millisecond
function ptFill(dt,sn){if(!(PTR.fill>0)||PT.n===0||!(sn>0.05))return; PT.st+=dt*sn; /* snowfall clock: only runs while it snows */ const D=PT.d, k=0.0019*PTR.fill, per=Math.min(PT.n,Math.max(4,Math.ceil(PT.n*dt/20)));
  const s0=(PT.head-PT.n+PT.cap)%PT.cap; for(let j=0;j<per;j++){const i=(s0+PT.fillI%PT.n)%PT.cap; PT.fillI++; /* only the points in use */ const o=i*PT_ST; if(D[o+4]<=0)continue; const el=PT.st-D[o+7]; D[o+7]=PT.st; D[o+4]*=Math.exp(-k*el); if(D[o+4]<0.005)D[o+4]=0;
    ptDraw(i); const nx=(i+1)%PT.cap; if(nx!==PT.head)ptDraw(nx);} PT.dirty=true;}
// saved per map in this browser: the ring as numbers (x, z, heading, width, depth, start), 6 a point, oldest first
const PT_KEY='baldy.powtracks.'+MAPID;
function ptSave(){PT.saveT=0; if(!(PTR.keep>0))return false; try{const n=PT.n, out=new Float32Array(n*6), s0=(PT.head-n+PT.cap)%PT.cap; for(let j=0;j<n;j++){const o=((s0+j)%PT.cap)*PT_ST; out.set(PT.d.subarray(o,o+6),j*6);}
    let b=''; const u=new Uint8Array(out.buffer); for(let i=0;i<u.length;i+=0x8000)b+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); localStorage.setItem(PT_KEY,JSON.stringify({v:1,n,d:btoa(b)})); PT.dirty=false; return true;}catch(e){return false;}}
function ptLoad(){if(!(PTR.keep>0))return 0; try{const r=JSON.parse(localStorage.getItem(PT_KEY)||'null'); if(!r||r.v!==1||!r.n)return 0; const s=atob(r.d), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
    const f=new Float32Array(u.buffer), m=Math.min(r.n,Math.floor(f.length/6)), n=Math.min(m,PT.cap), s0=m-n; ptClear(true);
    for(let j=0;j<n;j++){const o=j*PT_ST, k=(s0+j)*6; PT.d.set(f.subarray(k,k+6),o); if(j===0)PT.d[o+5]=1; PT.d[o+6]=PT.t; PT.d[o+7]=PT.st;} PT.n=n; PT.head=n%PT.cap; return n;}catch(e){return 0;}}
// draw the whole ring again: at once (a setting changed), or a slice a frame (after loading, so the start isn't one long stall)
function ptRebuild(){PT.rb=-1; for(let i=0;i<PT.cap;i++){if(i<PT.n)ptDraw(i); else ptHide(i);} ptHide(PT.cap); ptFlush();}
function ptRebuildStep(per){if(!(PT.rb>=0))return; const e=Math.min(PT.n,PT.rb+per); for(let i=PT.rb;i<e;i++)ptDraw(i); PT.rb=e>=PT.n?-1:e;}
function ptClear(quiet){PT.d.fill(0); PT.n=0; PT.head=0; PT.brk=PT.cbrk=true; PT.lx=PT.lz=PT.cx=PT.cz=1e9; ptGeo.attributes.color.array.fill(0); PT.dlo=0; PT.dhi=PT.cap-1; PT.hd=true; ptFlush();
  if(!quiet){PT.dirty=false; try{localStorage.removeItem(PT_KEY);}catch(e){}}}
// settings and the per-frame work live in 50d_powder_tracks_system.js (system() is defined in 50_systems)
