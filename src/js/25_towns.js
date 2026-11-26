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
const TT={flow:{value:0}, tile:512, near:1100, far:7500, budget:3, tiles:new Map(), grid:new Map(), gs:24, bld:null, ready:false, built:0, ms:0, mats:null};
function ttKey(i,j){return i+','+j;}
function ttDrop(){this.array=null;} // BufferAttribute.onUpload callback
function townsInit(){ if(!WLD.osm)return; const O=WLD.osm, T=TT.tile;
  const tileOf=(x,z)=>{const i=Math.floor(x/T), j=Math.floor(z/T), k=ttKey(i,j); return TT.tiles.get(k)||TT.tiles.set(k,{i,j,x:(i+0.5)*T,z:(j+0.5)*T,bld:[],roads:[],rivers:[],near:null,far:null,lod:0,seen:0}).get(k);};
  // buildings: footprint in metres, centroid, orientation, ground; outward (counter-clockwise seen from above, +y up) ring order
  TT.bld=O.bld.map((b,id)=>{const p=[]; for(let i=0;i<b.p.length;i+=2)p.push([b.p[i]/10,b.p[i+1]/10]);
    let a=0; for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length]; a+=q[0]*r[1]-r[0]*q[1];} if(a<0)p.reverse(); // z points south: positive area = clockwise on the map = outward normals with this winding
    let cx=0,cz=0; for(const q of p){cx+=q[0];cz+=q[1];} cx/=p.length; cz/=p.length;
    const LM=LANDMARK[b.n], B={id,p,cx,cz,h:LM?LM.h:b.h,r:LM&&LM.roof?{flat:0,gable:1,hip:2}[LM.roof]:b.roof?b.roof[3]:b.r,t:b.t,a:b.a,n:b.n,roof:b.roof,lm:LM}; tileOf(cx,cz).bld.push(B);
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const q of p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);} B.box=[x0,z0,x1,z1];
    for(let gi=Math.floor(x0/TT.gs);gi<=Math.floor(x1/TT.gs);gi++)for(let gj=Math.floor(z0/TT.gs);gj<=Math.floor(z1/TT.gs);gj++){const k=ttKey(gi,gj);(TT.grid.get(k)||TT.grid.set(k,[]).get(k)).push(B);}
    return B;});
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
  rdBuild(O.roads); TT.mats=townMats(); TT.ready=true;}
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
function rdAt(x,z){ if(!RD.segs.length)return 0; const l=RD.grid.get(Math.floor(x/RD.gs)*100003+Math.floor(z/RD.gs)); if(!l)return 0;
  let best=1e9, bh=0; for(const S of l){const dx=S.bx-S.ax,dz=S.bz-S.az,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-S.ax)*dx+(z-S.az)*dz)/L)),e=Math.hypot(S.ax+dx*t-x,S.az+dz*t-z)-S.hw; if(e<best){best=e; bh=S.ha+(S.hb-S.ha)*t;}}
  if(best>=RD.edge)return 0; RD.h=bh; if(best<=0)return 1; const u=1-best/RD.edge; return u*u*(3-2*u);}
function townMats(){
  // walls: vertex colour + procedural windows from the wall coordinate (u = metres along the wall, v = metres up, w = 1 if windowed)
  const wall=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.85,metalness:0,envMapIntensity:0.5});
  wall.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 wuv; varying vec3 vWuv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWuv=wuv;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWuv;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        // vWuv.z = window style (0 none, 1..8): bay width, window size, floor height, siding direction and a stone base all vary by style
        float winM=0.0; float st=floor(vWuv.z+0.5);
        if(st>0.5){ float h1=fract(sin(st*12.9898)*43758.5), h2=fract(sin(st*78.233)*12345.6), h3=fract(sin(st*39.17)*24680.1);
          float bay=2.4+1.4*h1, fh=2.9+0.5*h2, ww=0.38+0.3*h3, wh=0.42+0.22*h1, sill=0.25+0.1*h2;
          // chalet styles: windows start above the stone base
          vec2 c=vec2(vWuv.x/bay,(vWuv.y-(st<4.5?1.0:0.4))/fh); vec2 f=fract(c); float fl=floor(c.y);
          float shop=step(fl,0.5)*step(6.5,st); // styles 7-8: storefront glass on the ground floor
          float hx=mix(ww,0.86,shop)*0.5, y0=mix(sill,0.12,shop), y1=mix(sill+wh,0.82,shop);
          float inWin=step(0.5-hx,f.x)*step(f.x,0.5+hx)*step(y0,f.y)*step(f.y,y1)*step(0.0,c.y);
          float fr=0.035; float inner=step(0.5-hx+fr,f.x)*step(f.x,0.5+hx-fr)*step(y0+fr*1.4,f.y)*step(f.y,y1-fr*1.4);
          float mull=step(abs(f.x-0.5),0.012)*(1.0-shop);
          float frame=inWin*(1.0-inner)+inner*mull; float hh=fract(sin(dot(floor(c),vec2(12.9898,78.233)))*43758.5453);
          winM=inner*(1.0-mull);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9,0.89,0.85)*mix(1.0,0.45,step(0.5,h3)),frame);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(0.04,0.06,0.08),vec3(0.18,0.22,0.27),hh),winM);
          // stone base band on chalet styles, siding lines (horizontal or vertical boards) elsewhere
          float base=step(vWuv.y,0.9)*step(st,4.5)*(1.0-winM);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.42,0.4,0.37)*(0.85+0.3*fract(sin(dot(floor(vec2(vWuv.x*2.2,vWuv.y*4.0)),vec2(7.1,3.3)))*999.0)),base);
          float boards=h2>0.5?step(0.88,fract(vWuv.y*3.3)):step(0.9,fract(vWuv.x*4.0));
          diffuseColor.rgb*=1.0-0.07*boards*(1.0-winM)*(1.0-base)*(1.0-frame); }
        diffuseColor.rgb*=0.82+0.18*smoothstep(0.0,1.6,vWuv.y); // splash-dark near the snow
`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,0.08,winM);');};
  wall.customProgramCacheKey=()=>'townWall';
  const roof=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9,envMapIntensity:0.6});
  const road=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75,envMapIntensity:0.4,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  // plowed road: packed snow at the edges, darker wet asphalt in the two wheel tracks of each lane
  road.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 ruv; varying vec2 vRuv; varying vec3 vWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRuv=ruv; vWp=(modelMatrix*vec4(position,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRuv; varying vec3 vWp;\nfloat rh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
        { float a=abs(vRuv.x); float lanes=max(1.0,floor(vRuv.y/3.2+0.5)); float lx=fract((vRuv.x*0.5+0.5)*lanes);
          float track=smoothstep(0.12,0.0,abs(lx-0.27))+smoothstep(0.12,0.0,abs(lx-0.73));
          float n=rn(vWp.xz*0.35)*0.6+rn(vWp.xz*2.1)*0.4;
          vec3 asph=vec3(0.2,0.21,0.22)*(0.85+0.3*n), packed=vec3(0.78,0.8,0.84)*(0.9+0.1*n);
          float snow=clamp(smoothstep(0.55,0.98,a)+0.55*(1.0-track)*smoothstep(0.45,0.85,n),0.0,1.0);
          diffuseColor.rgb=mix(asph,packed,snow)*diffuseColor.rgb; }`);};
  road.customProgramCacheKey=()=>'townRoad';
  const bank=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,envMapIntensity:0.6});
  // river water: dark, glassy, slowly moving ripples (the normal map scrolls downstream along the ribbon's u)
  const nW=ntex('n_ripple'); nW.repeat.set(1,1); const water=new THREE.MeshStandardMaterial({color:0x1d3a40,roughness:0.08,metalness:0.0,normalMap:nW,normalScale:new THREE.Vector2(0.45,0.45),envMapIntensity:1.2});
  water.onBeforeCompile=sh=>{sh.uniforms.uFlow=TT.flow; sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uFlow;').replace('#include <uv_vertex>','#include <uv_vertex>\n #ifdef USE_NORMALMAP\n vNormalMapUv=(modelMatrix*vec4(position,1.0)).xz*0.07+vec2(uFlow*0.6,uFlow);\n #endif');};
  water.customProgramCacheKey=()=>'riverWater';
  return {wall,roof,road,bank,water};}
// landmarks: OSM has their footprints but not their height or look; these are set from public photos of the real buildings
// (h = wall height m, wall = colour, win = window style 1-8, roof = 'gable'|'hip'|'flat')
const LANDMARK={'Sun Valley Resort':{h:15.5,wall:0xa88a63,win:3,roof:'hip'}, 'Opera House':{h:9,wall:0x7a5a40,win:2}, 'Knob Hill Inn':{h:12.5,wall:0xe6dccb,win:4},
  'Limelight Hotel':{h:15,wall:0x4a443e,win:7,roof:'flat'}, 'Sun Valley Pavilion':{h:12,wall:0xb9a98f,win:0,roof:'flat'}, 'Warm Springs Day Lodge':{h:10,wall:0x5d4632,win:3},
  'River Run Plaza':{h:11,wall:0x5d4632,win:3}, 'Dollar Mountain Lodge':{h:9.5,wall:0x6e5a44,win:3}, 'The Sun Valley Club':{h:9,wall:0x6e5a44,win:3},
  'Pioneer Saloon':{h:6,wall:0x7b5a3a,win:8,roof:'flat'}, 'Our Lady of the Snows Catholic Church':{h:9,wall:0x8a8278,win:1,roof:'gable'}, 'Sun Valley Indoor Ice Rink':{h:11,wall:0x6f6a62,win:0},
  'The Observatory Sun Valley, A Viceroy Resort':{h:13,wall:0x3f4a44,win:7,roof:'flat'}, 'Tamarack Lodge':{h:12,wall:0x5d4632,win:2}, 'Village Market':{h:7,wall:0x7a5a40,win:8},
  'Hailey Air Traffic Control Tower':{h:30,wall:0xb8ad97,win:1,roof:'flat'}, 'Zenergy Health Club & Spa':{h:9,wall:0x56504a,win:7}};
// a few real mountain-town palettes: dark stained wood, cedar, grey stone, cream stucco, barn red
const TPAL=[0x4a3a2e,0x5d4632,0x6e5a44,0x8a8278,0x6f6a62,0xcfc3ad,0xb8ad97,0x7b2f26,0x3f4a44,0x56504a];
function ttFlip(a,b,c,n){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]; return (uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]<0;}
// split a roughly right-angled footprint into rectangles along its main axes (sweep across u, merge equal slabs);
// null if it isn't rectilinear or would need too many pieces
function rectDecomp(p,O){ const ux=O.ux,uz=O.uz, L=p.map(([x,z])=>[x*ux+z*uz,-x*uz+z*ux]);
  for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length],du=Math.abs(b[0]-a[0]),dv=Math.abs(b[1]-a[1]); if(Math.min(du,dv)>0.22*Math.max(du,dv)&&Math.hypot(du,dv)>1.5)return null;} // an edge off both axes
  const us=[...new Set(L.map(q=>Math.round(q[0]*3)/3))].sort((a,b)=>a-b), slabs=[];
  for(let k=0;k<us.length-1;k++){const u0=us[k],u1=us[k+1]; if(u1-u0<0.4)continue; const um=(u0+u1)/2, xs=[];
    for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length]; if((a[0]>um)!==(b[0]>um))xs.push(a[1]+(b[1]-a[1])*(um-a[0])/(b[0]-a[0]));}
    xs.sort((a,b)=>a-b); const iv=[]; for(let q=0;q+1<xs.length;q+=2)iv.push([xs[q],xs[q+1]]); slabs.push({u0,u1,iv});}
  const out=[]; let cur=null; const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v[0]-b[i][0])<0.5&&Math.abs(v[1]-b[i][1])<0.5);
  for(const sl of slabs){ if(cur&&same(cur.iv,sl.iv)&&Math.abs(cur.u1-sl.u0)<0.5){cur.u1=sl.u1;continue;} if(cur)out.push(cur); cur={u0:sl.u0,u1:sl.u1,iv:sl.iv};} if(cur)out.push(cur);
  const R=[]; for(const c of out)for(const [v0,v1] of c.iv){ const hu=(c.u1-c.u0)/2, hv=(v1-v0)/2; if(hu<1.2||hv<1.2)continue; const cu=(c.u0+c.u1)/2, cv=(v0+v1)/2;
    const r={cx:cu*ux-cv*uz,cz:cu*uz+cv*ux,ux,uz,hu,hv}; if(hu<hv){[r.ux,r.uz]=[-uz,ux]; [r.hu,r.hv]=[hv,hu];} R.push(r);}
  return R.length&&R.length<=8?R:null;}
function bGround(B){let lo=1e9,hi=-1e9; for(const [x,z] of B.p){const h=padGround(x,z,Hb(x,z)+RES(x,z)); lo=Math.min(lo,h); hi=Math.max(hi,h);} return [lo,hi];}
// minimum-area rectangle around the footprint (rotating calipers over its edges): centre, axes, half sizes
function bOBB(p){let best=null; for(let i=0;i<p.length;i++){const a=p[i], b=p[(i+1)%p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.5)continue; const ux=(b[0]-a[0])/l, uz=(b[1]-a[1])/l;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of p){const u=q[0]*ux+q[1]*uz, v=-q[0]*uz+q[1]*ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v);}
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A){const cu=(u0+u1)/2, cv=(v0+v1)/2; best={A,cx:cu*ux-cv*uz,cz:cu*uz+cv*ux,ux,uz,hu:(u1-u0)/2,hv:(v1-v0)/2};}}
  if(best&&best.hu<best.hv){const b=best; [b.ux,b.uz]=[-b.uz,b.ux]; [b.hu,b.hv]=[b.hv,b.hu];} return best;} // u = long axis
// geometry builder: walls (+windows), roof; lod 0 = near, 1 = far
function townGeo(list,lod){ const P=[],N=[],C=[],Wv=[],RP=[],RN=[],RC=[], col=new THREE.Color(), snowC=new THREE.Color(0xf4f7fb), eaveC=new THREE.Color(0x3a2e26);
  // every triangle is wound to face its given normal (front faces only), whatever order the corners come in
  const tri=(A,a,b,c,n,cl,wa,wb,wc,wz)=>{ if(ttFlip(a,b,c,n)){[b,c]=[c,b];[wb,wc]=[wc,wb];}
    for(const [v,w] of [[a,wa],[b,wb],[c,wc]]){A[0].push(v[0],v[1],v[2]); A[1].push(n[0],n[1],n[2]); A[2].push(cl.r,cl.g,cl.b); if(A[3]&&wz!==undefined)A[3].push(w[0],w[1],wz);}};
  const triC=(A,a,b,c,n)=>{ if(ttFlip(a[0],b[0],c[0],n)){[b,c]=[c,b];} for(const [v,cl] of [a,b,c]){A[0].push(v[0],v[1],v[2]); A[1].push(n[0],n[1],n[2]); A[2].push(cl.r,cl.g,cl.b);}};
  const quadC=(A,a,b,c,d,n)=>{triC(A,a,b,c,n); triC(A,a,c,d,n);};
  const quad=(A,a,b,c,d,n,cl,arr,w)=>{ if(w){tri(A,a,b,c,n,cl,w[0],w[1],w[2],w[4]); tri(A,a,c,d,n,cl,w[0],w[2],w[3],w[4]);} else {tri(A,a,b,c,n,cl); tri(A,a,c,d,n,cl); if(A[3]&&A===Wa)for(let i=0;i<6;i++)A[3].push(0,0,0);}};
  var Wa=[P,N,C,Wv]; const Ra=[RP,RN,RC];
  for(const B of list){ const [g0,g1]=bGround(B), base=g0-0.6, top=g1+B.h, h=((B.id*2654435761)>>>0)/4294967296; col.setHex(B.lm?B.lm.wall:TPAL[Math.floor(h*TPAL.length)]);
    const shop=B.t==='commercial'||B.t==='retail'||B.t==='hotel'||(B.n&&B.a>250), win=B.lm?B.lm.win:(B.t==='garage'||B.t==='shed'||B.t==='barn'||B.a<30)?0:shop?7+Math.floor(h*7%2):1+Math.floor(h*13%6);
    let u=0; for(let i=0;i<B.p.length;i++){const a=B.p[i], b=B.p[(i+1)%B.p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.05)continue;
      const n=[(b[1]-a[1])/l,0,-(b[0]-a[0])/l]; // outward for clockwise-on-map rings
      quad(Wa,[a[0],base,a[1]],[b[0],base,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],n,col,null,[[u,base-g0],[u+l,base-g0],[u+l,top-g0],[u,top-g0],win]); u+=l;}
    const O=bOBB(B.p), fill=O?B.a/(4*O.hu*O.hv):0, pitched=B.r>0&&O&&fill>(B.roof?0.6:0.72)&&O.hv<(B.roof?18:14);
    if(pitched&&B.roof&&B.roof[4]){[O.ux,O.uz]=[-O.uz,O.ux]; [O.hu,O.hv]=[O.hv,O.hu];} // the photo says the ridge runs across the short way
    // roof colours: the real material from the photo at the eaves, snow building up toward the ridge (metal roofs shed more)
    const rc=B.roof?new THREE.Color().setRGB(B.roof[0]/255,B.roof[1]/255,B.roof[2]/255,THREE.SRGBColorSpace):null, metal=rc&&Math.max(rc.r,rc.g,rc.b)-Math.min(rc.r,rc.g,rc.b)<0.06&&(rc.r+rc.g+rc.b)<0.5;
    const eaveSnow=rc?(metal?0.25:0.55):1, ridgeSnow=rc?(metal?0.7:0.92):1, cE=rc?snowC.clone().lerp(rc,1-eaveSnow):snowC, cR=rc?snowC.clone().lerp(rc,1-ridgeSnow):snowC;
    // one pitched roof over a rectangle O (centre, long axis u, half sizes): gable (kind 1, wall-coloured gable ends) or hip (kind 2)
    const roofRect=(O,kind,gables)=>{ const pitch=(B.a>300?0.5:0.62)*(B.lm?0.85:1), ov=lod===0?0.6:0.2, hu=O.hu+ov, hv=O.hv+ov, rise=O.hv*Math.tan(pitch), ux=O.ux, uz=O.uz, vx=-uz, vz=ux;
      const at=(u,v,y)=>[O.cx+ux*u+vx*v,y,O.cz+uz*u+vz*v], ridgeU=kind===2?Math.max(0,hu-hv):hu, ey=top-ov*Math.tan(pitch);
      // two sloped planes (gable) or four (hip), snow on top; gable ends filled with wall colour
      const nL=[vx*-Math.sin(pitch),Math.cos(pitch),vz*-Math.sin(pitch)], nR=[vx*Math.sin(pitch),Math.cos(pitch),vz*Math.sin(pitch)];
      const r0=at(-ridgeU,0,top+rise), r1=at(ridgeU,0,top+rise);
      quadC(Ra,[at(-hu,-hv,ey),cE],[at(hu,-hv,ey),cE],[r1,cR],[r0,cR],nL); quadC(Ra,[at(hu,hv,ey),cE],[at(-hu,hv,ey),cE],[r0,cR],[r1,cR],nR);
      if(kind===2){triC(Ra,[at(hu,-hv,ey),cE],[at(hu,hv,ey),cE],[r1,cR],[ux*Math.sin(pitch),Math.cos(pitch),uz*Math.sin(pitch)]); triC(Ra,[at(-hu,hv,ey),cE],[at(-hu,-hv,ey),cE],[r0,cR],[-ux*Math.sin(pitch),Math.cos(pitch),-uz*Math.sin(pitch)]);}
      else if(gables)for(const s of [-1,1]){const e=at(s*O.hu,-O.hv,top), f=at(s*O.hu,O.hv,top), g=at(s*O.hu,0,top+rise); tri(Wa,e,f,g,[ux*s,0,uz*s],col,[0,0],[0,0],[0,0],0);}
      if(lod===0){ // dark fascia under the eaves so the roof edge reads
        quad(Ra,at(-hu,-hv,ey-0.25),at(hu,-hv,ey-0.25),at(hu,-hv,ey),at(-hu,-hv,ey),[-vx,0,-vz],eaveC); quad(Ra,at(hu,hv,ey-0.25),at(-hu,hv,ey-0.25),at(-hu,hv,ey),at(hu,hv,ey),[vx,0,vz],eaveC);}
};
    const rects=(!pitched&&B.r>0&&O&&B.a>60)?rectDecomp(B.p,O):null;
    if(pitched){ roofRect(O,B.r,true);
    } else if(rects){ for(const R of rects)roofRect(R,2,false); // L/T/U footprints: a hip roof on each wing; walls follow the real footprint
    } else { // flat roof: snow cap on the footprint + a dark parapet edge
      const tris=THREE.ShapeUtils.triangulateShape(B.p.map(q=>new THREE.Vector2(q[0],q[1])),[]);
      for(const [a,b,c] of tris){const A=B.p[a],Bq=B.p[b],Cq=B.p[c]; tri(Ra,[A[0],top+0.35,A[1]],[Cq[0],top+0.35,Cq[1]],[Bq[0],top+0.35,Bq[1]],[0,1,0],rc?snowC.clone().lerp(rc,0.22):snowC);}
      for(let i=0;i<B.p.length;i++){const a=B.p[i], b=B.p[(i+1)%B.p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<0.05)continue; const n=[(b[1]-a[1])/l,0,-(b[0]-a[0])/l];
        quad(Ra,[a[0],top,a[1]],[b[0],top,b[1]],[b[0],top+0.35,b[1]],[a[0],top+0.35,a[1]],n,eaveC);}}
  }
  const mk=(A,mat,w)=>{ if(!A[0].length)return null; const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(A[0],3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(A[1],3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(A[2],3)); if(w)g.setAttribute('wuv',new THREE.Float32BufferAttribute(A[3].length===A[0].length?A[3]:new Float32Array(A[0].length),3));
    g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop); const m=new THREE.Mesh(g,mat); m.castShadow=lod===0; m.receiveShadow=true; m.matrixAutoUpdate=false; return m;};
  return [mk(Wa,TT.mats.wall,true),mk(Ra,TT.mats.roof)].filter(Boolean);}
// plowed road ribbons draped on the ground (every ≤5 m), snowbanks on both shoulders when near
const BERM=[[0,-0.06],[0.25,0.3],[0.6,0.46],[1.05,0.33],[1.6,-0.3]]; // snowbank cross-section: metres out from the road edge, metres up
// 1 m mask of every road surface around a tile (its roads + the neighbours'), so berms stop at intersections
function ttRoadMask(t){ const T=TT.tile, x0=t.x-T/2-8, z0=t.z-T/2-8, n=T+16, M=new Uint8Array(n*n);
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const nt=TT.tiles.get(ttKey(t.i+a,t.j+b)); if(!nt)continue;
    for(const r of nt.roads){const hw=r.w/2+0.2; for(let i=1;i<r.pts.length;i++){const A=r.pts[i-1],B=r.pts[i],len=Math.hypot(B[0]-A[0],B[1]-A[1]),k=Math.ceil(len/0.7);
      for(let q=0;q<=k;q++){const x=A[0]+(B[0]-A[0])*q/k-x0, z=A[1]+(B[1]-A[1])*q/k-z0, m=Math.ceil(hw); if(x<-m||z<-m||x>n+m||z>n+m)continue;
        for(let dz=-m;dz<=m;dz++)for(let dx=-m;dx<=m;dx++){if(dx*dx+dz*dz>hw*hw)continue; const I=Math.floor(x+dx),J=Math.floor(z+dz); if(I>=0&&J>=0&&I<n&&J<n)M[J*n+I]=1;}}}}}
  return {x0,z0,n,M};}
function ttOnRoad(m,x,z){const I=Math.floor(x-m.x0),J=Math.floor(z-m.z0); return I>=0&&J>=0&&I<m.n&&J<m.n&&m.M[J*m.n+I]===1;}
function roadGeo(list,lod,mask){ const P=[],N=[],C=[],U=[], BP=[],BN=[],BC=[], white=new THREE.Color(0xeef2f7), dirty=new THREE.Color(0xb9bcbf), one=new THREE.Color(1,1,1);
  for(const r of list){ const pts=[]; for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(lod?12:5))); for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);} pts.push(r.pts[r.pts.length-1]);
    const hw=r.w/2, side=[];
    for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)], b=pts[Math.min(pts.length-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/l, nz=(b[0]-a[0])/l, [x,z]=pts[i];
      const yc=(rdAt(x,z)>=1?RD.h:Hb(x,z)+RES(x,z))+0.06; side.push([x,z,nx,nz,yc,rvAt(x,z)>0]);}
    for(const q of side)if(q[5])q[6]=1; // on a bridge: no snowbanks
    for(let i=0;i<side.length-1;i++){const s0=side[i], s1=side[i+1];
      const L0=[s0[0]+s0[2]*hw,s0[4],s0[1]+s0[3]*hw], R0=[s0[0]-s0[2]*hw,s0[4],s0[1]-s0[3]*hw], L1=[s1[0]+s1[2]*hw,s1[4],s1[1]+s1[3]*hw], R1=[s1[0]-s1[2]*hw,s1[4],s1[1]-s1[3]*hw];
      for(const T of [[[R0,-1],[L0,1],[L1,1]],[[R0,-1],[L1,1],[R1,-1]]]){ if(ttFlip(T[0][0],T[1][0],T[2][0],[0,1,0]))T.reverse(); for(const [v,u] of T){P.push(...v); N.push(0,1,0); C.push(1,1,1); U.push(u,r.w);}}
      if(lod===0&&r.k!=='cycleway'&&mask&&!s0[6]){ // plowed snowbank on both shoulders: a rounded berm profile (offset out, height), skipped where it would cross another street
        for(const sg of [1,-1]){ const cx=(s0[0]+s1[0])/2+s0[2]*sg*(hw+0.7), cz=(s0[1]+s1[1])/2+s0[3]*sg*(hw+0.7); if(ttOnRoad(mask,cx,cz)||ttOnRoad(mask,cx+s0[2]*sg*0.9,cz+s0[3]*sg*0.9))continue;
          const e=(s,o,y)=>[s[0]+s[2]*sg*(hw+o),s[4]+y,s[1]+s[3]*sg*(hw+o)];
          for(let q=0;q<BERM.length-1;q++){const [o0,y0]=BERM[q],[o1,y1]=BERM[q+1], sl=Math.atan2(y1-y0,o1-o0), n=[-s0[2]*sg*Math.sin(sl),Math.cos(sl),-s0[3]*sg*Math.sin(sl)], c0=q===0?dirty:white, c1=white;
            const A=e(s0,o0,y0),B=e(s1,o0,y0),C=e(s1,o1,y1),D=e(s0,o1,y1), put3=(T)=>{if(ttFlip(T[0][0],T[1][0],T[2][0],n))T.reverse(); for(const [v,c] of T){BP.push(...v); BN.push(...n); BC.push(c.r,c.g,c.b);}};
            put3([[A,c0],[B,c0],[C,c1]]); put3([[A,c0],[C,c1],[D,c1]]);}}}}}
  const out=[]; if(P.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.setAttribute('ruv',new THREE.Float32BufferAttribute(U,2)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.road); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  if(BP.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(BP,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(BN,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(BC,3)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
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
  const out=[]; if(P.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.computeTangents?0:0; g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.water); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  if(IP.length){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(IP,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(IN,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(IC,3)); g.computeBoundingSphere(); for(const k in g.attributes)g.attributes[k].onUpload(ttDrop);
    const m=new THREE.Mesh(g,TT.mats.bank); m.receiveShadow=true; m.matrixAutoUpdate=false; out.push(m);}
  return out;}
function ttBuild(t,lod){ const t0=performance.now(); const ms=[...townGeo(t.bld,lod),...roadGeo(t.roads,lod,lod===0&&t.roads.length?ttRoadMask(t):null),...riverGeo(t.rivers,lod)]; for(const m of ms){m.visible=false; scene.add(m);} if(lod===0)t.near=ms; else t.far=ms; TT.built++; TT.ms+=performance.now()-t0;}
function ttFree(t,lod){const a=lod===0?t.near:t.far; if(!a)return; for(const m of a){scene.remove(m); m.geometry.dispose();} if(lod===0)t.near=null; else t.far=null;}
let ttT=0;
function updateTowns(dt,cx,cz,force){ if(!TT.ready)return; TT.flow.value+=dt*0.12; ttT+=dt; const now=performance.now(), t0=now; const want=[];
  for(const t of TT.tiles.values()){const d=Math.hypot(t.x-cx,t.z-cz)-TT.tile*0.71, lod=d<TT.near?0:d<TT.far?1:2;
    if(lod<2)t.seen=now;
    const have=lod===0?t.near:lod===1?t.far:null;
    if(lod<2&&!have)want.push([d,t,lod]);
    // show the wanted level when built; keep the other level visible until then (no pop-out)
    const nearOn=lod===0&&!!t.near, farOn=lod===1&&!!t.far || (lod===0&&!t.near&&!!t.far);
    const X=window.__townHide; if(t.near)for(const m of t.near)m.visible=nearOn&&!X; if(t.far)for(const m of t.far)m.visible=farOn&&!X;
    if(lod!==0&&t.near&&d>TT.near+600)ttFree(t,0); if(lod===2&&t.far&&d>TT.far+1500)ttFree(t,1);}
  want.sort((a,b)=>a[0]-b[0]); for(const [d,t,lod] of want){ if(!force&&streamLeft()<=0)break; ttBuild(t,lod);
    const ms=lod===0?t.near:t.far; for(const m of ms)m.visible=true; if(lod===0&&t.far)for(const m of t.far)m.visible=false;}}
function roadMask(x,z){ if(!TT.rmask)return 0; const i=Math.floor((x-WLD.x0)/TT.rs), j=Math.floor((z-WLD.z0)/TT.rs); return i>=0&&j>=0&&i<TT.rw&&j<TT.rh?TT.rmask[j*TT.rw+i]:0;}
// is (x,z) inside a building? returns a tree-like record [cx, y, cz, 1, 'building'] for crash/collision code
function nearBuilding(x,z){ if(!TT.ready)return null; const l=TT.grid.get(ttKey(Math.floor(x/TT.gs),Math.floor(z/TT.gs))); if(!l)return null;
  for(const B of l){ if(x<B.box[0]-0.3||x>B.box[2]+0.3||z<B.box[1]-0.3||z>B.box[3]+0.3)continue; let c=false; const p=B.p;
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}
    if(c)return B.rec||(B.rec=[B.cx,0,B.cz,1,'building']);}
  return null;}

// after a teleport (menu start, town car, respawn far away): build terrain, town and forest around the new spot right away
function worldForce(x,z){ if(!WLD.on)return; const y=H(x,z)+3; updateWorldTerrain(x,y,z,true); updateTowns(1,x,z,true); updateChunks(1,x,z,true);}
