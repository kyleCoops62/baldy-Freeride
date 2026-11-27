// npcstand (no browser): far NPC skiers (the merged stand-in figures, 58_npc) stand on the snow as it is drawn. node tests/npcstand.mjs [src dir]
// from a dir with npm/package (three 0.160). Builds a 30° run, a detail patch (with its 14-cell fade band onto the far terrain 0.45 m under) and
// the world-node height outside it, runs the real npcUpdate and measures every stand-in's ski bases against snowSurfY: the low edge should be
// FEEL.bite cm in, tips and tails not buried, on the patch, in its fade band and past it. Also checks snowSurfY against the patch triangles.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url';
const HERE=path.dirname(new URL(import.meta.url).pathname), SRC=process.argv[2]||path.join(HERE,'..','src');
const THREEP=path.resolve('npm/package/build/three.module.js'), rd=f=>fs.readFileSync(path.join(SRC,'js',f),'utf8'), NOW=path.join(HERE,'..','src');
const rdN=f=>fs.readFileSync(path.join(NOW,'js',f),'utf8');
const fn=(src,name)=>{const i=src.indexOf('function '+name+'('); if(i<0)return ''; let d=0,j=src.indexOf('{',i); for(;j<src.length;j++){if(src[j]==='{')d++; else if(src[j]==='}'&&--d===0)break;} return src.slice(i,j+1);};
const s18=rd('18_terrain_mesh.js'), s19=rd('19_world_terrain.js'), s24=rdN('24_lifts.js');
const SL=30*Math.PI/180;
const mod=`import * as THREE from '${pathToFileURL(THREEP).href}';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const scene={add(){}}; const MAXEDGE=THREE.MathUtils.degToRad(62); ${rdN('36_state_feel.js').match(/const FEEL_DEF=\{[^;]*\};/)[0]} const FEEL=Object.assign({},FEEL_DEF);
const Zv=new THREE.Vector3(0,0,1); ${rdN('28_skis.js').match(/const SKIS=\{[\s\S]*?\n\};/)[0]} let SK=SKIS.freeride;
const TA=Math.tan(${SL}); function fineSnow(x,z){return 0.03*Math.sin(x*1.7)*Math.cos(z*1.3);} function H(x,z){return -TA*z;} function Hb(x,z){return H(x,z);} function Hdisp(x,z){return H(x,z)+fineSnow(x,z)+0.02;}
const _pn=new THREE.Vector3(0,Math.cos(${SL}),Math.sin(${SL})); function normalAt(x,z,out=new THREE.Vector3()){return out.copy(_pn);}
const RES=()=>0, ctAt=()=>0, rdAt=()=>0, rvCarve=(x,z,y)=>y, CT={h:0}, RD={h:0}, PIPE={list:[]}, pipePatch=()=>null, padGround=(x,z,y)=>y; const WLD={on:true};
const PS=200, PSTEP=1.5, PCX=0, PCZ=300; const N=2, W=1, Hd=1, DX=1, DZ=1, hgt=new Float32Array(4);
// detail patch as 18_terrain_mesh builds it: detailed snow inside, fading over 14 cells onto the world terrain (0.45 under)
const PP=new Float32Array((PS+1)*(PS+1)*3); for(let j=0;j<=PS;j++)for(let i=0;i<=PS;i++){const k=(j*(PS+1)+i)*3, x=PCX-PS*PSTEP/2+i*PSTEP, z=PCZ-PS*PSTEP/2+j*PSTEP, f=Math.min(1,Math.min(i,j,PS-i,PS-j)/14);
  PP[k]=x; PP[k+1]=Hb(x,z)+(H(x,z)-Hb(x,z)+fineSnow(x,z)+0.02)*f-0.45*(1-f); PP[k+2]=z;}
const patch={mesh:{geometry:{attributes:{position:{array:PP}}}},job:null,cx:PCX,cz:PCZ};
${fn(s19,'wtY')}
${fn(s18,'snowSurfY')}
const LINES={runs:[{n:'test',k:'groomer',drop:300,segs:[[...Array(61)].map((_,i)=>[0,i*10])]}]};
const camera={position:new THREE.Vector3(0,0,300)}; let running=true; const S={pos:new THREE.Vector3(1e5,0,1e5)};
function sysStore(k,d){return Object.assign({save(){}},d);} function system(){} function rng(s){return ()=>{s=(s*16807)%2147483647; return s/2147483647;};}
function buildRider(){return {root:new THREE.Group()};} const MIX=null; function poseRider(){} function driveMix(){} function edgeRoll(){return 0;}
${fn(s24,'mergeColored')}
${fn(s24,'lowSki')}
${rd('58_npc.js')}
export {THREE,NPC,NPCF,npcInit,npcUpdate,FEEL,SK,Hdisp,${s18.includes('function snowSurfY')?'snowSurfY':'Hdisp as snowSurfY'},PP,PS,PSTEP,PCX,PCZ,H};`;
const OUT=path.join(os.tmpdir(),'npcstand.mjs'); fs.writeFileSync(OUT,mod); const G=await import(pathToFileURL(OUT).href+'?'+Date.now());
let fails=0; const P=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
const {THREE}=G, surf=(x,z)=>G.snowSurfY(x,z);
// snowSurfY = the patch's own triangles inside it, the world terrain past it
if(fs.readFileSync(path.join(SRC,'js','18_terrain_mesh.js'),'utf8').includes('function snowSurfY')){
  let worst=0; const n=G.PS+1, R=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
  for(let t=0;t<4000;t++){const px=R()*G.PS*0.9999, pz=R()*G.PS*0.9999, i=px|0, j=pz|0, fx=px-i, fz=pz-j, y=k=>G.PP[k*3+1], a=y(j*n+i), b=y(j*n+i+1), c=y((j+1)*n+i), d=y((j+1)*n+i+1);
    const want=fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz); worst=Math.max(worst,Math.abs(surf(G.PP[0]+px*G.PSTEP,G.PP[2]+pz*G.PSTEP)-want));}
  P(worst<1e-4,`snowSurfY reads the patch's own triangles (worst ${(worst*1000).toFixed(3)} mm over 4000 points, fade band included)`);
  const xo=G.PCX+G.PS*G.PSTEP, zo=G.PCZ; P(Math.abs(surf(xo,zo)-(G.H(xo,zo)-0.45))<1e-6,'past the patch: the world terrain height (0.45 m under the bare snow)');}
// stand-ins: run the real update and measure each ski base against the drawn snow
G.NPCF.count=60; G.npcInit(); for(let k=0;k<90;k++)G.npcUpdate(1/60,true);
const zones={patch:[],fade:[],far:[]}; const v=new THREE.Vector3(), lo=[], up=[];
for(const n of G.NPC.list){if(!n.m.visible)continue; n.m.updateMatrixWorld(true); const m=n.m.children[1]; if(!m)continue; const p=m.geometry.attributes.position;
  const ix=Math.abs(n.m.position.x-G.PCX)/G.PSTEP, iz=Math.abs(n.m.position.z-G.PCZ)/G.PSTEP, e=G.PS/2-Math.max(ix,iz), zone=e<0?'far':e<14?'fade':'patch';
  // ski base: vertices on the ski's bottom (local y ~0, under the boots' x lanes, not the turned-up tips)
  let deep=-1e9, high=1e9, tipT=-1e9; for(let i=0;i<p.count;i++){const ly=p.getY(i), lx=Math.abs(p.getX(i)), lz=p.getZ(i); if(ly>0.001||Math.abs(lx-0.12)>0.07)continue;
    v.set(p.getX(i),ly,lz).applyMatrix4(m.matrixWorld); const dd=surf(v.x,v.z)-v.y; deep=Math.max(deep,dd); high=Math.min(high,dd); if(Math.abs(lz-0.06)>0.6)tipT=Math.max(tipT,dd);}
  zones[zone].push({deep,high,tipT,lean:n.lean});}
for(const [z,L] of Object.entries(zones)){if(!L.length)continue; const dmax=Math.max(...L.map(q=>q.deep)), dmin=Math.min(...L.map(q=>q.deep)), tip=Math.max(...L.map(q=>q.tipT)), lean=Math.max(...L.map(q=>Math.abs(q.lean)));
  P(dmax<0.012+0.006&&dmin>0.012-0.006,`${z} (${L.length} skiers, lean to ${(lean*57.3).toFixed(0)}°): low ski edge ${(dmin*100).toFixed(1)}-${(dmax*100).toFixed(1)} cm into the snow (want FEEL.bite 1 cm)`);
  P(tip<0.02,`${z}: tips and tails not buried (deepest ${(tip*100).toFixed(1)} cm)`);}
// just off a chair (59_lift_ride liftNpcOff sets offU 0 and a slow start): they rise out of the crouch and pick up speed with no one-frame pop
{const n=G.NPC.list.find(q=>q.m.visible&&q.P); n.offU=0; n.vk=0.4; n.rest=0; n.rk=0; n.hu=-1; n.hopAt=1e9; const lean=()=>n.m.children[0].rotation.x; let a0=null, jump=0, prev=null, s0=n.s, t=0, upAt=null;
  for(let k=0;k<150;k++){G.npcUpdate(1/60,true); t+=1/60; const l=lean(); if(a0==null)a0=l; if(prev!=null)jump=Math.max(jump,Math.abs(l-prev)); prev=l; if(upAt==null&&n.offU>=1)upAt=t;}
  const first=(n.s-s0); P(a0>0.8&&lean()<0.36&&jump<0.03,`off a chair: starts crouched (${a0.toFixed(2)} rad), stands up to ${lean().toFixed(2)} by ${upAt?upAt.toFixed(2):'-'} s, at most ${jump.toFixed(3)} rad a frame`);
  P(n.vk>0.95,`off a chair: back up to their own speed after 2.5 s (x${n.vk.toFixed(2)})`);}
console.log(fails?`${fails} FAIL`:'ALL PASS'); process.exit(fails?1:0);
