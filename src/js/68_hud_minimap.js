// HUD + minimap
const spdEl=document.getElementById('spd'),spd2El=document.getElementById('spd2'),altEl=document.getElementById('alt'),vertEl=document.getElementById('vert'),balk=document.getElementById('balk');
const map=document.getElementById('map'),mcx=map.getContext('2d'); let mapImg=null;
function buildMap(){
  // a real topo map: hillshade, forest, bare rock, 40 ft contours (200 ft index), runs, lifts, park
  const M=2048, cv=document.createElement('canvas'); cv.width=cv.height=M; const c=cv.getContext('2d');
  const img=c.createImageData(M,M), hs=new Float32Array(M*M);
  const hAt=(x,z)=>Hb(x,z)+RES(x,z)+FEAT(x,z);
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=(i/(M-1))*W-W/2,z=(j/(M-1))*Hd-Hd/2; hs[j*M+i]=(hAt(x,z)+BASE)*3.28084;}
  const sx=W/(M-1), sz=Hd/(M-1), L=new THREE.Vector3(-0.6,0.7,-0.4).normalize();
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const k=j*M+i, x=(i/(M-1))*W-W/2,z=(j/(M-1))*Hd-Hd/2;
    const hx=(hs[j*M+Math.min(M-1,i+1)]-hs[j*M+Math.max(0,i-1)])/3.28084/(2*sx), hz=(hs[Math.min(M-1,j+1)*M+i]-hs[Math.max(0,j-1)*M+i])/3.28084/(2*sz);
    const nl=Math.hypot(hx,hz,1), sh=Math.max(0,(-hx*L.x+L.y-hz*L.z)/nl);
    const e=(hs[k]-5700)/3500, f=FOREST(x,z)*0.8, rk=ROCKM(x,z), gr=GROOM(x,z);
    let r=150+sh*95+e*12, g=165+sh*82+e*10, b=190+sh*60;
    if(gr>0.6){r+=8;g+=10;b+=12;}
    r=r*(1-f)+70*f; g=g*(1-f)+104*f; b=b*(1-f)+80*f;
    if(rk>0.35){const q=Math.min(1,(rk-0.35)*2)*0.75; r=r*(1-q)+150*q; g=g*(1-q)+112*q; b=b*(1-q)+96*q;}
    if(rk>0.5){const sl=Math.hypot(hx,hz); if(sl>0.6){const q=Math.min(1,(rk-0.5)*4)*Math.min(1,(sl-0.6)*4)*0.7; r=r*(1-q)+222*q; g=g*(1-q)+38*q; b=b*(1-q)+30*q;}} // cliff zones: bold red
    img.data[k*4]=r; img.data[k*4+1]=g; img.data[k*4+2]=b; img.data[k*4+3]=255;}
  // contours
  for(let j=0;j<M-1;j++)for(let i=0;i<M-1;i++){const k=j*M+i, a=Math.floor(hs[k]/40), b2=Math.floor(hs[k+1]/40), c2=Math.floor(hs[k+M]/40);
    if(a!==b2||a!==c2){const idx=Math.max(a,b2,c2)%5===0, q=idx?0.55:0.28; img.data[k*4]=img.data[k*4]*(1-q)+92*q; img.data[k*4+1]=img.data[k*4+1]*(1-q)+70*q; img.data[k*4+2]=img.data[k*4+2]*(1-q)+50*q;}}
  c.putImageData(img,0,0);
  const P=(x,z)=>[(x+W/2)/W*M,(z+Hd/2)/Hd*M];
  // runs
  c.lineCap='round'; c.lineJoin='round';
  for(const r of LINES.runs){const blk=r.k==='bowl'||r.k==='chute'||r.drop>380; c.strokeStyle=r.k==='glade'?'rgba(20,70,40,.8)':blk?'rgba(15,15,20,.75)':'rgba(30,95,191,.85)'; c.lineWidth=r.k==='bowl'?7:4; c.setLineDash(r.k==='glade'?[10,8]:[]);
    for(const sg of r.segs){c.beginPath();sg.forEach(([x,z],i)=>{const [u,v]=P(x,z);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();}}
  c.setLineDash([]);
  {const [u0,v0]=P(PARK.a[0],PARK.a[1]),[u1,v1]=P(PARK.b[0],PARK.b[1]); c.lineWidth=10; c.strokeStyle='#ff7a1a'; c.beginPath(); c.moveTo(u0,v0); c.lineTo(u1,v1); c.stroke();}
  for(const Lf of liftW){c.lineWidth=7;c.strokeStyle='rgba(255,255,255,.9)';c.beginPath();Lf.p.forEach(([x,z],i)=>{const [u,v]=P(x,z);i?c.lineTo(u,v):c.moveTo(u,v);});c.stroke();
    c.lineWidth=3.5;c.strokeStyle='#c0392b';c.stroke(); for(const [x,z] of Lf.p){const [u,v]=P(x,z);c.fillStyle='#c0392b';c.fillRect(u-3,v-3,6,6);}}
  mapImg=cv; if(WLD.on)buildWorldMap();
}
// the whole valley at 12 m/px, under Baldy's detailed map: hillshade, forest, streets, buildings, Dollar's runs, every lift
let mapW=null;
function buildWorldMap(){ const ps=12, Mw=Math.round((WLD.x1-WLD.x0)/ps), Mh=Math.round((WLD.z1-WLD.z0)/ps), cv=document.createElement('canvas'); cv.width=Mw; cv.height=Mh; const c=cv.getContext('2d');
  const img=c.createImageData(Mw,Mh), h=new Float32Array(Mw*Mh);
  for(let j=0;j<Mh;j++)for(let i=0;i<Mw;i++)h[j*Mw+i]=Hw(WLD.x0+(i+0.5)*ps,WLD.z0+(j+0.5)*ps);
  const L=new THREE.Vector3(-0.6,0.7,-0.4).normalize();
  for(let j=0;j<Mh;j++)for(let i=0;i<Mw;i++){const k=j*Mw+i, x=WLD.x0+(i+0.5)*ps, z=WLD.z0+(j+0.5)*ps;
    const hx=(h[j*Mw+Math.min(Mw-1,i+1)]-h[j*Mw+Math.max(0,i-1)])/(2*ps), hz=(h[Math.min(Mh-1,j+1)*Mw+i]-h[Math.max(0,j-1)*Mw+i])/(2*ps), sh=Math.max(0,(-hx*L.x+L.y-hz*L.z)/Math.hypot(hx,hz,1));
    const e=((h[k]+BASE)*3.28084-5700)/3500, f=worldForest(x,z)*0.8, gr=regGroom(x,z);
    let r=150+sh*95+e*12, g=165+sh*82+e*10, b=190+sh*60; if(gr>0.6){r+=8;g+=10;b+=12;}
    r=r*(1-f)+70*f; g=g*(1-f)+104*f; b=b*(1-f)+80*f; img.data[k*4]=r; img.data[k*4+1]=g; img.data[k*4+2]=b; img.data[k*4+3]=255;}
  for(let j=0;j<Mh-1;j++)for(let i=0;i<Mw-1;i++){const k=j*Mw+i, a=Math.floor((h[k]+BASE)*3.28084/80), b2=Math.floor((h[k+1]+BASE)*3.28084/80), c2=Math.floor((h[k+Mw]+BASE)*3.28084/80);
    if(a!==b2||a!==c2){const q=Math.max(a,b2,c2)%5===0?0.5:0.22; img.data[k*4]=img.data[k*4]*(1-q)+92*q; img.data[k*4+1]=img.data[k*4+1]*(1-q)+70*q; img.data[k*4+2]=img.data[k*4+2]*(1-q)+50*q;}}
  c.putImageData(img,0,0); const P=(x,z)=>[(x-WLD.x0)/ps,(z-WLD.z0)/ps]; c.lineCap='round'; c.lineJoin='round';
  const O=WLD.osm;
  for(const w of O.water){c.fillStyle='#5f8fb8'; c.beginPath(); for(let i=0;i<w.p.length;i+=2){const [u,v]=P(w.p[i]/10,w.p[i+1]/10); i?c.lineTo(u,v):c.moveTo(u,v);} c.closePath(); c.fill();}
  for(const rv of O.rivers){c.strokeStyle='#5f8fb8'; c.lineWidth=Math.max(0.6,rv.w/ps); c.beginPath(); for(let i=0;i<rv.p.length;i+=2){const [u,v]=P(rv.p[i]/10,rv.p[i+1]/10); i?c.lineTo(u,v):c.moveTo(u,v);} c.stroke();}
  for(const B of (TT.bld||[])){c.fillStyle='#8a6f5a'; c.beginPath(); B.p.forEach(([x,z],i)=>{const [u,v]=P(x,z); i?c.lineTo(u,v):c.moveTo(u,v);}); c.closePath(); c.fill();}
  for(const r of O.roads){const main=MAINROADS.includes(r.k); c.strokeStyle=main?'#f3d27a':'#fbf6ea'; c.lineWidth=Math.max(main?1.4:0.9,r.w/ps); c.beginPath(); for(let i=0;i<r.p.length;i+=2){const [u,v]=P(r.p[i]/10,r.p[i+1]/10); i?c.lineTo(u,v):c.moveTo(u,v);} c.stroke();}
  for(const r of LINES.runs){if(r.area!=='dollar')continue; c.strokeStyle=r.k==='chute'?'rgba(15,15,20,.75)':r.d==='easy'?'rgba(30,140,60,.85)':'rgba(30,95,191,.85)'; c.lineWidth=1.6; for(const sg of r.segs){c.beginPath(); sg.forEach(([x,z],i)=>{const [u,v]=P(x,z); i?c.lineTo(u,v):c.moveTo(u,v);}); c.stroke();}}
  for(const Lf of liftW){c.lineWidth=1.4; c.strokeStyle='#c0392b'; c.beginPath(); Lf.p.forEach(([x,z],i)=>{const [u,v]=P(x,z); i?c.lineTo(u,v):c.moveTo(u,v);}); c.stroke();}
  mapW={cv,ps};}
// crisp map detail drawn live in world metres (caller sets the transform): river + creeks, streets (true width), buildings, names.
// Only the 512 m town tiles overlapping the view box are visited, so it stays cheap at any zoom.
function drawWorldVectors(c,x0,z0,x1,z1,ppm,opt={}){ if(!TT.ready)return; const T=TT.tile, px=1/ppm;
  const tiles=[]; for(let j=Math.floor(z0/T);j<=Math.floor(z1/T);j++)for(let i=Math.floor(x0/T);i<=Math.floor(x1/T);i++){const t=TT.tiles.get(ttKey(i,j)); if(t)tiles.push(t);}
  c.lineCap='round'; c.lineJoin='round';
  c.strokeStyle='#4f86b5'; for(const t of tiles)for(const r of t.rivers){c.lineWidth=Math.max(r.W,1.6*px); c.beginPath(); r.pts.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z)); c.stroke();}
  if(ppm>0.12){c.fillStyle='#9a7a62'; c.strokeStyle='rgba(60,40,30,.55)'; c.lineWidth=0.8*px;
    for(const t of tiles)for(const B of t.bld){c.beginPath(); B.p.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z)); c.closePath(); c.fill(); if(ppm>0.6)c.stroke();}}
  for(const pass of [0,1])for(const t of tiles)for(const r of t.roads){const main=MAINROADS.includes(r.k); if(pass===0){c.strokeStyle='rgba(80,70,60,.55)'; c.lineWidth=Math.max(r.w,(main?2.4:1.6)*px)+1.4*px;} else {c.strokeStyle=main?'#f6d77e':'#fdfaf2'; c.lineWidth=Math.max(r.w,(main?2.4:1.6)*px);}
    c.beginPath(); r.pts.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z)); c.stroke();}
  if(opt.labels&&ppm>0.35){ // street names along the longest piece of each named street in view
    const seen=new Set(); c.textAlign='center'; c.textBaseline='middle'; c.font=`600 ${11*px}px Barlow, system-ui, sans-serif`;
    for(const t of tiles)for(const r of t.roads){ if(!r.n||seen.has(r.n)||r.pts.length<2)continue; const a=r.pts[0],b=r.pts[r.pts.length-1]; if(Math.hypot(b[0]-a[0],b[1]-a[1])<60)continue; seen.add(r.n);
      const m=r.pts[r.pts.length>>1], q=r.pts[Math.min(r.pts.length-1,(r.pts.length>>1)+1)], ang=Math.atan2(q[1]-m[1],q[0]-m[0]); c.save(); c.translate(m[0],m[1]); c.rotate(Math.abs(ang)>Math.PI/2?ang+Math.PI:ang);
      c.lineWidth=3*px; c.strokeStyle='rgba(255,255,255,.9)'; c.strokeText(r.n,0,0); c.fillStyle='#3a3026'; c.fillText(r.n,0,0); c.restore();}}}
const gcv=document.getElementById('gauge'), gcx=gcv.getContext('2d'), mnEl=document.querySelector('#mapwrap .mn');
function drawGauge(mph){
  const c=gcx, R=150, cx=180, cy=180, a0=Math.PI*0.75, a1=Math.PI*2.25, max=90, f=Math.min(1,mph/max);
  c.clearRect(0,0,360,360); c.lineCap='round';
  {const rg=c.createRadialGradient(cx,cy,40,cx,cy,R+14);rg.addColorStop(0,'rgba(8,16,28,.4)');rg.addColorStop(1,'rgba(8,16,28,0)');c.fillStyle=rg;c.beginPath();c.arc(cx,cy,R+14,0,7);c.fill();}
  c.lineWidth=20; c.strokeStyle='rgba(28,25,21,.45)'; c.beginPath(); c.arc(cx,cy,R,a0,a1); c.stroke();
  const gr=c.createLinearGradient(30,330,330,30); gr.addColorStop(0,'#f6c445'); gr.addColorStop(0.55,'#eea93a'); gr.addColorStop(1,'#c8392b');
  c.strokeStyle=gr; c.beginPath(); c.arc(cx,cy,R,a0,a0+(a1-a0)*f); c.stroke();
  c.lineWidth=3; c.strokeStyle='rgba(255,255,255,.55)';
  for(let v=0;v<=max;v+=10){const a=a0+(a1-a0)*v/max, r1=R-26, r2=R-(v%30===0?42:34); c.beginPath(); c.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1); c.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2); c.stroke();}
  c.fillStyle='rgba(238,245,255,.6)'; c.font='500 22px DM Mono, monospace'; c.textAlign='center'; c.textBaseline='middle';
  for(const v of [0,30,60,90]){const a=a0+(a1-a0)*v/max; c.fillText(v,cx+Math.cos(a)*(R-62),cy+Math.sin(a)*(R-62));}
  // top speed this run marker
  const tf=Math.min(1,(S.topMph||0)/max), ta=a0+(a1-a0)*tf; c.fillStyle='#fbf6ea'; c.beginPath(); c.arc(cx+Math.cos(ta)*R,cy+Math.sin(ta)*R,9,0,7); c.fill();
}
function drawMap(){
  // heading-up circular minimap, ~1.4 km across
  const Wc=400, c=mcx, V=1400, ppm=Wc/V, Mi=mapImg.width;
  c.save(); c.clearRect(0,0,Wc,Wc); c.translate(Wc/2,Wc/2);
  const hp=S.psi+(S.swRide?Math.PI:0), head=Math.atan2(Math.sin(hp),Math.cos(hp)); c.rotate(head+Math.PI); // riding switch the map turns with where you are going
  c.imageSmoothingEnabled=true;
  if(mapW){c.save(); c.scale(ppm,ppm); c.translate(-S.pos.x,-S.pos.z); c.drawImage(mapW.cv,WLD.x0,WLD.z0,mapW.cv.width*mapW.ps,mapW.cv.height*mapW.ps); c.restore();} // the valley, then Baldy's detailed map on top
  c.save(); c.scale(ppm*W/Mi,ppm*Hd/Mi); c.translate(-((S.pos.x+W/2)/W)*Mi,-((S.pos.z+Hd/2)/Hd)*Mi); c.drawImage(mapImg,0,0); c.restore();
  if(mapW){c.scale(ppm,ppm); c.translate(-S.pos.x,-S.pos.z); drawWorldVectors(c,S.pos.x-V*0.75,S.pos.z-V*0.75,S.pos.x+V*0.75,S.pos.z+V*0.75,ppm);} // crisp streets, buildings, river on top
  c.restore();
  c.save(); c.translate(Wc/2,Wc/2); c.fillStyle='#ff7a1a'; c.strokeStyle='#0f1b2a'; c.lineWidth=3;
  c.beginPath(); c.moveTo(0,-16); c.lineTo(11,12); c.lineTo(0,6); c.lineTo(-11,12); c.closePath(); c.fill(); c.stroke(); c.restore();
  // keep the N marker on the ring, pointing to north
  const na=-(head+Math.PI)-Math.PI/2; mnEl.style.left=(50+Math.cos(na)*42)+'%'; mnEl.style.top=(50+Math.sin(na)*42-4)+'%';
}
let hudT=0;
function updateHUD(dt){
  hudT+=dt; if(hudT<0.08)return; hudT=0;
  const v=S.vel.length(), mph=v*2.237; S.topMph=Math.max(S.topMph||0,mph); spdEl.textContent=Math.round(mph); spd2El.textContent=`${Math.round(v*3.6)} km/h`; drawGauge(mph);
  altEl.textContent=`${Math.round((S.pos.y+BASE)*3.28084).toLocaleString()} ft`;
  vertEl.textContent=`${Math.round(S.vert*3.28084).toLocaleString()} ft`;
  {let best=null,bd=45;for(const r of LINES.runs)for(const sg of r.segs)for(let i=0;i<sg.length;i+=1){const d=Math.hypot(sg[i][0]-S.pos.x,sg[i][1]-S.pos.z);if(d<bd){bd=d;best=r.n;}}
   document.getElementById('runname').textContent=best||(POW(S.pos.x,S.pos.z)>0.1?'Off-piste':'—');}
  document.getElementById('score').textContent=S.score.toLocaleString()+(S.combo?`  ·  x${1+0.5*S.combo}`:'');
  document.getElementById('surf').textContent=S.ground?(S.surface==='groomed'?'Groomer':S.surface==='bumps'?'Bump run':S.surface==='powder'?(S.stype===3?'Wind-loaded powder':'Powder')+` · ${Math.round(S.powder*100)} cm`:S.surface==='crust'?'Sun crust':S.surface==='windpack'?'Wind-packed':S.surface==='sastrugi'?'Sastrugi':'Off-piste')+(S.carving?' · carving':S.skid>2?' · skidding':''):'In the air';
  balk.style.left=(50+(S.balShow||0)*44/1.15*1.0)+'%'; balk.style.background=S.bal>0.05?'var(--bad)':Math.abs(S.balShow||0)>0.75?'#ffc94a':'var(--ok)';
  drawMap();
}

