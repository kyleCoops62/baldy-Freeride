// ---------- DOLLAR MOUNTAIN (?map=dollar): Sun Valley's park hill on real 3DEP elevation, with a big-jump line and a jump customizer ----------
// Terrain comes from tools/dollar/make_dollar.py (dollar/dollar.png + dollar/detail.png). Runs are traced down the real fall lines
// from the summit; the jumps, small line and rails are ordinary editor objects (F4, or J for the jump customizer).
const DL={ver:1, summit:null, paths:{}, big:[[3.4,30,14],[4.0,31,17],[4.6,32,20]], small:[[1.4,24,4],[2.0,26,6],[2.6,27,9]], spacing:[105,80], groomW:60, treeClear:70};
if(DOLLAR)LIFTS.length=0; // Dollar's chairs are not modelled yet: hike or use the menu starts
// coarse-grid height straight from the DEM (used before the full height function is ready)
function dlH(x,z){const gx=Math.min(N-1.001,Math.max(0,(x+W/2)/DX)), gz=Math.min(N-1.001,Math.max(0,(z+Hd/2)/DZ)), i=gx|0, j=gz|0, fx=gx-i, fz=gz-j, k=j*N+i;
  return (hgt[k]*(1-fx)+hgt[k+1]*fx)*(1-fz)+(hgt[k+N]*(1-fx)+hgt[k+N+1]*fx)*fz;}
// follow the fall line from (x,z): points every `step` m until the ground goes flat or the map ends
function dlFall(x,z,step=8,maxN=240){const pts=[[x,z]]; for(let s=0;s<maxN;s++){const e=3, gx=dlH(x+e,z)-dlH(x-e,z), gz=dlH(x,z+e)-dlH(x,z-e), gl=Math.hypot(gx,gz)/(2*e);
  if(gl<0.035||Math.abs(x)>W/2-60||Math.abs(z)>Hd/2-60)break; x-=gx/(gl*2*e)*step; z-=gz/(gl*2*e)*step; pts.push([x,z]);} return pts;}
function dlPitch(p,i,span=6){const a=p[Math.max(0,i-span)], b=p[Math.min(p.length-1,i+span)]; return Math.atan2(dlH(a[0],a[1])-dlH(b[0],b[1]),Math.hypot(b[0]-a[0],b[1]-a[1]))*180/Math.PI;}
function dollarLayers(){
  featA=new Float32Array(RW*RH); stA=new Uint8Array(RW*RH); srA=new Uint8Array(RW*RH); satA=new Uint8Array(RW*RH*3); forA=new Uint8Array(RW*RH);
  for(let i=0;i<RW*RH;i++){satA[i*3]=236; satA[i*3+1]=240; satA[i*3+2]=246;} // a bare hill under snow
  // summit = highest point in the middle of the map
  let best=-1e9; for(let j=N*0.25|0;j<N*0.75;j++)for(let i=N*0.25|0;i<N*0.75;i++){const v=hgt[j*N+i]; if(v>best){best=v; DL.summit=[i*DX-W/2,j*DZ-Hd/2];}}
  const [sx,sz]=DL.summit, from=(deg,r=30)=>{const a=deg*Math.PI/180; return dlFall(sx+Math.sin(a)*r,sz-Math.cos(a)*r);};
  DL.paths={north:from(0), park:from(330), west:from(285), south:from(180), east:from(120)};
  const names={north:'Dollar Face',park:'Big Jump Line',west:'Westside',south:'South Slope',east:'Elkhorn Side'}, runs=[];
  for(const [k,p] of Object.entries(DL.paths)){if(p.length<10)continue; const drop=Math.round(dlH(...p[0])-dlH(...p[p.length-1])); let mx=0; for(let i=0;i<p.length;i++)mx=Math.max(mx,dlPitch(p,i));
    runs.push({n:names[k],k:mx>27?'chute':'run',top:p[0],bot:p[p.length-1],drop,segs:[p]});}
  LINES={runs,lines:runs.map(r=>({t:r.n,k:r.k,drop:r.drop,runs:[r.n],top:r.top,bot:r.bot}))};
  // groomed lanes along the runs (DL.groomW m wide), natural packed snow between them; conifers in the gullies well off the runs
  const dist=new Float32Array(RW*RH).fill(1e9), cell=W/RW;
  for(const r of runs)for(const [px,pz] of r.segs[0]){const ci=Math.round((px+W/2)/cell), cj=Math.round((pz+Hd/2)/cell), R=Math.ceil(DL.treeClear/cell);
    for(let j=Math.max(0,cj-R);j<=Math.min(RH-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(RW-1,ci+R);i++){const d=Math.hypot(i-ci,j-cj)*cell, k=j*RW+i; if(d<dist[k])dist[k]=d;}}
  let hmin=1e9, hmax=-1e9; for(const v of hgt){if(v<hmin)hmin=v; if(v>hmax)hmax=v;}
  for(let j=2;j<RH-2;j++)for(let i=2;i<RW-2;i++){const k=j*RW+i, d=dist[k], x=(i+0.5)*cell-W/2, z=(j+0.5)*cell-Hd/2;
    groomA[k]=Math.round(255*(d<DL.groomW/2?1:Math.max(0.1,1-(d-DL.groomW/2)/20)));
    const e=12, lap=(dlH(x+e,z)+dlH(x-e,z)+dlH(x,z+e)+dlH(x,z-e)-4*dlH(x,z))/(e*e), low=1-(dlH(x,z)-hmin)/(hmax-hmin);
    const gully=Math.min(1,Math.max(0,lap*40)), clear=Math.min(1,Math.max(0,(d-DL.treeClear)/40));
    forA[k]=Math.round(255*Math.min(0.85,clear*(gully*0.9+0.25*low*low)*(0.6+0.4*vnoise(x*0.02,z*0.02))));}
}
function dollarStarts(){const P=DL.paths, at=(p,d)=>p[Math.min(p.length-1,Math.round(d/8))];
  starts.summit=DL.summit.slice(); starts.round=at(P.north,250); starts.powder=at(P.west,0); starts.small=at(P.south,Math.max(0,dlJumpStart(P.south)-60)); starts.park=at(P.park,Math.max(0,dlJumpStart(P.park)-70));}
// where the big-jump line starts: first point past the steep top where the slope settles under 16°
function dlJumpStart(p){for(let i=20;i<p.length-40;i++)if(dlPitch(p,i)<16&&dlPitch(p,i+12)<16)return i*8; return 200;}
function dollarSeed(){ED.objs.length=0; const add=(t,x,z,rot,p,name)=>{const o={id:ED.nextId++,t,x,z,rot,name,p:Object.assign(edDefaults(t),p)}; ED.objs.push(o); return o;};
  const place=(p,d)=>{const i=Math.min(p.length-2,Math.round(d/8)), a=p[i], b=p[Math.min(p.length-1,i+3)]; return [a[0],a[1],Math.atan2(b[0]-a[0],b[1]-a[1])];};
  // three big tables down the jump line, spaced so each landing runs out before the next run-in
  const P=DL.paths.park; let d=dlJumpStart(P);
  DL.big.forEach(([lip,ang,gap],k)=>{const [x,z,rot]=place(P,d); add('kicker',x,z,rot,{lip,ang,gap,width:+(2*(4+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:14},'Dollar big '+(k+1)); d+=DL.spacing[0]+gap;});
  // a small line on the face next to it
  // a small line beside it: the same fall line shifted DL.side m across the slope (both drainages meet lower down)
  // the small line + rail garden on the South Slope (the north-west fall lines all funnel into the big line's gully)
  const Q=DL.paths.south; let e=dlJumpStart(Q);
  DL.small.forEach(([lip,ang,gap],k)=>{const [x,z,rot]=place(Q,e); add('kicker',x,z,rot,{lip,ang,gap,width:+(2*(3.5+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:11},'Dollar small '+(k+1)); e+=DL.spacing[1]+gap;});
  // rail garden at the bottom of the small line: two rows across the fall line
  for(let r=0;r<6;r++){const [x,z,rot]=place(Q,e+20+Math.floor(r/2)*28), s=r%2?1:-1; add('rail',x+Math.cos(rot)*7*s,z-Math.sin(rot)*7*s,rot,{kind:r,follow:1},'Dollar rail '+(r+1));}
  ED.parkSeeded=true; ED.railSeeded=true;}
