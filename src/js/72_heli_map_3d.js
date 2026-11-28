// ---------- 3D helicopter map: the whole mountain as a relief you can orbit, zoom and drop into ----------
const MAP3D_DEF={res:1,trees:1,overlay:1,relief:1}; const MAP3D=sysStore('baldy.map3d',MAP3D_DEF);
const H3={on:true,az:0.75,el:0.72,d:9500,tx:0,tz:0,mode:'topo',built:false};
const h3c=document.getElementById('heli3d'), h3l=document.getElementById('helilabels'), h3v=document.getElementById('heliview');
let h3R=null,h3S=null,h3Cam=null,h3Base=null,h3Over=null,h3Tex={},h3Labels=[],h3You=null;
function h3Fit(){ if(WLD.on&&starts.summit&&starts.dollar){H3.tx=(starts.summit[0]+starts.dollar[0])/2; H3.tz=(starts.summit[1]+starts.dollar[1])/2; H3.d=13000;} // Baldy, Ketchum and Dollar in one view; zoom out for the valley
  else {H3.tx=starts.summit?starts.summit[0]*0.35:0;H3.tz=starts.summit?starts.summit[1]*0.35:0;H3.d=Math.max(W,Hd)*1.15;} H3.el=0.72;H3.az=0.75;}
function w2px(x,z,M){return [(x+W/2)/W*M,(z+Hd/2)/Hd*M];}
function buildHeli3D(){
  if(!h3R){h3R=new THREE.WebGLRenderer({canvas:h3c,antialias:true}); mdMaskGuard(h3R);} h3R.setPixelRatio(Math.min(devicePixelRatio,2)); h3R.outputColorSpace=THREE.SRGBColorSpace;
  h3S=new THREE.Scene(); h3S.background=new THREE.Color(0xc9daec); h3S.fog=new THREE.Fog(0xc9daec,16000,42000); mdReset(); h3S.add(MD.grp); // close-up tiles + near 3D cells (73)
  h3Cam=new THREE.PerspectiveCamera(38,1,20,80000);
  const n=Math.round(1024*MAP3D.res), g=new THREE.PlaneGeometry(W,Hd,n-1,n-1); g.rotateX(-Math.PI/2);
  const p=g.attributes.position; for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i)));
  g.computeVertexNormals();
  // terrain: topo map or Sentinel-2 winter satellite image draped on the real elevation
  h3Tex.topo=new THREE.CanvasTexture(mapImg); h3Tex.topo.colorSpace=THREE.SRGBColorSpace; h3Tex.topo.anisotropy=h3R.capabilities.getMaxAnisotropy();
  h3Tex.sat=new THREE.TextureLoader().load('sat.jpg'); h3Tex.sat.colorSpace=THREE.SRGBColorSpace; h3Tex.sat.anisotropy=h3Tex.topo.anisotropy;
  // lit relief: a low sun from the south-west makes every ridge, gully and cliff band read in 3D
  h3S.add(new THREE.HemisphereLight(0xffffff,0x8a96a8,1.25)); const h3Sun=new THREE.DirectionalLight(0xfff4e0,1.6*MAP3D.relief); h3Sun.position.set(-0.55,0.62,0.55).multiplyScalar(10000); h3S.add(h3Sun);
  h3Base=new THREE.Mesh(g,mdMaskMat(new THREE.MeshLambertMaterial({map:h3Tex.topo}))); h3S.add(h3Base);
  // the rest of the valley: a coarser relief with the valley map draped on it (Baldy's sharper mesh above wins where they overlap),
  // every building as a block, and the river; only in the open world
  if(WLD.on&&mapW){const wx=WLD.x1-WLD.x0, wz=WLD.z1-WLD.z0, gw=new THREE.PlaneGeometry(wx,wz,Math.round(wx/45),Math.round(wz/45)); gw.rotateX(-Math.PI/2); gw.translate((WLD.x0+WLD.x1)/2,0,(WLD.z0+WLD.z1)/2);
    const pw=gw.attributes.position; for(let i=0;i<pw.count;i++)pw.setY(i,H(pw.getX(i),pw.getZ(i))-(inB(pw.getX(i),pw.getZ(i))?8:0)); gw.computeVertexNormals();
    const wt=new THREE.CanvasTexture(mapW.cv); wt.colorSpace=THREE.SRGBColorSpace; wt.anisotropy=h3R.capabilities.getMaxAnisotropy(); h3S.add(new THREE.Mesh(gw,mdMaskMat(new THREE.MeshLambertMaterial({map:wt}))));
    for(const p of RV.pieces){const pts=p.P.map(([x,z],i)=>new THREE.Vector3(x,p.h[i]+3,z)); h3S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x3f7fb5})));}}
  // trees + buildings: cells of far cones / boxes that switch to detailed models near the camera; lifts with towers, ropes and chairs (73)
  mdBuildCells(h3S); mdBuildLifts(h3S); mdFeatures(); // tile vectors ready before the first close-up tile (no hitch on the first bake)
  // park kickers and your own editor builds: pins from afar (the close-up tiles show their real shape and an orange footprint)
  MD.objs=[]; for(const o of ED.objs){const m=new THREE.Mesh(new THREE.ConeGeometry(o.t==='cliff'?14:8,18,4),new THREE.MeshLambertMaterial({color:o.t==='cliff'?0x6a645e:0xeea93a})); m.position.set(o.x,H(o.x,o.z)+9,o.z); h3S.add(m); MD.objs.push(m);}
  if(CAR.obj){const cm=new THREE.Mesh(new THREE.BoxGeometry(14,7,24),new THREE.MeshLambertMaterial({color:0x7a2f2a})); cm.position.set(CAR.x,CAR.y+4,CAR.z); cm.rotation.y=CAR.yaw; h3S.add(cm);}
  // overlay: runs, lifts, cliff zones, classic lines
  const M=Math.round(4096*MAP3D.overlay), cv=document.createElement('canvas'); cv.width=cv.height=M; const c=cv.getContext('2d');
  c.lineCap='round'; c.lineJoin='round';
  for(let j=0;j<M;j+=6)for(let i=0;i<M;i+=6){const x=(i/M)*W-W/2,z=(j/M)*Hd-Hd/2; if(ROCKM(x,z)>0.55){const e=4,sl=Math.hypot(H(x+e,z)-H(x-e,z),H(x,z+e)-H(x,z-e))/(2*e); if(sl>0.6){c.fillStyle='rgba(230,30,25,.42)';c.fillRect(i-0.5,j-0.5,7,7);if(sl>0.7){c.strokeStyle='rgba(150,10,10,.9)';c.lineWidth=1.6;c.beginPath();c.moveTo(i,j+5);c.lineTo(i+5,j);c.stroke();}}}}
  // runs in trail-map style: a translucent corridor at the run's real width, then a white casing and the difficulty colour on top
  const runPath=r=>{c.beginPath(); for(const sg of r.segs)sg.forEach((q,i)=>{const [u,v]=w2px(q[0],q[1],M);i?c.lineTo(u,v):c.moveTo(u,v);});};
  c.lineCap='butt'; /* run corridors end flat, as on the close-up tiles */
  for(const r of LINES.runs){const st=mdRunStyle(r); runPath(r); c.setLineDash(st.glade?[10,7]:[]); c.strokeStyle=mdCss(st.fc,MAPD.runFill*(st.bowl?0.7:1)); c.lineWidth=Math.max(3,st.w*M/W); c.stroke();}
  c.lineCap='round';
  c.setLineDash([]); for(const r of LINES.runs){const st=mdRunStyle(r); runPath(r); c.strokeStyle='rgba(255,255,255,.85)'; c.lineWidth=st.lane?4.5:7.5; c.stroke();}
  for(const r of LINES.runs){const st=mdRunStyle(r); runPath(r); c.setLineDash(st.glade||st.free?[14,9]:[]); c.strokeStyle=mdCss(st.c); c.lineWidth=st.lane?2.4:st.d==='expert'?5:4.2; c.stroke();
    if(st.d==='expert'){c.setLineDash([4,6]); c.strokeStyle='rgba(255,255,255,.85)'; c.lineWidth=1.3; c.stroke();}}
  c.setLineDash([]);
  for(const L of liftW){c.strokeStyle='#fff';c.lineWidth=8;c.beginPath();L.p.forEach((q,i)=>{const [u,v]=w2px(q[0],q[1],M);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();c.strokeStyle='#c8261b';c.lineWidth=4;c.stroke();}
  const ot=new THREE.CanvasTexture(cv); ot.colorSpace=THREE.SRGBColorSpace; ot.anisotropy=h3Tex.topo.anisotropy;
  h3Over=new THREE.Mesh(g,mdMaskMat(new THREE.MeshBasicMaterial({map:ot,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}))); h3S.add(h3Over);
  // you are here
  h3You=new THREE.Mesh(new THREE.ConeGeometry(28,90,16),new THREE.MeshBasicMaterial({color:0xff7a1a})); h3You.rotation.x=Math.PI; h3S.add(h3You);
  // labels (HTML, decluttered every frame)
  const add=(t,x,z,cls,pri,maxD,dy=12)=>{const L={t,x,z,y:H(x,z)+dy,cls,pri,maxD,els:[]}; h3Labels.push(L); return L;};
  // runs: name + difficulty sign laid along the run (turned to follow it), repeated down long runs as you zoom in
  for(const r of LINES.runs){const st=mdRunStyle(r), L=add(r.n,r.top[0],r.top[1],st.cls+(st.glade?' lb-glade2':''),100+r.drop,0,6); L.cands=h3Cands(r.segs,6); L.len=L.cands.len;
    L.maxD=L.len>1400?9500:L.len>600?6000:L.len>250?3800:2400; L.maxN=8;}
  for(const L of liftW){if(!L.n||L.c==='carpet')continue; const m=L.p[Math.floor(L.p.length/2)], Lb=add(L.n,m[0],m[1],'lb-lift',2000,14000,30); Lb.cands=h3Cands([L.p],24); Lb.len=Lb.cands.len; Lb.maxN=3;}
  for(const Ln of LINES.lines)add('▲ '+Ln.t,Ln.top[0],Ln.top[1],'lb-line',1500+Ln.drop,14000,20);
  if(starts.summit)add('Bald Mountain summit · '+Math.round((H(...starts.summit)+BASE)*3.28084).toLocaleString()+' ft',starts.summit[0],starts.summit[1],'lb-peak',5000,30000,40);
  add('Terrain park',PARK.a[0],PARK.a[1],'lb-line',1200,9000);
  if(WLD.on){for(const T of Object.values(TOWNS)){const [x,z]=lonlat(T.ll[0],T.ll[1]); add(T.n,x,z,'lb-peak',6000,60000,60);}
    const D=LIFTS.find(l=>l.n==='Dollar'); if(D){const q=D.p[D.p.length-1],[x,z]=lonlat(q[1],q[0]); add('Dollar Mountain',x,z,'lb-peak',4500,40000,40);}
    if(starts.dollarPark)add('Dollar big jumps',starts.dollarPark[0],starts.dollarPark[1],'lb-line',1300,9000);
    if(starts.dollarPipe)add('Dollar superpipe',starts.dollarPipe[0],starts.dollarPipe[1],'lb-line',1300,9000);
    // street names, only once you're close: each named street's pieces become one path, its name laid along it
    const byN=new Map(); for(const r of WLD.osm.roads){if(!r.n||/Forest Development|^\d/.test(r.n))continue; const P=[]; for(let i=0;i<r.p.length;i+=2)P.push([r.p[i]/10,r.p[i+1]/10]); (byN.get(r.n)||byN.set(r.n,{segs:[],main:false}).get(r.n)).segs.push(P); if(MAINROADS.includes(r.k))byN.get(r.n).main=true;}
    for(const [n,o] of byN){const C=h3Cands(o.segs,3); if(C.len<80)continue; const L=add(n,o.segs[0][0][0],o.segs[0][0][1],'lb-street',o.main?60:20,o.main?3200:1500,3); L.cands=C; L.len=C.len; L.maxN=4;}
    const bw=RV.pieces.filter(p=>p.name==='Big Wood River').sort((a,b)=>b.P.length-a.P.length).slice(0,4); for(const p of bw){const q=p.P[p.P.length>>1]; add('Big Wood River',q[0],q[1],'lb-glade',1100,16000,10);}}
  if(CAR.obj)add('Your car',CAR.x,CAR.z,'lb-lift',1800,12000,20);
  for(const o of ED.objs)add((ED_TYPES[o.t]||{n:o.t}).n+' (yours)',o.x,o.z,'lb-line',900,6000,24);
  H3.built=true;
}
const _hv=new THREE.Vector3(),_hv2=new THREE.Vector3(),_hv3=new THREE.Vector3();
// label spots every 60 m along a path, each with the path's direction (points 35 m either side) so the name can follow it on screen
function h3Cands(segs,dy,only){ const C=[]; let s=0;
  for(const sg of segs){ const cum=[0]; for(let i=1;i<sg.length;i++)cum.push(cum[i-1]+Math.hypot(sg[i][0]-sg[i-1][0],sg[i][1]-sg[i-1][1])); const len=cum[cum.length-1]; if(len<1)continue;
    const at=d=>{d=Math.max(0,Math.min(len,d)); let i=1; while(i<sg.length-1&&cum[i]<d)i++; const f=(d-cum[i-1])/((cum[i]-cum[i-1])||1); return [sg[i-1][0]+(sg[i][0]-sg[i-1][0])*f,sg[i-1][1]+(sg[i][1]-sg[i-1][1])*f];};
    const n=only?1:Math.max(1,Math.floor(len/60)); for(let k=0;k<n;k++){const d=only?len*only:(k+0.5)*len/n, [x,z]=at(d), a=at(d-35), b=at(d+35); C.push({x,z,y:H(x,z)+dy,s:s+d,a,b});} s+=len;}
  C.len=s; return C;}
// which spots show at this zoom: the path is cut into fixed slots (260 m × a power of two, so they hold still while you pan),
// and each slot shows the on-screen spot nearest its middle, so a run that crosses the view always gets its name
function h3LabelInst(){ const out=[], S=260*2**Math.max(0,Math.ceil(Math.log2(H3.d*1.15/260)));
  for(const L of h3Labels){ if(H3.d>=L.maxD)continue; if(!L.cands||!L.cands.length){out.push({L,c:L,k:0}); continue;}
    const best=new Map();
    for(const c of L.cands){ _hv2.set(c.x,c.y,c.z).project(h3Cam); if(_hv2.z>1||Math.abs(_hv2.x)>0.92||Math.abs(_hv2.y)>0.9)continue;
      const k=Math.floor(c.s/S), d=Math.abs(c.s-(k+0.5)*S), o=best.get(k); if(!o||d<o.d)best.set(k,{c,d});}
    let n=0; for(const [k,o] of [...best].sort((a,b)=>a[0]-b[0])){ if(n++>=(L.maxN||8))break; out.push({L,c:o.c,k});}}
  return out;}
function h3LabelEl(L,k){ let e=L.els[k]; if(!e){e=document.createElement('div'); e.className='h3lb '+L.cls; e.textContent=L.t; e.style.display='none'; h3l.appendChild(e); L.els[k]=e;} return e;}
// rotated boxes overlap? (separating axis test, both boxes' axes)
function h3Hit(A,B){ for(const o of [A,B]){const ca=Math.cos(o.ang),sa=Math.sin(o.ang); for(const [ax,ay] of [[ca,sa],[-sa,ca]]){
    const pr=q=>{const c=Math.abs(Math.cos(q.ang)*ax+Math.sin(q.ang)*ay), s=Math.abs(-Math.sin(q.ang)*ax+Math.cos(q.ang)*ay); return q.hw*c+q.hh*s;};
    if(Math.abs((A.u-B.u)*ax+(A.v-B.v)*ay)>pr(A)+pr(B))return false;}} return true;}
// place labels: most important first, turned along their run or lift, skipping hidden and overlapping ones
function h3LayoutLabels(w,h){ const occ=[], inst=h3LabelInst().sort((a,b)=>b.L.pri-a.L.pri), shown=[];
  for(const I of inst){const c=I.c; _hv2.set(c.x,c.y,c.z).project(h3Cam); if(_hv2.z>1||Math.abs(_hv2.x)>1.05||Math.abs(_hv2.y)>1.05)continue;
    const u=(_hv2.x+1)/2*w, v=(1-_hv2.y)/2*h; let ang=0;
    if(c.a&&c.b){_hv3.set(c.a[0],H(c.a[0],c.a[1])+6,c.a[1]).project(h3Cam); const ua=(_hv3.x+1)/2*w, va=(1-_hv3.y)/2*h; _hv3.set(c.b[0],H(c.b[0],c.b[1])+6,c.b[1]).project(h3Cam); const ub=(_hv3.x+1)/2*w, vb=(1-_hv3.y)/2*h;
      if(Math.hypot(ub-ua,vb-va)>14){ang=Math.atan2(vb-va,ub-ua); if(ang>Math.PI/2)ang-=Math.PI; if(ang<-Math.PI/2)ang+=Math.PI;}}
    const box={u,v,ang,hw:(I.L.t.length*7+26)/2+3,hh:12};
    if(occ.some(o=>h3Hit(box,o)))continue; if(!h3Visible(c))continue; occ.push(box); shown.push({I,u,v,ang});}
  return shown;}
function h3CamPos(){const ce=Math.cos(H3.el);const ty=H(H3.tx,H3.tz);h3Cam.position.set(H3.tx+H3.d*ce*Math.sin(H3.az),ty+H3.d*Math.sin(H3.el),H3.tz+H3.d*ce*Math.cos(H3.az));h3Cam.lookAt(H3.tx,ty,H3.tz);}
// march a ray from the camera to the terrain
function h3Pick(px,py){const r=h3c.getBoundingClientRect();_hv.set((px-r.left)/r.width*2-1,-(py-r.top)/r.height*2+1,0.5).unproject(h3Cam).sub(h3Cam.position).normalize();
  const o=h3Cam.position; let t=0,step=Math.max(4,H3.d/300),prev=0;
  for(let i=0;i<1600;i++){t+=step;const x=o.x+_hv.x*t,y=o.y+_hv.y*t,z=o.z+_hv.z*t; if(outOfWorld(x,z,0)){if(_hv.y>=0)return null;continue;}
    if(y<H(x,z)){let a=prev,b=t;for(let k=0;k<12;k++){const m=(a+b)/2;const xm=o.x+_hv.x*m,zm=o.z+_hv.z*m;(o.y+_hv.y*m<H(xm,zm))?b=m:a=m;}return [o.x+_hv.x*b,o.z+_hv.z*b];}
    prev=t; step*=1.004;}
  return null;}
function h3Visible(L){const o=h3Cam.position;const dx=L.x-o.x,dy=L.y-o.y,dz=L.z-o.z;const n=14;for(let i=1;i<n;i++){const f=i/n;const x=o.x+dx*f,z=o.z+dz*f;if(o.y+dy*f<H(x,z)-2)return false;}return true;}
function renderHeli3D(){
  if(!H3.built)buildHeli3D();
  const r=h3c.getBoundingClientRect(); const w=Math.max(2,Math.round(r.width)),h=Math.max(2,Math.round(r.height));
  if(h3c.width!==Math.round(w*h3R.getPixelRatio())||h3c.height!==Math.round(h*h3R.getPixelRatio())){h3R.setSize(w,h,false);h3Cam.aspect=w/h;h3Cam.updateProjectionMatrix();}
  h3Base.material.map=h3Tex[H3.mode]; h3Over.material.opacity=H3.mode==='sat'?1:0.9;
  h3S.fog.near=Math.max(16000,H3.d*1.1); h3S.fog.far=Math.max(42000,H3.d*2.6); h3Cam.far=Math.max(80000,H3.d*4); h3Cam.updateProjectionMatrix();
  h3Cam.near=Math.max(2,Math.min(20,H3.d*0.05)); h3Cam.updateProjectionMatrix(); h3CamPos(); h3Cam.updateMatrixWorld(); mdFrame(); h3You.visible=running; if(running){h3You.position.set(S.pos.x,S.pos.y+50+H3.d*0.004,S.pos.z);h3You.scale.setScalar(Math.max(0.6,H3.d/4000));}
  h3R.render(h3S,h3Cam);
  // labels: nearest/most important first, skip hidden ones and ones that would overlap
  const shown=h3LayoutLabels(w,h), on=new Set();
  for(const {I,u,v,ang} of shown){const e=h3LabelEl(I.L,I.k); on.add(e); e.style.transform=`translate(${u.toFixed(1)}px,${v.toFixed(1)}px) translate(-50%,-50%) rotate(${ang.toFixed(3)}rad)`; if(e._sh!==1){e.style.display='block'; e._sh=1;}}
  for(const L of h3Labels)for(const e of L.els)if(e&&!on.has(e)&&e._sh!==0){e.style.display='none'; e._sh=0;}
}
function h3Zoom(k,px,py){let P=null;if(px!==undefined)P=h3Pick(px,py); const d0=H3.d; H3.d=THREE.MathUtils.clamp(H3.d*k,MAPD.minD,h3MaxD()); if(P){const f=H3.d/d0;H3.tx=P[0]+(H3.tx-P[0])*f;H3.tz=P[1]+(H3.tz-P[1])*f;} h3Clamp();}
function h3Clamp(){const b=mapBox(); H3.tx=THREE.MathUtils.clamp(H3.tx,b[0],b[2]);H3.tz=THREE.MathUtils.clamp(H3.tz,b[1],b[3]);}
function h3MaxD(){const b=mapBox(); return Math.max(b[2]-b[0],b[3]-b[1])*1.4;}
const h3p=new Map(); let h3Drag=null,h3Moved=0,h3Pinch=null;
h3c.addEventListener('contextmenu',e=>e.preventDefault());
h3c.addEventListener('wheel',e=>{e.preventDefault();h3Zoom(Math.exp(e.deltaY*0.0012),e.clientX,e.clientY);},{passive:false});
h3c.addEventListener('pointerdown',e=>{h3c.setPointerCapture(e.pointerId);h3p.set(e.pointerId,[e.clientX,e.clientY]);h3Moved=0;
  if(h3p.size===1)h3Drag={x:e.clientX,y:e.clientY,rot:e.button===2||e.shiftKey||e.ctrlKey||e.altKey,tx:H3.tx,tz:H3.tz,az:H3.az,el:H3.el};
  if(h3p.size===2){const [a,b]=[...h3p.values()];h3Pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),ang:Math.atan2(b[1]-a[1],b[0]-a[0]),dd:H3.d,az:H3.az};h3Drag=null;}});
h3c.addEventListener('pointermove',e=>{
  if(h3p.has(e.pointerId)){h3p.set(e.pointerId,[e.clientX,e.clientY]);
    if(h3Pinch&&h3p.size===2){const [a,b]=[...h3p.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]);H3.d=THREE.MathUtils.clamp(h3Pinch.dd*h3Pinch.d/d,MAPD.minD,h3MaxD());H3.az=h3Pinch.az-(ang-h3Pinch.ang);h3Moved=99;return;}
    if(h3Drag){const du=e.clientX-h3Drag.x,dv=e.clientY-h3Drag.y;h3Moved=Math.max(h3Moved,Math.hypot(du,dv));if(h3Moved<5)return;
      if(h3Drag.rot){H3.az=h3Drag.az-du*0.006;H3.el=THREE.MathUtils.clamp(h3Drag.el+dv*0.004,0.2,1.45);}
      else{const k=H3.d*1.25/h3c.getBoundingClientRect().height, ca=Math.cos(H3.az),sa=Math.sin(H3.az), se=Math.max(0.35,Math.sin(H3.el));
        H3.tx=h3Drag.tx-du*k*ca-dv*k*sa/se; H3.tz=h3Drag.tz+du*k*sa-dv*k*ca/se; h3Clamp();}}}
  const P=h3Pick(e.clientX,e.clientY); if(P)heliReadout(P[0],P[1]); else heliPt.textContent='Point at the mountain to see its elevation';});
h3c.addEventListener('pointerup',e=>{h3p.delete(e.pointerId);if(h3p.size<2)h3Pinch=null;
  if(h3p.size===0){const was=h3Moved>5;h3Drag=null;if(was||e.button!==0)return;const P=h3Pick(e.clientX,e.clientY);if(!P)return;
    if(outOfWorld(P[0],P[1],60)){heliPt.textContent='Too close to the edge of the map. Pick a spot further in.';return;} heliDrop(P[0],P[1]);}});
h3c.addEventListener('pointercancel',e=>{h3p.delete(e.pointerId);h3Pinch=null;h3Drag=null;});
function heliReadout(x,z){if(outOfWorld(x,z,1))return;const ft=Math.round((H(x,z)+BASE)*3.28084),cv2=COV(x,z),rk=ROCKM(x,z),pw=POW(x,z);
  let near=null,bd=60;for(const r of LINES.runs)for(const sg of r.segs)for(const q of sg){const d=Math.hypot(q[0]-x,q[1]-z);if(d<bd){bd=d;near=r.n;}}
  heliPt.textContent=`${ft.toLocaleString()} ft · ${rk>0.55?'cliffs / rock':cv2>0.5?'forest':cv2>0.15?'scattered trees':'open snow'}${pw>0.15?' · powder '+Math.round(pw*100)+' cm':''}${near?' · '+near:''}`;}
function setHeliView(on){H3.on=on;h3v.hidden=!on;hm.hidden=on;document.getElementById('h3mode').hidden=!on;document.getElementById('h3rot').hidden=!on;document.getElementById('h3rot2').hidden=!on;document.getElementById('h3dim').textContent=on?'2D':'3D';if(!on)drawHeliMap();}
document.getElementById('h3dim').onclick=()=>setHeliView(!H3.on);
document.getElementById('h3mode').onclick=e=>{H3.mode=H3.mode==='topo'?'sat':'topo';e.target.textContent=H3.mode==='topo'?'Satellite':'Topo';};
document.getElementById('h3rot').onclick=()=>{H3.az+=Math.PI/6;}; document.getElementById('h3rot2').onclick=()=>{H3.az-=Math.PI/6;};

function heliDrop(x,z){
  // nudge off any tree trunk under the drop point
  for(let k=0;k<20&&nearTree(x,z);k++){x+=1.5;}
  heliEl.hidden=true; placeAt(x,z); worldForce(x,z); S.vert=0; camInit=false; running=true; setPaused(false);
  S.pos.y+=1.5; takeoff();
  heli.visible=true; heliT=0; heli.position.set(x,S.pos.y+11,z); heli.rotation.y=S.psi+Math.PI*0.6;
  S.safe.pos.set(x,H(x,z),z); S.safe.psi=S.psi;
  {const px=x,pz=z,ps=S.psi; RESTART.fn=()=>{placeAt(px,pz); S.psi=ps; S.safe.psi=ps; S.vert=0; camInit=false;};} /* R: back to this drop, on the snow */
  flash('Dropped in',`${Math.round((H(x,z)+BASE)*3.28084).toLocaleString()} ft`,1500);
}

