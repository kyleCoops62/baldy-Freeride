// ---------- DOLLAR MOUNTAIN: Sun Valley's park hill, part of the open world (real 1 m lidar, real runs, lifts and lodge from OSM) ----------
// Terrain + grooming: world/dollar_* (tools/world/make_region.mjs + make_dollar.mjs). Runs: OSM pistes (dollarRegionLines).
// Lifts: OSM aerialways (Dollar, Half Dollar, Quarter Dollar, Elkhorn, the carpets) joined to LIFTS here. Lodge + base village: world/osm.json buildings (25_towns).
// The big-jump line sits where the real one is: the three big tables just skier's left of the Half Dollar chair, located from
// the snow piles that outlast summer in the aerial photo. Small line + rails go in Prospector Park. All are editor objects (F4 / J).
const DL={ver:9,
  big:{pts:[[-114.34847,43.68824],[-114.34812,43.68870],[-114.34776,43.68915]], size:[[3.8,31,16],[4.1,32,17],[3.5,30,12]]}, // top to bottom: [lon,lat] pile centres, [lip m, lip deg, gap m] (v50 Kyle "the jumps a little bit bigger": lips +0.3-0.4 m, gaps +1-2 m)
  small:{run:'Prospector Park', size:[[1.4,24,4],[2.0,26,6],[2.6,27,9]]},
  halfOff:45, half:[[30,'rail',{kind:4,follow:1},'flat box'],[75,'kicker',{lip:0.8,ang:18,gap:1},'jump 1'],[125,'rail',{kind:5,follow:1},'rainbow box'],[170,'kicker',{lip:1.1,ang:20,gap:3},'jump 2']],
    pipe:[-114.34805,43.68492], pipeLen:150, deckSide:22, spread:1.3, vIn1:12.6, landAdd:2, straight1:5}; // spread: tables 2-3 moved down the line from table 1 by this factor (v50: the bigger tables need longer run-ins than the real 58 m spacing) // pipe: centre of the real 22 ft superpipe, laid down the fall line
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
  starts.dollarPark=[jx-ux*80,jz-uz*80]; DL.lineDir=[ux,uz];
  // v50 (Kyle: "put the start of the dollar jumps on a flat platform right next to the end of the lift"): the start deck beside the Half Dollar top (dlDeck), you start at its front edge
  const dk=dlDeck(); if(dk){const s=Math.sin(dk.rot), c=Math.cos(dk.rot), u=dk.len-0.5; starts.dollarPark=[dk.x+s*u,dk.z+c*u];}
  // Half Dollar: below the top station's flat deck and its bank, on the beginner slope itself (v39b: the start sat on the deck, where you stood still until you poled)
  if(hd){const q=hd.p[hd.p.length-1]; const [x,z]=lonlat(q[1],q[0]), [dx,dz]=dlDown(x,z,30); starts.halfDollar=[x+dx*32,z+dz*32];}
  {const p=dlPipe(), b=edDefaults('pipe').entry+14; starts.dollarPipe=[p.x-p.dx*b,p.z-p.dz*b];}}
// the big line's start deck: beside the Half Dollar unload (DL.deckSide m off the chair line, on the jump line's side), level with the station
// pad so you glide off the chair onto it, facing the first table
function dlDeck(){ if(DL.deckO!==undefined)return DL.deckO; const hd=LIFTS.find(l=>l.n==='Half Dollar'); if(!hd)return DL.deckO=null;
  const q=hd.p[hd.p.length-1], q0=hd.p[hd.p.length-2], [tx,tz]=lonlat(q[1],q[0]), [px,pz]=lonlat(q0[1],q0[0]), [jx,jz]=lonlat(DL.big.pts[0][1],DL.big.pts[0][0]);
  const lx=tx-px, lz=tz-pz, ll=Math.hypot(lx,lz)||1, nx=-lz/ll, nz=lx/ll, sd=Math.sign((jx-tx)*nx+(jz-tz)*nz)||1; // the side of the chair the jumps are on
  const bx=tx+nx*sd*DL.deckSide, bz=tz+nz*sd*DL.deckSide, rot=Math.atan2(jx-bx,jz-bz);
  return DL.deckO={x:bx,z:bz,rot,len:14,width:16,raise:0};} /* level with the Half Dollar top pad (deckLevel) */
function dollarSeed(){ if(!WLD.on)return; const add=(t,x,z,rot,p,name)=>{const o={id:ED.nextId++,t,x,z,rot,name,p:Object.assign(edDefaults(t),p)}; ED.objs.push(o); return o;};
  // big line: each pile is the whole table; the object starts at the foot of the take-off, a ramp + half a gap above the pile centre
  const P=DL.big.pts.map(([lon,lat])=>lonlat(lat,lon)); for(let k=1;k<P.length;k++)P[k]=[P[0][0]+(P[k][0]-P[0][0])*DL.spread,P[0][1]+(P[k][1]-P[0][1])*DL.spread];
  // each table sits on its own pile (centre of the deck on the pile, Kyle 11-26 "put them where they would be in real life"). The piles are
  // ~58 m apart, so each landing's runout climbs back to the slope (cutRun) just before the next take-off starts: the landing of one
  // table runs into the run-in of the next, as on the real line (v29: v28b had moved the line 40 m up and spaced it out to fit long runouts)
  const [ax,az]=P[0], l=Math.hypot(P[2][0]-ax,P[2][1]-az), ux=(P[2][0]-ax)/l, uz=(P[2][1]-az)/l;
  const U=P.map(([x,z],k)=>{const [lip,ang,gap]=DL.big.size[k]; return (x-ax)*ux+(z-az)*uz-(2*lip/Math.tan(ang*Math.PI/180)+gap*0.5);}), big=[];
  DL.big.size.forEach(([lip,ang,gap],k)=>{const u=U[k], o=add('kicker',ax+ux*u,az+uz*u,Math.atan2(ux,uz),{lip,ang,gap,width:+(2*(4+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:k===0?DL.vIn1:14,...(k===0?{straight:+(5.5+0.7*lip+DL.straight1).toFixed(1)}:{})},'Dollar big '+(k+1));
    edDims(o); o.p.landAng=+(kLandAngAt(o)+(k===0?DL.landAdd:0)).toFixed(1); edDims(o); big.push(o);});
  big.forEach((o,k)=>{ if(k===big.length-1)return; const room=U[k+1]-U[k]; // K.end-8: where the runout has climbed back to the slope
    for(let i=0;i<4&&o.K.end-8>room;i++){o.p.cutRun=+Math.max(2,(room-(o.K.end-8-o.K.Lr))/o.K.cut).toFixed(1); edDims(o);}});
  // small line + rails down Prospector Park (the real park run's name), spaced along its OSM line
  const r=dlRun(DL.small.run); if(r){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a), pts=[]; // resample every 4 m
    for(let i=1;i<sg.length;i++){const a=sg[i-1],b=sg[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4); for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
    const at=d=>{const i=Math.min(pts.length-3,Math.max(0,Math.round(d/4))), a=pts[i], b=pts[i+2]; return [a[0],a[1],Math.atan2(b[0]-a[0],b[1]-a[1])];};
    let d=Math.min(60,pts.length*4*0.15);
    DL.small.size.forEach(([lip,ang,gap],k)=>{const [x,z,rot]=at(d); add('kicker',x,z,rot,{lip,ang,gap,width:+(2*(3.5+lip*0.9)).toFixed(1),landAng:kLandAng(lip),vIn:11},'Prospector '+(k+1)); d+=55+gap;});
    for(let q=0;q<4;q++){const [x,z,rot]=at(d+15+Math.floor(q/2)*26), s=q%2?1:-1; add('rail',x+Math.cos(rot)*6*s,z-Math.sin(rot)*6*s,rot,{kind:q,follow:1},'Prospector rail '+(q+1));}}
  // v75 (roadmap "Half Dollar features"): a first park on the beginner hill: a flat box, a small kicker, a rainbow box and a second kicker,
  // walking down the fall line from the Half Dollar start, set DL.halfOff (45) m to the side away from the big line (its start deck and run-in are on the other side of the chair)
  {const hd=LIFTS.find(l=>l.n==='Half Dollar'); if(hd&&starts.halfDollar){const [sx0,sz0]=starts.halfDollar, [dx,dz]=dlDown(sx0,sz0,25), nx=-dz, nz=dx;
    const q=hd.p[hd.p.length-1], [lx,lz]=lonlat(q[1],q[0]), q0=hd.p[0], [lx0,lz0]=lonlat(q0[1],q0[0]), mx=(lx+lx0)/2, mz=(lz+lz0)/2, [jx,jz]=lonlat(DL.big.pts[0][1],DL.big.pts[0][0]), side=((jx-sx0)*nx+(jz-sz0)*nz)>=0?-1:1; /* the side away from the big line's deck and run-in */
    const at=(d,o=0)=>{let x=sx0+nx*side*DL.halfOff, z=sz0+nz*side*DL.halfOff; for(let k=0;k<d;k+=10){const [ex,ez]=dlDown(x,z,20); x+=ex*Math.min(10,d-k); z+=ez*Math.min(10,d-k);} return [x+nx*o,z+nz*o,Math.atan2(...dlDown(x,z,20))];};
    for(const [d,t,p,nm] of DL.half){const [x,z,rot]=at(d); const o=add(t,x,z,rot,t==='kicker'?{...p,width:+(2*(3+p.lip*0.9)).toFixed(1),landAng:kLandAng(p.lip),vIn:8}:p,'Half Dollar '+nm); if(t==='kicker')edDims(o);}}}
  {const p=dlPipe(), o=add('pipe',p.x,p.z,p.rot,{len:DL.pipeLen},'Dollar superpipe'); edDims(o);}
  {const d=dlDeck(); if(d){const o=add('deck',d.x,d.z,d.rot,{len:d.len,width:d.width,raise:d.raise},'Dollar big line start deck'); edDims(o);}}
  ED.dollarSeeded=DL.ver;}
