// ---------- SUPERPIPE: a 22 ft competition halfpipe (Kyle 11-26 "there's no superpipe"), an editor object (F4) that replaces the snow under it ----------
// Shape across the pipe (d = distance past the edge of the flat bottom): flat floor, a round transition of radius p.trans that steepens
// to p.vert° (90 = true vert), then a straight vert face up to the coping, a flat deck,
// v27g (11-26): true vert, coping lip, snow drag + leg pumping, pipe trick names, hand drag + pipe stance, 55 m exit run-out
// then an outer berm down to the natural snow. Along the pipe the floor is a straight line fitted to the slope (or p.pitch°),
// dug p.dig m into it; a drop-in ramp at the top, the walls taper away at the bottom. H() asks pipeH() to replace the snow here,
// so the physics rides exactly the surface the pipe mesh draws. Riding (wall launches, air swing, tricks) is in 63_superpipe_ride.
const PIPE={list:[],skip:false,info:{o:null,u:0,v:0,d:0,side:1,ang:0,kap:0,fl:0,cop:0,ws:1,inner:false}};
const PIPE_DEF={drift:0.1,land:1,inset:0.3,pump:1,swing:1,line:0.35,lineAng:60,upAng:65,rate:4,stroke:0.55,ice:2,amp:60,grip:1,stance:1,drag:1};
const PIPEF=sysStore('baldy.pipe',PIPE_DEF);
// The physics rides a heightfield, which can't stand at 90°, so its arc stops at PIPE_VPHYS° and the last metre is a straight face that
// steep (the snow you ride is never more than ~5 cm from the drawn wall). The mesh draws the real shape: each row is placed at the
// height the physics gives it, but across the pipe where the true p.vert° wall has that height, so a 90° pipe looks and launches vertical.
const PIPE_VPHYS=86;
function pipeDims(o){const p=o.p, P=o.P={}, am=Math.min(PIPE_VPHYS,p.vert)*Math.PI/180, r=p.trans; P.lip=p.lip??0.15; P.lipT=0.1+P.lip*0.4;
  {const av=Math.min(90,p.vert)*Math.PI/180, ha=r*(1-Math.cos(av)); P.amV=av; if(p.wall<=ha){const a=Math.acos(1-p.wall/r); P.amV=a; P.hArcV=p.wall; P.dTopV=r*Math.sin(a);} else {P.hArcV=ha; P.dTopV=r*Math.sin(av)+(p.wall-ha)/Math.max(1e-9,Math.tan(av));}}
  P.W2=p.flat/2; P.r=r; P.wall=p.wall; P.am=am; P.L=p.len; P.E=p.entry; P.Lo=20; P.deck=p.deck; P.tb=Math.tan(Math.max(15,p.berm)*Math.PI/180);
  const hArc=r*(1-Math.cos(am));
  if(p.wall<=hArc){const a=Math.acos(1-p.wall/r); P.dArc=r*Math.sin(a); P.dTop=P.dArc; P.am=a;} else {P.dArc=r*Math.sin(am); P.dTop=P.dArc+(p.wall-hArc)/Math.tan(am);}
  P.hArc=Math.min(p.wall,hArc); P.dDeck=P.dTop+p.deck; P.dOut=P.dDeck+(p.wall+p.dig+2)/P.tb;
  P.u0=-P.E-12; P.u1=P.L+P.Lo+55; /* a long run-out: the dug floor rises back to the snow gently enough that an 18+ m/s exit stays on the ground */ P.fit=null;
  o.box=[P.u0,P.u1,-(P.W2+P.dOut+1),P.W2+P.dOut+1]; o.R=Math.hypot(Math.max(-P.u0,P.u1),P.W2+P.dOut)+3;}
// the natural snow under the pipe (H without any pipe)
function pipeBase(x,z){PIPE.skip=true; const h=H(x,z); PIPE.skip=false; return h;}
// fit the floor line to the slope under the pipe's centre line (least squares), or hold p.pitch°
function pipeFit(o){const P=o.P, p=o.p, s=Math.sin(o.rot), c=Math.cos(o.rot); let n=0,su=0,sy=0,suu=0,suy=0;
  for(let u=0;u<=P.L;u+=4){const y=pipeBase(o.x+u*s,o.z+u*c); n++; su+=u; sy+=y; suu+=u*u; suy+=u*y;}
  let b=(n*suy-su*sy)/Math.max(1e-6,n*suu-su*su); if(p.pitch>0)b=-Math.tan(p.pitch*Math.PI/180); const a=(sy-b*su)/n;
  P.fit={a:a-p.dig,b,dig:p.dig}; P.pitchDeg=Math.atan(-b)*180/Math.PI; return P.fit;}
// cross-section height above the floor at d past the flat (0 on the floor), its wall angle and curvature
function pipeProf(P,d,out){
  if(d<=0){out.h=0;out.ang=0;out.kap=0;return out;}
  if(d<P.dArc){const sa=d/P.r, ca=Math.sqrt(Math.max(0,1-sa*sa)); out.h=P.r*(1-ca); out.ang=Math.asin(Math.min(1,sa)); out.kap=1/P.r; return out;}
  if(d<P.dTop){out.h=P.hArc+(d-P.dArc)*Math.tan(P.am); out.ang=P.am; out.kap=0; return out;}
  out.h=P.wall; out.ang=0; out.kap=0; return out;}
const _pp={h:0,ang:0,kap:0};
// where across the pipe the drawn (true-vert) wall reaches the height the physics wall has at d
function pipeDV(P,d){ if(d<=0)return d; if(d>=P.dTop)return d+(P.dTopV-P.dTop)*(1-sstep(P.dTop,P.dDeck,d));
  const h=pipeProf(P,d,_pp).h; if(h<=P.hArcV){const r=P.r; return r*Math.sin(Math.acos(Math.min(1,1-h/r)));} return Math.min(P.dTopV,P.r*Math.sin(P.amV)+(h-P.hArcV)/Math.max(1e-9,Math.tan(P.amV)));}
// full pipe surface at (u,v) over natural snow T; fills PIPE.info for the physics
function pipeSurf(o,u,v,T){const P=o.P, F=P.fit||pipeFit(o), av=Math.abs(v), d=av-P.W2, I=PIPE.info;
  const fl=F.a+F.b*u, ws=u<=P.L?1:1-sstep(P.L,P.L+P.Lo,u);
  // top: a drop-in ramp climbs from the floor to the natural slope while the walls taper down into it, so you ride straight in from above
  const k=u<0?sstep(0,-P.E,u):0, floorE=fl+F.dig*k, deckY=fl+P.wall*ws+(F.dig-P.wall*ws)*k;
  pipeProf(P,d,_pp); let s;
  if(d<P.dDeck){s=d>=P.dTop?Math.max(floorE,deckY):Math.max(floorE,Math.min(fl+_pp.h*ws,deckY));}
  else {const O=deckY-(d-P.dDeck)*P.tb; s=O+Math.max(0,T-O)*sstep(P.dDeck,P.dDeck+3,d);}
  const wu=u<0?sstep(P.u0,-P.E,u):1-sstep(P.L+P.Lo,P.u1,u), wv=1-sstep(P.dOut-3,P.dOut,d);
  I.o=o; I.u=u; I.v=v; I.d=d; I.side=v<0?-1:1; I.fl=fl; I.cop=deckY; I.ws=ws; I.ang=_pp.ang*(ws>0.5?1:ws*2); I.kap=_pp.kap*ws; I.dTop=P.dTop;
  I.inner=d<P.dDeck&&u>-2&&u<P.L+P.Lo*0.6&&ws>0.25; // the part with real walls: wall launches, air swing, along-the-pipe heading
  return T+(s-T)*wu*wv;}
function pipeObj(x,z){ if(!PIPE.list.length||typeof ED==='undefined')return null; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return null;
  for(const o of l){if(o.t!=='pipe'||!o.P)continue; const [u,v]=edLocal(o,x,z), b=o.box; if(u>b[0]&&u<b[1]&&v>b[2]&&v<b[3])return o;} return null;}
// H() hook: the pipe replaces the natural snow inside its footprint
function pipeH(x,z,h){ if(PIPE.skip||!PIPE.list.length)return h; const o=pipeObj(x,z); if(!o)return h; const [u,v]=edLocal(o,x,z); return pipeSurf(o,u,v,h);}
// where you are in a pipe (PIPE.info, shared: copy what you keep), or null outside the walled part
function pipeAt(x,z){const o=pipeObj(x,z); if(!o)return null; const [u,v]=edLocal(o,x,z); pipeSurf(o,u,v,pipeBase(x,z)); return PIPE.info.inner?PIPE.info:null;}
// normals inside the pipe come from a tight stencil: a 3 m average across a 6 m transition would be meaningless
function pipeNormal(x,z,out,e){const o=pipeObj(x,z); if(!o)return false; const [u,v]=edLocal(o,x,z), P=o.P; if(Math.abs(v)-P.W2>P.dDeck+1||u<-P.E-2||u>P.L+P.Lo+2)return false;
  const k=Math.min(e,0.1); const hx=(H(x+k,z)-H(x-k,z))/(2*k), hz=(H(x,z+k)-H(x,z-k))/(2*k); out.set(-hx,1,-hz).normalize(); return true;}
// patch hook: under the pipe the 1.5 m detail patch drops out of sight below the pipe's own mesh
function pipePatch(x,z,hb){const o=pipeObj(x,z); if(!o)return null; const [u,v]=edLocal(o,x,z), P=o.P, F=P.fit||pipeFit(o), d=Math.abs(v)-P.W2;
  if(u<P.u0+1||u>P.u1-1||d>P.dOut-0.5)return null; const fade=Math.min(1,(P.dOut-0.5-d)/3, (u-P.u0-1)/6, (P.u1-1-u)/6);
  return d<P.dDeck+0.5&&u>-P.E&&u<P.L+P.Lo?Math.min(F.a+F.b*u,hb)-0.8:hb-0.8*fade;}
// the far terrain (the 15 m Baldy mesh, or the open world's streamed nodes) is the natural slope, which would bury the dug pipe
// wherever the detail patch doesn't reach: drop it under every pipe, and put it back where a pipe was moved away from
function pipeTerrainSync(){ const sig=PIPE.list.map(o=>[o.x,o.z,o.rot,JSON.stringify(o.p)].join()).join('|');
  if(typeof farMesh!=='undefined'&&farMesh&&(farMesh.userData.pipeSig||'')!==sig){farMesh.userData.pipeSig=sig;const a=farMesh.geometry.attributes.position, y0=farMesh.userData.y0||(farMesh.userData.y0=Float32Array.from({length:a.count},(_,k)=>a.getY(k))); let ch=false;
    for(let k=0;k<a.count;k++){const x=a.getX(k), z=a.getZ(k), pp=PIPE.list.length?pipePatch(x,z,y0[k]+0.45):null, y=pp!=null?Math.min(y0[k],pp-0.45):y0[k]; if(y!==a.getY(k)){a.setY(k,y); ch=true;}}
    if(ch){a.needsUpdate=true; farMesh.geometry.computeBoundingSphere();}}
  const old=typeof WT!=='undefined'&&WT.root?WT.pipeSig||'':sig; if(old!==sig){WT.pipeSig=sig;const boxes=[...old.split('|'),...sig.split('|')].filter(Boolean).map(s=>s.split(',').map(Number)).map(([x,z])=>[x,z]), R=420; // rebuild every node near a pipe, old or new
    const walk=nd=>{ if(!boxes.some(([x,z])=>x>nd.x0-R&&x<nd.x0+nd.size+R&&z>nd.z0-R&&z<nd.z0+nd.size+R))return;
      if(nd.mesh){const vis=nd.mesh.visible; scene.remove(nd.mesh); nd.mesh.geometry.dispose(); nd.mesh=null; WT.nodes--; wtBuild(nd); nd.mesh.visible=vis;} if(nd.kids)nd.kids.forEach(walk);}; walk(WT.root);}}
// the pipe's own mesh: rows follow the cross-section by arc length (25-30 cm on the transitions, a few cm up the vert), so the
// walls are smooth and the coping is a sharp edge; the height at every vertex is H() itself, exactly what you ride
const _pipeDye=new THREE.Color(0x2f62d0);
function pipeMesh(o){ if(!o.P)pipeDims(o); const P=o.P; if(!P.fit)pipeFit(o); const ds=[]; // d past the flat, one side
  for(let d=-P.W2;d<0;d+=0.5)ds.push(d); const da=0.28/P.r; for(let a=0;a<P.am;a+=da)ds.push(P.r*Math.sin(a));
  for(let i=0;i<=8;i++)ds.push(i===8?P.dTop:P.dArc+(P.dTop-P.dArc)*i/8); const iTop=ds.length-1; // the last vert row: the lip rows go right after it
  // the coping lip: a lip of hard snow that hangs P.lip m out over the vert (rows fold back inward: dv = how far the row sits
  // back toward the floor from the top of the vert, dy = its height under the deck), then the deck behind it
  const lipT=P.lipT, lipRows=P.lip>0.01?[[P.lip*0.55,lipT*0.85],[P.lip,lipT*0.45],[P.lip*0.9,0.02],[P.lip*0.45,-0.006]]:[]; // underside, nose, top, back onto the deck
  const nLip=lipRows.length; ds.push(P.dTop+0.04,P.dTop+0.22); for(let d=P.dTop+0.5;d<P.dDeck;d+=0.5)ds.push(d);
  for(let d=P.dDeck;d<=P.dOut+1;d+=0.6)ds.push(d);
  const half=[]; for(let j=0;j<ds.length;j++){half.push({d:ds[j]}); if(j===iTop)for(const [dv,dy] of lipRows)half.push({d:P.dTop,lip:[dv,dy]});}
  const rows=[...half.slice(1).reverse().map(r=>({...r,sg:-1})),...half.map(r=>({...r,sg:1}))], vs=rows.map(r=>r.sg*(r.d+P.W2)), us=[]; for(let u=P.u0;u<=P.u1;u+=0.6)us.push(u);
  const nu=us.length, nv=vs.length, n=nu*nv, s=Math.sin(o.rot), c=Math.cos(o.rot);
  const pos=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),sf=new Float32Array(n*3),cu=new Float32Array(n*2), nv3=new THREE.Vector3(), tc=new THREE.Color();
  const arc=new Float32Array(nv); for(let j=1;j<nv;j++){const a=pipeProf(P,rows[j-1].d,{}).h, b=pipeProf(P,rows[j].d,{}).h; arc[j]=arc[j-1]+Math.hypot(vs[j]-vs[j-1],b-a)+(rows[j].lip||rows[j-1].lip?0.05:0);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i, u=us[i], v=vs[j], R=rows[j], d=R.d, sg=R.sg, x=o.x+u*s+v*c, z=o.z+u*c-v*s;
    const wsu=u<=P.L?1:1-sstep(P.L,P.L+P.Lo,u), inW=u>-P.E*0.3&&wsu>0.02; // true vert and the lip only where the pipe has full walls
    let y=H(x,z)+0.02, dv=d; if(inW&&d>0){const kw=Math.min(1,wsu*1.5); dv=d+(pipeDV(P,d)-d)*kw;
      if(nLip&&d>P.dArc*0.9&&d<=P.dTop&&!R.lip){const vt=sg*(P.dTop+P.W2), yc=H(o.x+u*s+vt*c,o.z+u*c-vt*s)+0.02; y=Math.min(y,yc-lipT*kw);} // the vert ends under the lip
      if(R.lip){const L=R.lip[0]*Math.min(1,wsu*1.5); dv=P.dTopV-L; y=H(x,z)+0.02-R.lip[1]*Math.min(1,wsu*1.5);}}
    else if(R.lip)y=H(x,z)+0.02;
    const vv=sg*(dv+P.W2), xd=o.x+u*s+vv*c, zd=o.z+u*c-vv*s;
    pos[k*3]=xd; pos[k*3+1]=y; pos[k*3+2]=zd; uv[k*2]=xd/5; uv[k*2+1]=zd/5;
    normalAt(x,z,nv3,0.1); terrainColor(x,z,nv3,tc,0); if((d>P.dTop&&d<P.dTop+0.3||R.lip)&&u>-2&&u<P.L)tc.lerp(_pipeDye,0.65); else if(d>0&&d<P.dTop)tc.multiplyScalar(0.97+0.03*nv3.y); // blue dye along the coping, like a real pipe
    col[k*3]=tc.r; col[k*3+1]=tc.g; col[k*3+2]=tc.b; sf[k*3]=0.9; sf[k*3+1]=0; sf[k*3+2]=0; cu[k*2]=arc[j]/0.9; cu[k*2+1]=u/6;} // cutter lines run down the pipe
  const idx=new Uint32Array((nu-1)*(nv-1)*6); let q=0; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,bb=a+1,cc=a+nu,dd=cc+1; idx[q++]=a;idx[q++]=bb;idx[q++]=cc;idx[q++]=bb;idx[q++]=dd;idx[q++]=cc;}
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.BufferAttribute(col,3)); geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.setAttribute('surf',new THREE.BufferAttribute(sf,3)); geo.setAttribute('cuv',new THREE.BufferAttribute(cu,2)); geo.setIndex(new THREE.BufferAttribute(idx,1)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,snowMat); m.receiveShadow=true; m.castShadow=true; return m;}
