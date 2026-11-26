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
  mapImg=cv;
}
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
  c.scale(ppm*W/Mi,ppm*Hd/Mi); c.translate(-((S.pos.x+W/2)/W)*Mi,-((S.pos.z+Hd/2)/Hd)*Mi);
  c.imageSmoothingEnabled=true; c.drawImage(mapImg,0,0); c.restore();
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

