// ---------- TOWNS: Ketchum, Sun Valley Village, Hailey, Bellevue (OpenStreetMap streets + buildings, streamed with distance LOD) ----------
// Starts: each town drops you in your car on its main street, nose along the road.
const TOWNS={ketchum:{n:'Ketchum',ll:[43.6812,-114.3637]}, village:{n:'Sun Valley Village',ll:[43.6966,-114.3530]}, hailey:{n:'Hailey',ll:[43.5199,-114.3153]}, bellevue:{n:'Bellevue',ll:[43.4640,-114.2605]}};
const MAINROADS=['trunk','primary','secondary','tertiary'];
// nearest point on a road of the given classes: [x, z, yaw along the road]
function roadNear(x,z,classes){ let best=null,bd=1e18; if(!WLD.osm)return null;
  for(const r of WLD.osm.roads){ if(classes&&!classes.includes(r.k))continue; const p=r.p;
    for(let i=2;i<p.length;i+=2){const ax=p[i-2]/10,az=p[i-1]/10,bx=p[i]/10,bz=p[i+1]/10,dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),qx=ax+dx*t,qz=az+dz*t,d=(qx-x)**2+(qz-z)**2;
      if(d<bd){bd=d; best=[qx,qz,Math.atan2(dx,dz),r];}}}
  return best;}
function townStarts(){ for(const [k,T] of Object.entries(TOWNS)){const [x,z]=lonlat(T.ll[0],T.ll[1]), r=roadNear(x,z,MAINROADS)||roadNear(x,z); if(!r)continue;
  // pull over to the right-hand lane
  const off=Math.min(3,(r[3].w||8)*0.25); T.x=r[0]-Math.cos(r[2])*off; T.z=r[1]+Math.sin(r[2])*off; T.yaw=r[2]; starts['town_'+k]=[T.x,T.z];}}
function townCar(k){const T=TOWNS[k]; if(!T||T.x==null)return; if(CAR.in)carLeave(false);
  CAR.x=T.x; CAR.z=T.z; CAR.yaw=T.yaw; CAR.y=H(T.x,T.z); CAR.v=0; starts.car=[T.x,T.z]; start('car'); carEnter(); flash(T.n,'W/S drive · A/D steer · G get out',2200);}
// ----- streamed town tiles: every 512 m tile holds its buildings + road pieces, built on demand, two levels of detail -----
// near (< TT.near): walls with windows (shader, from a per-vertex wall coordinate), pitched snow roofs with eaves, plowed roads
//   with snowbanks; far (< TT.far): plain boxes + roof caps and flat road ribbons; past TT.far nothing. Tiles not seen for a while are freed.
const TT=window.__tt={flow:{value:0}, tile:512, near:1100, far:7500, budget:3, job:null, tiles:new Map(), grid:new Map(), gs:24, bld:null, ready:false, built:0, ms:0, mats:null, night:{value:0}};
function ttKey(i,j){return i+','+j;}
function ttDrop(){this.array=null;} // BufferAttribute.onUpload callback
// packed vertex data (GPU memory): normals as 4 signed bytes, colours as 4 half floats (keeps the >1 water/ice colours); 4 wide keeps
// every attribute 4-byte aligned, which Metal needs without a conversion copy
function ttN(A){const o=new Int8Array(A.length/3*4); for(let i=0,j=0;i<A.length;i+=3,j+=4){o[j]=Math.round(A[i]*127); o[j+1]=Math.round(A[i+1]*127); o[j+2]=Math.round(A[i+2]*127);} return new THREE.BufferAttribute(o,4,true);}
function ttC(A,F){const o=new Uint16Array(A.length/3*4), h=THREE.DataUtils.toHalfFloat, one=h(1); for(let i=0,j=0;i<A.length;i+=3,j+=4){o[j]=h(A[i]); o[j+1]=h(A[i+1]); o[j+2]=h(A[i+2]); o[j+3]=F?h(F[i/3]):one;} // alpha = roof flag (1 plain, 0.5 standing seam, 0 lamp)
  const a=new THREE.BufferAttribute(o,4); a.isFloat16BufferAttribute=true; return a;}
// window layout per style (v56): the wall shader paints glass/mullions/night light from these numbers, 25_towns puts the Blender casings on the same rects
const WIN_HS=Array.from({length:16},(_,st)=>{const f=x=>x-Math.floor(x); return [f(Math.sin(st*12.9898)*43758.5),f(Math.sin(st*78.233)*12345.6),f(Math.sin(st*39.17)*24680.1)];});
function winRects(st,wl,base,wallH){ if(!(st>0))return []; const [h1,h2,h3]=WIN_HS[st], bay=2.4+1.4*h1, fh=2.9+0.5*h2, ww=0.38+0.3*h3, wh=0.42+0.22*h1, sill=0.25+0.1*h2;
  const nb=Math.max(Math.floor((wl-0.7)/bay),wl>=1.5?1:0), ox=(wl-nb*bay)*0.5, org=Math.max(base,0.4), out=[];
  for(let k=0;org+(k+sill+wh)*fh<=wallH-0.05;k++){ if(k===0&&st>=7)continue; for(let i=0;i<nb;i++)out.push([ox+(i+0.5)*bay, org+(k+sill+wh/2)*fh, ww*bay, wh*fh, h3>=0.5]);}
  return out;}
const KIT=window.__kit={near:170,hi:55,capHi:900,capLo:3500,every:0.35,parts:null,lo:null,pool:null,loading:false,W:0.09,n:0,lampMats:new Set()};
async function townKitLoad(){ if(KIT.parts||KIT.loading)return; KIT.loading=true;
  try{const [A,B]=await Promise.all([gltfParts('models/town_kit.json'),gltfParts('models/town_kit_lod1.json')]); KIT.parts=A; KIT.lo=B;}catch(e){console.warn('town kit not loaded',e);}}
// the casings near you (v56): one shared pool per piece and material (full model within KIT.hi m, LOD1 to KIT.near m), refilled every
// KIT.every s from the windows of the near tiles (t.kw); dark-trim windows tinted per instance. Per tile meshes put 9M triangles on screen.
const _kM=new THREE.Matrix4(), _kQ=new THREE.Quaternion(), _kS=new THREE.Vector3(), _kP=new THREE.Vector3(), _kY=new THREE.Vector3(0,1,0), _kC=new THREE.Color();
// kinds in t.kw entries [x,y,z,yaw,w,h,dark,kind,colour]: 0 window, 1 front door (Blender leaf + casing), 2 garage door, 3 porch lantern
const KIT_USE={win_side:[0,1],win_head:[0,1],win_sill:[0],door_leaf:[1],garage_door:[2],porch_lamp:[3],shutter:[4],flower_box:[5],roof_cornice:[6],icicles:[7]};
function townKitPool(){ if(KIT.pool||!KIT.parts)return KIT.pool; const mk=(set,cap)=>set.filter(P=>KIT_USE[P.node]).map(P=>{const per=P.node==='win_side'||P.node==='shutter'?2:1, n=per*cap, im=new THREE.InstancedMesh(P.geo,P.mat,n);
    im.count=0; im.frustumCulled=false; im.castShadow=set===KIT.parts; im.receiveShadow=true; im.userData.piece=P.node; im.userData.use=KIT_USE[P.node]; const mn=P.mat.name; im.userData.tint=mn==='Trim'?1:mn==='DoorPaint'||mn==='ShutterPaint'?2:0;
    if(im.userData.tint)im.setColorAt(0,_kC.setScalar(1)); if(mn==='LampGlass'){P.mat.emissive=new THREE.Color(1,0.78,0.48); KIT.lampMats.add(P.mat);} scene.add(im); return im;});
  return KIT.pool={hi:mk(KIT.parts,KIT.capHi),lo:mk(KIT.lo,KIT.capLo),t:0};}
function townKitPut(im,q){ const [x,y,z,yaw,w,h,trimC,kind=0,col]=q, W=KIT.W, u=im.userData; if(!u.use.includes(kind))return; _kQ.setFromAxisAngle(_kY,yaw); const tx=Math.cos(yaw), tz=-Math.sin(yaw);
  const put=(dx,dy,sx,sy)=>{ if(u.k>=im.instanceMatrix.count)return; _kP.set(x+tx*dx,y+dy,z+tz*dx); _kS.set(sx,sy,1); im.setMatrixAt(u.k,_kM.compose(_kP,_kQ,_kS));
    if(u.tint===1)im.setColorAt(u.k,_kC.set(typeof trimC==='number'?trimC:0xffffff)); else if(u.tint===2)im.setColorAt(u.k,_kC.set(col||0xffffff)); u.k++;};
  const pc=u.piece; if(pc==='win_side'){put(-(w/2+W/2),0,1,h+0.02); put(w/2+W/2,0,1,h+0.02);} else if(pc==='win_head')put(0,h/2+0.01,w+2*W+0.06,1);
  else if(pc==='win_sill')put(0,-h/2-0.005,w+2*W+0.1,1); else if(pc==='door_leaf')put(0,0,w,h/2.1); else if(pc==='garage_door')put(0,0,w,h);
  else if(pc==='shutter'){put(-(w/2+W+0.23),0,1,h+0.04); put(w/2+W+0.23,0,1,h+0.04);} else if(pc==='flower_box')put(0,-h/2-0.16,w+2*W,1); else if(pc==='roof_cornice')put(0,0,w,1); else put(0,0,1,1);}
function townKitUpdate(dt,cx,cz){ const P=townKitPool(); if(!P)return; for(const m of KIT.lampMats)m.emissiveIntensity=2.2*TT.night.value*TOWN.glow;
  P.t-=dt; if(P.t>0)return; P.t=KIT.every; const n2=KIT.near*KIT.near, h2=KIT.hi*KIT.hi; for(const m of [...P.hi,...P.lo])m.userData.k=0; let nh=0,nl=0;
  for(const t of TT.tiles.values()){ if(!t.kw||!t.near||!t.near[0]?.visible||Math.abs(t.x-cx)>TT.tile/2+KIT.near||Math.abs(t.z-cz)>TT.tile/2+KIT.near)continue;
    for(const q of t.kw){ const d2=(q[0]-cx)**2+(q[2]-cz)**2; if(d2>n2)continue; const hi=d2<h2; if(hi?nh>=KIT.capHi:nl>=KIT.capLo)continue; if(hi)nh++; else nl++; for(const im of hi?P.hi:P.lo)townKitPut(im,q);}}
  for(const im of [...P.hi,...P.lo]){im.count=im.userData.k; im.visible=im.count>0&&!window.__townHide; im.instanceMatrix.needsUpdate=true; if(im.instanceColor)im.instanceColor.needsUpdate=true;}
  KIT.n=nh+nl;}
function townsInit(){ townKitLoad(); if(!WLD.osm)return; const O=WLD.osm, T=TT.tile;
  const tileOf=(x,z)=>{const i=Math.floor(x/T), j=Math.floor(z/T), k=ttKey(i,j); return TT.tiles.get(k)||TT.tiles.set(k,{i,j,x:(i+0.5)*T,z:(j+0.5)*T,bld:[],roads:[],rivers:[],near:null,far:null,lod:0,seen:0}).get(k);};
  // buildings: footprint in metres, centroid, orientation, ground; outward (counter-clockwise seen from above, +y up) ring order
  TT.bld=O.bld.map((b,id)=>{let p=[]; for(let i=0;i<b.p.length;i+=2)p.push([b.p[i]/10,b.p[i+1]/10]); p=stationClear(p); if(!p)return null; // lift stations keep clear (below)
    let a=0; for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length]; a+=q[0]*r[1]-r[0]*q[1];} if(a<0)p.reverse(); // z points south: positive area = clockwise on the map = outward normals with this winding
    let cx=0,cz=0; for(const q of p){cx+=q[0];cz+=q[1];} cx/=p.length; cz/=p.length;
    if(realLodgeDrop(cx,cz,b.n))return null; // a 1:1 Blender lodge stands here (25c_real_lodges)
    const LM=LANDMARK[b.n], B={id,p,cx,cz,h:LM?LM.h:b.h,r:LM&&LM.roof?{flat:0,gable:1,hip:2}[LM.roof]:b.roof?b.roof[3]:b.r,t:b.t,a:b.a,n:b.n,roof:b.roof,lm:LM}; tileOf(cx,cz).bld.push(B);
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const q of p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);} B.box=[x0,z0,x1,z1];
    for(let gi=Math.floor(x0/TT.gs);gi<=Math.floor(x1/TT.gs);gi++)for(let gj=Math.floor(z0/TT.gs);gj<=Math.floor(z1/TT.gs);gj++){const k=ttKey(gi,gj);(TT.grid.get(k)||TT.grid.set(k,[]).get(k)).push(B);}
    return B;}).filter(Boolean);
  // roads: split into runs of consecutive points inside one tile (each run carries one overlap point so pieces join)
  // winter: dirt tracks and every road inside a ski area (Baldy's summer service roads, Dollar's) are under the snow, not plowed
  const inPoly=(p,x,z)=>{let c=false; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const xi=p[i]/10,zi=p[i+1]/10,xj=p[j]/10,zj=p[j+1]/10; if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;} return c;};
  O.roads=O.roads.filter(r=>{ if(r.k==='track'||r.k==='cycleway')return false; for(let i=0;i<r.p.length;i+=2)for(const A of O.areas)if(inPoly(A.p,r.p[i]/10,r.p[i+1]/10))return false; return true;});
  for(const r of O.roads){const p=r.p; let cur=null, ck=null;
    for(let i=0;i<p.length;i+=2){const x=p[i]/10, z=p[i+1]/10, k=ttKey(Math.floor(x/T),Math.floor(z/T));
      if(k!==ck){ if(cur)cur.pts.push([x,z]); cur={w:r.w,k:r.k,n:r.n,pts:cur?[cur.pts[cur.pts.length-2],[x,z]]:[[x,z]]}; ck=k; tileOf(x,z).roads.push(cur);} else cur.pts.push([x,z]);}}
  for(const [k,t] of TT.tiles)t.roads=t.roads.filter(r=>r.pts.length>1);
  // river pieces per tile (same split as roads, one shared point so they join)
  for(const pc of RV.pieces){let cur=null, ck=null; pc.P.forEach(([x,z],i)=>{const k=ttKey(Math.floor(x/T),Math.floor(z/T));
      if(k!==ck){ if(cur){cur.pts.push([x,z]); cur.h.push(pc.h[i]);} cur={W:pc.W,pts:cur?[cur.pts[cur.pts.length-2],[x,z]]:[[x,z]],h:cur?[cur.h[cur.h.length-2],pc.h[i]]:[pc.h[i]]}; ck=k; tileOf(x,z).rivers.push(cur);} else {cur.pts.push([x,z]); cur.h.push(pc.h[i]);}});}
  // 8 m road mask over the valley (no trees on streets): every cell within half a road width + 3 m of a road line
  const rs=8, rw=Math.ceil((WLD.x1-WLD.x0)/rs), rh=Math.ceil((WLD.z1-WLD.z0)/rs); TT.rmask=new Uint8Array(rw*rh); TT.rw=rw; TT.rh=rh; TT.rs=rs;
  for(const r of O.roads){const p=r.p, rad=r.w/2+3; for(let i=2;i<p.length;i+=2){const ax=p[i-2]/10,az=p[i-1]/10,bx=p[i]/10,bz=p[i+1]/10,n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/3));
    for(let k=0;k<=n;k++){const x=ax+(bx-ax)*k/n, z=az+(bz-az)*k/n, ci=Math.floor((x-WLD.x0)/rs), cj=Math.floor((z-WLD.z0)/rs), m=Math.ceil(rad/rs);
      for(let b=-m;b<=m;b++)for(let a=-m;a<=m;a++){const I=ci+a,J=cj+b; if(I<0||J<0||I>=rw||J>=rh)continue; const qx=WLD.x0+(I+0.5)*rs-x, qz=WLD.z0+(J+0.5)*rs-z; if(qx*qx+qz*qz<=(rad+rs*0.5)**2)TT.rmask[J*rw+I]=1;}}}}
  rdBuild(O.roads); rinkInit(); TT.mats=townMats(); TT.ready=true;}
// ----- plowed road surface: each street gets a smoothed height profile (decks spanning river crossings) and H() blends the snow
// flat to it across the road + RD.edge m, so the drawn road never has snow poking over its edge and the car drives on flat streets
const RD={edge:2.5, smooth:10, gs:32, grid:new Map(), segs:[], h:0};
function rdBuild(roads){ RD.grid.clear(); RD.segs.length=0;
  for(const r of roads){ const P=[]; for(let i=2;i<r.p.length;i+=2){const ax=r.p[i-2]/10,az=r.p[i-1]/10,bx=r.p[i]/10,bz=r.p[i+1]/10,n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/5)); for(let k=0;k<n;k++)P.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n]);} P.push([r.p[r.p.length-2]/10,r.p[r.p.length-1]/10]);
    if(P.length<2)continue; const raw=P.map(([x,z])=>Hb(x,z)+RES(x,z)), riv=P.map(([x,z])=>rvAt(x,z)>0), d=[0]; for(let i=1;i<P.length;i++)d.push(d[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
    for(let i=0;i<P.length;i++)if(riv[i]){let j=i; while(j<P.length&&riv[j])j++; const a=raw[Math.max(0,i-1)], b=raw[Math.min(P.length-1,j)]; for(let k=i;k<j;k++)raw[k]=a+(b-a)*(k-i+1)/(j-i+1); i=j;} // bridge decks
    const h=raw.map((_,i)=>{let s=0,w=0; for(let j=i;j>=0&&d[i]-d[j]<=RD.smooth;j--){s+=raw[j];w++;} for(let j=i+1;j<P.length&&d[j]-d[i]<=RD.smooth;j++){s+=raw[j];w++;} return s/w;});
    for(let i=1;i<P.length;i++){const S={ax:P[i-1][0],az:P[i-1][1],bx:P[i][0],bz:P[i][1],ha:h[i-1],hb:h[i],hw:r.w/2}; RD.segs.push(S);
      const e=S.hw+RD.edge, x0=Math.min(S.ax,S.bx)-e, x1=Math.max(S.ax,S.bx)+e, z0=Math.min(S.az,S.bz)-e, z1=Math.max(S.az,S.bz)+e;
      for(let gi=Math.floor(x0/RD.gs);gi<=Math.floor(x1/RD.gs);gi++)for(let gj=Math.floor(z0/RD.gs);gj<=Math.floor(z1/RD.gs);gj++){const k=gi*100003+gj;(RD.grid.get(k)||RD.grid.set(k,[]).get(k)).push(S);}}}}
// 1 on the road surface, fading to 0 RD.edge m past its edge; the road height goes to RD.h
function rdAt(x,z){ {const w=rinkAt(x,z); if(w>0){RD.h=RINK.h; return w;}} /* the ice rink's flat pad (25b) */ if(!RD.segs.length)return 0; const l=RD.grid.get(Math.floor(x/RD.gs)*100003+Math.floor(z/RD.gs)); if(!l)return 0;
  let best=1e9, bh=0; for(const S of l){const dx=S.bx-S.ax,dz=S.bz-S.az,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-S.ax)*dx+(z-S.az)*dz)/L)),e=Math.hypot(S.ax+dx*t-x,S.az+dz*t-z)-S.hw; if(e<best){best=e; bh=S.ha+(S.hb-S.ha)*t;}}
  if(best>=RD.edge)return 0; RD.h=bh; if(best<=0)return 1; const u=1-best/RD.edge; return u*u*(3-2*u);}
// ----- town look: every number is a setting (Settings > Towns); roof changes rebuild the town tiles, wall look changes are live -----
const TOWN_DEF={baseStone:11,pitchMin:27,pitchMax:38,maxRise:5.5,eave:0.6,housePitched:1,wallTex:1,wallBump:1,texScale:1,stoneBase:0.45,buildMs:0.75,doors:1,signs:1,chimney:0.6,deck:0.45,deckDepth:2.4,deckLen:7,baluster:0.4,wingMinArea:6,wingFill:0.55,wingOut:0.1,wingSplit:3,wingThin:1.0,garage:0.55,eaveHouse:0.9,seams:1,metalShare:0.35,glow:1.2,glowLit:0.55,corners:1,driveBank:0.5,roadTex:1,roadBump:1,bankBump:1,roofSnow:1}; // buildMs: least time a tile build gets each frame
const TOWN=Object.assign({},TOWN_DEF); try{Object.assign(TOWN,JSON.parse(localStorage.getItem('baldy.town')||'{}'));}catch(e){}
function saveTown(){try{localStorage.setItem('baldy.town',JSON.stringify(TOWN));}catch(e){}}
function townRebuild(){ TT.rbT=performance.now()+400;} // settings slider: rebuild once it stops moving
function townRebuildNow(){ if(!TT.ready)return; for(const B of TT.bld)B.rp=B.wl=B.dp=null; TT.rpo=null; for(const t of TT.tiles.values())t.stale=1; TT.job=null;} // old meshes stay up until each tile's new one streams in, nearest first
// roof plans cost ~0.15 ms a building, so spare frame time works through them nearest first; a tile only plans what's still missing
function townPlanIdle(cx,cz){ if(!TT.rpo){const d=new Float64Array(TT.bld.length), ix=new Uint32Array(TT.bld.length); TT.bld.forEach((B,i)=>{d[i]=(B.cx-cx)**2+(B.cz-cz)**2; ix[i]=i;}); ix.sort((a,b)=>d[a]-d[b]); TT.rpo=Array.from(ix,i=>TT.bld[i]); TT.rpi=0;}
  while(TT.rpi<TT.rpo.length&&streamLeft()>0)roofPlan(TT.rpo[TT.rpi++]);}
function townLive(){ const U=TT.wallU; if(!U)return; U.wBaseL.value=TOWN.baseStone; U.wTex.value=TOWN.wallTex; U.wBump.value=TOWN.wallBump; U.wScl.value=TOWN.texScale; U.wGlow.value=TOWN.glow; U.wLit.value=TOWN.glowLit; if(TT.roofU){TT.roofU.rSeam.value=TOWN.seams; TT.roofU.rGlow.value=TOWN.glow; TT.roofU.rSnow.value=TOWN.roofSnow;} if(TT.roadU){TT.roadU.rTex.value=TOWN.roadTex; TT.roadU.rBump.value=TOWN.roadBump; TT.roadU.bBump.value=TOWN.bankBump;}}
// wall materials: CC0 photo scans from ambientCG (tools/world/make_walltex.py packs them into tex/town_wall_*.webp, one layer each).
// s = tile size in metres [along the wall, up]; m = mean colour of the photo (sRGB, used before the texture arrives and with photo
// walls switched off); t = stain/paint tints, multipliers on the photo (the stucco layer is neutral, its tints are paint colours)
const WALLMAT=[
  {n:'dark stained lap siding',s:[2.4,2.4],m:[0.3,0.24,0.2],t:[[1,1,1],[0.82,0.8,0.84],[1.18,1.08,0.96],[0.7,0.72,0.78]]},
  {n:'cedar lap siding',s:[2.2,2.2],m:[0.26,0.21,0.15],t:[[1,1,1],[1.3,1.12,0.92],[0.85,0.84,0.86]]},
  {n:'weathered grey boards',s:[2.0,2.0],m:[0.39,0.35,0.3],t:[[1,1,1],[0.82,0.82,0.86],[1.1,1.0,0.88]]},
  {n:'vertical barnwood',s:[1.8,1.38],m:[0.6,0.56,0.53],t:[[0.72,0.62,0.52],[0.5,0.44,0.4],[0.88,0.88,0.9],[0.62,0.36,0.26]]},
  {n:'stucco',s:[3,1.5],m:[0.86,0.86,0.86],t:[[1.02,0.94,0.78],[0.8,0.68,0.52],[0.76,0.74,0.7],[1.12,1.1,1.06],[0.7,0.76,0.62],[0.86,0.6,0.44]]},
  {n:'brick',s:[1.4,1.4],m:[0.57,0.4,0.33],t:[[1,1,1],[0.86,0.88,0.92]]},
  {n:'fieldstone',s:[1.8,1.8],m:[0.46,0.41,0.33],t:[[1,1,1],[0.84,0.86,0.92]]},
  {n:'corrugated metal',s:[1.2,1.2],m:[0.52,0.53,0.54],t:[[1,1,1],[0.7,0.7,0.74],[0.62,0.38,0.24]]},
  // v62 local materials baked in Blender (tools/blender/make_textures.py townwalls -> layers 8-11 of the same arrays)
  {n:'round logs',s:[2.4,2.4],m:[0.525,0.418,0.308],t:[[1,1,1],[0.82,0.78,0.76],[1.12,1.04,0.92],[0.7,0.62,0.56]]},
  {n:'board and batten',s:[2.4,2.4],m:[0.324,0.237,0.172],t:[[1,1,1],[0.62,0.6,0.62],[1.35,1.2,1.0],[1.6,1.55,1.5],[0.95,0.55,0.45]]},
  {n:'cedar shingles',s:[2.0,2.0],m:[0.443,0.343,0.254],t:[[1,1,1],[0.9,0.94,1.02],[1.15,1.0,0.85]]},
  {n:'ledgestone',s:[2.0,2.0],m:[0.353,0.335,0.309],t:[[1,1,1],[1.12,1.06,0.98]]}];
const WL={dark:0,cedar:1,grey:2,barn:3,stucco:4,brick:5,stone:6,metal:7,logs:8,batten:9,shingle:10,ledge:11};
const RES_T=new Set(['house','detached','semidetached_house','residential','garage','garages','shed','barn','church','apartments','townhouse','condominium','dormitory','static_caravan','farm_auxiliary','ger','cabin','hut','bungalow','terrace']);
const COM_T=new Set(['commercial','retail','hotel','office','industrial','school','hangar','hospital','service','grandstand','greenhouse','roof','warehouse','supermarket','civic','public']);
// downtown cores (main-street blocks, metres from each town's start point): unlabelled buildings there keep flat roofs unless the photo sees a pitch
const TCORE={ketchum:430,hailey:330,bellevue:170}; // Sun Valley Village is Tyrolean pitched roofs throughout, so it has no flat core
function townCore(x,z){ for(const [k,r] of Object.entries(TCORE)){const T=TOWNS[k]; if(!T.c)T.c=lonlat(T.ll[0],T.ll[1]); if(Math.hypot(x-T.c[0],z-T.c[1])<r)return true;} return false;}
const hashU=(id,s)=>(((id*2654435761)^(s*40503))>>>0)/4294967296;
// one building's walls: photo material, stain/paint, stone base height, window style
function wallLook(B){ if(B.wl)return B.wl; const h=k=>hashU(B.id,k), LM=B.lm, t=B.t||'';
  const shop=t==='commercial'||t==='retail'||t==='hotel'||(B.n&&B.a>250), shed=t==='garage'||t==='garages'||t==='shed'||t==='barn'||t==='hangar'||t==='industrial'||t==='greenhouse'||B.a<30;
  let L, tint=null, base=0;
  if(LM&&LM.m!==undefined){ L=LM.m; const c=new THREE.Color(LM.wall), m=new THREE.Color().setRGB(...WALLMAT[L].m,THREE.SRGBColorSpace); // tint toward the landmark's photo colour, kept within reach of the texture
    tint=[c.r/m.r,c.g/m.g,c.b/m.b].map(v=>Math.min(2.2,Math.max(0.35,v))); base=LM.base||0;}
  else { const r=h(1), pick=(W)=>{let s=0; for(const [l,w] of W){s+=w; if(r<s)return l;} return W[W.length-1][0];};
    L= shed?pick([[WL.barn,0.3],[WL.batten,0.25],[WL.metal,0.3],[WL.grey,0.15]])
      : shop?pick([[WL.dark,0.2],[WL.stucco,0.22],[WL.brick,0.14],[WL.cedar,0.12],[WL.ledge,0.08],[WL.stone,0.04],[WL.metal,0.06],[WL.barn,0.06],[WL.logs,0.08]])
      : pick([[WL.dark,0.2],[WL.cedar,0.14],[WL.grey,0.08],[WL.barn,0.08],[WL.stucco,0.14],[WL.logs,0.14],[WL.batten,0.12],[WL.shingle,0.05],[WL.metal,0.02],[WL.ledge,0.03]]);
    if(!shed&&L!==WL.stone&&L!==WL.ledge&&L!==WL.brick&&L!==WL.metal&&h(2)<TOWN.stoneBase)base=0.7+0.9*h(3); } // mountain-town fieldstone base
  if(!tint){const T=WALLMAT[L].t; tint=T[Math.floor(h(4)*T.length)];}
  let win=LM?LM.win:shed?0:shop?7+Math.floor(h(5)*2):1+Math.floor(h(6)*6);
  // v58 (Kyle "make the buildings look unique"): an architectural style per building, seeded from its id (stable between sessions):
  // tyrol (Sun Valley Village: white stucco, dark timber trim, painted shutters, flower boxes), western (town-core shops: false front, bold
  // trim), modern (dark boards or metal, black trim, big windows), cottage (painted siding, white trim, some shutters), mountain (the rest:
  // timber + stone, earthy trim). Each picks its own trim and shutter colour from the style's palette.
  const V=TOWNS.village; if(!V.c)V.c=lonlat(V.ll[0],V.ll[1]); const nearV=Math.hypot(B.cx-V.c[0],B.cz-V.c[1])<520, core=townCore(B.cx,B.cz);
  const arch=LM||shed?'plain':nearV?'tyrol':shop&&core?'western':h(41)<0.18?'modern':h(41)<0.42?'cottage':'mountain';
  if(arch==='tyrol'){L=WL.stucco; tint=WALLMAT[L].t[0]; if(h(2)<0.55)base=0.6+0.6*h(3);}
  if(arch==='modern'){L=h(42)<0.4?WL.dark:h(42)<0.7?WL.metal:WL.batten; if(L===WL.batten)tint=WALLMAT[L].t[1]; base=0; if(!LM)win=2+Math.floor(h(43)*2);}
  if(arch==='cottage'&&!shop){L=h(44)<0.4?WL.shingle:h(44)<0.75?WL.cedar:WL.barn; const C2=[[1.25,0.7,0.62],[0.75,0.95,1.2],[1.3,1.15,0.7],[0.8,1.05,0.8],[1.1,1.1,1.1]]; tint=C2[Math.floor(h(45)*C2.length)];}
  const pal=k=>k[Math.floor(h(46)*k.length)], TRIMS={tyrol:[0x3b2616,0x4a2e1a,0x2e1f14], western:[0xe8e0cc,0x6b2418,0x22323f,0x2f4a2e,0xc9a24a], modern:[0x1a1a1a,0x2a2a2a,0x4b4b4b],
    cottage:[0xf2efe6,0xeae4d4,0xffffff], mountain:[0xe2dccd,0x3a2c20,0x5a3a24,0x2f3a2c,0x1f2a33], plain:[0xd8d2c4]};
  const trim=pal(TRIMS[arch]||TRIMS.plain), shut=arch==='tyrol'?[0x2e5a34,0x8a2a22,0x3b2616,0x2c4a6e][Math.floor(h(47)*4)]:arch==='cottage'&&h(48)<0.5?[0x2f4a2e,0x22323f,0x7a2a20][Math.floor(h(49)*3)]:arch==='mountain'&&h(48)<0.15?0x3a2c20:0;
  return B.wl={L,tint,base,win,arch,trim,shut,boxes:arch==='tyrol'&&h(50)<0.7,ff:arch==='western'?1.2+1.1*h(51):0};}
// placeholder texture arrays (each layer its mean colour) until the photos load
function wallArray(data,w,L,srgb){ const t=new THREE.DataArrayTexture(data,w,w,L); t.format=THREE.RGBAFormat; t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter; t.minFilter=w>1?THREE.LinearMipmapLinearFilter:THREE.LinearFilter; t.generateMipmaps=w>1; t.anisotropy=w>1?8:1; t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace; t.needsUpdate=true; return t;}
function wallArrayLoad(url,srgb,U){ const img=new Image(); img.onload=()=>{ const w=img.width, L=Math.round(img.height/w), c=document.createElement('canvas'); c.width=w; c.height=img.height;
    const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0);
    const t=wallArray(new Uint8Array(x.getImageData(0,0,w,img.height).data.buffer),w,L,srgb); t.onUpdate=()=>{t.image.data=null;}; U.value.dispose(); U.value=t;}; // once on the GPU the 32 MB pixel copy is dropped
  img.onerror=()=>console.warn('town wall texture missing',url); img.src=url;}
function townMats(){
  // walls: photo material per building (texture array layer) tinted by its stain/paint (vertex colour), real-size tiling from the
  // wall coordinate (u = metres along the wall, v = metres up), photo normal + roughness, procedural windows on top (w = style)
  const L=WALLMAT.length, mA=new Uint8Array(L*4), mN=new Uint8Array(L*4);
  WALLMAT.forEach((M,i)=>{for(let c=0;c<3;c++)mA[i*4+c]=Math.round(M.m[c]*255); mA[i*4+3]=255; mN.set([128,128,170,255],i*4);});
  const U={wBaseL:{value:TOWN.baseStone}, wHs:{value:WIN_HS.map(h=>new THREE.Vector3(...h))}, wAlb:{value:wallArray(mA,1,L,true)}, wNrm:{value:wallArray(mN,1,L,false)}, wSz:{value:WALLMAT.map(M=>new THREE.Vector2(...M.s))},
    wMean:{value:WALLMAT.map(M=>new THREE.Color().setRGB(...M.m,THREE.SRGBColorSpace))}, wTex:{value:TOWN.wallTex}, wBump:{value:TOWN.wallBump}, wScl:{value:TOWN.texScale}, wGlow:{value:TOWN.glow}, wLit:{value:TOWN.glowLit}, tNight:TT.night};
  TT.wallU=U; wallArrayLoad('tex/town_wall_albedo.webp',true,U.wAlb); wallArrayLoad('tex/town_wall_nrm.webp',false,U.wNrm);
  const wall=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.85,metalness:0,envMapIntensity:0.5});
  wall.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 wuv; attribute vec2 wmt; varying vec3 vWuv; varying vec2 vWmt; varying vec3 vTw;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvWuv=wuv; vWmt=wmt; vTw=vec3(-objectNormal.z,0.0,objectNormal.x);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform highp sampler2DArray wAlb; uniform highp sampler2DArray wNrm; uniform vec3 wHs[16]; uniform vec2 wSz[${L}]; uniform vec3 wMean[${L}]; uniform float wBaseL; uniform float wTex, wBump, wScl, wGlow, wLit, tNight;
varying vec3 vWuv; varying vec2 vWmt; varying vec3 vTw;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // photo material: the stone base band (vWmt.y m tall) switches to fieldstone; vertex colour = stain/paint tint
        float cbd=step(31.5,vWmt.x), isBase=step(vWuv.y,vWmt.y); float lay=mix(vWmt.x-32.0*cbd,wBaseL,isBase); int li=int(lay+0.5);
        vec2 wsz=wSz[li]*wScl; vec2 wt=vec2(vWuv.x/wsz.x,-vWuv.y/wsz.y);
        vec3 alb=texture(wAlb,vec3(wt,lay)).rgb; vec4 wnr=texture(wNrm,vec3(wt,lay));
        vec3 wNt=vec3(wnr.xy*2.0-1.0,0.0); wNt.z=sqrt(max(0.05,1.0-dot(wNt.xy,wNt.xy))); float wRgh=wnr.z;
        diffuseColor.rgb=mix(vec3(1.0),diffuseColor.rgb,1.0-isBase)*mix(wMean[li],alb,wTex);
        // vWuv.z = window style (0 none, 1..8) + 16 x real-corner bits (1 start, 2 end) + 64 x wall-piece length in quarter metres; u restarts per piece, so windows sit in
        // whole bays centred on their own wall and never wrap round a corner. Bay width, window size, floor height vary by style; 7-8 storefronts.
        float winM=0.0; vec3 winCol=vec3(0.0); float wzc=floor(vWuv.z+0.5), st=mod(wzc,16.0), cf=mod(floor(wzc/16.0),4.0), wl=floor(wzc/64.0)*0.25;
        if(st>0.5){ vec3 hs=wHs[int(st)]; float h1=hs.x, h2=hs.y, h3=hs.z; /* the same numbers JS uses to place the 3D casings (WIN_HS) */
          float bay=2.4+1.4*h1, fh=2.9+0.5*h2, ww=0.38+0.3*h3, wh=0.42+0.22*h1, sill=0.25+0.1*h2;
          float nb=max(floor((wl-0.7)/bay),step(1.5,wl)), ox=(wl-nb*bay)*0.5; // whole bays, centred, at least 35 cm from each corner
          vec2 c=vec2((vWuv.x-ox)/bay,(vWuv.y-max(vWmt.y,0.4))/fh); vec2 f=fract(c); float fl=floor(c.y);
          float shop=step(fl,0.5)*step(6.5,st), inRow=step(0.0,c.x)*step(c.x,nb);
          float hx=mix(ww,0.86,shop)*0.5, y0=mix(sill,0.12,shop), y1=mix(sill+wh,0.82,shop);
          float inWin=step(0.5-hx,f.x)*step(f.x,0.5+hx)*step(y0,f.y)*step(f.y,y1)*step(0.0,c.y)*inRow;
          float fr=0.035; float inner=inWin*step(0.5-hx+fr,f.x)*step(f.x,0.5+hx-fr)*step(y0+fr*1.4,f.y)*step(f.y,y1-fr*1.4);
          float mull=step(abs(f.x-0.5),0.012)*(1.0-shop), mullH=step(abs(f.y-(y0+y1)*0.5),0.01)*step(0.55,h2)*(1.0-shop); // centre bar; some styles get a cross
          float frame=inWin*(1.0-inner)+inner*max(mull,mullH); float hh=fract(sin(dot(floor(c),vec2(12.9898,78.233)))*43758.5453);
          winM=inner*(1.0-max(mull,mullH));
          // sill: a light ledge under each window with its shadow below
          float sx=step(0.5-hx-0.03,f.x)*step(f.x,0.5+hx+0.03)*step(0.0,c.y)*inRow*(1.0-shop), sl=sx*step(y0-0.022,f.y)*step(f.y,y0), ss=sx*step(y0-0.05,f.y)*step(f.y,y0-0.022);
          vec3 trim=vec3(0.86,0.85,0.81)*mix(1.0,0.28,step(0.5,h3));
          diffuseColor.rgb=mix(diffuseColor.rgb,trim,max(frame,sl)); diffuseColor.rgb*=1.0-0.35*ss;
          float cb=cbd*(step(vWuv.x,0.14)*mod(cf,2.0)+step(wl-0.14,vWuv.x)*step(1.5,cf))*step(0.0,vWuv.y)*(1.0-isBase); diffuseColor.rgb=mix(diffuseColor.rgb,trim,min(cb,1.0)); // corner boards
          // glass: sky-dark with a shadow band under the head and down one jamb (the frame stands proud of it)
          float rv=smoothstep(0.0,0.05,y1-fr*1.4-f.y)*smoothstep(0.0,0.03,f.x-(0.5-hx+fr));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(0.035,0.05,0.065),vec3(0.16,0.2,0.25),hh)*(0.45+0.55*rv),winM);
          // night: about wLit of the windows lit warm (a few cool, TV blue), brighter toward the ceiling; some have a drawn blind below
          float k=dot(vTw.xz,vec2(37.13,11.71))+wl*7.31+vWmt.y*3.17+st, hl=fract(sin(dot(floor(c),vec2(41.3,17.9))+k)*24634.6), hc=fract(sin(dot(floor(c),vec2(7.7,93.1))+k)*15731.7);
          float lit=step(hl,wLit)*winM*tNight; vec3 lc=mix(vec3(1.0,0.66,0.36),vec3(0.62,0.72,1.0),step(0.86,hc))*(0.55+0.45*hc);
          float yl=(f.y-y0)/max(y1-y0,0.01); winCol=lc*lit*wGlow*(0.55+0.45*yl)*mix(1.0,0.35,step(0.7,hl/max(wLit,0.01))*step(yl,0.4)); }
        diffuseColor.rgb*=0.78+0.22*smoothstep(0.0,1.4,vWuv.y); // splash-dark near the snow
`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        { vec3 tV=normalize((viewMatrix*vec4(vTw,0.0)).xyz), bV=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float k=wBump*wTex*(1.0-winM);
          normal=normalize(tV*(wNt.x*k)+bV*(wNt.y*k)+normal*wNt.z); }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,wRgh,wTex); roughnessFactor=mix(roughnessFactor,0.08,winM);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=winCol;');};
  wall.customProgramCacheKey=()=>'townWall4';
  const roof=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9,envMapIntensity:0.6});
  // roof + detail mesh: the vertex colour alpha is a flag (ttC): 0.5 = standing-seam metal (ribs every 46 cm down the slope, dark where
  // bare, faint through the snow, faded out with distance), 0 = a porch lamp that glows from dusk
  const RU=TT.roofU={rSeam:{value:TOWN.seams}, rGlow:{value:TOWN.glow}, tNight:TT.night, tRsn:{value:ntex('n_snow')}, rSnow:{value:TOWN.roofSnow}};
  roof.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,RU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRw; varying vec3 vRn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRw=(modelMatrix*vec4(transformed,1.0)).xyz; vRn=objectNormal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float rSeam, rGlow, tNight, rSnow; uniform sampler2D tRsn; varying vec3 vRw; varying vec3 vRn; float rSnk;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float rFl=1.0; vec3 rLamp=vec3(0.0);
        #ifdef USE_COLOR_ALPHA
        rFl=vColor.a; diffuseColor.a=opacity;
        #endif
        if(rFl>0.25&&rFl<0.75&&rSeam>0.0&&length(vRn.xz)>0.15){ vec2 t=normalize(vec2(-vRn.z,vRn.x)); float q=dot(vRw.xz,t)/0.46, w=fwidth(q), d=abs(fract(q)-0.5);
          float rib=(1.0-smoothstep(0.0,max(w,0.03),0.5-d-0.015))*(1.0-smoothstep(0.2,0.45,w)), lum=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11)), bare=1.0-smoothstep(0.55,0.8,lum);
          diffuseColor.rgb*=1.0-rSeam*rib*(0.1+0.32*bare); }
        if(rFl<0.25)rLamp=vec3(1.0,0.74,0.42)*2.2*rGlow*tNight;
        /* v47 snow on roofs: wind-packed relief (n_snow, 5 m tile) and a soft drift shading, only where the roof is snow */
        rSnk=smoothstep(0.62,0.8,dot(diffuseColor.rgb,vec3(0.3,0.59,0.11)))*smoothstep(0.25,0.6,normalize(vRn).y)*rSnow;
        { vec2 q=vRw.xz*0.2; float dr=texture2D(tRsn,q*0.37+0.13).z; diffuseColor.rgb*=1.0-rSnk*0.07*(1.0-dr); }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(rSnk>0.0){ vec3 N=normalize(vRn); vec2 b=texture2D(tRsn,vRw.xz*0.2).xy*2.0-1.0; vec3 d=vec3(b.x,0.0,b.y); d-=N*dot(d,N);
          normal=normalize(mix(normal,normalize((viewMatrix*vec4(normalize(N+d*1.6),0.0)).xyz),rSnk)); }`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=rLamp;');};
  roof.customProgramCacheKey=()=>'townRoof2';
  const road=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75,envMapIntensity:0.4,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  // plowed road (v46): Blender asphalt (tex/m_asphalt albedo, mn_asphalt normal xy + roughness, 4 m tile, world xz) shows in the two
  // wheel tracks of each lane; packed snow (n_snow relief) at the edges and between the tracks, with tyre streaks along the road (the
  // road's direction comes from the screen-space gradient of the across coordinate ruv.x). Banks get chunky plowed clods (n_plow).
  const aspA=ntex('m_asphalt'); /* baked linear albedo, read as is */ const aspN=texLoader.load('tex/mn_asphalt.jpg'); aspN.wrapS=aspN.wrapT=THREE.RepeatWrapping; aspN.colorSpace=THREE.NoColorSpace; aspN.anisotropy=8;
  const plN=texLoader.load('tex/n_plow.jpg'); plN.wrapS=plN.wrapT=THREE.RepeatWrapping; plN.colorSpace=THREE.NoColorSpace; plN.anisotropy=8;
  const RDU=TT.roadU={tAsp:{value:aspA}, tAspN:{value:aspN}, tSnN:{value:ntex('n_snow')}, tPlN:{value:plN}, rTex:{value:TOWN.roadTex}, rBump:{value:TOWN.roadBump}, bBump:{value:TOWN.bankBump}};
  road.onBeforeCompile=sh=>{Object.assign(sh.uniforms,RDU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 ruv; varying vec2 vRuv; varying vec3 vWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRuv=ruv; vWp=(modelMatrix*vec4(position,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRuv; varying vec3 vWp; uniform sampler2D tAsp, tAspN, tSnN; uniform float rTex, rBump; float rdSnow; vec3 rdN; float rdR;\nfloat rh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
        { float a=abs(vRuv.x); float lanes=max(1.0,floor(vRuv.y/3.2+0.5)); float lx=fract((vRuv.x*0.5+0.5)*lanes);
          vec2 gx=vec2(dFdx(vRuv.x),dFdy(vRuv.x)); vec3 dpx=dFdx(vWp), dpy=dFdy(vWp); vec2 acr=dpx.xz*gx.x+dpy.xz*gx.y; acr=length(acr)>1e-9?normalize(acr):vec2(1.0,0.0);
          float along=dot(vWp.xz,vec2(-acr.y,acr.x)), across=dot(vWp.xz,acr);
          float track=smoothstep(0.12,0.0,abs(lx-0.27))+smoothstep(0.12,0.0,abs(lx-0.73));
          float n=rn(vWp.xz*0.35)*0.6+rn(vWp.xz*2.1)*0.4;
          vec4 at=texture2D(tAsp,vWp.xz*0.25); vec4 an=texture2D(tAspN,vWp.xz*0.25);
          vec3 asph=mix(vec3(0.2,0.21,0.22)*(0.85+0.3*n), at.rgb*1.35, rTex);
          float streak=rn(vec2(across*9.0,along*0.04))*0.6+rn(vec2(across*31.0,along*0.12))*0.4;   /* tyre streaks run along the road */
          vec3 packed=vec3(0.78,0.8,0.84)*(0.9+0.1*n)*(1.0-0.07*rTex*streak*(1.0-smoothstep(0.5,0.95,a)));
          float slush=smoothstep(0.1,0.0,abs(lx-0.27)-0.12)+smoothstep(0.1,0.0,abs(lx-0.73)-0.12);   /* grey slush rims the bare tracks */
          float snow=clamp(smoothstep(0.55,0.98,a)+0.55*(1.0-track)*smoothstep(0.45,0.85,n),0.0,1.0);
          vec3 col=mix(asph,packed,snow); col=mix(col,col*vec3(0.72,0.72,0.7),rTex*0.5*slush*(1.0-track)*(1.0-smoothstep(0.55,0.9,a)));
          diffuseColor.rgb=col*diffuseColor.rgb; rdSnow=snow;
          vec3 sn=texture2D(tSnN,vWp.xz*0.2).xyz*2.0-1.0; vec3 tn=vec3((an.xy*2.0-1.0)*1.4,1.0);
          vec3 m=normalize(mix(tn,vec3(sn.xy*0.7,1.0),snow)); m.xy*=rBump; rdN=normalize(vec3(m.x,m.z,m.y));   /* tangent (u = x, v = z) on the flat road -> world */
          rdR=mix(an.z,0.62-0.15*streak,snow); }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,rdR,rTex);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n { vec3 wn=normalize((viewMatrix*vec4(rdN,0.0)).xyz); normal=normalize(mix(normal,wn,clamp(rBump,0.0,1.0))); }');};
  road.customProgramCacheKey=()=>'townRoad2';
  const bank=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,envMapIntensity:0.6});
  // snowbanks: chunky clods from tex/n_plow (3 m tile), projected from the three world axes and blended by the surface's facing
  bank.onBeforeCompile=sh=>{Object.assign(sh.uniforms,RDU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBw; varying vec3 vBn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBw=(modelMatrix*vec4(position,1.0)).xyz; vBn=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBw; varying vec3 vBn; uniform sampler2D tPlN; uniform float bBump;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        { vec3 N=normalize(vBn), w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z+1e-5; vec3 q=vBw/3.0;
          vec2 a=texture2D(tPlN,q.zy).xy*2.0-1.0, b=texture2D(tPlN,q.xz).xy*2.0-1.0, c=texture2D(tPlN,q.xy).xy*2.0-1.0;
          vec3 d=w.x*vec3(0.0,a.y,a.x)+w.y*vec3(b.x,0.0,b.y)+w.z*vec3(c.x,c.y,0.0); d-=N*dot(d,N);   /* bump along the surface */
          vec3 wn=normalize(N+d*1.3*bBump); normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.85)); }`);};
  bank.customProgramCacheKey=()=>'townBank1';
  // river water: dark, glassy, slowly moving ripples (the normal map scrolls downstream along the ribbon's u)
  const nW=ntex('n_water'); nW.repeat.set(1,1); const water=new THREE.MeshStandardMaterial({color:0x1d3a40,roughness:0.08,metalness:0.0,normalMap:nW,normalScale:new THREE.Vector2(0.45,0.45),envMapIntensity:1.2});
  water.onBeforeCompile=sh=>{sh.uniforms.uFlow=TT.flow; sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uFlow;').replace('#include <uv_vertex>','#include <uv_vertex>\n #ifdef USE_NORMALMAP\n vNormalMapUv=(modelMatrix*vec4(position,1.0)).xz*0.07+vec2(uFlow*0.6,uFlow);\n #endif');};
  water.customProgramCacheKey=()=>'riverWater';
  return {wall,roof,road,bank,water};}
// landmarks: OSM has their footprints but not their height or look; these are set from public photos of the real buildings
// (h = wall height m, wall = colour, m = wall material layer (WALLMAT), base = stone base m, win = window style 1-8, roof = 'gable'|'hip'|'flat')
const LANDMARK={'Sun Valley Resort':{h:15.5,wall:0xa88a63,m:4,win:3,roof:'hip'}, 'Opera House':{h:9,wall:0x7a5a40,m:1,win:2,roof:'gable'}, 'Knob Hill Inn':{h:12.5,wall:0xe6dccb,m:4,base:1.2,win:4},
  'Limelight Hotel':{h:15,wall:0x4a443e,m:0,base:1.5,win:7,roof:'flat'}, 'Sun Valley Pavilion':{h:12,wall:0xb9a98f,m:4,win:0,roof:'flat'}, 'Warm Springs Day Lodge':{h:10,wall:0x5d4632,m:0,base:1.4,win:3},
  'River Run Plaza':{h:11,wall:0x5d4632,m:0,base:1.4,win:3}, 'Dollar Mountain Lodge':{h:9.5,wall:0x6e5a44,m:1,base:1.2,win:3}, 'The Sun Valley Club':{h:9,wall:0x6e5a44,m:1,base:1.2,win:3},
  'Pioneer Saloon':{h:6,wall:0x7b5a3a,m:3,win:8,roof:'flat'}, 'Our Lady of the Snows Catholic Church':{h:9,wall:0x8a8278,m:6,win:1,roof:'gable'}, 'Sun Valley Indoor Ice Rink':{h:11,wall:0x6f6a62,m:4,win:0},
  'The Observatory Sun Valley, A Viceroy Resort':{h:13,wall:0x3f4a44,m:0,base:1.2,win:7,roof:'flat'}, 'Tamarack Lodge':{h:12,wall:0x5d4632,m:1,win:2}, 'Village Market':{h:7,wall:0x7a5a40,m:1,win:8},
  'Hailey Air Traffic Control Tower':{h:30,wall:0xb8ad97,m:4,win:1,roof:'flat'}, 'Zenergy Health Club & Spa':{h:9,wall:0x56504a,m:0,base:1.2,win:7}};
function ttFlip(a,b,c,n){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]; return (uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]<0;}
// lift terminals stand clear of OSM buildings (Kyle 11-26 weak spot: 4 buildings sat on station pads). OSM maps a lift's station house
// or operator hut as a building, and the game already draws every terminal with its own hut (tools/blender), so a footprint whose
// centre is on a terminal is that station: dropped. One that only clips the housing or the drawn hut is a real hut beside it,
// mapped a metre or two off: slid sideways (at most STN.slide m) until it clears, as it stands in real life; if it can't, dropped.
const STN={slide:4, frames:null, dropped:0, moved:0};
function stationFrames(){ if(STN.frames)return STN.frames; const F=STN.frames=[]; if(typeof LIFTS==='undefined')return F;
  for(const L of LIFTS){ if(L.c==='carpet'||L.p.length<2)continue; const g=L.c==='gondola', p=liftKeep(L.p.map(([lon,lat])=>lonlat(lat,lon)),LIFTF.loadS);
    for(const [E,N] of [[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){const l=Math.hypot(N[0]-E[0],N[1]-E[1])||1;
      // keep-clear boxes [u0,u1,v0,v1] along the rope (u) and across it (v, +v = the hut side), the Blender models' bounds + 0.5 m
      F.push({x:E[0],z:E[1],fx:(N[0]-E[0])/l,fz:(N[1]-E[1])/l,box:g?[[-7.3,23,-8.9,8.2]]:[[-5.5,22.5,-5.25,5.25],[10.5,16.5,4.6,10.8]]});}}
  return F;}
function stationClear(p){ const F=stationFrames(); if(!F.length)return p; let cx=0,cz=0; for(const q of p){cx+=q[0];cz+=q[1];} cx/=p.length; cz/=p.length;
  const S=[]; for(let i=0;i<p.length;i++){const a=p[i], b=p[(i+1)%p.length], n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.5)); for(let k=0;k<n;k++)S.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  let dx=0,dz=0, hit=false;
  for(let it=0;it<8;it++){ hit=false;
    for(const T of F){ if(Math.hypot(cx+dx-T.x,cz+dz-T.z)>90)continue; const ox=-T.fz, oz=T.fx; // +v
      const cu=(cx+dx-T.x)*T.fx+(cz+dz-T.z)*T.fz, cv=(cx+dx-T.x)*ox+(cz+dz-T.z)*oz, B0=T.box[0];
      if(cu>B0[0]&&cu<B0[1]&&cv>B0[2]&&cv<B0[3]){STN.dropped++; return null;} // the station house itself
      for(const [u0,u1,v0,v1] of T.box){ let lo=1e9,hi=-1e9;
        for(const [x,z] of S){const rx=x+dx-T.x, rz=z+dz-T.z, u=rx*T.fx+rz*T.fz; if(u<u0||u>u1)continue; const v=rx*ox+rz*oz; lo=Math.min(lo,v); hi=Math.max(hi,v);}
        if(hi<v0||lo>v1)continue; hit=true; const up=v1-lo, dn=hi-v0, s=up<dn?up+0.01:-(dn+0.01); dx+=ox*s; dz+=oz*s;}}
    if(!hit)break;}
  if(hit||Math.hypot(dx,dz)>STN.slide){STN.dropped++; return null;}
  if(dx||dz){STN.moved++; return p.map(([x,z])=>[x+dx,z+dz]);} return p;}
function bGround(B){let lo=1e9,hi=-1e9; for(const [x,z] of B.p){const h=padGround(x,z,Hb(x,z)+RES(x,z)); lo=Math.min(lo,h); hi=Math.max(hi,h);} return [lo,hi];}
function ttHull(P){ const p=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]), cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]), L=[], U=[]; // monotone chain convex hull
  for(const q of p){while(L.length>1&&cr(L[L.length-2],L[L.length-1],q)<=0)L.pop(); L.push(q);} for(let i=p.length-1;i>=0;i--){const q=p[i]; while(U.length>1&&cr(U[U.length-2],U[U.length-1],q)<=0)U.pop(); U.push(q);}
  return L.slice(0,-1).concat(U.slice(0,-1));}
// minimum-area rectangle around the footprint (rotating calipers over its edges): centre, axes, half sizes
function bOBB(p){let best=null; for(let i=0;i<p.length;i++){const a=p[i], b=p[(i+1)%p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.5)continue; const ux=(b[0]-a[0])/l, uz=(b[1]-a[1])/l;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of p){const u=q[0]*ux+q[1]*uz, v=-q[0]*uz+q[1]*ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v);}
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A){const cu=(u0+u1)/2, cv=(v0+v1)/2; best={A,cx:cu*ux-cv*uz,cz:cu*uz+cv*ux,ux,uz,hu:(u1-u0)/2,hv:(v1-v0)/2};}}
  if(best&&best.hu<best.hv){const b=best; [b.ux,b.uz]=[-b.uz,b.ux]; [b.hu,b.hv]=[b.hv,b.hu];} return best;} // u = long axis
// roof plan, decided once per building (cleared by townRebuild): flat, or a main roof plus up to 4 wings, one pitch for the building.
// The 0.6 m summer photo can't see complex roofs (their planes cancel out), so it only gets the last word where it can be trusted:
// houses and small buildings are always pitched like the real valley, flat roofs stay on commercial blocks downtown and big boxes.
// Pieces: the footprint is rasterised in its own frame and covered greedily by the biggest rectangles (edges snapped back to the
// real walls), so a house reads as one main roof with lower wings instead of a row of slices; a wing that butts into a bigger roof
// runs its ridge into it (hidden gable end). Ridges run along each piece's long side (near-square main roofs follow the photo),
// rises are capped (wide gables become hips), and whatever the pieces don't cover gets a flat snow cap so there are never holes.
function roofPlan(B){ if(B.rp)return B.rp; const rp=B.rp={flat:true}, O=bOBB(B.p); if(!O||B.a<6)return rp;
  const ph=B.roof?B.roof[3]:B.r, LM=B.lm, res=RES_T.has(B.t), com=COM_T.has(B.t), core=townCore(B.cx,B.cz);
  const pitched = LM&&LM.roof ? LM.roof!=='flat' : ph>0 ? !(com&&B.a>2500) : TOWN.housePitched>0.5&&(res||(!com&&!core&&B.a<12000));
  if(!pitched)return rp;
  // footprint in the box frame: u along the long side, v across
  const ux=O.ux,uz=O.uz, L=B.p.map(([x,z])=>[(x-O.cx)*ux+(z-O.cz)*uz,-(x-O.cx)*uz+(z-O.cz)*ux]);
  const inside=(u,v)=>{let c=false; for(let i=0,j=L.length-1;i<L.length;j=i++){const a=L[i],b=L[j]; if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])c=!c;} return c;};
  const cs=Math.max(0.6,Math.min(Math.sqrt(4*O.hu*O.hv)/24,Math.sqrt(B.a)/32)), nu=Math.max(1,Math.round(2*O.hu/cs)), nv=Math.max(1,Math.round(2*O.hv/cs)), du=2*O.hu/nu, dv=2*O.hv/nv;
  const G=new Uint8Array(nu*nv), X=[]; let tot=0; // scanline fill at cell centres
  for(let j=0;j<nv;j++){ const v=-O.hv+(j+0.5)*dv; X.length=0; for(let i=0,k=L.length-1;i<L.length;k=i++){const a=L[i],b=L[k]; if((a[1]>v)!==(b[1]>v))X.push(a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]));}
    X.sort((a,b)=>a-b); for(let q=0;q+1<X.length;q+=2){const i0=Math.max(0,Math.ceil((X[q]+O.hu)/du-0.5)), i1=Math.min(nu-1,Math.floor((X[q+1]+O.hu)/du-0.5)); for(let i=i0;i<=i1;i++){G[j*nu+i]=1; tot++;}}}
  const bu=[...new Set(L.map(q=>q[0]))], bv=[...new Set(L.map(q=>q[1]))], snap=(x,arr,d)=>{let b=x,bd=d; for(const y of arr){const e=Math.abs(y-x); if(e<bd){bd=e;b=y;}} return b;};
  const pieces=[], hgt=new Int32Array(nu), SI=new Int32Array(nu+1), SH=new Int32Array(nu+1); let left=tot;
  const big=B.a>1500, maxP=big?10:6; for(let it=0;it<maxP&&left>(big?0.015:0.05)*tot;it++){ // biggest all-uncovered rectangle (histogram method, row by row)
    let best=null; hgt.fill(0);
    for(let j=0;j<nv;j++){ for(let i=0;i<nu;i++)hgt[i]=G[j*nu+i]===1?hgt[i]+1:0;
      let n=0; for(let i=0;i<=nu;i++){const h=i<nu?hgt[i]:0; let s=i; while(n&&SH[n-1]>=h){n--; const si=SI[n], sh=SH[n], A=sh*(i-si)*du*dv; if(sh>0&&(!best||A>best.A))best={A,i0:si,i1:i,j0:j-sh+1,j1:j+1}; s=si;} SI[n]=s; SH[n++]=h;}}
    if(!best)break; const u0=snap(-O.hu+best.i0*du,bu,0.8*du), u1=snap(-O.hu+best.i1*du,bu,0.8*du), v0=snap(-O.hv+best.j0*dv,bv,0.8*dv), v1=snap(-O.hv+best.j1*dv,bv,0.8*dv);
    const hu=(u1-u0)/2, hv=(v1-v0)/2; if(Math.min(hu,hv)<1.6||4*hu*hv<Math.max(12,0.025*B.a))break;
    for(let j=best.j0;j<best.j1;j++)for(let i=best.i0;i<best.i1;i++)G[j*nu+i]=2; left-=(best.i1-best.i0)*(best.j1-best.j0);
    const cu=(u0+u1)/2, cv=(v0+v1)/2, R={cx:O.cx+cu*ux-cv*uz,cz:O.cz+cu*uz+cv*ux,ux,uz,hu,hv,lu:cu,lv:cv}; if(hu<hv){[R.ux,R.uz]=[-uz,ux]; [R.hu,R.hv]=[hv,hu]; R.rot=1;} pieces.push(R);}
  if(!pieces.length||(pieces[0].hu*pieces[0].hv*4<0.3*B.a&&tot-left<0.65*tot))return rp; // no clear body (curved or jagged): flat snow roof with a parapet
  // angled wings and bays: the box-frame rectangles can't cover a wing set at an angle, so each big uncovered patch gets its own piece
  // along its own long side (its box, snapped back to the real walls) when the patch fills that box well; an L- or T-shaped patch is
  // split into its biggest rectangles in that frame instead (up to wingSplit); slivers and pieces that would hang past the walls stay flat
  if(left>0){ const seen=new Uint8Array(nu*nv), Q=[], minA=Math.max(TOWN.wingMinArea,0.04*B.a);
    const wing=(W2,a0,a1,b0,b1,pu,pv,cs2)=>{ const u0=snap(a0,pu,0.9*cs2), u1=snap(a1,pu,0.9*cs2), v0=snap(b0,pv,0.9*cs2), v1=snap(b1,pv,0.9*cs2), hu=(u1-u0)/2, hv=(v1-v0)/2;
      if(Math.min(hu,hv)<TOWN.wingThin||4*hu*hv<minA)return null; const cu=(u0+u1)/2, cv=(v0+v1)/2, R={cx:W2.cx+cu*W2.ux-cv*W2.uz,cz:W2.cz+cu*W2.uz+cv*W2.ux,ux:W2.ux,uz:W2.uz,hu,hv,ang:1};
      let out=0; for(let a=-3;a<=3;a++)for(let c=-3;c<=3;c++)if(!insideW(R.cx+R.ux*hu*a/3.5-R.uz*hv*c/3.5,R.cz+R.uz*hu*a/3.5+R.ux*hv*c/3.5))out++;
      if(out>49*TOWN.wingOut)return null; if(hu<hv){[R.ux,R.uz]=[-R.uz,R.ux]; [R.hu,R.hv]=[hv,hu];} return R;}; // its box would hang past the walls: none
    for(let k0=0;k0<nu*nv&&pieces.length<maxP+4;k0++){ if(G[k0]!==1||seen[k0])continue; const cells=[]; Q.length=0; Q.push(k0); seen[k0]=1;
      while(Q.length){const k=Q.pop(); cells.push(k); const i=k%nu, j=(k-i)/nu; for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){ if(a<0||b<0||a>=nu||b>=nv)continue; const q=b*nu+a; if(G[q]===1&&!seen[q]){seen[q]=1; Q.push(q);}}}
      const cA=cells.length*du*dv; if(cA<minA)continue;
      const ex=new Map(); for(const k of cells){const i=k%nu, j=(k-i)/nu, e=ex.get(j); if(!e)ex.set(j,[i,i]); else{if(i<e[0])e[0]=i; if(i>e[1])e[1]=i;}} // the hull only needs each row's end cells
      const pts=[]; for(const [j,[ia,ib]] of ex){const v0=-O.hv+j*dv, v1=v0+dv, ua=-O.hu+ia*du, ub=-O.hu+(ib+1)*du; pts.push([ua,v0],[ua,v1],[ub,v0],[ub,v1]);}
      const hull=ttHull(pts).map(([u,v])=>[O.cx+u*ux-v*uz,O.cz+u*uz+v*ux]), W2=bOBB(hull); if(!W2)continue;
      const pu=B.p.map(([x,z])=>(x-W2.cx)*W2.ux+(z-W2.cz)*W2.uz), pv=B.p.map(([x,z])=>-(x-W2.cx)*W2.uz+(z-W2.cz)*W2.ux), cs2=Math.max(du,dv);
      const whole=cA>=TOWN.wingFill*4*W2.hu*W2.hv&&wing(W2,-W2.hu+cs2/2,W2.hu-cs2/2,-W2.hv+cs2/2,W2.hv-cs2/2,pu,pv,cs2);
      if(whole){pieces.push(whole); for(const k of cells)G[k]=2; left-=cells.length; continue;}
      // split: rasterise the patch in its own frame and take its biggest rectangles (histogram method), each checked like a whole wing
      const mu=Math.max(1,Math.round(2*W2.hu/cs2)), mv=Math.max(1,Math.round(2*W2.hv/cs2)), eu=2*W2.hu/mu, ev=2*W2.hv/mv, P2=new Uint8Array(mu*mv), cw=[];
      for(const k of cells){const i=k%nu, j=(k-i)/nu, u=-O.hu+(i+0.5)*du, v=-O.hv+(j+0.5)*dv, x=O.cx+u*ux-v*uz, z=O.cz+u*uz+v*ux, a=(x-W2.cx)*W2.ux+(z-W2.cz)*W2.uz, c=-(x-W2.cx)*W2.uz+(z-W2.cz)*W2.ux;
        cw.push([k,a,c]); const I=Math.floor((a+W2.hu)/eu), J=Math.floor((c+W2.hv)/ev); if(I>=0&&J>=0&&I<mu&&J<mv)P2[J*mu+I]=1;}
      const h2=new Int32Array(mu), S2=new Int32Array(mu+1), T2=new Int32Array(mu+1);
      for(let it=0;it<TOWN.wingSplit&&pieces.length<maxP+4;it++){ let bst=null; h2.fill(0);
        for(let j=0;j<mv;j++){ for(let i=0;i<mu;i++)h2[i]=P2[j*mu+i]?h2[i]+1:0;
          let n=0; for(let i=0;i<=mu;i++){const h=i<mu?h2[i]:0; let st=i; while(n&&T2[n-1]>=h){n--; const si=S2[n], sh=T2[n], A=sh*(i-si); if(sh>0&&(!bst||A>bst.A))bst={A,i0:si,i1:i,j0:j-sh+1,j1:j+1}; st=si;} S2[n]=st; T2[n++]=h;}}
        if(!bst||bst.A*eu*ev<minA)break; for(let j=bst.j0;j<bst.j1;j++)for(let i=bst.i0;i<bst.i1;i++)P2[j*mu+i]=0; // tried once, kept or not
        const a0=-W2.hu+bst.i0*eu, a1=-W2.hu+bst.i1*eu, b0=-W2.hv+bst.j0*ev, b1=-W2.hv+bst.j1*ev, R=wing(W2,a0,a1,b0,b1,pu,pv,cs2); if(!R)continue;
        pieces.push(R); for(const [k,a,c] of cw)if(G[k]===1&&a>a0&&a<a1&&c>b0&&c<b1){G[k]=2; left--;}}}}
  const deg=TOWN.pitchMin+(TOWN.pitchMax-TOWN.pitchMin)*hashU(B.id,7), tp=Math.tan(deg*Math.PI/180*(com||B.a>600?0.82:1));
  const M=pieces[0], asp=M.hu/M.hv;
  if(pieces.length===1&&asp<1.3&&B.roof&&B.roof[4]&&!(LM&&LM.roof)){[M.ux,M.uz]=[-M.uz,M.ux]; [M.hu,M.hv]=[M.hv,M.hu];} // near-square: the photo picks the ridge
  let kind = LM&&LM.roof ? (LM.roof==='hip'?2:1) : ph>0&&pieces.length===1 ? ph : (M.hu/M.hv>1.35?1:2); if(kind===1&&M.hv>10)kind=2;
  const mainRise=Math.min(M.hv*tp,TOWN.maxRise), inPiece=(R,x,z)=>{const dx=x-R.cx, dz=z-R.cz; return Math.abs(dx*R.ux+dz*R.uz)<R.hu+0.05&&Math.abs(-dx*R.uz+dz*R.ux)<R.hv+0.05;};
  pieces.forEach((R,k)=>{ R.rise=Math.min(R.hv*tp,TOWN.maxRise,k?mainRise*0.98:1e9); R.e=[0,0]; R.gab=[kind===1,kind===1]; R.wall=[false,false];
    if(k)R.gab=R.hu/R.hv>1.35&&R.hv<=10?[true,true]:[false,false];
    for(const s of [0,1]){ const sg=s?1:-1, ex=R.cx+R.ux*sg*(R.hu+0.4), ez=R.cz+R.uz*sg*(R.hu+0.4);
      if(k&&pieces.slice(0,k).some(Q=>inPiece(Q,ex,ez))){R.e[s]=Math.min(R.rise/tp,R.hv*1.5); R.gab[s]=true;} // runs into a bigger roof: ridge dives into it
      else if(R.gab[s]){ const wx=R.cx+R.ux*sg*(R.hu-0.3), wz=R.cz+R.uz*sg*(R.hu-0.3); R.wall[s]=!insideW(ex,ez)&&insideW(wx,wz); if(!R.wall[s])R.gab[s]=false;}}}); // gable only over a real end wall, else hip
  function insideW(x,z){return inside((x-O.cx)*ux+(z-O.cz)*uz,-(x-O.cx)*uz+(z-O.cz)*ux);}
  rp.flat=false; rp.rects=pieces; rp.cap=!(pieces.length===1&&left<0.02*tot); rp.open=left/tot; return rp;} // open: share of the footprint no piece covers (flat snow cap)
// street details, decided once per building (cleared by townRebuild): a door on the wall facing the nearest street (porch roof on houses,
// a sign board over shop doors), a deck on a house's sunniest long wall, a chimney on some house roofs
function detailPlan(B){ if(B.dp)return B.dp; const dp=B.dp={door:null,deck:null,chim:null,sign:false,gar:null,house:false,metal:false}, t=B.t||'', p=B.p, h=k=>hashU(B.id,k);
  const shed=t==='garage'||t==='garages'||t==='shed'||t==='barn'||t==='hangar'||t==='industrial'||t==='greenhouse'||B.a<30;
  const house=RES_T.has(t)&&!shed&&t!=='church'&&t!=='apartments'&&t!=='dormitory'&&!B.lm, shop=!house&&(t==='commercial'||t==='retail'||t==='hotel'||(B.n&&B.a>250)||(!RES_T.has(t)&&B.a>80&&townCore(B.cx,B.cz)));
  dp.house=house; dp.metal=!B.lm&&(house||shed)&&h(40)<(shed?0.6:TOWN.metalShare); // standing-seam metal: common on Wood River Valley homes and barns
  const garB=(t==='garage'||t==='garages')&&B.h>=2.2;
  if(B.h<2.8&&!garB||shed&&!garB)return dp;
  const E=[]; for(let i=0;i<p.length;i++){const a=p[i], b=p[(i+1)%p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.05)continue; E.push({a,l,tx:(b[0]-a[0])/l,tz:(b[1]-a[1])/l,nx:(b[1]-a[1])/l,nz:-(b[0]-a[0])/l});}
  for(const e of E){ const mx=e.a[0]+e.tx*e.l/2, mz=e.a[1]+e.tz*e.l/2; e.d=40; for(let s=1;s<40;s+=1.5)if(roadMask(mx+e.nx*s,mz+e.nz*s)){e.d=s;break;}} // street distance out from each wall (8 m mask)
  // garage door (3 m single or 5.2 m double) on a wall facing a street within 30 m, clear of the front door; the driveway is found per tile (ttDrives)
  const garage=(door)=>{ const dbl=h(32)<0.4, cand=E.filter(e=>e.d<30).sort((a,b)=>a.d-b.d).slice(0,2);
    for(const W of dbl?[5.2,3]:[3]){ for(const e of cand){ if(e.l<W+1.2)continue; let lo=W/2+0.6, hi=e.l-W/2-0.6, s=e.l/2+(h(33)-0.5)*(hi-lo);
        if(door&&door.e===e){ const a=door.s-door.w/2-0.8-W/2, b=door.s+door.w/2+0.8+W/2; s=a-lo>=hi-b?a:b; if(s<lo||s>hi)continue;}
        return {e,s,w:W};}}
    return null;};
  if(garB){ if(TOWN.garage>0)dp.gar=garage(null); return dp;}
  let best=null; for(const e of E){ if(e.l<(shop?3.4:2.6))continue; const sc=e.d-Math.min(e.l,12)*0.15; if(!best||sc<best.sc)best={e,sc};} // nearest street wins, longer walls break ties
  if(best&&TOWN.doors>0.5){const e=best.e, w=shop?1.8:1.0, s=e.l/2+(h(11)-0.5)*Math.max(0,e.l-w-2.4); dp.door={e,s,w,shop,porch:house&&e.l>3.4}; dp.sign=shop&&TOWN.signs>0.5;}
  if(house&&B.a>=90&&h(31)<TOWN.garage)dp.gar=garage(dp.door);
  if(house&&B.a>=60&&B.a<=900&&h(12)<TOWN.deck){ let bd=null; for(const e of E){ if(e.l<4.5||(dp.door&&e===dp.door.e)||(dp.gar&&e===dp.gar.e))continue; const sc=e.l*(0.4+0.6*Math.max(0,e.nz)); if(!bd||sc>bd.sc)bd={e,sc};} // z points south
    if(bd){const e=bd.e, L=Math.min(e.l-1.2,TOWN.deckLen), D=TOWN.deckDepth, s=(e.l-L)/2, m=s+L/2;
      if(!roadMask(e.a[0]+e.tx*m+e.nx*(D+0.5),e.a[1]+e.tz*m+e.nz*(D+0.5)))dp.deck={e,s,L,D};}}
  const rp=roofPlan(B); if(house&&!rp.flat&&B.a>=40&&B.a<=700&&h(13)<TOWN.chimney){const R=rp.rects[0], span=R.gab[0]&&R.gab[1]?R.hu*0.7:Math.max(0,R.hu-R.hv)*0.8;
    dp.chim={R,u:(h(14)*2-1)*span,v:(h(15)<0.5?-1:1)*R.hv*0.35,stone:h(16)<0.6};}
  return dp;}
const TDC={door:[0x5a2a1e,0x2d3b2c,0x3b2a1e,0x6b4a2e,0x22303a].map(c=>new THREE.Color(c)), trim:new THREE.Color(0xcfc6b4), glass:new THREE.Color(0x1c2630), step:new THREE.Color(0x6f6a62),
  stone:new THREE.Color(0x7d776e), brick:new THREE.Color(0x7a3f2e), flue:new THREE.Color(0x2b2622), wood:new THREE.Color(0x6b5038), post:new THREE.Color(0x4a3826),
  sign:[0x2a3d2f,0x5a1f1f,0x1f2b45,0x3a2a1a].map(c=>new THREE.Color(c)), letter:new THREE.Color(0xe8dcc0), snow:new THREE.Color(0xf4f7fb), soff:new THREE.Color(0x4a3b2f),
  gar:[0xdcd8cf,0x7a5536,0x3a3a38,0x5e3a24,0xb9b2a4].map(c=>new THREE.Color(c)), groove:new THREE.Color(0x2a2622), timber:new THREE.Color(0x3a2c20), lamp:new THREE.Color(0xffe2b0), lampBox:new THREE.Color(0x1d1b18)};
// near-only geometry for detailPlan, into the roof mesh (vertex colours); top = wall top
function townDetail(B,top,A,quadC,setFl){ const dp=detailPlan(B), h=k=>hashU(B.id,k), gnd=(x,z)=>Hb(x,z)+RES(x,z), C=TDC;
  // box on axis (tx,tz) with half sizes ht along it, hn across, y0..y1; ct = top colour (null: no top face)
  // nb: no back face (the -n side, against a wall)
  const ob=(x,z,tx,tz,ht,hn,y0,y1,cl,ct,nb)=>{ const nx=tz, nz=-tx, c=(s,r,y)=>[x+tx*s*ht+nx*r*hn,y,z+tz*s*ht+nz*r*hn];
    for(const [s,r,n] of [[0,1,[nx,0,nz]],[0,-1,[-nx,0,-nz]],[1,0,[tx,0,tz]],[-1,0,[-tx,0,-tz]]]){ if(nb&&r<0)continue; const a=s?[s,-1]:[-1,r], b=s?[s,1]:[1,r];
      quadC(A,[c(a[0],a[1],y0),cl],[c(b[0],b[1],y0),cl],[c(b[0],b[1],y1),cl],[c(a[0],a[1],y1),cl],n);}
    if(ct)quadC(A,[c(-1,-1,y1),ct],[c(1,-1,y1),ct],[c(1,1,y1),ct],[c(-1,1,y1),ct],[0,1,0]);};
  const ob2=(x,z,tx,tz,ht,hn,y0,y1,cl)=>{ const nx=tz, nz=-tx, c=(s,r,y)=>[x+tx*s*ht+nx*r*hn,y,z+tz*s*ht+nz*r*hn];
    quadC(A,[c(-1,1,y0),cl],[c(1,1,y0),cl],[c(1,1,y1),cl],[c(-1,1,y1),cl],[nx,0,nz]);}; // one face, outward (seen from the street)
  if(B.ffTop&&dp.door){const e=dp.door.e, mx=e.a[0]+e.tx*e.l/2+e.nx*0.12, mz=e.a[1]+e.tz*e.l/2+e.nz*0.12, tc=new THREE.Color(B.wl.trim); ob(mx,mz,e.tx,e.tz,e.l/2+0.15,0.2,B.ffTop-0.05,B.ffTop+0.22,tc,C.snow); ob(mx,mz,e.tx,e.tz,e.l/2+0.05,0.12,B.ffTop-0.4,B.ffTop-0.05,tc,null,true);} // cornice + frieze
  const D0=dp.door; if(D0){ const e=D0.e, px=e.a[0]+e.tx*D0.s, pz=e.a[1]+e.tz*D0.s, at=(o)=>[px+e.nx*o,pz+e.nz*o], [qx,qz]=at(0.9), gd=gnd(qx,qz), yb=gd+0.18, w=D0.w;
    if(yb+2.6<top){ const [x1,z1]=at(0.045), [x2,z2]=at(0.095), [x3,z3]=at(0.5);
      const dc=D0.shop?C.glass:C.door[Math.floor(h(17)*C.door.length)];
      if(KIT.parts&&!D0.shop&&TT.kwCur){const yaw=Math.atan2(e.nx,e.nz); TT.kwCur.push([px+e.nx*0.002,yb+1.05,pz+e.nz*0.002,yaw,w,2.1,B.wl?B.wl.trim:0xffffff,1,dc.getHex()]);} // v57 Blender door: panels, glass lite, brass, its own casing
      else{ ob(x1,z1,e.tx,e.tz,w/2+0.1,0.045,yb-0.02,yb+2.22,C.trim,null,true); const d0=[x2-e.tx*w/2,0,z2-e.tz*w/2], d1=[x2+e.tx*w/2,0,z2+e.tz*w/2];
      quadC(A,[[d0[0],yb,d0[2]],dc],[[d1[0],yb,d1[2]],dc],[[d1[0],yb+2.1,d1[2]],dc],[[d0[0],yb+2.1,d0[2]],dc],[e.nx,0,e.nz]);} // door leaf, proud of the trim
      ob(x3,z3,e.tx,e.tz,w/2+0.35,0.42,gd-0.4,yb,C.step,C.snow,true); // step, snow on it
      if(D0.porch&&yb+3.0<top){ const pw=w/2+0.55, dd=1.3, y0=yb+2.6, y1=yb+2.32, c=(s,o,y)=>[px+e.tx*s*pw+e.nx*o,y,pz+e.tz*s*pw+e.nz*o], sl=Math.atan2(y0-y1,dd), n=[e.nx*Math.sin(sl),Math.cos(sl),e.nz*Math.sin(sl)];
        quadC(A,[c(-1,0,y0),C.snow],[c(1,0,y0),C.snow],[c(1,dd,y1),C.snow],[c(-1,dd,y1),C.snow],n); quadC(A,[c(-1,0,y0-0.14),C.soff],[c(1,0,y0-0.14),C.soff],[c(1,dd,y1-0.14),C.soff],[c(-1,dd,y1-0.14),C.soff],[-n[0],-n[1],-n[2]]);
        quadC(A,[c(-1,dd,y1),C.post],[c(1,dd,y1),C.post],[c(1,dd,y1-0.14),C.post],[c(-1,dd,y1-0.14),C.post],[e.nx,0,e.nz]);
        for(const s of [-1,1]){const [x,z]=[px+e.tx*s*(pw-0.12)+e.nx*(dd-0.12),pz+e.tz*s*(pw-0.12)+e.nz*(dd-0.12)]; ob(x,z,e.tx,e.tz,0.07,0.07,gnd(x,z)-0.3,y1-0.14,C.post,null);}} // two porch posts
      if(dp.sign&&yb+4.0<top){ const k=C.sign[Math.floor(h(18)*C.sign.length)], [x4,z4]=at(0.07), sw=Math.min(e.l/2-0.3,1.6), y0=yb+2.95, y1=y0+0.62; // board between the shop windows and the floor above
        ob(x4,z4,e.tx,e.tz,sw,0.05,y0,y1,k,C.snow,true); const f=(u0,u1,ya,yc)=>{const p0=[px+e.tx*u0+e.nx*0.125,ya,pz+e.tz*u0+e.nz*0.125], p1=[px+e.tx*u1+e.nx*0.125,ya,pz+e.tz*u1+e.nz*0.125];
          quadC(A,[p0,C.letter],[p1,C.letter],[[p1[0],yc,p1[2]],C.letter],[[p0[0],yc,p0[2]],C.letter],[e.nx,0,e.nz]);};
        const nw=2+Math.floor(h(19)*2), wl=[]; let tot=0; for(let i=0;i<nw;i++){const w=0.5+h(20+i); wl.push(w); tot+=w;} // painted words: light blocks with gaps, centred
        const span=2*sw-0.5, gap=0.18, sc=(span-gap*(nw-1))/tot; let u=-span/2; for(const w of wl){const L=w*sc; f(u,u+L,y0+0.17,y0+0.45); u+=L+gap;}}}}
  // porch lamp beside the front door: dark backplate, glowing glass from dusk (roof flag 0); two quads, flat on the wall
  if(D0&&!D0.shop){ const e=D0.e, side=h(21)<0.5?-1:1, u=D0.s+side*(D0.w/2+0.32), x=e.a[0]+e.tx*u+e.nx*0.08, z=e.a[1]+e.tz*u+e.nz*0.08, y=gnd(e.a[0]+e.tx*u+e.nx*0.9,e.a[1]+e.tz*u+e.nz*0.9)+0.18+1.75;
    if(y+0.5<top){ if(KIT.parts&&TT.kwCur)TT.kwCur.push([x-e.nx*0.08,y+0.14,z-e.nz*0.08,Math.atan2(e.nx,e.nz),1,1,false,3]); /* Blender lantern, lit from dusk */ else{ob2(x,z,e.tx,e.tz,0.09,-0.05,y,y+0.28,C.lampBox); setFl(0); ob2(x,z,e.tx,e.tz,0.06,-0.045,y+0.05,y+0.23,C.lamp); setFl(1);}}}
  // garage door: trim, panel door with four horizontal panels, at driveway level
  const G0=dp.gar; if(G0){ const e=G0.e, px=e.a[0]+e.tx*G0.s, pz=e.a[1]+e.tz*G0.s, at=o=>[px+e.nx*o,pz+e.nz*o], [qx,qz]=at(0.9), yb=gnd(qx,qz)+0.06, w=G0.w, gh=w>4?2.25:2.15;
    if(yb+gh+0.3<top){ const [x1,z1]=at(0.05); ob(x1,z1,e.tx,e.tz,w/2+0.12,0.05,yb-0.05,yb+gh+0.14,dp.house?C.trim:C.timber,C.snow,true);
      const dc=C.gar[Math.floor(h(34)*C.gar.length)], pf=(o,y0,y1,u0,u1,cl)=>{const a0=[px+e.tx*u0+e.nx*o,0,pz+e.tz*u0+e.nz*o], a1=[px+e.tx*u1+e.nx*o,0,pz+e.tz*u1+e.nz*o];
        quadC(A,[[a0[0],y0,a0[2]],cl],[[a1[0],y0,a1[2]],cl],[[a1[0],y1,a1[2]],cl],[[a0[0],y1,a0[2]],cl],[e.nx,0,e.nz]);};
      if(KIT.parts&&TT.kwCur){const [gx,gz]=at(0.1); TT.kwCur.push([gx,yb+gh/2,gz,Math.atan2(e.nx,e.nz),w,gh,false,2,dc.getHex()]);} /* v57 Blender sectional door */
      else{ pf(0.105,yb,yb+gh,-w/2,w/2,dc); for(let k=1;k<4;k++){const y=yb+gh*k/4; pf(0.11,y-0.025,y+0.015,-w/2+0.04,w/2-0.04,C.groove);} // panel joints
      if(w>4)pf(0.11,yb+0.04,yb+gh-0.04,-0.02,0.02,C.groove);}}} // double door: centre stile
  const K=dp.chim; if(K){ const R=K.R, x=R.cx+R.ux*K.u-R.uz*K.v, z=R.cz+R.uz*K.u+R.ux*K.v, end=K.u>0?1:0;
    const ys=top+R.rise*Math.max(0,Math.min(1-Math.abs(K.v)/R.hv,R.gab[end]?1:(R.hu-Math.abs(K.u))/R.hv)), yr=top+R.rise;
    ob(x,z,R.ux,R.uz,0.42,0.42,ys-0.6,yr+0.85,K.stone?C.stone:C.brick,null); ob(x,z,R.ux,R.uz,0.5,0.5,yr+0.85,yr+1.0,C.flue,C.snow);}
  const Dk=dp.deck; if(Dk){ const e=Dk.e, at=(u,o)=>[e.a[0]+e.tx*u+e.nx*o,e.a[1]+e.tz*u+e.nz*o], s0=Dk.s, s1=Dk.s+Dk.L, D=Dk.D;
    let gm=-1e9; for(const [u,o] of [[s0,0.2],[s1,0.2],[s0,D],[s1,D]])gm=Math.max(gm,gnd(...at(u,o))); const fy=gm+0.55;
    if(fy+2.4<top){ const [cx,cz]=at((s0+s1)/2,D/2+0.02); ob(cx,cz,e.tx,e.tz,Dk.L/2,D/2,fy-0.22,fy,C.wood,C.snow,true);
      const np=Math.max(2,Math.ceil(Dk.L/2.5)+1); for(let i=0;i<np;i++){const [x,z]=at(s0+0.06+(Dk.L-0.12)*i/(np-1),D-0.06); ob(x,z,e.tx,e.tz,0.07,0.07,gnd(x,z)-0.3,fy+1.0,C.post,null);} // posts: ground to rail
      for(const s of [s0+0.06,s1-0.06]){const [x,z]=at(s,0.3); ob(x,z,e.tx,e.tz,0.05,0.05,fy,fy+1.0,C.post,null);}
      const bg=TOWN.baluster; if(bg>0){ const bal=(u,o,tx,tz)=>{const [x,z]=at(u,o); ob2(x,z,tx,tz,0.03,0.025,fy,fy+0.92,C.post);}; // balusters: thin boards facing out
        for(let i=1,n=Math.floor(Dk.L/bg);i<n;i++)bal(s0+Dk.L*i/n,D-0.06,e.tx,e.tz);
        for(const [s,sg] of [[s0+0.06,1],[s1-0.06,-1]])for(let i=1,n=Math.floor((D-0.3)/bg);i<n;i++)bal(s,0.3+(D-0.36)*i/n,e.nx*sg,e.nz*sg);}
      for(const y of [fy+0.05,fy+0.92]){ const tp=y>fy+0.5?C.snow:C.wood, [ox,oz]=at((s0+s1)/2,D-0.06); ob(ox,oz,e.tx,e.tz,Dk.L/2,0.05,y,y+0.1,C.wood,tp);
        for(const s of [s0+0.06,s1-0.06]){const [x,z]=at(s,D/2+0.12); ob(x,z,e.nx,e.nz,D/2-0.12,0.05,y,y+0.1,C.wood,tp);}}}}}
// geometry builder: walls (+windows), roof; lod 0 = near, 1 = far
// run a builder generator to the end (sync builds: teleports, tools)
function ttRun(g){ let r; while(!(r=g.next()).done); return r.value;}
function townGeo(list,lod){return ttRun(townGeoG(list,lod));}
// yields after each building, so a tile's build can spread over frames
function* townGeoG(list,lod){ const P=[],N=[],C=[],Wv=[],Wm=[],RP=[],RN=[],RC=[],RF=[], col=new THREE.Color(), snowC=new THREE.Color(0xf4f7fb), eaveC=new THREE.Color(0x2e241d), soffC=new THREE.Color(0x4a3b2f);
  let wm=[0,0], rfl=1; // rfl: roof flag for what's drawn next into the roof mesh (see ttC)
  // every triangle is wound to face its given normal (front faces only), whatever order the corners come in
  const tri=(A,a,b,c,n,cl,wa,wb,wc,wz)=>{ if(ttFlip(a,b,c,n)){[b,c]=[c,b];[wb,wc]=[wc,wb];}
    for(const [v,w] of [[a,wa],[b,wb],[c,wc]]){A[0].push(v[0],v[1],v[2]); A[1].push(n[0],n[1],n[2]); A[2].push(cl.r,cl.g,cl.b); if(A===Ra)RF.push(rfl); else if(A[3]&&wz!==undefined){A[3].push(w[0],w[1],wz); A[4].push(wm[0],wm[1]);}}};
  const triC=(A,a,b,c,n)=>{ if(ttFlip(a[0],b[0],c[0],n)){[b,c]=[c,b];} for(const [v,cl] of [a,b,c]){A[0].push(v[0],v[1],v[2]); A[1].push(n[0],n[1],n[2]); A[2].push(cl.r,cl.g,cl.b); if(A===Ra)RF.push(rfl);}};
  const quadC=(A,a,b,c,d,n)=>{triC(A,a,b,c,n); triC(A,a,c,d,n);};
  const quad=(A,a,b,c,d,n,cl,arr,w)=>{ if(w){tri(A,a,b,c,n,cl,w[0],w[1],w[2],w[4]); tri(A,a,c,d,n,cl,w[0],w[2],w[3],w[4]);} else {tri(A,a,b,c,n,cl); tri(A,a,c,d,n,cl); if(A[3]&&A===Wa)for(let i=0;i<6;i++){A[3].push(0,0,0); A[4].push(0,0);}}};
  var Wa=[P,N,C,Wv,Wm]; const Ra=[RP,RN,RC,RF]; const KW=TT.kwCur=[]; // near tiles: every window's rect for the Blender casings (townKitMeshes)
  for(const B of list){ const [g0,g1]=bGround(B), base=g0-0.6, top=g1+B.h, W=wallLook(B), dpl=detailPlan(B); col.setRGB(W.tint[0],W.tint[1],W.tint[2]); wm=[W.L+(dpl.house&&TOWN.corners>0.5?32:0),W.base>0?W.base+(g1-g0):-9.0]; // +32: corner boards
    for(let i=0;i<B.p.length;i++){const a=B.p[i], b=B.p[(i+1)%B.p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.05)continue;
      const n=[(b[1]-a[1])/l,0,-(b[0]-a[0])/l]; // outward for clockwise-on-map rings
      const tx=(b[0]-a[0])/l, tz=(b[1]-a[1])/l, cut=[]; for(const o of [dpl.gar,dpl.door])if(o&&o.e.a===a)cut.push([o.s-o.w/2-0.15,o.s+o.w/2+0.15]); cut.sort((x,y)=>x[0]-y[0]); // no window behind a garage or front door
      const seg=[]; let u0=0; for(const [c0,c1] of cut){ if(c0>u0)seg.push([u0,c0,1]); seg.push([Math.max(u0,c0),Math.min(l,c1),0]); u0=Math.min(l,c1);} if(u0<l)seg.push([u0,l,1]);
      const ffw=W.ff&&dpl.door&&dpl.door.e.a===a&&roofPlan(B).flat?W.ff:0; // western false front on the street wall
      if(ffw){const p0=[a[0],top,a[1]], p1=[b[0],top,b[1]], q1=[b[0],top+ffw,b[1]], q0=[a[0],top+ffw,a[1]]; quad(Wa,p0,p1,q1,q0,n,col,null,[[0,top-g0],[l,top-g0],[l,top+ffw-g0],[0,top+ffw-g0],0]); quad(Wa,p1,p0,q0,q1,[-n[0],0,-n[2]],col,null,[[0,top-g0],[l,top-g0],[l,top+ffw-g0],[0,top+ffw-g0],0]); B.ffTop=top+ffw; B.ffE=a;}
      for(const [s0,s1,wn] of seg){ const L=s1-s0; if(L<0.01)continue; const pa=[a[0]+tx*s0,a[1]+tz*s0], pb=[a[0]+tx*s1,a[1]+tz*s1];
        quad(Wa,[pa[0],base,pa[1]],[pb[0],base,pb[1]],[pb[0],top,pb[1]],[pa[0],top,pa[1]],n,col,null,[[0,base-g0],[L,base-g0],[L,top-g0],[0,top-g0],(W.win&&wn?W.win:0)+16*((s0<0.01?1:0)+(s1>l-0.01?2:0))+64*Math.round(L*4)]);
        if(lod===0&&KIT.parts&&W.win&&wn){const yaw=Math.atan2(n[0],n[2]); for(const [u,y,w,h] of winRects(W.win,Math.round(L*4)*0.25,wm[1],top-g0)){const x=pa[0]+tx*u+n[0]*0.002, z=pa[1]+tz*u+n[2]*0.002;
          KW.push([x,g0+y,z,yaw,w,h,W.trim,0]); if(W.shut&&w<2.2&&u-w/2>0.75&&u+w/2<L-0.75){KW.push([x,g0+y,z,yaw,w,h,W.trim,4,W.shut]);} if(W.boxes&&w<2.4)KW.push([x,g0+y,z,yaw,w,h,W.trim,5]);}}}} // u restarts per wall piece; z = style + 16 x real corners + 64 x piece length
    const rp=roofPlan(B);
    // roof colours: the real material from the photo at the eaves, snow building up toward the ridge (metal roofs shed more)
    const rc=B.roof?new THREE.Color().setRGB(B.roof[0]/255,B.roof[1]/255,B.roof[2]/255,THREE.SRGBColorSpace):null, metal=rc&&(Math.max(rc.r,rc.g,rc.b)-Math.min(rc.r,rc.g,rc.b)<0.06&&(rc.r+rc.g+rc.b)<0.5||dpl.metal);
    const eaveSnow=rc?(metal?0.25:0.55):1, ridgeSnow=rc?(metal?0.7:0.92):1, cE=rc?snowC.clone().lerp(rc,1-eaveSnow):snowC, cR=rc?snowC.clone().lerp(rc,1-ridgeSnow):snowC;
    // one roof piece R (centre, long axis u, half sizes, rise; per end: gable or hip, extension into a bigger roof, gable wall).
    // Near: a real slab (snow on top, dark wood soffit under the overhang, fascia round the outer edges) so eaves read from the street.
    const roofRect=(R)=>{
      const ov=lod===0?(dpl.house?TOWN.eaveHouse:TOWN.eave):0.2, rise=R.rise, tp=rise/R.hv, cs=1/Math.sqrt(1+tp*tp), sn=tp*cs, ux=R.ux, uz=R.uz, vx=-uz, vz=ux;
      const U0=R.hu+R.e[0]+(R.e[0]?0:ov), U1=R.hu+R.e[1]+(R.e[1]?0:ov), HV=R.hv+ov, ey=top-ov*tp, yr=top+rise;
      const at=(u,v,y)=>[R.cx+ux*u+vx*v,y,R.cz+uz*u+vz*v];
      let rs=R.gab[0]?-U0:-U0+HV, re=R.gab[1]?U1:U1-HV; if(rs>re){const m=(rs+re)/2; rs=re=m;}
      const r0=at(rs,0,yr), r1=at(re,0,yr), a=at(-U0,-HV,ey), b=at(U1,-HV,ey), c=at(U1,HV,ey), d=at(-U0,HV,ey);
      const nL=[-vx*sn,cs,-vz*sn], nR=[vx*sn,cs,vz*sn], nE=[ux*sn,cs,uz*sn], nW=[-ux*sn,cs,-uz*sn];
      const planes=[[[a,cE],[b,cE],[r1,cR],[r0,cR],nL],[[c,cE],[d,cE],[r0,cR],[r1,cR],nR]];
      if(!R.gab[1])planes.push([[b,cE],[c,cE],[r1,cR],nE]); if(!R.gab[0])planes.push([[d,cE],[a,cE],[r0,cR],nW]);
      rfl=metal?0.5:1; for(const pl of planes){const n=pl[pl.length-1]; if(pl.length===5)quadC(Ra,pl[0],pl[1],pl[2],pl[3],n); else triC(Ra,pl[0],pl[1],pl[2],n);} rfl=1;
      // v59 near eaves: a rolled snow cornice along each long eave (stretched) and runs of icicles (1.5 m pieces; metal roofs shed, so fewer)
      if(lod===0&&KIT.parts&&ov>0.25){ const hb=k=>hashU(B.id,k), ice=metal?0.25:0.7;
        for(const [p,q,sg] of [[a,b,-1],[d,c,1]]){ const ex=q[0]-p[0], ez=q[2]-p[2], el=Math.hypot(ex,ez); if(el<1.2)continue; const ox=vx*sg, oz=vz*sg, yaw=Math.atan2(ox,oz), mx=(p[0]+q[0])/2+ox*0.03, mz=(p[2]+q[2])/2+oz*0.03;
          if(!metal||hb(60+sg)<0.4)KW.push([mx,ey+0.02,mz,yaw,el,1,0,6]);
          if(hb(62+sg)<ice){const n=Math.floor(el/1.5); for(let i=0;i<n;i++){const t=(i+0.5)/n; if(hb(64+i*3+sg)<0.35)continue; KW.push([p[0]+ex*t+ox*0.05,ey-0.03,p[2]+ez*t+oz*0.05,yaw,1.5,1,0,7]);}}}}
      for(const s of [0,1])if(R.wall[s]){const sg=s?1:-1, e=at(sg*R.hu,-R.hv,top), f=at(sg*R.hu,R.hv,top), g=at(sg*R.hu,0,yr); // gable wall triangle, same siding as the walls
        tri(Wa,e,f,g,[ux*sg,0,uz*sg],col,[0,top-g0],[2*R.hv,top-g0],[R.hv,yr-g0],0);}
      if(lod===0){ const th=0.2, dn=(p)=>[p[0],p[1]-th/cs,p[2]];
        for(const pl of planes){const n=pl[pl.length-1], m=[-n[0],-n[1],-n[2]], v=pl.slice(0,-1).map(q=>[dn(q[0]),soffC]); if(v.length===4)quadC(Ra,v[0],v[1],v[2],v[3],m); else triC(Ra,v[0],v[1],v[2],m);}
        // fascia: a dark board th deep along every outer edge (eaves; rakes at open gable ends); none where the piece runs into a bigger roof
        const edges=[[a,b,[-vx,0,-vz]],[c,d,[vx,0,vz]]];
        if(!R.gab[1])edges.push([b,c,[ux,0,uz]]); else if(!R.e[1])edges.push([b,r1,[ux,0,uz]],[r1,c,[ux,0,uz]]);
        if(!R.gab[0])edges.push([d,a,[-ux,0,-uz]]); else if(!R.e[0])edges.push([d,r0,[-ux,0,-uz]],[r0,a,[-ux,0,-uz]]);
        for(const [p,q,n] of edges)quadC(Ra,[p,eaveC],[q,eaveC],[dn(q),eaveC],[dn(p),eaveC],n);}
    };
    if(!rp.flat){ for(const R of rp.rects)roofRect(R);
      if(rp.cap){ const tris=THREE.ShapeUtils.triangulateShape(B.p.map(q=>new THREE.Vector2(q[0],q[1])),[]); // flat snow over whatever the pieces leave open
        for(const [a,b,c] of tris){const A=B.p[a],Bq=B.p[b],Cq=B.p[c]; tri(Ra,[A[0],top-0.05,A[1]],[Cq[0],top-0.05,Cq[1]],[Bq[0],top-0.05,Bq[1]],[0,1,0],cE);}}
    } else { // flat roof: snow cap on the footprint + a dark parapet edge
      const tris=THREE.ShapeUtils.triangulateShape(B.p.map(q=>new THREE.Vector2(q[0],q[1])),[]);
      for(const [a,b,c] of tris){const A=B.p[a],Bq=B.p[b],Cq=B.p[c]; tri(Ra,[A[0],top+0.35,A[1]],[Cq[0],top+0.35,Cq[1]],[Bq[0],top+0.35,Bq[1]],[0,1,0],rc?snowC.clone().lerp(rc,0.22):snowC);}
      for(let i=0;i<B.p.length;i++){const a=B.p[i], b=B.p[(i+1)%B.p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.05)continue; const n=[(b[1]-a[1])/l,0,-(b[0]-a[0])/l];
        quad(Ra,[a[0],top,a[1]],[b[0],top,b[1]],[b[0],top+0.35,b[1]],[a[0],top+0.35,a[1]],n,eaveC);}}
    if(lod===0){TT.kwCur=KW; townDetail(B,top,Ra,quadC,f=>{rfl=f;});}
    yield;
  }
  const mk=function*(A,mat,w){ if(!A[0].length)return null; const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(A[0],3)); yield; g.setAttribute('normal',ttN(A[1])); yield; // packing a tile's arrays is spread over steps too
    g.setAttribute('color',ttC(A[2],w?null:A[3])); yield; if(w){g.setAttribute('wuv',new THREE.Float32BufferAttribute(A[3],3)); g.setAttribute('wmt',new THREE.Float32BufferAttribute(A[4],2));}
    g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop); const m=new THREE.Mesh(g,mat); m.castShadow=lod===0; m.receiveShadow=true; m.matrixAutoUpdate=false; return m;};
  const mw=yield* mk(Wa,TT.mats.wall,true), mr=yield* mk(Ra,TT.mats.roof); const out=[mw,mr].filter(Boolean); out.kw=KW; return out;}
// plowed road ribbons draped on the ground (every ≤5 m), snowbanks on both shoulders when near
const BERM=[[0,-0.06],[0.25,0.3],[0.6,0.46],[1.05,0.33],[1.6,-0.3]]; // snowbank cross-section: metres out from the road edge, metres up
// 1 m mask of every road surface around a tile (its roads + the neighbours'), so berms stop at intersections
function ttRoadMask(t){return ttRun(ttRoadMaskG(t));}
// each road segment is a capsule (half width + 0.2 m): fill its cells row by row, clipped to the mask; yields after each road
function* ttRoadMaskG(t){ const T=TT.tile, x0=t.x-T/2-8, z0=t.z-T/2-8, n=T+16, M=new Uint8Array(n*n);
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const nt=TT.tiles.get(ttKey(t.i+a,t.j+b)); if(!nt)continue;
    for(const r of nt.roads){const hw=r.w/2+0.2, h2=hw*hw;
      for(let i=1;i<r.pts.length;i++){const ax=r.pts[i-1][0]-x0, az=r.pts[i-1][1]-z0, bx=r.pts[i][0]-x0, bz=r.pts[i][1]-z0;
        if(Math.max(ax,bx)<-hw||Math.min(ax,bx)>n+hw||Math.max(az,bz)<-hw||Math.min(az,bz)>n+hw)continue;
        const dx=bx-ax, dz=bz-az, L=Math.hypot(dx,dz), nx=L>1e-6?-dz/L*hw:0, nz=L>1e-6?dx/L*hw:0, cx=[ax+nx,bx+nx,bx-nx,ax-nx], cz=[az+nz,bz+nz,bz-nz,az-nz];
        const J0=Math.max(0,Math.floor(Math.min(az,bz)-hw)), J1=Math.min(n-1,Math.ceil(Math.max(az,bz)+hw));
        for(let J=J0;J<=J1;J++){ const z=J+0.5; let lo=1e9, hi=-1e9;
          for(const [px,pz] of [[ax,az],[bx,bz]]){const e=z-pz; if(e*e<=h2){const w=Math.sqrt(h2-e*e); lo=Math.min(lo,px-w); hi=Math.max(hi,px+w);}} // end caps
          for(let k=0;k<4;k++){const k2=(k+1)&3, z1=cz[k], z2=cz[k2]; if((z1<=z)!==(z2<=z)){const x=cx[k]+(cx[k2]-cx[k])*(z-z1)/(z2-z1); lo=Math.min(lo,x); hi=Math.max(hi,x);}} // body
          if(hi<lo)continue; const I0=Math.max(0,Math.floor(lo)), I1=Math.min(n-1,Math.floor(hi)); if(I1>=I0)M.fill(1,J*n+I0,J*n+I1+1);}}
      yield;}}
  return {x0,z0,n,M};}
function ttMask(m,x,z){const I=Math.floor(x-m.x0),J=Math.floor(z-m.z0); return I>=0&&J>=0&&I<m.n&&J<m.n?m.M[J*m.n+I]:0;}
function ttOnRoad(m,x,z){const I=Math.floor(x-m.x0),J=Math.floor(z-m.z0); return I>=0&&J>=0&&I<m.n&&J<m.n&&m.M[J*m.n+I]===1;}
function roadGeo(list,lod,mask){return ttRun(roadGeoG(list,lod,mask));}
// yields after each road; vertices go straight into flat arrays (no per-vertex arrays)
function* roadGeoG(list,lod,mask){ const P=[],N=[],C=[],U=[], BP=[],BN=[],BC=[], white=new THREE.Color(0xeef2f7), dirty=new THREE.Color(0xb9bcbf);
  // triangle (a,b,c) facing up (+y) or along n: swap b,c when it winds the wrong way
  const up=(ax,ay,az,bx,by,bz,cx,cy,cz,ua,ub,uc,w)=>{ if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<0){P.push(ax,ay,az,cx,cy,cz,bx,by,bz); U.push(ua,w,uc,w,ub,w);} else {P.push(ax,ay,az,bx,by,bz,cx,cy,cz); U.push(ua,w,ub,w,uc,w);}
    N.push(0,1,0,0,1,0,0,1,0); C.push(1,1,1,1,1,1,1,1,1);};
  const bt=(A,B,Cc,n,c0,c1,c2)=>{ const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=Cc[0]-A[0],vy=Cc[1]-A[1],vz=Cc[2]-A[2], f=(uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]<0;
    const Q=f?[A,Cc,B]:[A,B,Cc], K=f?[c0,c2,c1]:[c0,c1,c2]; for(let q=0;q<3;q++){BP.push(Q[q][0],Q[q][1],Q[q][2]); BN.push(n[0],n[1],n[2]); BC.push(K[q].r,K[q].g,K[q].b);}};
  for(const r of list){ const pts=[]; for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(lod?12:5))); for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);} pts.push(r.pts[r.pts.length-1]);
    const hw=r.w/2, side=[];
    for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)], b=pts[Math.min(pts.length-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/l, nz=(b[0]-a[0])/l, [x,z]=pts[i];
      const yc=(rdAt(x,z)>=1?RD.h:Hb(x,z)+RES(x,z))+(r.k==='driveway'?0.045:0.06); side.push([x,z,nx,nz,yc,rvAt(x,z)>0]); if((i&63)===63)yield;} // a driveway sits just under the street it meets
    for(const q of side)if(q[5])q[6]=1; // on a bridge: no snowbanks
    for(let i=0;i<side.length-1;i++){const s0=side[i], s1=side[i+1]; if((i&63)===63)yield;
      const L0x=s0[0]+s0[2]*hw, L0z=s0[1]+s0[3]*hw, R0x=s0[0]-s0[2]*hw, R0z=s0[1]-s0[3]*hw, L1x=s1[0]+s1[2]*hw, L1z=s1[1]+s1[3]*hw, R1x=s1[0]-s1[2]*hw, R1z=s1[1]-s1[3]*hw;
      up(R0x,s0[4],R0z,L0x,s0[4],L0z,L1x,s1[4],L1z,-1,1,1,r.w); up(R0x,s0[4],R0z,L1x,s1[4],L1z,R1x,s1[4],R1z,-1,1,-1,r.w);
      if(lod===0&&r.k!=='cycleway'&&mask&&!s0[6]){ // plowed snowbank on both shoulders: a rounded berm profile (offset out, height), skipped where it would cross another street
        for(const sg of [1,-1]){ const cx=(s0[0]+s1[0])/2+s0[2]*sg*(hw+0.7), cz=(s0[1]+s1[1])/2+s0[3]*sg*(hw+0.7); if(ttOnRoad(mask,cx,cz)||ttOnRoad(mask,cx+s0[2]*sg*0.9,cz+s0[3]*sg*0.9)||r.k!=='driveway'&&(ttMask(mask,cx,cz)===2||ttMask(mask,cx+s0[2]*sg*0.9,cz+s0[3]*sg*0.9)===2))continue;
          const dw=r.k==='driveway', bs=dw?TOWN.driveBank:1; if(dw&&Math.hypot(s0[0]-r.pts[0][0],s0[1]-r.pts[0][1])<2.5)continue; // driveways: a low shovelled bank, none against the house
          const e=(s,o,y)=>[s[0]+s[2]*sg*(hw+o*bs),s[4]+y*bs,s[1]+s[3]*sg*(hw+o*bs)];
          for(let q=0;q<BERM.length-1;q++){const [o0,y0]=BERM[q],[o1,y1]=BERM[q+1], sl=Math.atan2(y1-y0,o1-o0), n=[-s0[2]*sg*Math.sin(sl),Math.cos(sl),-s0[3]*sg*Math.sin(sl)], c0=q===0?dirty:white;
            const A=e(s0,o0,y0),B=e(s1,o0,y0),Cc=e(s1,o1,y1),D=e(s0,o1,y1); bt(A,B,Cc,n,c0,c0,white); bt(A,Cc,D,n,c0,white,white);}}}}
    yield;}
  const out=[]; if(P.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',ttN(N)); g.setAttribute('color',ttC(C)); g.setAttribute('ruv',new THREE.Float32BufferAttribute(U,2)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.road); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);} yield;
  if(BP.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(BP,3)); g.setAttribute('normal',ttN(BN)); g.setAttribute('color',ttC(BC)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.bank); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  return out;}
// river ribbons: water across the channel at the water level, ice shelves along both edges (near tiles only)
function riverGeo(list,lod){ const P=[],N=[],U=[],C=[], IP=[],IN=[],IC=[], ice=new THREE.Color(0xe9f0f6);
  for(const r of list){ let u=0; const S=[]; for(let i=0;i<r.pts.length;i++){const a=r.pts[Math.max(0,i-1)],b=r.pts[Math.min(r.pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; if(i)u+=Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]); S.push([r.pts[i][0],r.pts[i][1],-(b[1]-a[1])/l,(b[0]-a[0])/l,r.h[i]+0.05,u]);}
    const hw=r.W/2;
    for(let i=0;i<S.length-1;i++){const s0=S[i],s1=S[i+1], v=(s,o,dy=0)=>[s[0]+s[2]*o,s[4]+dy,s[1]+s[3]*o];
      const quad=(A,B,Cc,D,ua,ub,arrP,arrN,arrC,col,uvs)=>{for(const T of [[A,B,Cc],[A,Cc,D]]){ if(ttFlip(T[0],T[1],T[2],[0,1,0])){T.reverse();} for(const q of T){arrP.push(...q); arrN.push(0,1,0); if(col)arrC.push(col.r,col.g,col.b);} }
        if(uvs)for(const T of [[[s0[5],0],[s1[5],0],[s1[5],1]],[[s0[5],0],[s1[5],1],[s0[5],1]]]){ /* uv per corner, matched below */ }};
      // water (uv: u = metres along, v = across 0..1); winding fixed per triangle
      const A=v(s0,-hw),B=v(s1,-hw),Cq=v(s1,hw),D=v(s0,hw), uA=[s0[5],0],uB=[s1[5],0],uC=[s1[5],r.W],uD=[s0[5],r.W];
      for(const T of [[[A,uA],[B,uB],[Cq,uC]],[[A,uA],[Cq,uC],[D,uD]]]){ if(ttFlip(T[0][0],T[1][0],T[2][0],[0,1,0]))T.reverse(); for(const [q,uv] of T){P.push(...q); N.push(0,1,0); U.push(uv[0],uv[1]);}}
      if(lod===0)for(const sg of [1,-1]){ // shore ice: ragged inner edge (0.55-0.9 of the half width), snow lip on the bank
        const ri=(s)=>hw*(0.55+0.35*vnoise(s[0]*0.09+sg*7,s[1]*0.09)), e0=v(s0,sg*ri(s0),0.07),e1=v(s1,sg*ri(s1),0.07),o0=v(s0,sg*(hw+1.2),0.25),o1=v(s1,sg*(hw+1.2),0.25); quad(e0,e1,o1,o0,0,0,IP,IN,IC,ice);}}}
  const out=[]; if(P.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',ttN(N)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.computeTangents?0:0; g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.water); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  if(IP.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(IP,3)); g.setAttribute('normal',ttN(IN)); g.setAttribute('color',ttC(IC)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.bank); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  return out;}
// a tile build is a generator: buildings, road mask, roads, rivers, one small step at a time, so it spreads over frames
function* ttJob(t,lod){ const gm=yield* townGeoG(t.bld,lod), ms=[...gm];  const mask=lod===0&&t.roads.length?(yield* ttRoadMaskG(t)):null;
  const dr=mask?(yield* ttDrivesG(t,mask)):[];
  if(dr.length)ms.parking=dr.map(trafParkingSpot).filter(Boolean);
  ms.push(...(yield* roadGeoG(dr.length?t.roads.concat(dr):t.roads,lod,mask)), ...riverGeo(t.rivers,lod)); ms.kw=gm.kw; ms.kitV=KIT.parts?1:0; return ms;}
// plowed driveways (near only): from each garage door straight out to the street it faces (1 m tile mask), drawn as one-lane plowed
// ribbons with their own snowbanks; stamped into the tile mask so the street's bank leaves the driveway mouth open. None if another
// building or a river is in the way, or no street within 30 m.
function* ttDrivesG(t,m){ const out=[];
  for(let i=0;i<t.bld.length;i++){ const B=t.bld[i], G0=B.dp&&B.dp.gar; if((i&63)===63)yield; if(!G0)continue; const e=G0.e, x0=e.a[0]+e.tx*G0.s+e.nx*0.12, z0=e.a[1]+e.tz*G0.s+e.nz*0.12;
    let end=0; for(let k=0.5;k<=30;k+=0.5){ const x=x0+e.nx*k, z=z0+e.nz*k; if(ttOnRoad(m,x,z)){end=k+1.0; break;}
      if(rvAt(x,z)>0)break; if(k>1&&(k%1)===0){const r=nearBuilding(x,z); if(r&&r!==B.rec)break;}}
    if(!end)continue; const w=G0.w+0.6; out.push({pts:[[x0,z0],[x0+e.nx*end,z0+e.nz*end]],w,k:'driveway',b:B});
    for(let k=0;k<end-1.0;k+=0.5)for(let o=-w/2;o<=w/2;o+=0.5){const I=Math.floor(x0+e.nx*k+e.tx*o-m.x0), J=Math.floor(z0+e.nz*k+e.tz*o-m.z0); if(I>=0&&J>=0&&I<m.n&&J<m.n&&!m.M[J*m.n+I])m.M[J*m.n+I]=2;}}
  return out;}
function ttCommit(t,lod,ms){ if(t.stale){ttFree(t,0); ttFree(t,1); t.stale=0;} if(lod===0){t.kw=ms.kw||null; t.kitV=ms.kitV;} for(const m of ms){m.visible=false; scene.add(m);} if(lod===0)t.near=ms; else t.far=ms; TT.built++;}
function ttBuild(t,lod){ const t0=performance.now(); ttCommit(t,lod,ttRun(ttJob(t,lod))); TT.ms+=performance.now()-t0;}
// step the tile job for this frame's share of the stream budget (at least TOWN.buildMs so it always moves); true when it finished
function ttStep(J,force){ const t0=performance.now(), end=force?1e18:t0+Math.max(streamLeft(),TOWN.buildMs); let r;
  do{ r=J.g.next(); }while(!r.done&&performance.now()<end);
  J.ms+=performance.now()-t0; if(!r.done)return false; ttCommit(J.t,J.lod,r.value); TT.ms+=J.ms; TT.jobMax=Math.max(TT.jobMax||0,J.ms); return true;}

function ttFree(t,lod){const a=lod===0?t.near:t.far; if(!a)return; for(const m of a){scene.remove(m); if(!m.geometry.userData.shared)m.geometry.dispose(); else if(m.dispose)m.dispose();} /* the window casings share the kit geometry */ if(lod===0){t.near=null; t.kw=null;} else t.far=null;}
let ttT=0;
function updateTowns(dt,cx,cz,force){ if(!TT.ready)return; TT.flow.value+=(typeof paused!=='undefined'&&paused&&running?0:dt)*0.12; /* v76: the river stops while paused */ ttT+=dt; TT.night.value=typeof SKYS!=='undefined'?1-SKYS.day:0; const now=performance.now(), t0=now; const want=[]; // night: windows and porch lamps glow from dusk
  for(const t of TT.tiles.values()){const d=Math.hypot(t.x-cx,t.z-cz)-TT.tile*0.71, lod=d<TT.near?0:d<TT.far?1:2;
    if(lod<2)t.seen=now;
    if(t.near&&!t.kitV&&KIT.parts&&!t.stale)t.stale=1; // built before the window kit arrived: rebuild with it
    const have=lod===0?t.near:lod===1?t.far:null;
    if(lod<2&&(!have||t.stale))want.push([d,t,lod]);
    // show the wanted level when built; keep the other level visible until then (no pop-out)
    const nearOn=lod===0&&!!t.near, farOn=lod===1&&!!t.far || (lod===0&&!t.near&&!!t.far);
    const X=window.__townHide; if(t.near)for(const m of t.near)m.visible=nearOn&&!X; if(t.far)for(const m of t.far)m.visible=farOn&&!X;
    if(lod!==0&&t.near&&d>TT.near+600)ttFree(t,0); if(lod===2&&t.far&&d>TT.far+1500)ttFree(t,1);}
  want.sort((a,b)=>a[0]-b[0]);
  const show=(t,lod)=>{const ms=lod===0?t.near:t.far; for(const m of ms)m.visible=!window.__townHide; if(lod===0&&t.far)for(const m of t.far)m.visible=false;};
  // the job in flight: drop it if its tile no longer wants that level, else carry on (all at once when forced)
  let J=TT.job; if(J&&!want.some(w=>w[1]===J.t&&w[2]===J.lod)){TT.job=J=null;}
  if(J&&(ttStep(J,force))){show(J.t,J.lod); TT.job=J=null;}
  for(const [d,t,lod] of want){ if(TT.job||(!force&&streamLeft()<=0))break; // roofs are planned inside the job, one building per step
    const N={t,lod,g:ttJob(t,lod),ms:0}; if(ttStep(N,force))show(t,lod); else TT.job=N;}
  if(TT.rbT&&now>TT.rbT){TT.rbT=0; townRebuildNow();} townPlanIdle(cx,cz); townKitUpdate(dt,cx,cz);}
function roadMask(x,z){ if(!TT.rmask)return 0; const i=Math.floor((x-WLD.x0)/TT.rs), j=Math.floor((z-WLD.z0)/TT.rs); return i>=0&&j>=0&&i<TT.rw&&j<TT.rh?TT.rmask[j*TT.rw+i]:0;}
// is (x,z) inside a building? returns a tree-like record [cx, y, cz, 1, 'building'] for crash/collision code
function nearBuilding(x,z){ const rl=realLodgeAt(x,z); if(rl)return rl; if(!TT.ready)return null; const l=TT.grid.get(ttKey(Math.floor(x/TT.gs),Math.floor(z/TT.gs))); if(!l)return null;
  for(const B of l){ if(x<B.box[0]-0.3||x>B.box[2]+0.3||z<B.box[1]-0.3||z>B.box[3]+0.3)continue; let c=false; const p=B.p;
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}
    if(c)return B.rec||(B.rec=[B.cx,0,B.cz,1,'building']);}
  return null;}

// after a teleport (menu start, town car, respawn far away): build terrain, town and forest around the new spot right away
function worldForce(x,z){ if(!WLD.on)return; const y=H(x,z)+3; updateWorldTerrain(x,y,z,true); updateTowns(1,x,z,true); updateChunks(1,x,z,true);}
