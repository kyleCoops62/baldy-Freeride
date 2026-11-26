// ---------- 3D helicopter map: the whole mountain as a relief you can orbit, zoom and drop into ----------
const MAP3D_DEF={res:1,trees:1,overlay:1,relief:1}; const MAP3D=sysStore('baldy.map3d',MAP3D_DEF);
const H3={on:true,az:0.75,el:0.72,d:9500,tx:0,tz:0,mode:'topo',built:false};
const h3c=document.getElementById('heli3d'), h3l=document.getElementById('helilabels'), h3v=document.getElementById('heliview');
let h3R=null,h3S=null,h3Cam=null,h3Base=null,h3Over=null,h3Tex={},h3Labels=[],h3You=null;
function h3Fit(){ if(WLD.on&&starts.summit&&starts.dollar){H3.tx=(starts.summit[0]+starts.dollar[0])/2; H3.tz=(starts.summit[1]+starts.dollar[1])/2; H3.d=13000;} // Baldy, Ketchum and Dollar in one view; zoom out for the valley
  else {H3.tx=starts.summit?starts.summit[0]*0.35:0;H3.tz=starts.summit?starts.summit[1]*0.35:0;H3.d=Math.max(W,Hd)*1.15;} H3.el=0.72;H3.az=0.75;}
function w2px(x,z,M){return [(x+W/2)/W*M,(z+Hd/2)/Hd*M];}
function buildHeli3D(){
  if(!h3R)h3R=new THREE.WebGLRenderer({canvas:h3c,antialias:true}); h3R.setPixelRatio(Math.min(devicePixelRatio,2)); h3R.outputColorSpace=THREE.SRGBColorSpace;
  h3S=new THREE.Scene(); h3S.background=new THREE.Color(0xc9daec); h3S.fog=new THREE.Fog(0xc9daec,16000,42000);
  h3Cam=new THREE.PerspectiveCamera(38,1,20,80000);
  const n=Math.round(1024*MAP3D.res), g=new THREE.PlaneGeometry(W,Hd,n-1,n-1); g.rotateX(-Math.PI/2);
  const p=g.attributes.position; for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i)));
  g.computeVertexNormals();
  // terrain: topo map or Sentinel-2 winter satellite image draped on the real elevation
  h3Tex.topo=new THREE.CanvasTexture(mapImg); h3Tex.topo.colorSpace=THREE.SRGBColorSpace; h3Tex.topo.anisotropy=h3R.capabilities.getMaxAnisotropy();
  h3Tex.sat=new THREE.TextureLoader().load('sat.jpg'); h3Tex.sat.colorSpace=THREE.SRGBColorSpace; h3Tex.sat.anisotropy=h3Tex.topo.anisotropy;
  // lit relief: a low sun from the south-west makes every ridge, gully and cliff band read in 3D
  h3S.add(new THREE.HemisphereLight(0xffffff,0x8a96a8,1.25)); const h3Sun=new THREE.DirectionalLight(0xfff4e0,1.6*MAP3D.relief); h3Sun.position.set(-0.55,0.62,0.55).multiplyScalar(10000); h3S.add(h3Sun);
  h3Base=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:h3Tex.topo})); h3S.add(h3Base);
  // the rest of the valley: a coarser relief with the valley map draped on it (Baldy's sharper mesh above wins where they overlap),
  // every building as a block, and the river; only in the open world
  if(WLD.on&&mapW){const wx=WLD.x1-WLD.x0, wz=WLD.z1-WLD.z0, gw=new THREE.PlaneGeometry(wx,wz,Math.round(wx/45),Math.round(wz/45)); gw.rotateX(-Math.PI/2); gw.translate((WLD.x0+WLD.x1)/2,0,(WLD.z0+WLD.z1)/2);
    const pw=gw.attributes.position; for(let i=0;i<pw.count;i++)pw.setY(i,H(pw.getX(i),pw.getZ(i))-(inB(pw.getX(i),pw.getZ(i))?8:0)); gw.computeVertexNormals();
    const wt=new THREE.CanvasTexture(mapW.cv); wt.colorSpace=THREE.SRGBColorSpace; wt.anisotropy=h3R.capabilities.getMaxAnisotropy(); h3S.add(new THREE.Mesh(gw,new THREE.MeshLambertMaterial({map:wt})));
    if(TT.bld){const bg=new THREE.BoxGeometry(1,1,1); bg.translate(0,0.5,0); const im=new THREE.InstancedMesh(bg,new THREE.MeshLambertMaterial({color:0x8a6a52}),TT.bld.length), m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0);
      TT.bld.forEach((B,i)=>{const O=bOBB(B.p)||{cx:B.cx,cz:B.cz,ux:1,uz:0,hu:4,hv:4}; q4.setFromAxisAngle(Y,Math.atan2(-O.uz,O.ux)); m4.compose(new THREE.Vector3(O.cx,H(O.cx,O.cz)-1,O.cz),q4,new THREE.Vector3(O.hu*2,B.h+2,O.hv*2)); im.setMatrixAt(i,m4);}); h3S.add(im);}
    for(const p of RV.pieces){const pts=p.P.map(([x,z],i)=>new THREE.Vector3(x,p.h[i]+3,z)); h3S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x3f7fb5})));}}
  // trees: every forest tree as a tiny cone on the real ground
  if(MAP3D.trees>0){const tg=new THREE.ConeGeometry(3.2,11,5); tg.translate(0,5.5,0); const live=trees.filter(t=>t[0]<1e8); const step=Math.max(1,Math.round(1/MAP3D.trees)), cnt=Math.ceil(live.length/step);
    const im=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({color:0x2c4a33}),cnt), m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), v4=new THREE.Vector3();
    for(let i=0,k=0;i<live.length;i+=step,k++){const t=live[i]; const sc=Math.max(0.6,t[3]*1.6); m4.compose(v4.set(t[0],t[1],t[2]),q4,new THREE.Vector3(sc,sc,sc)); im.setMatrixAt(k,m4);} h3S.add(im);}
  // lift towers and stations
  {const tw=towers.filter(t=>t[4]); const tg=new THREE.BoxGeometry(2.4,16,2.4); tg.translate(0,8,0); const im=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({color:0x5b6068}),tw.length), m4=new THREE.Matrix4();
    tw.forEach((t,i)=>{const big=t[4]==='station'; m4.makeScale(big?5:1,big?0.7:1,big?5:1).setPosition(t[0],t[1],t[2]); im.setMatrixAt(i,m4);}); h3S.add(im);}
  // park kickers and your own editor builds
  for(const o of ED.objs){const m=new THREE.Mesh(new THREE.ConeGeometry(o.t==='cliff'?14:8,18,4),new THREE.MeshLambertMaterial({color:o.t==='cliff'?0x6a645e:0xeea93a})); m.position.set(o.x,H(o.x,o.z)+9,o.z); h3S.add(m);}
  if(CAR.obj){const cm=new THREE.Mesh(new THREE.BoxGeometry(14,7,24),new THREE.MeshLambertMaterial({color:0x7a2f2a})); cm.position.set(CAR.x,CAR.y+4,CAR.z); cm.rotation.y=CAR.yaw; h3S.add(cm);}
  // overlay: runs, lifts, cliff zones, classic lines
  const M=Math.round(4096*MAP3D.overlay), cv=document.createElement('canvas'); cv.width=cv.height=M; const c=cv.getContext('2d');
  c.lineCap='round'; c.lineJoin='round';
  for(let j=0;j<M;j+=6)for(let i=0;i<M;i+=6){const x=(i/M)*W-W/2,z=(j/M)*Hd-Hd/2; if(ROCKM(x,z)>0.55){const e=4,sl=Math.hypot(H(x+e,z)-H(x-e,z),H(x,z+e)-H(x,z-e))/(2*e); if(sl>0.6){c.fillStyle='rgba(230,30,25,.42)';c.fillRect(i-0.5,j-0.5,7,7);if(sl>0.7){c.strokeStyle='rgba(150,10,10,.9)';c.lineWidth=1.6;c.beginPath();c.moveTo(i,j+5);c.lineTo(i+5,j);c.stroke();}}}}
  for(const r of LINES.runs){const col=r.k==='glade'?'#1f6a3a':(r.k==='bowl'||r.k==='chute'||r.drop>380)?'#121212':'#1d5fd0';
    c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=9;c.setLineDash([]);for(const sg of r.segs){c.beginPath();sg.forEach((q,i)=>{const [u,v]=w2px(q[0],q[1],M);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();}
    c.strokeStyle=col;c.lineWidth=5;c.setLineDash(r.k==='glade'?[14,10]:[]);for(const sg of r.segs){c.beginPath();sg.forEach((q,i)=>{const [u,v]=w2px(q[0],q[1],M);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();}}
  c.setLineDash([]);
  for(const L of liftW){c.strokeStyle='#fff';c.lineWidth=8;c.beginPath();L.p.forEach((q,i)=>{const [u,v]=w2px(q[0],q[1],M);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();c.strokeStyle='#c8261b';c.lineWidth=4;c.stroke();}
  const ot=new THREE.CanvasTexture(cv); ot.colorSpace=THREE.SRGBColorSpace; ot.anisotropy=h3Tex.topo.anisotropy;
  h3Over=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:ot,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})); h3S.add(h3Over);
  // lift cables in 3D, hanging above the snow
  for(const L of liftW){const pts=[];for(let i=0;i<L.p.length-1;i++){const [ax,az]=L.p[i],[bx,bz]=L.p[i+1],len=Math.hypot(bx-ax,bz-az),k=Math.max(2,Math.ceil(len/40));
      for(let t=0;t<=k;t++){const x=ax+(bx-ax)*t/k,z=az+(bz-az)*t/k;pts.push(new THREE.Vector3(x,H(x,z)+14,z));}}
    h3S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x8c1a12})));}
  // you are here
  h3You=new THREE.Mesh(new THREE.ConeGeometry(28,90,16),new THREE.MeshBasicMaterial({color:0xff7a1a})); h3You.rotation.x=Math.PI; h3S.add(h3You);
  // labels (HTML, decluttered every frame)
  const add=(t,x,z,cls,pri,maxD,dy=12)=>h3Labels.push({t,x,z,y:H(x,z)+dy,cls,pri,maxD,el:null});
  for(const r of LINES.runs){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); const m=sg[Math.floor(sg.length*0.4)];
    add(r.n,m[0],m[1],r.k==='glade'?'lb-glade':(r.k==='bowl'||r.k==='chute'||r.drop>380)?'lb-black':'lb-blue',100+r.drop,r.drop>300?9000:5200);}
  for(const L of liftW){if(!L.n||L.c==='carpet')continue; const m=L.p[Math.floor(L.p.length/2)]; add(L.n,m[0],m[1],'lb-lift',2000,14000,30);}
  for(const Ln of LINES.lines)add('▲ '+Ln.t,Ln.top[0],Ln.top[1],'lb-line',1500+Ln.drop,14000,20);
  if(starts.summit)add('Bald Mountain summit · '+Math.round((H(...starts.summit)+BASE)*3.28084).toLocaleString()+' ft',starts.summit[0],starts.summit[1],'lb-peak',5000,30000,40);
  add('Terrain park',PARK.a[0],PARK.a[1],'lb-line',1200,9000);
  if(WLD.on){for(const T of Object.values(TOWNS)){const [x,z]=lonlat(T.ll[0],T.ll[1]); add(T.n,x,z,'lb-peak',6000,60000,60);}
    const D=LIFTS.find(l=>l.n==='Dollar'); if(D){const q=D.p[D.p.length-1],[x,z]=lonlat(q[1],q[0]); add('Dollar Mountain',x,z,'lb-peak',4500,40000,40);}
    if(starts.dollarPark)add('Dollar big jumps',starts.dollarPark[0],starts.dollarPark[1],'lb-line',1300,9000);
    if(starts.dollarPipe)add('Dollar superpipe',starts.dollarPipe[0],starts.dollarPipe[1],'lb-line',1300,9000);
    const bw=RV.pieces.filter(p=>p.name==='Big Wood River').sort((a,b)=>b.P.length-a.P.length).slice(0,4); for(const p of bw){const q=p.P[p.P.length>>1]; add('Big Wood River',q[0],q[1],'lb-glade',1100,16000,10);}}
  if(CAR.obj)add('Your car',CAR.x,CAR.z,'lb-lift',1800,12000,20);
  for(const o of ED.objs)add((ED_TYPES[o.t]||{n:o.t}).n+' (yours)',o.x,o.z,'lb-line',900,6000,24);
  // every named run gets a label once you zoom in, not just the long ones
  for(const r of LINES.runs){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); const m=sg[Math.floor(sg.length*0.75)]; if(sg.length>8)add(r.n,m[0],m[1],'lb-blue',50,2600);}
  for(const L of h3Labels){const d=document.createElement('div');d.className='h3lb '+L.cls;d.textContent=L.t;h3l.appendChild(d);L.el=d;}
  H3.built=true;
}
const _hv=new THREE.Vector3(),_hv2=new THREE.Vector3();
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
  h3CamPos(); h3You.visible=running; if(running){h3You.position.set(S.pos.x,S.pos.y+50+H3.d*0.004,S.pos.z);h3You.scale.setScalar(Math.max(0.6,H3.d/4000));}
  h3R.render(h3S,h3Cam);
  // labels: nearest/most important first, skip hidden ones and ones that would overlap
  const occ=[]; const ls=h3Labels.filter(L=>H3.d<L.maxD).sort((a,b)=>b.pri-a.pri);
  for(const L of h3Labels)L.show=false;
  for(const L of ls){_hv2.set(L.x,L.y,L.z).project(h3Cam); if(_hv2.z>1||Math.abs(_hv2.x)>1.05||Math.abs(_hv2.y)>1.05)continue;
    const u=(_hv2.x+1)/2*w,v=(1-_hv2.y)/2*h, bw=L.t.length*7+10, box=[u-bw/2,v-11,u+bw/2,v+11];
    if(occ.some(o=>box[0]<o[2]&&box[2]>o[0]&&box[1]<o[3]&&box[3]>o[1]))continue; if(!h3Visible(L))continue;
    occ.push(box); L.show=true; L.el.style.transform=`translate(${u}px,${v}px) translate(-50%,-50%)`;}
  for(const L of h3Labels)L.el.style.display=L.show?'block':'none';
}
function h3Zoom(k,px,py){let P=null;if(px!==undefined)P=h3Pick(px,py); const d0=H3.d; H3.d=THREE.MathUtils.clamp(H3.d*k,260,h3MaxD()); if(P){const f=H3.d/d0;H3.tx=P[0]+(H3.tx-P[0])*f;H3.tz=P[1]+(H3.tz-P[1])*f;} h3Clamp();}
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
    if(h3Pinch&&h3p.size===2){const [a,b]=[...h3p.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]);H3.d=THREE.MathUtils.clamp(h3Pinch.dd*h3Pinch.d/d,260,h3MaxD());H3.az=h3Pinch.az-(ang-h3Pinch.ang);h3Moved=99;return;}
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
  flash('Dropped in',`${Math.round((H(x,z)+BASE)*3.28084).toLocaleString()} ft`,1500);
}

