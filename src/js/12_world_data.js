// ---------- open world data: the Wood River Valley grid (WLD), lidar regions (REG: Dollar), and how heights/layers blend ----------
// Files (tools/world/*.mjs): world/world.json + world_dem.png (10 m USGS 3DEP, R*256+G dm), world_forest.png (8 m canopy from
// satellite), world/<region>.json + _dem.png (8 m base) + _detail.png (2 m lidar: R relief, G rock, B groomed), world/osm.json.
// Frame: same linear lat/lon -> metres as Baldy's box (x east, z south, origin at the Baldy box centre), so Baldy data is untouched.
const WLD={on:false, nx:0,nz:0,x0:0,x1:0,z0:0,z1:0,dx:10,dz:10, dem:null, fw:0,fh:0,fs:8, forest:null, pow:null,crust:null,pn:0,pm:0,ps:30, osm:null};
// one streaming budget per frame shared by terrain nodes, town tiles and forest chunks (they used to add up to ~11 ms)
const STREAM={budget:4,t0:0}; function streamLeft(){return STREAM.budget-(performance.now()-STREAM.t0);}
const REG=[]; const REG_BLEND=110; // metres over which a lidar region fades into the valley grid at its edges
// the edge of the playable map (the whole valley in the open world, Baldy's box otherwise), m metres inside
function outOfWorld(x,z,m=30){return WLD.on?(x<WLD.x0+m||x>WLD.x1-m||z<WLD.z0+m||z>WLD.z1-m):(Math.abs(x)>W/2-m||Math.abs(z)>Hd/2-m);}
function inB(x,z){return x>-W/2&&x<W/2&&z>-Hd/2&&z<Hd/2;}
// 0 at a box edge, 1 once REG_BLEND m inside (smooth), so heights and relief cross region edges without a step
function edgeW(x,z,x0,z0,x1,z1){const d=Math.min(x-x0,x1-x,z-z0,z1-z); if(d<=0)return 0; if(d>=REG_BLEND)return 1; const t=d/REG_BLEND; return t*t*(3-2*t);}
async function loadPx(url){const r=await fetch(url); if(!r.ok)throw new Error(url+' '+r.status);
  const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}); const c=document.createElement('canvas'); c.width=b.width; c.height=b.height;
  const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(b,0,0); return {w:b.width,h:b.height,d:x.getImageData(0,0,b.width,b.height).data};}
// the lossless WebP copy first (tools/world/pack_webp.py, about half the bytes), the PNG if it's missing or decodes to another size
async function loadGrid(base,w,h){ try{const p=await loadPx(base+'.webp'); if(p.w===w&&p.h===h)return p;}catch(e){} return loadPx(base+'.png');}
async function loadWorld(){
  if(typeof TESTMAP!=='undefined'&&TESTMAP)return;
  try{
    const J=await (await fetch('world/world.json')).json(), S=await (await fetch('world/sat.json')).json();
    const [D,F,O,RF]=await Promise.all([loadGrid('world/world_dem',J.nx,J.nz),loadGrid('world/world_forest',S.fw,S.fh),fetch('world/osm.json').then(r=>r.json()),fetch('world/roofs.json').then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(RF)O.bld.forEach((b,i)=>{b.roof=RF[i]||null;}); // real roof colour/shape per building from the aerial photo (tools/world/make_roofs.mjs)
    Object.assign(WLD,{nx:J.nx,nz:J.nz,x0:J.x0,x1:J.x1,z0:J.z0,z1:J.z1,dx:(J.x1-J.x0)/(J.nx-1),dz:(J.z1-J.z0)/(J.nz-1),fw:S.fw,fh:S.fh,fs:S.fs,osm:O});
    WLD.dem=new Float32Array(J.nx*J.nz); for(let i=0;i<J.nx*J.nz;i++)WLD.dem[i]=(D.d[i*4]*256+D.d[i*4+1])/10-BASE;
    WLD.forest=new Uint8Array(S.fw*S.fh); for(let i=0;i<S.fw*S.fh;i++)WLD.forest[i]=F.d[i*4];
    for(const name of ['dollar'])REG.push(await loadRegion(name));
    WLD.on=true;
  }catch(e){console.warn('open world data missing, Baldy only',e);}
}
async function loadRegion(name){
  const J=await (await fetch('world/'+name+'.json')).json(), [B,Dt]=await Promise.all([loadGrid('world/'+name+'_dem',J.nx,J.nz),loadGrid('world/'+name+'_detail',J.rw,J.rh)]);
  const R={name,x0:J.x0,x1:J.x1,z0:J.z0,z1:J.z1,nx:J.nx,nz:J.nz,rw:J.rw,rh:J.rh}; R.dx=(R.x1-R.x0)/(R.nx-1); R.dz=(R.z1-R.z0)/(R.nz-1);
  R.hgt=new Float32Array(R.nx*R.nz); for(let i=0;i<R.nx*R.nz;i++)R.hgt[i]=(B.d[i*4]*256+B.d[i*4+1])/10-BASE;
  const n=R.rw*R.rh; R.res=new Float32Array(n); R.rock=new Uint8Array(n); R.groom=new Uint8Array(n);
  for(let i=0;i<n;i++){R.res[i]=(Dt.d[i*4]-128)*0.04; R.rock[i]=Dt.d[i*4+1]; R.groom[i]=Dt.d[i*4+2];}
  return R;}
// bilinear sample of an nx×nz vertex grid spanning [x0,x1]×[z0,z1]
function gridS(A,nx,nz,x0,z0,x1,z1,x,z){let gx=(x-x0)/(x1-x0)*(nx-1), gz=(z-z0)/(z1-z0)*(nz-1);
  gx=gx<0?0:gx>nx-1.001?nx-1.001:gx; gz=gz<0?0:gz>nz-1.001?nz-1.001:gz; const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*nx+i;
  return (A[k]*(1-fx)+A[k+1]*fx)*(1-fz)+(A[k+nx]*(1-fx)+A[k+nx+1]*fx)*fz;}
function Hw(x,z){return gridS(WLD.dem,WLD.nx,WLD.nz,WLD.x0,WLD.z0,WLD.x1,WLD.z1,x,z);}
// bare ground outside Baldy's box: the valley grid, with lidar regions blended in
function regHb(x,z){let h=Hw(x,z); for(const R of REG){const w=edgeW(x,z,R.x0,R.z0,R.x1,R.z1); if(w>0)h+=(gridS(R.hgt,R.nx,R.nz,R.x0,R.z0,R.x1,R.z1,x,z)-h)*w;} return h;}
function regRes(x,z){for(const R of REG){const w=edgeW(x,z,R.x0,R.z0,R.x1,R.z1); if(w>0)return w*gridS(R.res,R.rw,R.rh,R.x0,R.z0,R.x1,R.z1,x,z);} return 0;}
function regIn(R,x,z){return x>R.x0&&x<R.x1&&z>R.z0&&z<R.z1;}
function regGroom(x,z){for(const R of REG)if(regIn(R,x,z))return gridS(R.groom,R.rw,R.rh,R.x0,R.z0,R.x1,R.z1,x,z)/255; return 0;}
function regRock(x,z){for(const R of REG)if(regIn(R,x,z))return gridS(R.rock,R.rw,R.rh,R.x0,R.z0,R.x1,R.z1,x,z)/255; return 0;}
// tree canopy 0..1 from the valley photo (pixel centres on an fs-metre grid); groomed region snow stays open
function worldForest(x,z){if(!WLD.forest)return 0; const f=gridS(WLD.forest,WLD.fw,WLD.fh,WLD.x0+WLD.fs/2,WLD.z0+WLD.fs/2,WLD.x0+WLD.fs*(WLD.fw-0.5),WLD.z0+WLD.fs*(WLD.fh-0.5),x,z)/255;
  // the photo classifier gives sagebrush shade ~0.2-0.45; real conifer canopy reads 0.6-1, so only that becomes forest
  const t=(f-0.38)/0.5; return t>0?Math.min(1,t)*(1-Math.min(1,regGroom(x,z)*2)):0;}
// valley powder + sun crust on a 30 m grid, the same snow model as Baldy (buildPowder) run over the valley
function worldPow(x,z,which){const A=which?WLD.crust:WLD.pow; return A?gridS(A,WLD.pn,WLD.pm,WLD.x0,WLD.z0,WLD.x0+(WLD.pn-1)*WLD.ps,WLD.z0+(WLD.pm-1)*WLD.ps,x,z):0;}
function buildWorldPowder(){
  const ps=WLD.ps, n=Math.floor((WLD.x1-WLD.x0)/ps)+1, m=Math.floor((WLD.z1-WLD.z0)/ps)+1, hg=new Float32Array(n*m), cv=new Float32Array(n*m);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const x=WLD.x0+i*ps, z=WLD.z0+j*ps; hg[j*n+i]=regHb(x,z); cv[j*n+i]=worldForest(x,z);}
  const P=powderGrid(hg,cv,n,m,ps,ps); Object.assign(WLD,{pow:P.pow,crust:P.crust,pn:n,pm:m});}
// Dollar's real runs (OpenStreetMap pistes, merged by name, oriented top to bottom) join Baldy's LINES: signs, NPCs, maps, starts
// v81 (roadmap "every run as accurate as possible"): the rest of the open world's named OSM pistes (Baldy's back side beyond the old DEM box:
// Frenchman's, Mineshaft, Motherlode, Sepp, Lombard Street, the bowls ...) join LINES.runs as area 'world', so the HUD names them, the maps
// draw them and the challenges count them. Lifts, ski jumps and Nordic trails are left out.
function worldRegionLines(){ const O=WLD.osm; if(!O)return 0; const R=REG.find(r=>r.name==='dollar'), skip=/Ski Jump|Wood River Trails|Gondola|Express|^Challenger$|^Christmas$|^River Run$|^Lookout/;
  const byName=new Map(); for(const p of O.pistes){if(!p.n||skip.test(p.n))continue; const pts=[]; for(let i=0;i<p.p.length;i+=2)pts.push([p.p[i]/10,p.p[i+1]/10]);
    if(outOfWorld(pts[0][0],pts[0][1])||(R&&regIn(R,pts[0][0],pts[0][1])))continue; if(Hb(...pts[0])<Hb(...pts[pts.length-1]))pts.reverse(); (byName.get(p.n)||byName.set(p.n,{d:p.d,segs:[]}).get(p.n)).segs.push(pts);}
  let n0=0; for(const [n,v] of byName){ if(LINES.runs.some(r=>r.n===n))continue; const all=v.segs.flat(); let top=all[0],bot=all[0]; for(const q of all){if(Hb(...q)>Hb(...top))top=q; if(Hb(...q)<Hb(...bot))bot=q;}
    LINES.runs.push({n,k:v.d==='advanced'||v.d==='expert'?'chute':'run',top,bot,drop:Math.round(Hb(...top)-Hb(...bot)),segs:v.segs,area:'world',d:v.d}); n0++;}
  // the highest top among them (Rotarun, Hailey's community hill) becomes a start: 15 m down from the top of its highest run
  {let best=null; for(const r of LINES.runs)if(r.area==='world'&&(!best||Hb(...r.top)>Hb(...best.top)))best=r; if(best&&typeof starts!=='undefined'){const [x,z]=best.top, e=8, gx=Hb(x+e,z)-Hb(x-e,z), gz=Hb(x,z+e)-Hb(x,z-e), l=Math.hypot(gx,gz)||1; starts.rotarun=[x-gx/l*15,z-gz/l*15];}}
  return n0;}
function dollarRegionLines(){ const O=WLD.osm; if(!O)return; const R=REG.find(r=>r.name==='dollar'); if(!R)return;
  const byName=new Map(); for(const p of O.pistes){if(!p.n)continue; const pts=[]; for(let i=0;i<p.p.length;i+=2)pts.push([p.p[i]/10,p.p[i+1]/10]);
    if(!regIn(R,pts[0][0],pts[0][1]))continue; if(Hb(...pts[0])<Hb(...pts[pts.length-1]))pts.reverse(); (byName.get(p.n)||byName.set(p.n,{d:p.d,segs:[]}).get(p.n)).segs.push(pts);}
  for(const [n,v] of byName){ if(LINES.runs.some(r=>r.n===n))continue; const all=v.segs.flat(); let top=all[0],bot=all[0]; for(const q of all){if(Hb(...q)>Hb(...top))top=q; if(Hb(...q)<Hb(...bot))bot=q;}
    LINES.runs.push({n,k:v.d==='advanced'||v.d==='expert'?'chute':'run',top,bot,drop:Math.round(Hb(...top)-Hb(...bot)),segs:v.segs,area:'dollar',d:v.d});}}
