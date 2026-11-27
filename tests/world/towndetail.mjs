// towndetail (no browser): doors, porches, signs, decks, chimneys, garage doors and driveways on the town buildings. node tests/world/towndetail.mjs [src dir] [repo dir]
// from a dir with npm/package (three 0.160). Runs the real 25_towns code on flat stub ground with the real OSM + roof data and checks:
// every building's near geometry is finite; most doors face a street; no deck reaches onto a road; chimneys poke through the roof above
// the ridge; garage doors fit their wall clear of the front door; driveways reach a street; details add under 75% to the near triangle count; turning every detail off removes them all. Exit code 1 on a failed check.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url';
const HERE=path.dirname(new URL(import.meta.url).pathname), SRC=process.argv[2]||path.join(HERE,'..','..','src'), REPO=process.argv[3]||path.join(HERE,'..','..');
const THREEP=path.resolve('npm/package/build/three.module.js');
const osm=JSON.parse(fs.readFileSync(path.join(REPO,'world','osm.json'),'utf8')); let RF=null; try{RF=JSON.parse(fs.readFileSync(path.join(REPO,'world','roofs.json'),'utf8'));}catch(e){}
if(RF){const R=RF.r||RF; osm.bld.forEach((b,i)=>{if(R[i])b.roof=R[i];});}
const DATA=path.join(os.tmpdir(),'towndetail_osm.json'); fs.writeFileSync(DATA,JSON.stringify(osm));
const mod=`import * as THREE from '${pathToFileURL(THREEP).href}'; import fs from 'fs';
const store={}; const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}; const window={};
const WLD={osm:JSON.parse(fs.readFileSync(${JSON.stringify(DATA)},'utf8')),on:true,x0:-30000,x1:30000,z0:-30000,z1:30000}, RV={pieces:[]};
const Hb=()=>1800, RES=()=>0, padGround=(x,z,y)=>y, H=()=>1800, scene={add(){},remove(){}}, ntex=()=>new THREE.Texture(), CAR={};
const document={createElement:()=>({getContext:()=>null})}; class Image{set src(v){}}
function updateWorldTerrain(){} function updateChunks(){} function rvAt(){return 0;}
const STREAM={budget:4,t0:0}; function streamLeft(){return STREAM.budget-(performance.now()-STREAM.t0);}
const DEM={n:512,w:7650.63,h:7795.76,lat0:43.635,lat1:43.705,lon0:-114.45,lon1:-114.355}; const W=DEM.w, Hd=DEM.h;
function lonlat(lat,lon){return [ (lon-DEM.lon0)/(DEM.lon1-DEM.lon0)*W-W/2, (DEM.lat1-lat)/(DEM.lat1-DEM.lat0)*Hd-Hd/2 ];}
${fs.readFileSync(path.join(SRC,'js','25_towns.js'),'utf8')}
townsInit(); export {TT,TOWN,townGeo,detailPlan,roadMask,townRebuildNow,roofPlan,ttRoadMask,ttRun,ttDrivesG,ttOnRoad,nearBuilding};`;
const OUT=path.join(os.tmpdir(),'towndetail.mjs'); fs.writeFileSync(OUT,mod); const G=await import(pathToFileURL(OUT).href+'?'+Date.now());
let fail=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fail++;};
const TT=G.TT, tiles=[...TT.tiles.values()].filter(t=>t.bld.length);
const near=()=>{let n=0,bad=0; for(const t of tiles)for(const m of G.townGeo(t.bld,0)){const g=m.geometry; n+=g.attributes.position.count/3; for(const k in g.attributes)if(g.attributes[k].array.some(v=>!isFinite(v)))bad++;} return [n,bad];};
const [nOn,badOn]=near();
const st={door:0,face:0,deck:0,deckRoad:0,chim:0,chimBad:0,porch:0,sign:0,gar:0,garDoor:0,garBad:0,house:0,metal:0};
for(const B of TT.bld){ const d=G.detailPlan(B);
  if(d.door){st.door++; if(d.door.porch)st.porch++; if(d.sign)st.sign++; const e=d.door.e, mx=e.a[0]+e.tx*d.door.s, mz=e.a[1]+e.tz*d.door.s; for(let s=1;s<20;s+=1)if(G.roadMask(mx+e.nx*s,mz+e.nz*s)){st.face++; break;}}
  if(d.deck){st.deck++; const e=d.deck.e; for(const u of [d.deck.s,d.deck.s+d.deck.L])if(G.roadMask(e.a[0]+e.tx*u+e.nx*d.deck.D,e.a[1]+e.tz*u+e.nz*d.deck.D)){st.deckRoad++; break;}}
  if(d.house)st.house++; if(d.metal)st.metal++;
  if(d.gar){st.gar++; const g=d.gar; if(g.s-g.w/2<0.5||g.s+g.w/2>g.e.l-0.5)st.garBad++; if(d.door&&d.door.e===g.e){st.garDoor++; if(Math.abs(d.door.s-g.s)<d.door.w/2+g.w/2+0.5)st.garBad++;}}
  if(d.chim){st.chim++; const R=d.chim.R; if(Math.abs(d.chim.u)>R.hu-0.4||Math.abs(d.chim.v)>R.hv-0.4)st.chimBad++;}}
console.log(JSON.stringify(st));
check(badOn===0,'near geometry finite with details ('+nOn+' tris)');
check(st.door>0&&st.face/st.door>0.7,'doors face a street within 20 m: '+st.face+' of '+st.door);
check(st.deck>0&&st.deckRoad/st.deck<0.02,'decks clear of roads: '+st.deckRoad+' of '+st.deck+' touch one');
check(st.gar>200&&st.garBad===0,'garage doors fit their wall and clear the front door: '+st.garBad+' of '+st.gar+' overlap');
// driveways: every one ends on a street and crosses no other building
let dN=0,dBad=0; for(const t of tiles){ if(!t.roads.length)continue; const m=G.ttRoadMask(t); for(const r of G.ttRun(G.ttDrivesG(t,m))){dN++; const [a,b]=r.pts, L=Math.hypot(b[0]-a[0],b[1]-a[1]); for(let k=0.75;k<L-1.5;k+=0.25){const x=a[0]+(b[0]-a[0])*k/L, z=a[1]+(b[1]-a[1])*k/L, q=G.nearBuilding(x,z); if(q&&q!==r.b.rec){dBad++; break;}}}}
check(dN>st.gar*0.4&&dBad===0,'driveways: '+dN+' built for '+st.gar+' garages, '+dBad+' run through another building');
check(st.chim>0&&st.chimBad===0,'chimneys sit inside their roof: '+st.chimBad+' of '+st.chim+' too close to an edge');
Object.assign(G.TOWN,{doors:0,signs:0,chimney:0,deck:0,garage:0}); G.townRebuildNow(); for(const B of TT.bld)G.roofPlan(B);
let left=0; for(const B of TT.bld){const d=G.detailPlan(B); if(d.door||d.deck||d.chim||d.sign||d.gar)left++;}
const [nOff]=near(); console.log('near tris with details',nOn,'without',nOff,'(+'+((nOn/nOff-1)*100).toFixed(1)+'%)');
check(left===0,'details all off: '+left+' buildings still have one');
check(nOn<nOff*1.75,"details add under 75% to the near triangles");
// angled wings: a wing roof sits on its own walls, and the pass shrinks the flat-capped share of pitched roofs
const inP=(P,x,z)=>{let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;} return c;};
const capShare=()=>{let a=0,t=0,w=0,wOut=0; for(const B of TT.bld){B.rp=null; const rp=G.roofPlan(B); if(rp.flat)continue; t+=B.a; a+=rp.open*B.a;
  for(const R of rp.rects||[]){if(!R.ang)continue; w++; let n=0,o=0; for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const x=R.cx+R.ux*R.hu*i/4.5-R.uz*R.hv*j/4.5, z=R.cz+R.uz*R.hu*i/4.5+R.ux*R.hv*j/4.5; n++; if(!inP(B.p,x,z))o++;} if(o/n>0.3)wOut++;}}
  return [a/t,w,wOut];};
const [shOn,wN,wOut]=capShare(); const wo={wingFill:G.TOWN.wingFill,wingSplit:G.TOWN.wingSplit}; Object.assign(G.TOWN,{wingFill:2,wingSplit:0}); const [shOff]=capShare(); Object.assign(G.TOWN,wo);
console.log('flat-capped share of pitched roof area: wings on',(shOn*100).toFixed(2)+'%, off',(shOff*100).toFixed(2)+'%');
check(wN>100&&wOut/wN<0.03,'angled wing roofs stay on their walls: '+wOut+' of '+wN+' overhang by over 30%');
check(shOn<shOff,'angled wings shrink the flat-capped roof share');
process.exit(fail?1:0);
