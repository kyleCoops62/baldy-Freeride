// ---------- helicopter map ----------
const heliEl=document.getElementById('heli'), hm=document.getElementById('helimap'), hcx=hm.getContext('2d'), heliPt=document.getElementById('helipt');
let heliWasPaused=false, heliHover=null;
const HV={cx:0,cz:0,ppm:0.13}; // view centre (world) and pixels per metre on the 1024 canvas
// the map frame: the whole valley in the open world, Baldy's box otherwise
function mapBox(){return WLD.on?[WLD.x0,WLD.z0,WLD.x1,WLD.z1]:[-W/2,-Hd/2,W/2,Hd/2];}
function hvFit(){const b=mapBox(); HV.cx=(b[0]+b[2])/2; HV.cz=(b[1]+b[3])/2; HV.ppm=1024/Math.max(b[2]-b[0],b[3]-b[1]);}
function w2h(x,z){return [(x-HV.cx)*HV.ppm+512,(z-HV.cz)*HV.ppm+512];}
function h2w(u,v){return [(u-512)/HV.ppm+HV.cx,(v-512)/HV.ppm+HV.cz];}
function label(t,u,v,font,fill,stroke='rgba(255,255,255,.92)'){hcx.font=font;hcx.lineWidth=4;hcx.strokeStyle=stroke;hcx.strokeText(t,u,v);hcx.fillStyle=fill;hcx.fillText(t,u,v);}
function drawHeliMap(){
  const c=hcx; c.fillStyle='#d8e2ec'; c.fillRect(0,0,1024,1024); c.imageSmoothingEnabled=true;
  if(mapW){const [a0,b0]=w2h(WLD.x0,WLD.z0); c.drawImage(mapW.cv,a0,b0,mapW.cv.width*mapW.ps*HV.ppm,mapW.cv.height*mapW.ps*HV.ppm);}
  const Mi=mapImg.width, [u0,v0]=w2h(-W/2,-Hd/2), [u1,v1]=w2h(W/2,Hd/2);
  c.drawImage(mapImg,u0,v0,u1-u0,v1-v0);
  if(mapW){const [x0,z0]=h2w(0,0), [x1,z1]=h2w(1024,1024); c.save(); c.translate(512,512); c.scale(HV.ppm,HV.ppm); c.translate(-HV.cx,-HV.cz); drawWorldVectors(c,x0,z0,x1,z1,HV.ppm,{labels:true}); c.restore();
    // place names: towns always, peaks and the river once zoomed in a little
    c.textAlign='center'; c.textBaseline='middle';
    for(const T of Object.values(TOWNS)){const [x,z]=lonlat(T.ll[0],T.ll[1]),[u,v]=w2h(x,z); label(T.n,u,v-26,`800 ${HV.ppm>0.2?22:17}px Barlow, system-ui, sans-serif`,'#3a1d0e');}
    if(HV.ppm>0.06){const D=LIFTS.find(l=>l.n==='Dollar'); if(D){const q=D.p[D.p.length-1],[x,z]=lonlat(q[1],q[0]),[u,v]=w2h(x,z); label('Dollar Mountain',u,v-22,'800 17px Barlow, system-ui, sans-serif','#0f1b2a');}
      if(starts.summit){const [u,v]=w2h(starts.summit[0],starts.summit[1]); label('Bald Mountain',u,v-22,'800 17px Barlow, system-ui, sans-serif','#0f1b2a');}
      const bw=RV.pieces.filter(p=>p.name==='Big Wood River').sort((a,b)=>b.P.length-a.P.length); for(const p of bw.slice(0,3)){const q=p.P[p.P.length>>1],[u,v]=w2h(q[0],q[1]); if(u>0&&v>0&&u<1024&&v<1024)label('Big Wood River',u+40,v,'italic 600 15px Barlow, system-ui, sans-serif','#24507a');}}}
  const z=HV.ppm/(1024/Math.max(W,Hd)); // zoom factor (vs Baldy fit)
  c.textAlign='center'; c.textBaseline='middle';
  // cliff zones when zoomed in: hatch over bare rock
  if(z>2.2){c.strokeStyle='rgba(150,10,10,.75)';c.lineWidth=1.4;const st=Math.max(6,12/z*3);
    for(let v=0;v<1024;v+=8)for(let u=0;u<1024;u+=8){const [x,wz]=h2w(u,v); if(ROCKM(x,wz)>0.55){c.beginPath();c.moveTo(u,v+6);c.lineTo(u+6,v);c.stroke();}}}
  // run names
  if(z>1.8){for(const r of LINES.runs){const sg=r.segs[0], m=sg[Math.floor(sg.length/2)], [u,v]=w2h(m[0],m[1]); if(u<0||v<0||u>1024||v>1024)continue;
    label(r.n,u,v,`600 ${Math.min(18,9+z*2)}px Barlow, system-ui, sans-serif`,r.k==='glade'?'#1f5a35':(r.k==='bowl'||r.drop>380)?'#111':'#1b4f9a');}}
  for(const L of liftW){if(!L.n||L.c==='carpet')continue; const m=L.p[Math.floor(L.p.length/2)];const [u,v]=w2h(m[0],m[1]); label(L.n,u,v-12,'700 17px Barlow, system-ui, sans-serif','#7d1f16');}
  // classic lines: start markers
  for(const Ln of LINES.lines){const [u,v]=w2h(Ln.top[0],Ln.top[1]); c.fillStyle='#ff7a1a'; c.strokeStyle='#0f1b2a'; c.lineWidth=2.5; c.beginPath(); c.moveTo(u,v-11); c.lineTo(u+9,v+6); c.lineTo(u-9,v+6); c.closePath(); c.fill(); c.stroke();
    if(z>1.2)label(Ln.t,u,v+20,'700 15px Barlow, system-ui, sans-serif','#b34a00');}
  {const [u,v]=w2h(PARK.a[0],PARK.a[1]); label('Terrain park',u+50,v,'700 17px Barlow, system-ui, sans-serif','#b34a00');}
  if(running){const [u,v]=w2h(S.pos.x,S.pos.z);c.fillStyle='#ff7a1a';c.strokeStyle='#0f1b2a';c.lineWidth=3;c.beginPath();c.arc(u,v,9,0,7);c.fill();c.stroke();}
  if(heliHover){c.strokeStyle='#0f1b2a';c.lineWidth=3;c.beginPath();c.arc(heliHover[0],heliHover[1],16,0,7);c.moveTo(heliHover[0]-24,heliHover[1]);c.lineTo(heliHover[0]+24,heliHover[1]);c.moveTo(heliHover[0],heliHover[1]-24);c.lineTo(heliHover[0],heliHover[1]+24);c.stroke();}
  // scale bar
  {const m=[100,250,500,1000,2000].find(m=>m*HV.ppm>90)||2000, px=m*HV.ppm; c.fillStyle='rgba(15,27,42,.8)'; c.fillRect(24,990,px,6); c.font='600 15px IBM Plex Mono, monospace'; c.textAlign='left'; c.fillText(m>=1000?(m/1000)+' km':m+' m',24,978);}
}
function openHeli(){if(!mapImg)return;heliWasPaused=paused;paused=true;menu.hidden=true;heliEl.hidden=false;keys.clear();if(!HV.init){hvFit();HV.init=true;h3Fit();}if(H3.on){h3v.hidden=false;hm.hidden=true;}else drawHeliMap();}
function closeHeli(){heliEl.hidden=true;if(!running){menu.hidden=false;showScreen('maps');}else setPaused(heliWasPaused);}
function evUV(e){const r=hm.getBoundingClientRect();return [(e.clientX-r.left)/r.width*1024,(e.clientY-r.top)/r.height*1024];}
function zoomAt(u,v,k){const [x,z]=h2w(u,v); const b=mapBox(), fit=1024/Math.max(b[2]-b[0],b[3]-b[1]); HV.ppm=THREE.MathUtils.clamp(HV.ppm*k,fit*0.9,Math.max(fit*14,3)); HV.cx=x-(u-512)/HV.ppm; HV.cz=z-(v-512)/HV.ppm; drawHeliMap();}
const hp=new Map(); let hDrag=null, hMoved=0, hPinch=null;
hm.addEventListener('wheel',e=>{e.preventDefault();const [u,v]=evUV(e);zoomAt(u,v,Math.exp(-e.deltaY*0.0015));},{passive:false});
hm.addEventListener('pointerdown',e=>{hm.setPointerCapture(e.pointerId);hp.set(e.pointerId,evUV(e));hMoved=0;
  if(hp.size===1)hDrag={uv:evUV(e),cx:HV.cx,cz:HV.cz}; if(hp.size===2){const [a,b]=[...hp.values()];hPinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),ppm:HV.ppm};hDrag=null;}});
hm.addEventListener('pointermove',e=>{const uv=evUV(e);
  if(hp.has(e.pointerId)){hp.set(e.pointerId,uv);
    if(hPinch&&hp.size===2){const [a,b]=[...hp.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);const k=hPinch.ppm*d/hPinch.d/HV.ppm;zoomAt((a[0]+b[0])/2,(a[1]+b[1])/2,k);hMoved=99;return;}
    if(hDrag){const du=uv[0]-hDrag.uv[0],dv=uv[1]-hDrag.uv[1];hMoved=Math.max(hMoved,Math.hypot(du,dv));if(hMoved>6){HV.cx=hDrag.cx-du/HV.ppm;HV.cz=hDrag.cz-dv/HV.ppm;}}}
  heliHover=uv; const [x,z]=h2w(uv[0],uv[1]);
  if(!outOfWorld(x,z,1)){const ft=Math.round((H(x,z)+BASE)*3.28084),cv2=COV(x,z),rk=ROCKM(x,z),pw=POW(x,z);
    let near=null,bd=60;for(const r of LINES.runs)for(const sg of r.segs)for(const q of sg){const d=Math.hypot(q[0]-x,q[1]-z);if(d<bd){bd=d;near=r.n;}}
    heliPt.textContent=`${ft.toLocaleString()} ft · ${rk>0.55?'cliffs / rock':cv2>0.5?'forest':cv2>0.15?'scattered trees':'open snow'}${pw>0.15?' · powder '+Math.round(pw*100)+' cm':''}${near?' · '+near:''}`;}
  drawHeliMap();});
hm.addEventListener('pointerup',e=>{hp.delete(e.pointerId); if(hp.size<2)hPinch=null;
  if(hp.size===0){const wasDrag=hMoved>6; hDrag=null; if(wasDrag)return; const [u,v]=evUV(e); const [x,z]=h2w(u,v);
    if(outOfWorld(x,z,60)){heliPt.textContent='Too close to the edge of the map. Pick a spot further in.';return;} heliDrop(x,z);}});
hm.addEventListener('pointercancel',e=>{hp.delete(e.pointerId);hPinch=null;hDrag=null;});
document.getElementById('hzin').onclick=()=>H3.on?h3Zoom(1/1.6):zoomAt(512,512,1.6);
document.getElementById('hzout').onclick=()=>H3.on?h3Zoom(1.6):zoomAt(512,512,1/1.6);
document.getElementById('hzfit').onclick=()=>{if(H3.on)h3Fit();else{hvFit();drawHeliMap();}};
document.getElementById('helicancel').onclick=closeHeli;
document.getElementById('go-heli').onclick=openHeli;
document.getElementById('helibtn').addEventListener('click',()=>{if(running)openHeli();});
