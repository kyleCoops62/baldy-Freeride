// ---------- lifts (OpenStreetMap aerialway lines via Overture Maps) ----------
let liftW=[]; const towers=[]; const liftBoxes=[]; const riders=[];
function nearLiftBox(x,z){return liftBoxes.some(b=>x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]);}
// merge several (already transformed) geometries into one, baking a color per part
function mergeColored(parts){
  const P=[],Nn=[],C=[],col=new THREE.Color();
  for(const [geo,hex] of parts){const g2=geo.index?geo.toNonIndexed():geo; if(!g2.attributes.normal)g2.computeVertexNormals(); col.setHex(hex);
    P.push(...g2.attributes.position.array); Nn.push(...g2.attributes.normal.array); for(let i=0;i<g2.attributes.position.count;i++)C.push(col.r,col.g,col.b);}
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); return g;
}
const STEEL=0x6b7480, DARK=0x22262c, CONC=0xa3a19c;
function towerGeo(TH,gap){
  const parts=[[new THREE.CylinderGeometry(0.26,0.42,TH,12).translate(0,TH/2,0),STEEL],[new THREE.BoxGeometry(1.5,0.5,1.5).translate(0,0.25,0),CONC],
    [new THREE.BoxGeometry(2*gap+1.4,0.42,0.42).translate(0,TH,0),STEEL],[new THREE.CylinderGeometry(0.03,0.03,TH,4).translate(0.36,TH/2,0),DARK],
    [new THREE.BoxGeometry(0.05,0.05,0.05).translate(0,TH+0.25,0),DARK],[new THREE.BoxGeometry(2*gap+1,0.06,0.9).translate(0,TH+0.35,0),DARK]];
  for(let r=0.6;r<TH-0.5;r+=0.45)parts.push([new THREE.BoxGeometry(0.3,0.03,0.03).translate(0.36,r,0),DARK]); // ladder rungs
  for(const sd of [-1,1]){parts.push([new THREE.BoxGeometry(0.22,0.22,3.0).translate(sd*gap,TH-0.5,0),STEEL]);
    for(const z of [-1.1,-0.37,0.37,1.1])parts.push([new THREE.CylinderGeometry(0.27,0.27,0.12,14).rotateZ(Math.PI/2).translate(sd*gap,TH-0.82,z),DARK]);}
  return mergeColored(parts);
}
function terminalGeo(gap,h){
  return mergeColored([[new THREE.BoxGeometry(9,4.6,11).translate(0,2.3,-7),0x7a4a32],[new THREE.BoxGeometry(10,0.5,12.5).rotateX(-0.08).translate(0,4.95,-7),0x2e3a46],
    [new THREE.BoxGeometry(2*gap+3,0.8,3).translate(0,h+0.9,-1),STEEL],[new THREE.CylinderGeometry(gap,gap,0.35,40).translate(0,h,0),DARK],
    [new THREE.BoxGeometry(1.2,h,1.2).translate(0,h/2,-1.2),STEEL],[new THREE.BoxGeometry(12,0.4,6).translate(0,0.2,4),CONC],
    [new THREE.BoxGeometry(1.6,2.2,0.1).translate(2.5,1.1,-1.45),0x2a3a4a],[new THREE.BoxGeometry(2.4,1.2,0.1).translate(-2,2.6,-1.45),0x9fc3e6]]);
}
function chairGeo(){
  // detachable quad: grip, a hanger bar that arcs back over the seat, four padded seats, backrest, restraint bar with footrests
  const hang=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-0.1,0),new THREE.Vector3(0,-0.9,-0.05),new THREE.Vector3(0,-1.6,-0.35),new THREE.Vector3(0,-2.05,-0.55),new THREE.Vector3(0,-2.3,-0.42)]);
  const parts=[[new THREE.BoxGeometry(0.3,0.25,0.42),DARK],[new THREE.TubeGeometry(hang,16,0.045,8),STEEL],
    [new THREE.BoxGeometry(2.36,0.07,0.07).translate(0,-2.3,-0.42),STEEL],[new THREE.BoxGeometry(2.36,0.06,0.06).translate(0,-2.62,0.12),STEEL]];
  for(let i=0;i<4;i++){const x=-0.885+i*0.59;
    parts.push([roundBox(0.54,0.1,0.5,0.04).translate(x,-2.55,0.12),0x1d4f7a]);
    parts.push([roundBox(0.54,0.5,0.08,0.035).rotateX(-0.18).translate(x,-2.22,-0.18),0x1d4f7a]);}
  for(const sx of [-1.18,1.18])parts.push([new THREE.BoxGeometry(0.05,0.08,0.75).translate(sx,-2.45,0),STEEL]);
  // restraint bar (shown raised) with footrest
  const bar=new THREE.CatmullRomCurve3([new THREE.Vector3(-1.18,-2.3,-0.4),new THREE.Vector3(-1.18,-1.75,-0.1),new THREE.Vector3(-1.1,-1.6,0.35),new THREE.Vector3(1.1,-1.6,0.35),new THREE.Vector3(1.18,-1.75,-0.1),new THREE.Vector3(1.18,-2.3,-0.4)]);
  parts.push([new THREE.TubeGeometry(bar,30,0.025,6),DARK]);
  return mergeColored(parts);
}
function cabinGeo(){
  return mergeColored([[new THREE.BoxGeometry(0.3,0.25,0.4),DARK],[new THREE.CylinderGeometry(0.05,0.05,1.6,6).translate(0,-0.8,0),DARK],
    [new THREE.CapsuleGeometry(1.0,0.4,6,12).scale(1.05,1.1,1.05).translate(0,-3.2,0),0xc93b2e],[new THREE.CylinderGeometry(1.08,1.08,0.75,16).translate(0,-2.95,0),0x24313d],
    [new THREE.BoxGeometry(1.6,0.12,1.6).translate(0,-1.7,0),DARK]]);
}
// light ski for crowds (chair riders, far NPCs): sidecut outline, 18 stations, tip (and tail) turned up, ~150 tris
function lowSki(L,twin){ const n=9, sh=new THREE.Shape(), P=[];
  for(let i=0;i<=n;i++){const u=i/n, y=-L/2+u*L, w=(0.09+0.035*Math.pow(Math.abs(u-0.5)*2,2))*(u>0.94||(twin&&u<0.06)?0.7:1); P.push([w/2,y]);}
  sh.moveTo(P[0][0],P[0][1]); for(const [x,y] of P)sh.lineTo(x,y); for(let i=P.length-1;i>=0;i--)sh.lineTo(-P[i][0],P[i][1]);
  const g=new THREE.ExtrudeGeometry(sh,{depth:0.02,bevelEnabled:false,curveSegments:1}); g.rotateX(-Math.PI/2); g.rotateY(Math.PI);
  const p=g.attributes.position; for(let i=0;i<p.count;i++){const u=(p.getZ(i)+L/2)/L; let r=0; if(u>0.85)r+=Math.pow((u-0.85)/0.15,2)*0.08; if(twin&&u<0.12)r+=Math.pow((0.12-u)/0.12,2)*0.06; p.setY(i,p.getY(i)+r);}
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;}
function seatedGeo(part){ // one seated rider (drawn once per occupied seat, see liftSeats in 59_lift_ride); part 'top' (jacket) takes the colour per instance, 'low' is helmet, gloves, pants, boots, skis
  const top=[],low=[], C=(r,l,rs=10)=>new THREE.CapsuleGeometry(r,l,3,rs);
  const ski=lowSki(1.72,1);
  for(const x of [0]){
    // jacket: torso leaning back into the seat, puffy hood, upper arms + forearms resting on the thighs, both sides
    top.push([C(0.17,0.3).scale(1.2,1,0.82).rotateX(-0.16).translate(x,-2.08,-0.04),0xffffff],
      [C(0.13,0.12).scale(1.25,0.8,0.9).rotateX(-0.2).translate(x,-1.86,-0.12),0xffffff],
      [C(0.1,0.05).scale(1,0.8,1).translate(x,-1.93,-0.02),0xffffff]);
    for(const s of [-1,1])top.push([C(0.058,0.22,12).rotateZ(s*0.18).rotateX(-0.35).translate(x+s*0.23,-2.08,0.0),0xffffff],
      [C(0.05,0.2,12).rotateX(-1.25).translate(x+s*0.21,-2.24,0.17),0xffffff]);
    // helmet shell + goggles + face, gloves, pants, boots, skis (tips up)
    low.push([new THREE.SphereGeometry(0.128,12,6,0,Math.PI*2,0,Math.PI*0.62).translate(x,-1.6,-0.01),0xe8e8e8],
      [new THREE.CylinderGeometry(0.122,0.122,0.055,8,1,true,-0.9,1.8).translate(x,-1.64,0.0),0x1a1d22],
      [new THREE.CylinderGeometry(0.124,0.124,0.04,8,1,true,-0.75,1.5).translate(x,-1.64,0.0),0xe0a23a],
      [new THREE.SphereGeometry(0.1,10,7).scale(1,1.08,1).translate(x,-1.69,0.02),0xd9a888],
      [C(0.045,0.05,12).translate(x-0.21,-2.3,0.3),0x1b1b1b],[C(0.045,0.05,12).translate(x+0.21,-2.3,0.3),0x1b1b1b],
      [C(0.085,0.36).rotateX(Math.PI/2).translate(x-0.1,-2.42,0.16),0x23262c],[C(0.085,0.36).rotateX(Math.PI/2).translate(x+0.1,-2.42,0.16),0x23262c],
      [C(0.072,0.34).rotateX(0.12).translate(x-0.1,-2.7,0.38),0x23262c],[C(0.072,0.34).rotateX(0.12).translate(x+0.1,-2.7,0.38),0x23262c],
      [new THREE.BoxGeometry(0.11,0.17,0.3).translate(x-0.1,-2.95,0.47),0x2b2f35],[new THREE.BoxGeometry(0.11,0.17,0.3).translate(x+0.1,-2.95,0.47),0x2b2f35],
      [ski.clone().translate(x-0.1,-3.05,0.5),0x14d2c8],[ski.clone().translate(x+0.1,-3.05,0.5),0x14d2c8]);}
  return mergeColored(part==='top'?top:low);
}
// far chair riders: the old simple figures (riders more than LIFTR.near m from the camera)
function seatedGeoLo(part){ // one simple seated rider; part 'top' takes the jacket color per instance
  const top=[],low=[];
  for(const x of [0]){
    top.push([new THREE.CapsuleGeometry(0.17,0.32,4,10).scale(1.15,1,0.8).rotateX(-0.12).translate(x,-2.1,-0.02),0xffffff],[new THREE.CapsuleGeometry(0.05,0.3,4,8).rotateZ(-0.3).rotateX(-0.6).translate(x+0.2,-2.2,0.12),0xffffff],[new THREE.CapsuleGeometry(0.05,0.3,4,8).rotateZ(0.3).rotateX(-0.6).translate(x-0.2,-2.2,0.12),0xffffff]);
    low.push([new THREE.SphereGeometry(0.12,12,10).translate(x,-1.62,0.0),0xe8e8e8],[new THREE.CapsuleGeometry(0.08,0.4,4,8).rotateX(Math.PI/2).translate(x-0.1,-2.43,0.35),0x23262c],
      [new THREE.CapsuleGeometry(0.08,0.4,4,8).rotateX(Math.PI/2).translate(x+0.1,-2.43,0.35),0x23262c],[new THREE.CapsuleGeometry(0.07,0.38,4,8).translate(x-0.1,-2.78,0.6),0x23262c],
      [new THREE.CapsuleGeometry(0.07,0.38,4,8).translate(x+0.1,-2.78,0.6),0x23262c],[new THREE.BoxGeometry(0.09,0.03,1.6).translate(x-0.1,-3.06,0.7),0x14d2c8],[new THREE.BoxGeometry(0.09,0.03,1.6).translate(x+0.1,-3.06,0.7),0x14d2c8]);}
  return mergeColored(part==='top'?top:low);
}
const LIFTR={near:140}; const _lfr=new THREE.Frustum(), _lpm=new THREE.Matrix4(), _lsp=new THREE.Sphere();
// bullwheel (rope) height over the terminal origin, which sits 0.3 m under the graded pad: level with the rope at the loading
// spot (seat LIFTF.seatH over the snow, or the gondola floor 0.3 m), matching models/lift_terminal_*.json
const TERMH={chair:3.45,gond:5.15};
// Lift towers in OSM all get one height, so on a convex slope the snow can come up under a long span: Seattle Ridge's riders
// dragged their skis 0.5 m deep for 70 m. Raise towers (not terminals or the station's sheave-train corner) until the skis
// (gondola: cabin floor) clear the snow by LIFT_CLEAR m everywhere on the span, with the same sag the rope is drawn with.
const LIFT_CLEAR=1.5, LIFT_RAISE=12;
function liftSpanLow(A,B,depth,gap,hw=0.9){ const l=Math.hypot(B.x-A.x,B.z-A.z), sag=A.knot||B.knot?0:Math.min(3.5,l/50), px=-(B.z-A.z)/l, pz=(B.x-A.x)/l; let lo=Infinity,u0=0.5;
  const n=Math.max(20,Math.ceil(l/1.5)); for(let k=1;k<n;k++){const u=k/n, x=A.x+(B.x-A.x)*u, z=A.z+(B.z-A.z)*u; let h=-Infinity;
    for(const o of [-gap-hw,-gap+hw,gap-hw,gap+hw])h=Math.max(h,H(x+px*o,z+pz*o)); // both ropes, outer and inner seats: on a side slope one side is higher
    const c=A.y+(B.y-A.y)*u-4*u*(1-u)*sag-depth-(h+0.15); if(c<lo){lo=c;u0=u;}} return [lo,u0];}
function liftTowersClear(tops,gond,gap,hw){ const depth=gond?5.2:3.05, fix=t=>t.term||t.knot;
  for(const t of tops)t.y0=t.y;
  for(let it=0;it<8;it++){ let moved=false;
    for(let i=0;i<tops.length-1;i++){ const A=tops[i],B=tops[i+1], [lo,u]=liftSpanLow(A,B,depth,gap,hw), d=LIFT_CLEAR-lo; if(d<=0.02)continue;
      const wa=fix(A)?0:1-u, wb=fix(B)?0:u, w=wa+wb; if(w<0.05)continue; // a span between two fixed ends (station corners) stays put
      const n=d/(wa*wa+wb*wb); // raise each end in proportion to its pull on the low point, so that point comes up by d
      if(wa)A.y=Math.min(A.y0+LIFT_RAISE,A.y+n*wa); if(wb)B.y=Math.min(B.y0+LIFT_RAISE,B.y+n*wb); moved=true;}
    if(!moved)break;}}
// rope height over a tower: the drawn rope (rounded over the sheave train) where it passes the tower, so the sheaves sit right under it
function liftRopeY(sd,x,z){ let best=Infinity,y=0; for(let i=1;i<sd.pts.length;i++){const A=sd.pts[i-1],B=sd.pts[i], dx=B.x-A.x,dz=B.z-A.z, l2=dx*dx+dz*dz||1;
    const u=Math.max(0,Math.min(1,((x-A.x)*dx+(z-A.z)*dz)/l2)), px=A.x+dx*u, pz=A.z+dz*u, d=Math.hypot(px-x,pz-z)-sd.gap; // the side runs gap m off the tower's centre line
    if(Math.abs(d)<best){best=Math.abs(d); y=A.y+(B.y-A.y)*u;}} return y;}
function buildLifts(){
  liftW=LIFTS.map(L=>({n:L.n,c:L.c,p:L.p.map(([lon,lat])=>lonlat(lat,lon))}));
  const liftMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.35,envMapIntensity:0.7});
  const cableSteel=new THREE.MeshStandardMaterial({color:0x2a2f35,roughness:0.35,metalness:0.9});
  const tParts=[], cParts=[], termParts=[]; window._chairTw=[]; window._terms=[];
  for(const L of liftW){ if(L.c==='carpet')continue; // carpets/tows get no towers or chairs
    {const a=L.p[0],b=L.p[L.p.length-1]; if(H(a[0],a[1])>H(b[0],b[1]))L.p.reverse();} // bottom terminal first, so the up side climbs (rideable lifts need it)
    L.p=liftKeep(L.p,LIFTF.loadS); // no tower right at a loading spot (13_height)
    const gond=L.c==='gondola', TH=gond?17:11.5, gap=liftGapOf(L.n,gond), cab=TH-0.95, termH=gond?TERMH.gond:TERMH.chair, LS=LIFTF.loadS;
    const xs=L.p.map(p=>p[0]), zs=L.p.map(p=>p[1]);
    liftBoxes.push([Math.min(...xs)-15,Math.max(...xs)+15,Math.min(...zs)-15,Math.max(...zs)+15]);
    const tops=L.p.map(([x,z],i)=>{const end=i===0||i===L.p.length-1, v=new THREE.Vector3(x,H(x,z)+(end?termH-0.3:cab),z); v.pi=i; return v;});
    // the rope runs level through the station (on its sheaves, no sag) to the loading spot, held at loading height there by the
    // terminal's line-side sheave train, and only then climbs to the first tower: so a chair is at seat height on its own rope
    // (the corner sits 3 m past the spot and is rounded off over 6 m, so the chairs swing smoothly onto the climb)
    const knot=[], hang=(gond?4.55:2.5)+(gond?0.3:LIFTF.seatH)+0.02, KC=LS+3;
    for(const [i,j] of [[0,1],[tops.length-1,tops.length-2]]){const A=tops[i],B=tops[j], l=Math.hypot(B.x-A.x,B.z-A.z); if(l<KC+3)continue;
      const x=A.x+(B.x-A.x)*KC/l, z=A.z+(B.z-A.z)*KC/l; knot.push([i===0?1:tops.length-1,new THREE.Vector3(x,H(A.x,A.z)+hang,z)]);}
    for(const [at,v] of knot.sort((a,b)=>b[0]-a[0])){tops.splice(at,0,v); v.knot=1;}
    tops[0].term=tops[tops.length-1].term=1;
    L.ns=gond?0:liftSeatsOf(L.n); liftTowersClear(tops,gond,gap,L.ns>4?1.5:0.9); // raise towers where the snow comes up under a span (OSM gives every tower the same height)
    const tgC={}, tgAt=h=>{const k=Math.round(h*10); return tgC[k]||(tgC[k]=towerGeo(k/10,gap));}, terg=terminalGeo(gap,termH);
    const sides=[];
    for(const side of [-1,1]){
      const pts=[];
      for(let i=0;i<tops.length-1;i++){const A=tops[i],B=tops[i+1];const d=B.clone().sub(A);const perp=new THREE.Vector3(-d.z,0,d.x).normalize().multiplyScalar(gap*side);
        const len=d.length(), segs=Math.max(2,Math.ceil(len/8));
        const sag=A.knot||B.knot?0:Math.min(3.5,len/50); // spans off the station's sheave train are pulled taut (and kept clear by PAD.cap)
        for(let k=0;k<segs;k++){const u=k/segs; if(!k&&(A.knot||!A.term))pts.knots=(pts.knots||[]).concat([[pts.length,A.knot?3:1.6]]); /* station corner, or a tower's sheave train (rope bends over ~3 m of sheaves, not at a point) */ pts.push(A.clone().lerp(B,u).add(perp).add(new THREE.Vector3(0,-4*u*(1-u)*sag,0)));}}
      const last=tops[tops.length-1].clone();const d0=tops[tops.length-1].clone().sub(tops[tops.length-2]);last.add(new THREE.Vector3(-d0.z,0,d0.x).normalize().multiplyScalar(gap*side));pts.push(last);
      for(const [ki,rr] of (pts.knots||[]).sort((a,b)=>b[0]-a[0])){const K=pts[ki], P0=pts[ki-1], P2=pts[ki+1], a=Math.min(rr,0.45*K.distanceTo(P0)), b=Math.min(rr,0.45*K.distanceTo(P2));
        const B0=K.clone().addScaledVector(P0.clone().sub(K).normalize(),a), B2=K.clone().addScaledVector(P2.clone().sub(K).normalize(),b), arc=[];
        for(let t=0;t<=6;t++){const u=t/6; arc.push(B0.clone().multiplyScalar((1-u)*(1-u)).addScaledVector(K,2*u*(1-u)).addScaledVector(B2,u*u));} pts.splice(ki,1,...arc);}
      {const cv=new THREE.CatmullRomCurve3(pts,false,'centripetal');const cm=new THREE.Mesh(new THREE.TubeGeometry(cv,pts.length*3,gond?0.032:0.026,6,false),cableSteel);cm.castShadow=false;scene.add(cm);}
      const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+pts[i].distanceTo(pts[i-1]));
      sides.push({pts,cum,len:cum[cum.length-1],dirSign:side<0?1:-1,up:side<0,side,L,gap});
    }
    L.p.forEach(([x,z],i)=>{
      const y=H(x,z), end=i===0||i===L.p.length-1;
      const nb=L.p[end?(i===0?1:i-1):i+1], pb=L.p[end?(i===0?1:i-1):i-1];
      const yaw=end?Math.atan2(nb[0]-x,nb[1]-z):Math.atan2(nb[0]-pb[0],nb[1]-pb[1]);
      // a tower stands on the bare ground under the snow, and its sheaves carry the rope where the drawn rope passes (liftRopeY), so it
      // never floats over them (it used to by the snow depth + 0.3 m, up to 1.5 m)
      const y0=end?H(x,z)-0.3:groundY(x,z,1.5)-0.2, ry=end?0:liftRopeY(sides[0],x,z)-y0, g2=(end?terg:tgAt(ry+0.65)).clone(); g2.rotateY(yaw); g2.translate(x,y0,z); if(!gond&&!end){cParts.push(g2);_chairTw.push([x,y0,z,yaw,ry,gap]);} else if(end){termParts.push(g2); _terms.push([x,y0,z,yaw,gond?1:0,gond?1:gap/2.4]);} /* six-pack terminals: the quad terminal widened to the rope gauge (bullwheel stays round) */ else tParts.push(g2);
      towers.push([x,y,z,1,end?'station':'tower']);
      if(!end)for(const sd of sides){let b=Infinity,k=0; sd.pts.forEach((p,j)=>{const d=Math.abs(Math.hypot(p.x-x,p.z-z)-gap); if(d<b){b=d;k=j;}}); (sd.tw=sd.tw||[]).push(sd.cum[k]);} // where each side passes a sheave train (chair swing kicks)
    });
    sides[0].other=sides[1]; sides[1].other=sides[0]; L.sides=sides; L.gond=gond; // one haul-rope loop: up one side, round the bullwheel, down the other
    const spacing=gond?60:28, speed=gond?5.5:4.6, R=rng(L.n.length*31);
    for(const sd of sides){const n=Math.floor(sd.len/spacing);for(let k=0;k<n;k++){const r={sd,s:k*spacing,speed:speed*sd.dirSign,gond,ns:L.ns,seats:[],rider:0,bar:0,arc:null,player:false,reserved:false,step:null,pw:0,pv:0,rw:0,rv:0,vp:-1,inT:0,ph:(k*2.399+sd.side+L.n.length)%6.283}; /* every field up front: one object shape, so the per-frame loop stays fast */ if(!gond&&sd.up)liftFillSeats(r,R); riders.push(r);}}
  }
  // all towers and terminals as one mesh
  const mergeT=parts=>{let total=0; parts.forEach(g=>total+=g.attributes.position.count);
  const P=new Float32Array(total*3),Nn=new Float32Array(total*3),C=new Float32Array(total*3); let o=0;
  for(const g of parts){P.set(g.attributes.position.array,o*3);Nn.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count;}
  const tg=new THREE.BufferGeometry(); tg.setAttribute('position',new THREE.BufferAttribute(P,3)); tg.setAttribute('normal',new THREE.BufferAttribute(Nn,3)); tg.setAttribute('color',new THREE.BufferAttribute(C,3));
  const tm=new THREE.Mesh(tg,liftMat); tm.castShadow=true; tm.receiveShadow=true; scene.add(tm); return tm;};
  mergeT(tParts); window._chairTwProc=cParts.length?mergeT(cParts):null; window._termProc=termParts.length?mergeT(termParts):null;
  const nc=riders.filter(r=>!r.gond).length, ng=riders.length-nc, nr=riders.reduce((a,r)=>a+(r.ns||0),0); // up to four riders per quad, six per six-pack
  window._chairs=new THREE.InstancedMesh(chairGeo(),liftMat,Math.max(1,nc));
  window._cabs=new THREE.InstancedMesh(cabinGeo(),liftMat,Math.max(1,ng));
  const rmat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75});
  window._rtop=new THREE.InstancedMesh(seatedGeo('top'),rmat,Math.max(1,nr)); window._rlow=new THREE.InstancedMesh(seatedGeo('low'),rmat,Math.max(1,nr));
  window._rtopF=new THREE.InstancedMesh(seatedGeoLo('top'),rmat,Math.max(1,nr)); window._rlowF=new THREE.InstancedMesh(seatedGeoLo('low'),rmat,Math.max(1,nr));
  const cc=new THREE.Color(); for(const m of [_rtop,_rtopF])for(let i=0;i<Math.max(1,nr);i++)m.setColorAt(i,cc.setHex(0xffffff));
  for(const m of [_chairs,_cabs,_rtop,_rlow,_rtopF,_rlowF]){m.frustumCulled=false;m.castShadow=true;scene.add(m);}
}
const _rcol=new THREE.Color(), _rm=new THREE.Matrix4(),_rm2=new THREE.Matrix4(),_rp=new THREE.Vector3(),_rq=new THREE.Quaternion(),_rs=new THREE.Vector3(1,1,1);
// Blender-made models (glTF JSON served as .json): each mesh part becomes an InstancedMesh so hundreds of copies stay cheap
// v83 glTF loader for every model: meshopt-compressed files (tools/models/compress.mjs) decode with three's MeshoptDecoder (a JS module, wasm
// inline, so the artifact CSP allows it); quantized attributes are turned back into plain floats on load, so code that reads .array sees
// the same numbers as before. Use `const {GLTFLoader}=await gltfMod()` everywhere.
async function gltfMod(){ if(!gltfMod.m){ const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js')]);
  const deq=a=>{ if(!a||a.array instanceof Float32Array)return a; const n=a.count, k=a.itemSize, f=new Float32Array(n*k); for(let i=0;i<n;i++)for(let j=0;j<k;j++)f[i*k+j]=a.getComponent?a.getComponent(i,j):[a.getX(i),a.getY(i),a.getZ(i),a.getW(i)][j]; return new THREE.BufferAttribute(f,k);};
  const fix=g=>{ g.scene.traverse(o=>{ if(!o.isMesh||!o.geometry)return; const G=o.geometry; for(const nm of ['position','normal','uv','tangent'])if(G.attributes[nm]&&!(G.attributes[nm].array instanceof Float32Array))G.setAttribute(nm,deq(G.attributes[nm])); }); return g;};
  class L extends GLTFLoader{ constructor(m){super(m); this.setMeshoptDecoder(MeshoptDecoder);} async loadAsync(u,p){return fix(await super.loadAsync(u,p));} async parseAsync(d,p){return fix(await super.parseAsync(d,p));} }
  gltfMod.m={GLTFLoader:L}; } return gltfMod.m;}
// v78 (Kyle 11-28 "the new character model ... doesn't seem to be in"): the live artifact's CSP has no data: in connect-src, so GLTFLoader's
// fetch of every embedded base64 buffer and texture failed there and the game fell back to the procedural rider, lift chair, car and
// rails (fine locally, which has no CSP). Turn each data: URI into a blob: URL (allowed) before any loader fetches it.
THREE.DefaultLoadingManager.setURLModifier(u=>{ if(typeof u!=='string'||!u.startsWith('data:'))return u;
  const i=u.indexOf(','), meta=u.slice(5,i), type=meta.split(';')[0]||'application/octet-stream', body=u.slice(i+1); let bytes;
  if(meta.endsWith(';base64')){const s=atob(body); bytes=new Uint8Array(s.length); for(let k=0;k<s.length;k++)bytes[k]=s.charCodeAt(k);} else bytes=new TextEncoder().encode(decodeURIComponent(body));
  const b=URL.createObjectURL(new Blob([bytes],{type})); setTimeout(()=>URL.revokeObjectURL(b),120000); return b;}); /* the loader fetches it right away; freed after 2 min */
async function gltfParts(url){const {GLTFLoader}=await gltfMod(); const g=await new GLTFLoader().loadAsync(url); g.scene.updateMatrixWorld(true);
  const out=[]; g.scene.traverse(o=>{if(o.isMesh){const geo=o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.userData.shared=true; let nd=o; while(nd.parent&&nd.parent.parent)nd=nd.parent; out.push({geo,mat:detailMat(o.material),node:nd.name});}}); out.nodes={}; g.scene.traverse(o=>{if(o.name)out.nodes[o.name]=o;}); return out;}
function instParts(parts,n){return parts.map(p=>{const m=new THREE.InstancedMesh(p.geo,p.mat,Math.max(1,n)); m.castShadow=true; m.receiveShadow=true; m.frustumCulled=false; scene.add(m); return m;});}
let _chairModel=null;
// v61 restraint bar (Blender node chair_bar): r.bar 1 = down over the laps, 0 = raised over the backrest. Down once riders are LIFT_BAR.clear m
// out of a terminal, up again that far before the top, always up on an empty chair; eased over LIFT_BAR.t s.
const LIFT_BAR={clear:14,t:1.4,up:-1.8,py:-2.22,pz:-0.45}, _rmb=new THREE.Matrix4(), _rbx=new THREE.Matrix4(), _rbt=new THREE.Matrix4();
function liftBarEase(r,de,dt){const want=(r.rider>0||r.player)&&r.arc==null&&de>LIFT_BAR.clear?1:0; if(r.bar===undefined)r.bar=want; r.bar+=Math.sign(want-r.bar)*Math.min(Math.abs(want-r.bar),Math.max(0,dt)/LIFT_BAR.t);}
function liftBarM(b){const e=b*b*(3-2*b); _rbx.makeRotationX(LIFT_BAR.up*(1-e)); _rbt.makeTranslation(0,LIFT_BAR.py,LIFT_BAR.pz); return _rbt.multiply(_rbx).multiply(_rbx.makeTranslation(0,-LIFT_BAR.py,-LIFT_BAR.pz));}
// Blender terminals (models/lift_terminal_drive|gondola + _lod1): full detail within TERM.near m of the camera, LOD1 beyond; the bullwheel spins
const TERM={near:260, kinds:null, spin:0};
async function termModels(){ const {GLTFLoader}=await gltfMod(), L=new GLTFLoader();
  const load=async url=>{const g=await L.loadAsync(url); g.scene.updateMatrixWorld(true); const out=[];
    g.scene.traverse(o=>{if(!o.isMesh)return; let w=false; for(let p=o;p;p=p.parent)if(p.name==='bullwheel')w=true; const geo=o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); out.push({geo,mat:o.material,w});}); return out;};
  const kinds=[];
  for(const [k,name] of [[0,'lift_terminal_drive'],[1,'lift_terminal_gondola']]){const n=_terms.filter(t=>t[4]===k).length; if(!n){kinds.push(null);continue;}
    const [hi,lo]=await Promise.all([load('models/'+name+'.json'),load('models/'+name+'_lod1.json')]);
    const mk=parts=>parts.map(p=>{const m=new THREE.InstancedMesh(p.geo,p.mat,n); m.count=0; m.castShadow=m.receiveShadow=true; m.frustumCulled=false; m.userData.w=p.w; scene.add(m); return m;});
    kinds.push({hi:mk(hi),lo:mk(lo),r:k?2.8:2.4});}
  TERM.kinds=kinds; if(window._termProc)_termProc.visible=false; window.__termReady=1; }
const _tm=new THREE.Matrix4(), _tw=new THREE.Matrix4(), _tsc=new THREE.Vector3();
// v30: one visibility test for lift parts (frustum _lfr is set at the top of updateLifts): kept when close enough to throw a shadow into view,
// else only inside the view (sphere radius r plus a margin for the camera moving after this) and within LIFTF.drawFar
function liftSeen(x,y,z,d2,r){ const k=Q.shadowR+25+r; if(d2<k*k)return true; if(d2>LIFTF.drawFar**2)return false;
  _lsp.center.set(x,y,z); _lsp.radius=r+6+0.02*Math.sqrt(d2); return _lfr.intersectsSphere(_lsp); }
// Blender tower (v44): three parts so any height keeps real sheaves: tower_base as is, tower_column stretched between the model's
// stretch band (empty 'stretch': x = BASE_Y, z = HEAD_Y), tower_head lifted by (rope height - model rope height). Full model within
// LIFTF.towerNear m of the camera, LOD1 beyond. m.userData.k = part (0 base, 1 column, 2 head), mt[k][i] = tower i's matrix for it.
function liftTowersCull(){ const T=window._twIms; if(!T)return; const cp=camera.position, nr2=LIFTF.towerNear**2; let nh=0,nl=0;
  for(let i=0;i<_chairTw.length;i++){const t=_chairTw[i], d2=(t[0]-cp.x)**2+(t[2]-cp.z)**2; if(!liftSeen(t[0],t[1]+8,t[2],d2,10))continue;
    const near=d2<nr2, set=near?T.hi:T.lo, n=near?nh++:nl++; for(const m of set)m.setMatrixAt(n,T.mt[m.userData.k][i]);}
  for(const m of T.hi){m.count=nh; m.visible=nh>0; m.instanceMatrix.needsUpdate=true;} for(const m of T.lo){m.count=nl; m.visible=nl>0; m.instanceMatrix.needsUpdate=true;}}
function updateTerms(dt){ liftTowersCull(); if(!TERM.kinds)return; TERM.spin+=dt;
  for(let k=0;k<2;k++){const K=TERM.kinds[k]; if(!K)continue; let nh=0,nl=0;
    for(const [x,y,z,yaw,g,ts] of _terms){ if(g!==k)continue; const d2=(x-camera.position.x)**2+(z-camera.position.z)**2, near=d2<TERM.near*TERM.near;
      if(!liftSeen(x,y+8,z,d2,28))continue; // v30: out of view and too far to shadow it
      _tm.makeRotationY(yaw).scale(_tsc.set(ts,1,ts)).setPosition(x,y,z); _tw.makeRotationY(TERM.spin*(k?5.5:4.6)/(K.r*ts)).premultiply(_tm);
      const set=near?K.hi:K.lo, i=near?nh++:nl++; for(const m of set)m.setMatrixAt(i,m.userData.w?_tw:_tm);}
    for(const m of K.hi){m.count=nh; m.visible=nh>0; m.instanceMatrix.needsUpdate=true;} for(const m of K.lo){m.count=nl; m.visible=nl>0; m.instanceMatrix.needsUpdate=true;}}}
async function liftModels(){ termModels().catch(e=>console.warn('terminal models not loaded',e));
  try{const [T,T1]=await Promise.all([gltfParts('lift/lift_tower.json'),gltfParts('lift/lift_tower_lod1.json')]), N=T.nodes;
    const cy=N.cable_L?N.cable_L.position.y:11.95, cx=N.cable_L?Math.abs(N.cable_L.position.x):2.4, b0=N.stretch?N.stretch.position.y:0, b1=N.stretch?N.stretch.position.z:cy; // model's sheaves at +-2.35: stretch to the 2.4 m rope gap
    const K={tower_base:0,tower_column:1,tower_head:2}, mk=P=>instParts(P,_chairTw.length).map((m,i)=>{m.userData.k=K[P[i].node]??0; m.count=0; return m;});
    const mt=[[],[],[]], m4=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), S=new THREE.Matrix4();
    _chairTw.forEach(([x,y,z,yaw,ry,gp])=>{q.setFromAxisAngle(Y,yaw); sc.set((gp||2.4)/cx,1,1); m4.compose(_rp.set(x,y,z),q,sc); const dy=ry-cy, sy=Math.max(0.05,(b1+dy-b0)/(b1-b0));
      mt[0].push(m4.clone()); S.makeTranslation(0,-b0,0).premultiply(new THREE.Matrix4().makeScale(1,sy,1)).premultiply(new THREE.Matrix4().makeTranslation(0,b0,0)); mt[1].push(m4.clone().multiply(S));
      mt[2].push(m4.clone().multiply(new THREE.Matrix4().makeTranslation(0,dy,0)));});
    if(window._chairTwProc)_chairTwProc.visible=false; window._twIms={hi:mk(T),lo:mk(T1),mt}; liftTowersCull();}catch(e){console.warn('lift tower model not loaded',e);}
  // Blender chair (v45): the hanger leaves the grip on the chair's +x side, which must be the side away from the tower (outboard) to clear
  // the sheave wheels; each lift's loop has one outboard side (liftHx), so a mirrored copy (B) is drawn where outboard is -x. Full model
  // within LIFTF.chairNear m, LOD1 beyond. One model per seat count (lift/lift_chair = quad, lift/lift_chair6 = six-pack, L.ns), each
  // with instances for that kind's chairs only; a six-pack falls back to the quad if its model doesn't load. _chairModel.all = every set.
  try{const M={all:[]};
    for(const ns of [4,6]){const n=riders.filter(r=>r.ns===ns).length; if(!n)continue; const f=ns===4?'lift/lift_chair':'lift/lift_chair'+ns;
    let C,C1; try{[C,C1]=await Promise.all([gltfParts(f+'.json'),gltfParts(f+'_lod1.json')]);}catch(e){if(ns===4)throw e; console.warn('six-seat chair not loaded, using the quad',e); [C,C1]=await Promise.all([gltfParts('lift/lift_chair.json'),gltfParts('lift/lift_chair_lod1.json')]);}
    const mir=P=>P.map(p=>{const g=p.geo.clone(); g.scale(-1,1,1); const ix=g.index; if(ix)for(let i=0;i<ix.count;i+=3){const t=ix.getX(i+1); ix.setX(i+1,ix.getX(i+2)); ix.setX(i+2,t);} g.userData.shared=true; return {geo:g,mat:p.mat,node:p.node};});
    const mk=P=>instParts(P,n).map((m,i)=>{m.count=0; m.userData.bar=P[i].node==='chair_bar'; return m;});
    M[ns]={A:{hi:mk(C),lo:mk(C1)},B:{hi:mk(mir(C)),lo:mk(mir(C1))}}; M.all.push(M[ns].A.hi,M[ns].A.lo,M[ns].B.hi,M[ns].B.lo);}
    _chairModel=M; window._chairModel=_chairModel; _chairs.visible=false;}catch(e){console.warn('lift chair model not loaded',e);}
}
// the haul rope is one loop: a chair climbs the up side, swings round the top bullwheel (a half circle of radius gap) onto the
// down side, and round the bottom one back again. The rope runs level through each station at seat height (graded pads, 13_height PAD), so chairDip (59_lift_ride) is only a safety net (measured < 5 cm).
const _ra=new THREE.Vector3(), _rf=new THREE.Vector3();
// Chairs swing on their hangers (v28g; they were rigid, so riding felt like a rail car). Each chair is a damped pendulum about its
// grip: r.pw pitch (+ = seat swings back), r.rw roll. Speed changes swing it fore and aft; passing a tower's sheave train rocks it
// (more where the rope bends more); leaving the terminal it rocks a little as the grip takes the rope. Inside the terminal the
// detachable carrier runs on guide rails, which hold it still for loading and unloading.
const LIFT_SWING={len:2.5,lenG:4.6,damp:0.07,tower:0.04,bend:0.25,exit:0.035,rail:22,wind:0.03,t:0,far2:600*600}; // wind: a light breeze rocks every chair a little (rad/s2)
const _rsq=new THREE.Quaternion(), _rse=new THREE.Euler(0,0,0,'XZY');
function liftSwing(r,sd,v,de,dt){ const W=LIFT_SWING; dt=Math.min(dt,0.05); if(r.vp<0)r.vp=v;
  const a=(v-r.vp)/dt; r.vp=v; const inT=r.arc!=null||de<W.rail;
  if(inT){const k=1-Math.exp(-dt*5); r.pw-=r.pw*k; r.rw-=r.rw*k; r.pv-=r.pv*k; r.rv-=r.rv*k; r.inT=1; return;} // guide rails
  if(r.inT){r.inT=0; r.pv+=W.exit*(sd.up?1:0.6);} // onto the rope at full speed
  if(sd.tw){const s=r.s, s0=s-(r.speed>0?1:-1)*v*dt; for(const t of sd.tw)if((s0-t)*(s-t)<0){ // over a sheave train
    let k=1; while(k<sd.cum.length-1&&sd.cum[k]<t)k++; const P=sd.pts, i0=Math.max(1,k-3), i1=Math.min(P.length-1,k+3);
    const sl=(A,B)=>(B.y-A.y)/Math.max(0.1,Math.hypot(B.x-A.x,B.z-A.z)), bend=Math.abs(Math.atan(sl(P[i1-1],P[i1]))-Math.atan(sl(P[i0-1],P[i0])));
    r.pv+=(W.tower+W.bend*bend)*(r.speed>0?1:-1)*(((t*7.3)%2)<1?1:-0.7); r.rv+=W.tower*0.4*((t*3.1)%2<1?1:-1);}}
  const w2=9.81/(r.gond?W.lenG:W.len), w=Math.sqrt(w2), c=2*W.damp*w, ph=r.ph, T=W.t;
  const gust=W.wind*(Math.sin(T*0.61+ph)*0.6+Math.sin(T*1.33+ph*2.1)*0.4)*(0.6+0.4*Math.sin(T*0.13+ph*0.5)); // slow gusts, different on every chair
  r.pv+=(-w2*r.pw-c*r.pv+a/(r.gond?W.lenG:W.len)+gust*0.5)*dt; r.pw+=r.pv*dt; r.rv+=(-w2*r.rw-c*r.rv+gust)*dt; r.rw+=r.rv*dt;
  r.pw=Math.max(-0.2,Math.min(0.2,r.pw)); r.rw=Math.max(-0.12,Math.min(0.12,r.rw));}
function liftArcPose(r,out){ // position on the half circle round a bullwheel; returns the travel direction in _rf
  const sd=r.sd, top=r.s>0, n=sd.pts.length, E=top?sd.pts[n-1]:sd.pts[0], F=top?sd.pts[n-2]:sd.pts[1], O=top?sd.other.pts[sd.other.pts.length-1]:sd.other.pts[0];
  _ra.addVectors(E,O).multiplyScalar(0.5); const ux=E.x-_ra.x, uz=E.z-_ra.z, fl=Math.hypot(E.x-F.x,E.z-F.z)||1, fx=(E.x-F.x)/fl, fz=(E.z-F.z)/fl, g=Math.hypot(ux,uz)||1;
  const th=Math.min(Math.PI,r.arc/g), c=Math.cos(th), sn=Math.sin(th);
  out.set(_ra.x+ux*c+fx*g*sn,E.y+(O.y-E.y)*th/Math.PI,_ra.z+uz*c+fz*g*sn); _rf.set(-ux*sn+fx*g*c,0,-uz*sn+fz*g*c).normalize(); return g*Math.PI;}
// how fast a chair moves for its distance from the bullwheel (1 = rope speed): quads slow to 0.3 over the last 22 m; gondola cabins
// (which used to go through the station at full rope speed, 5.5 m/s past the loading spot) creep at 0.15 (0.8 m/s) from the loading
// spot in, slowing over the 14 m before it like a real detachable station. liftEta in 59_lift_ride integrates the same curve.
function liftDet(gond,de){ const LS=LIFTF.loadS; return gond?0.15+0.85*THREE.MathUtils.smoothstep(de,LS,LS+14):0.3+0.7*THREE.MathUtils.smoothstep(de,4,22);}
const liftDetEnd=gond=>gond?LIFTF.loadS+14:22;
// which way is outboard (away from the other rope) in a chair's own frame on this side: +1 = +x. Same for both sides of a loop
// (the chair turns round with the direction of travel), cached on the side.
function liftHx(sd){ if(sd.hx)return sd.hx; const O=sd.other; if(!O||sd.pts.length<2||!O.pts.length)return sd.hx=1;
  const k=Math.floor(sd.pts.length/2), A=sd.pts[Math.max(0,k-1)], B=sd.pts[k]; let best=Infinity, Q=O.pts[0]; for(const p of O.pts){const d=(p.x-B.x)**2+(p.z-B.z)**2; if(d<best){best=d; Q=p;}}
  const f=Math.sign(sd.dirSign||1), fx=(B.x-A.x)*f, fz=(B.z-A.z)*f, ox=B.x-Q.x, oz=B.z-Q.z; // chair local +x is (fz,0,-fx) in the world
  return sd.hx=(ox*fz-oz*fx)>=0?1:-1;}
function updateLifts(dt){ camera.updateMatrixWorld(); _lpm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); _lfr.setFromProjectionMatrix(_lpm); updateTerms(dt);
  let ic=0,ig=0,ir=0,irF=0; const spK=LIFTF.speed, LS=LIFTF.loadS; LIFT_SWING.t+=dt;
  // v30 draw only what can be seen: a chair is kept when it is inside the view (with a margin for the camera moving after this) and within LIFTF.drawFar,
  // or close enough to throw a shadow into view; seated riders past LIFTF.riderFar (under a pixel) are left out. Instanced meshes are never culled by three,
  // so every chair on the map used to be drawn twice (scene + shadow) wherever you were: ~3M triangles a frame.
  const cp=camera.position, keep2=(Q.shadowR+25)**2, far2=LIFTF.drawFar**2, rf2=LIFTF.riderFar**2, cn2=LIFTF.chairNear**2;
  if(_chairModel)for(const S of _chairModel.all)S.n=0;
  riders.forEach(r=>{let sd=r.sd; const de=r.arc!=null?0:Math.min(r.s,sd.len-r.s), det=liftDet(r.gond,de); // detachable grips slow the chair to walking pace at the terminals
    const v=Math.abs(r.speed)*spK*det*dt;
    if(r.arc!=null){ r.arc+=v; const L=liftArcPose(r,_rp); if(r.arc>=L){const over=r.arc-L, top=r.s>0, to=sd.other; r.arc=null; r.sd=sd=to; r.speed=-r.speed; r.s=top?to.len-over:over; if(!top)liftChairUp(r);}}
    else { const s0=r.s; r.s+=r.speed>0?v:-v;
      if(sd.up){ if(s0<LS&&r.s>=LS)liftLoad(r); if(s0<sd.len-LS&&r.s>=sd.len-LS)liftUnload(r); }
      if(sd.other&&(r.s>sd.len||r.s<0)){ r.arc=r.s>sd.len?r.s-sd.len:-r.s; r.s=r.s>sd.len?sd.len:0; } else if(!sd.other)r.s=(r.s+sd.len)%sd.len; }
    if(r.arc!=null){ liftArcPose(r,_rp); _rq.setFromAxisAngle(Y,Math.atan2(_rf.x,_rf.z)); }
    else { let k=1;while(k<sd.cum.length-1&&sd.cum[k]<r.s)k++;
      const A=sd.pts[k-1],B=sd.pts[k],u=(r.s-sd.cum[k-1])/Math.max(1e-6,sd.cum[k]-sd.cum[k-1]);
      _rp.copy(A).lerp(B,u); _rp.y-=chairDip(r); const fwd=r.speed>0?1:-1; _rq.setFromAxisAngle(Y,Math.atan2((B.x-A.x)*fwd,(B.z-A.z)*fwd)); }
    const d2=_rp.distanceToSquared(cp); if(dt>0&&(d2<LIFT_SWING.far2||r.player||r.arc!=null||de<LIFT_SWING.rail))liftSwing(r,sd,v/dt,de,dt); if(r.pw||r.rw){ /* past ~600 m a chair is a few pixels: its swing waits where it is */_rsq.setFromEuler(_rse.set(r.pw,0,r.rw)); _rq.multiply(_rsq);} // hang from the grip: swing about it
    _rm.compose(_rp,_rq,_rs); if(r.player)liftSeat(r,_rp,_rq);
    if(!r.player&&d2>keep2){ if(d2>far2)return; _lsp.center.copy(_rp); _lsp.radius=6+0.02*Math.sqrt(d2); if(!_lfr.intersectsSphere(_lsp))return; }
    if(r.gond)_cabs.setMatrixAt(ig++,_rm); else {if(_chairModel){const nr=d2<cn2, CM=_chairModel[r.ns]||_chairModel[4], set=liftHx(sd)>0?(nr?CM.A.hi:CM.A.lo):(nr?CM.B.hi:CM.B.lo), k=set.n++; liftBarEase(r,de,dt); const bm=r.bar<0.999?_rmb.multiplyMatrices(_rm,liftBarM(r.bar)):_rm; for(const m of set)m.setMatrixAt(k,m.userData.bar?bm:_rm);} _chairs.setMatrixAt(ic++,_rm); if(d2>rf2&&!r.player)return; for(const st of r.seats){const near=d2<LIFTR.near*LIFTR.near, T=near?_rtop:_rtopF, L=near?_rlow:_rlowF, k=near?ir++:irF++; _rm2.makeTranslation(st.x,0,0).premultiply(_rm); T.setMatrixAt(k,_rm2); L.setMatrixAt(k,_rm2); if(T.instanceColor&&T.userData.c?.[k]!==st.col){T.setColorAt(k,_rcol.setHex(st.col)); (T.userData.c||(T.userData.c=[]))[k]=st.col; T.instanceColor.needsUpdate=true;}}}});
  if(_chairModel)for(const S of _chairModel.all){for(const m of S){m.count=S.n; m.visible=S.n>0; m.instanceMatrix.needsUpdate=true;}}
  _chairs.count=ic; _cabs.count=ig; _chairs.instanceMatrix.needsUpdate=_cabs.instanceMatrix.needsUpdate=true; _rtop.count=_rlow.count=ir; _rtopF.count=_rlowF.count=irF;
  for(const m of [_rtop,_rlow,_rtopF,_rlowF])m.instanceMatrix.needsUpdate=true;
}
