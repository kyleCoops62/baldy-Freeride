// ---------- snow height: H() is the surface you ride (terrain + park + features + editor), Hb() the bare DEM, normals, lat/lon ----------
function groundY(x,z,sinkMax=1.2){const h=H(x,z), lo=Hb(x,z)-0.45; return h-Math.min(sinkMax,Math.max(0,h-lo))*0.8-0.1;}
const DECKS=[]; // start decks (60_editor_types deckApply), filled by edRegrid
function H(x,z){
  const rl=RLF.n?reliefH(x,z):0; // a lidar cliff the editor dropped here (69_editor_entities): the graded flats below ride on it too, or they'd cut a wall into it
  let h=Hb0(x,z)+rl+RES(x,z);
  const cw=ctAt(x,z); if(cw>0)h+=(CT.h+rl-h)*cw; // graded cat tracks (13_cat_tracks)
  h=rvCarve(x,z,h); // river channels (13_rivers)
  {const rw=rdAt(x,z); if(rw>0)h+=(RD.h+rl-h)*rw;} // plowed streets lie flat (25_towns)
  const pw=padAt(x,z); if(pw>0){const h0=h; PAD.fcap+=rl; h+=(PAD.h+rl-h)*pw; h=padTrim(h,h0);} const npw=1-pw, pcap=PAD.cap+rl, pcw=PAD.cw, cp=v=>v>pcap?pcap+(v-pcap)*(1-pcw):v; h=cp(h); // graded lift-station pads (below)
  const gr=GROOM(x,z), bumpRun=Math.max(0,1-Math.abs(gr-0.5)/0.22), groomed=Math.max(0,(gr-0.6)/0.4);
  const m=Math.max(MOG(x,z),bumpRun)*(1-groomed)*npw; if(m>0.02)h+=m*0.26*TER.moguls*(vnoise(x/4.2+3.3,z/4.2-8.1)*2-1);
  const st=stA&&npw>0?STYPE(x,z):0; if(st===2)h+=0.07*npw*TER.sastrugi*Math.sin(x*1.9+z*0.7+vnoise(x/6,z/6)*4); // sastrugi ridges
  const hE=pipeH(x,z,cp(h+parkH(x,z)+FEAT(x,z)*npw))+editH(x,z); // a superpipe replaces the snow it sits on (14_superpipe)
  return DECKS.length?deckApply(x,z,hE):hE; // start decks replace it too (60_editor_types)
}
// fine wind ripples: drawn but too small to steer the skier
function fineSnow(x,z){const gr=GROOM(x,z), k=gr>0.6?0.15:0.5+1.3*(1-Math.min(1,gr*2));return TER.ripples*k*(0.05*vnoise(x/2.6,z/2.6)+0.025*vnoise(x/1.1+7.1,z/0.8-3.3));}
const RLF={n:0,src:[],dst:[],grid:new Map(),sig:'',cache:new Map()}; // lidar cliffs the editor moved: filled by reliefSync (69_editor_entities)
function Hb(x,z){const h=Hb0(x,z); return RLF.n?h+reliefH(x,z):h;} // + lidar cliffs moved in the F4 editor (69_editor_entities)
function Hb0(x,z){
  if(WLD.on){const wb=inB(x,z)?edgeW(x,z,-W/2,-Hd/2,W/2,Hd/2):0; if(wb>=1)return HbB(x,z); const h=regHb(x,z); return wb>0?h+(HbB(x,z)-h)*wb:h;}
  return HbB(x,z);}
function HbB(x,z){
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ;
  gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  const a=hgt[k],b=hgt[k+1],c=hgt[k+N],e=hgt[k+N+1];
  return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+e*fx)*fz;
}
function COV(x,z){
  if(WLD.on&&!inB(x,z))return worldForest(x,z);
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ;
  gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  return (cov[k]*(1-fx)+cov[k+1]*fx)*(1-fz)+(cov[k+N]*(1-fx)+cov[k+N+1]*fx)*fz;
}
const _n=new THREE.Vector3();
function normalAt(x,z,out=_n,e=3){
  if(PIPE.list.length&&pipeNormal(x,z,out,e))return out;
  const hx=(H(x+e,z)-H(x-e,z))/(2*e), hz=(H(x,z+e)-H(x,z-e))/(2*e);
  return out.set(-hx,1,-hz).normalize();
}
function lonlat(lat,lon){return [ (lon-DEM.lon0)/(DEM.lon1-DEM.lon0)*W-W/2, (DEM.lat1-lat)/(DEM.lat1-DEM.lat0)*Hd-Hd/2 ];}
// ---- lift-station pads (Kyle 11-26, "chairs dip at the stations"): like a real resort, the snow at each chair or gondola
// terminal is graded flat from behind the bullwheel to just past the loading spot (LIFTF.loadS out), so the haul rope runs level
// at loading height through the station and the chairs stay on it. Each pad sits at the mean bare height along its centre line
// (half cut, half fill) and fades into the slope over PAD.fadeF m along the line (the unloading ramp at a top) and PAD.fadeW across.
const PAD={on:1,back:7,over:4,cap:Infinity,cw:0,hw:9.5,fadeB:6,fadeF:14,fadeW:7,fadeMax:30,grade:0.6,merge:50,list:[],grid:new Map(),gs:48,h:0};
// the lift line used for ropes and pads: towers closer than loadS+6 m to a terminal are dropped, so the loading spot is clear
function liftKeep(p,LS){ if(p.length<3)return p; const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), A=p[0], B=p[p.length-1], gap=LS+6;
  const q=p.filter((v,i)=>i===0||i===p.length-1||(d(v,A)>=gap&&d(v,B)>=gap)); return q;}
function padBuild(){ PAD.list.length=0; PAD.grid.clear(); if(!PAD.on||typeof LIFTS==='undefined')return; const LS=LIFTF.loadS, C=LS+3, front=LS+PAD.over, raw=(x,z)=>Hb(x,z)+RES(x,z);
  for(const L of LIFTS){ if(L.c==='carpet'||L.p.length<2)continue; const gond=L.c==='gondola', p=liftKeep(L.p.map(([lon,lat])=>lonlat(lat,lon)),LS), two=p.length===2;
    const hang=gond?4.87:LIFTF.seatH+2.52, cab=gond?16.05:10.55, gap=liftGapOf(L.n,gond), c0=gond?0.15:0.04;
    for(const [E,N] of [[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){ const dx=N[0]-E[0], dz=N[1]-E[1], l=Math.hypot(dx,dz)||1, fx=dx/l, fz=dz/l;
      let sh=0,n=0; for(let u=-PAD.back+1;u<=Math.min(front,l/2);u+=2){sh+=raw(E[0]+fx*u,E[1]+fz*u); n++;}
      PAD.list.push({x:E[0],z:E[1],fx,fz,h:sh/Math.max(1,n),front:Math.min(front,l/2),gap,c0,LS,l,N,two,hang,cab});}}
  // terminals side by side (a base area) share one graded level, so neighbouring pads never meet in a step
  const P0=PAD.list, grp=P0.map((_,i)=>i), root=i=>grp[i]===i?i:(grp[i]=root(grp[i]));
  for(let i=0;i<P0.length;i++)for(let j=i+1;j<P0.length;j++)if(Math.hypot(P0[i].x-P0[j].x,P0[i].z-P0[j].z)<PAD.merge)grp[root(i)]=root(j);
  const sum=new Map(); P0.forEach((P,i)=>{const r=root(i), a=sum.get(r)||[0,0]; a[0]+=P.h; a[1]++; sum.set(r,a);}); P0.forEach((P,i)=>{const a=sum.get(root(i)); P.h=a[0]/a[1];});
  for(const P of P0){ const at=(u,v)=>Math.abs(raw(P.x+P.fx*u-P.fz*v,P.z+P.fz*u+P.fx*v)-P.h);
    // fades long enough that the bank between the pad and the slope stays under PAD.grade extra grade (a smoothstep's steepest
    // slope is 1.5 x drop / width): a station cut into a steep sidehill gets a wide, gentle bank instead of a wall
    let dB=0, dW=0; for(let v=-PAD.hw;v<=PAD.hw;v+=2)dB=Math.max(dB,at(-PAD.back,v)); for(let u=-PAD.back;u<=P.front;u+=2)dW=Math.max(dW,at(u,PAD.hw),at(u,-PAD.hw));
    const fw=d=>Math.min(PAD.fadeMax,1.5*d/PAD.grade); P.fb=Math.max(PAD.fadeB,fw(dB)); P.fw=Math.max(PAD.fadeW,fw(dW));
    P.fadeF=Math.max(3,Math.min(PAD.fadeF,P.l-P.front-4)); P.capEnd=Math.max(C,P.l-4); // pad and the trench under the rope stop short of the first tower
    // the rope leaves the station level at P.h+hang until C, then runs straight to the first tower's sheaves (grade g)
    P.g=P.two?0:(raw(P.N[0],P.N[1])+P.cab-(P.h+P.hang))/Math.max(1,P.l-C);
    const r=Math.max(PAD.back+P.fb,P.capEnd+8)+PAD.hw+P.fw;
    for(let gi=Math.floor((P.x-r)/PAD.gs);gi<=Math.floor((P.x+r)/PAD.gs);gi++)for(let gj=Math.floor((P.z-r)/PAD.gs);gj<=Math.floor((P.z+r)/PAD.gs);gj++){const k=gi*100003+gj;(PAD.grid.get(k)||PAD.grid.set(k,[]).get(k)).push(P);}}}
// the raw ground (Hb+RES) with the station pads applied: for the drawn terrain (near patch edge, far world nodes) and anything
// standing on raw ground (buildings), so they agree with H() at the lift terminals
function padGround(x,z,y){const w=padAt(x,z); if(w>0){const y0=y; y+=(PAD.h-y)*w; y=padTrim(y,y0);} return padCap(y);}
// the snow cap under a rope past the loading spot, faded out over its last 6 m sideways and 8 m at the end so it never leaves a wall
function padCap(y){return y>PAD.cap?PAD.cap+(y-PAD.cap)*(1-PAD.cw):y;}
// a station's fill (graded snow above the bare slope) never stands above the rope line past the loading spot, across the whole
// pad: at a steep top the unloading deck ends in one straight bank at the rope's grade under the arriving chairs (Kyle 11-26
// weak spot: the old cap only held the snow down under the rope, so the deck's fill rose again either side: a 2-2.5 m notch).
// It only trims fill (never digs below the bare slope y0), so ground off the pad is untouched.
function padTrim(y,y0){return y>PAD.fcap&&y>y0?Math.max(y0,PAD.fcap):y;}
// pad weight at (x,z) (0 = not on a pad); writes the pad's height into PAD.h. Past the loading spot the snow is also kept under
// the rope (PAD.cap, else Infinity, applied with weight PAD.cw): loaded skis just clear it, and the banks of that cut rise at 45 degrees
function padAt(x,z){ PAD.cap=Infinity; PAD.cw=0; PAD.fcap=Infinity; if(!PAD.list.length)return 0; const ss=THREE.MathUtils.smoothstep; const l=PAD.grid.get(Math.floor(x/PAD.gs)*100003+Math.floor(z/PAD.gs)); if(!l)return 0; let best=0, sw=0, sh=0;
  for(const P of l){ const rx=x-P.x, rz=z-P.z, u=rx*P.fx+rz*P.fz, v=Math.abs(rz*P.fx-rx*P.fz);
    if(u>P.LS&&u<P.capEnd+8&&v<P.gap+12){const c=P.h+P.c0+(P.g<0?P.g*(u-P.LS):P.g*Math.max(0,u-P.LS-3))+Math.max(0,v-P.gap-2)+Math.max(0,u-P.capEnd); if(c<PAD.cap){PAD.cap=c; PAD.cw=(1-ss(v,P.gap+6,P.gap+12))*(1-ss(u,P.capEnd,P.capEnd+8));}}
    if(u>P.LS&&u<P.front+P.fadeF+1&&v<PAD.hw+P.fw){const f=P.h+P.c0+(P.g<0?P.g*(u-P.LS):P.g*Math.max(0,u-P.LS-3)); if(f<PAD.fcap)PAD.fcap=f;} // fill line (padTrim)
    const fu=u<-PAD.back?1-(-PAD.back-u)/P.fb:u>P.front?1-(u-P.front)/P.fadeF:1, fv=v>PAD.hw?1-(v-PAD.hw)/P.fw:1; if(fu<=0||fv<=0)continue;
    const a=fu*fu*(3-2*fu), b=fv*fv*(3-2*fv), w=a*b, w4=w*w*w*w; sw+=w4; sh+=w4*P.h; if(w>best)best=w;} if(sw>0)PAD.h=sh/sw; return best;}
