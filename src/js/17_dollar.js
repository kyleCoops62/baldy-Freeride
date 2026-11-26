// ---------- DOLLAR MOUNTAIN: Sun Valley's park hill, part of the open world (real 1 m lidar, real runs, lifts and lodge from OSM) ----------
// Terrain + grooming: world/dollar_* (tools/world/make_region.mjs + make_dollar.mjs). Runs: OSM pistes (dollarRegionLines).
// Lifts: OSM aerialways (Dollar, Half Dollar, Quarter Dollar, Elkhorn, the carpets) joined to LIFTS here. Lodge + base village: world/osm.json buildings (25_towns).
// The big-jump line sits where the real one is: the three big tables just skier's left of the Half Dollar chair, located from
// the snow piles that outlast summer in the aerial photo. Small line + rails go in Prospector Park. All are editor objects (F4 / J).
const DL={ver:6,
  big:{pts:[[-114.34847,43.68824],[-114.34812,43.68870],[-114.34776,43.68915]], size:[[3.4,30,14],[3.8,31,16],[3.2,29,11]]}, // top to bottom: [lon,lat] pile centres, [lip m, lip deg, gap m]
  small:{run:'Prospector Park', size:[[1.4,24,4],[2.0,26,6],[2.6,27,9]]},
  pipe:[-114.34805,43.68492], pipeLen:150, runIn:22, lead:40}; // pipe: centre of the real 22 ft superpipe, laid down the fall line
// lead: the big line starts this far above the top pile (v28b: cut-in landings are longer than the real tables, and at the
// real spot the third table landed on the 2° flat by the lodge, where no run-in can reach its speed; 40 m up it lands on ~8°)
// Dollar's chairs + carpets from OSM (Baldy's chairs already came from Overture in LIFTS)
function dollarLifts(){ if(!WLD.osm)return; for(const L of WLD.osm.lifts){ if(!['chair_lift','magic_carpet','platter','rope_tow','gondola'].includes(L.c))continue;
  if(LIFTS.some(q=>q.n===L.n))continue; const a=L.p[0], b=L.p[L.p.length-1]; const [ax,az]=lonlat(a[1],a[0]), [bx,bz]=lonlat(b[1],b[0]);
  const p=Hb(ax,az)<Hb(bx,bz)?L.p:L.p.slice().reverse(); LIFTS.push({n:['magic_carpet','platter','rope_tow','chair_lift','gondola'].includes(L.n)?'':L.n,c:L.c==='chair_lift'?'chair_lift':'carpet',p});}}
function dlRun(n){return LINES.runs.find(r=>r.n===n&&r.area==='dollar');}
// fall-line direction (unit, downhill) at a point, from the bare ground
function dlDown(x,z,e=6){const gx=Hb(x+e,z)-Hb(x-e,z), gz=Hb(x,z+e)-Hb(x,z-e), l=Math.hypot(gx,gz)||1; return [-gx/l,-gz/l];}
// the superpipe's top (its drop-in sits above it) and heading, down the fall line through the real pipe's centre
function dlPipe(){ if(DL.pipeO)return DL.pipeO; const [cx,cz]=lonlat(DL.pipe[1],DL.pipe[0]), [dx,dz]=dlDown(cx,cz,30), h=DL.pipeLen/2;
  return DL.pipeO={x:cx-dx*h,z:cz-dz*h,rot:Math.atan2(dx,dz),dx,dz};}
function dollarStarts(){ if(!WLD.on)return; const top=LIFTS.find(l=>l.n==='Dollar'), hd=LIFTS.find(l=>l.n==='Half Dollar');
  if(top){const q=top.p[top.p.length-1], [x,z]=lonlat(q[1],q[0]), [dx,dz]=dlDown(x,z,10); starts.dollar=[x+dx*28,z+dz*28];}
  // big line: start 80 m above the top table, on the line itself (it runs NE down to the lodge), facing down it
  const [jx,jz]=lonlat(DL.big.pts[0][1],DL.big.pts[0][0]), [kx,kz]=lonlat(DL.big.pts[2][1],DL.big.pts[2][0]), l=Math.hypot(kx-jx,kz-jz), ux=(kx-jx)/l, uz=(kz-jz)/l;
  starts.dollarPark=[jx-ux*(80+DL.lead),jz-uz*(80+DL.lead)]; DL.lineDir=[ux,uz];
  if(hd){const q=hd.p[hd.p.length-1]; const [x,z]=lonlat(q[1],q[0]); starts.halfDollar=[x+4,z+4];}
  {const p=dlPipe(), b=edDefaults('pipe').entry+14; starts.dollarPipe=[p.x-p.dx*b,p.z-p.dz*b];}}
function dollarSeed(){ if(!WLD.on)return; const add=(t,x,z,rot,p,name)=>{const o={id:ED.nextId++,t,x,z,rot,name,p:Object.assign(edDefaults(t),p)}; ED.objs.push(o); return o;};
  // big line: each pile is the whole table; the object starts at the foot of the take-off, a ramp + half a gap above the pile centre
  const P=DL.big.pts.map(([lon,lat])=>lonlat(lat,lon));
  // the first table starts DL.lead above the top pile; each next one starts a run-in (DL.runIn) past where the one before climbs back to the slope, down the same
  // line (the real piles are ~58 m apart, but this game's cut-in tables are 55-70 m long, so true spacing would stack them)
  const [ax,az]=P[0], l=Math.hypot(P[2][0]-ax,P[2][1]-az), ux=(P[2][0]-ax)/l, uz=(P[2][1]-az)/l; let u=-DL.lead-(2*DL.big.size[0][0]/Math.tan(DL.big.size[0][1]*Math.PI/180)+DL.big.size[0][2]*0.5);
  DL.big.size.forEach(([lip,ang,gap],k)=>{ const o=add('kicker',ax+ux*u,az+uz*u,Math.atan2(ux,uz),{lip,ang,gap,width:+(2*(4+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:14},'Dollar big '+(k+1)); edDims(o); o.p.landAng=kLandAngAt(o); edDims(o); u+=o.K.end-8+DL.runIn;}); // K.end-8: where the runout has climbed back to the slope
  // small line + rails down Prospector Park (the real park run's name), spaced along its OSM line
  const r=dlRun(DL.small.run); if(r){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a), pts=[]; // resample every 4 m
    for(let i=1;i<sg.length;i++){const a=sg[i-1],b=sg[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4); for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
    const at=d=>{const i=Math.min(pts.length-3,Math.max(0,Math.round(d/4))), a=pts[i], b=pts[i+2]; return [a[0],a[1],Math.atan2(b[0]-a[0],b[1]-a[1])];};
    let d=Math.min(60,pts.length*4*0.15);
    DL.small.size.forEach(([lip,ang,gap],k)=>{const [x,z,rot]=at(d); add('kicker',x,z,rot,{lip,ang,gap,width:+(2*(3.5+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:11},'Prospector '+(k+1)); d+=55+gap;});
    for(let q=0;q<4;q++){const [x,z,rot]=at(d+15+Math.floor(q/2)*26), s=q%2?1:-1; add('rail',x+Math.cos(rot)*6*s,z-Math.sin(rot)*6*s,rot,{kind:q,follow:1},'Prospector rail '+(q+1));}}
  {const p=dlPipe(), o=add('pipe',p.x,p.z,p.rot,{len:DL.pipeLen},'Dollar superpipe'); edDims(o);}
  ED.dollarSeeded=DL.ver;}
