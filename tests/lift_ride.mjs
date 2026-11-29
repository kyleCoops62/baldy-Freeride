// Rideable lifts: number checks that run in plain Node (no browser). node tests/lift_ride.mjs
// Loads the real src/js/24_lifts.js + 59_lift_ride.js (and a few helpers) into a sandbox with a synthetic slope and two lifts
// (one drawn top-first, to check the reversal; it is a six-pack, Seattle Ridge), runs the chair loop for simulated minutes and checks: no chair ever jumps,
// every chair goes round the whole loop, the seat sits at loading height at both spots, riders get off at the top, you can
// line up, board, ride and get off (and skip with T), you ski off away from the line, and NPC skiers queue, board and get off.
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import {fileURLToPath} from 'url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const THREE=await import(path.join(root,'npm/package/build/three.module.js'));
const src=f=>fs.readFileSync(path.join(root,'src/js',f),'utf8');
function fn(file,name){const s=src(file), i=s.indexOf('function '+name+'('); if(i<0)throw new Error(name); let d=0,j=s.indexOf('{',i);
  for(;j<s.length;j++){if(s[j]==='{')d++; else if(s[j]==='}'&&--d===0)break;} return s.slice(i,j+1);}
const helpers=["const LIFT_SIX=new Set(['Lookout Express','Seattle Ridge']);",fn('12_terrain_data.js','liftGapOf'),fn('12_terrain_data.js','liftSeatsOf'),fn('22_trees.js','rng'),fn('30_rider_model.js','roundBox'),fn('58_npc.js','npcAt'),fn('30_rider_model.js','ik'),'const _ik1=new THREE.Vector3(),_ik2=new THREE.Vector3();',src('31_rider_pose.js')].join('\n');
const stubs=`globalThis.window=globalThis;
const Hraw=(x,z)=>2000+0.32*z+3*Math.sin(x/40)*Math.cos(z/55), Hb=Hraw, RES=()=>0, H=(x,z)=>{const h=Hraw(x,z), w=padAt(x,z); return padCap(w?padTrim(h+(PAD.h-h)*w,h):h);}, fineSnow=()=>0, groundY=(x,z)=>H(x,z)-0.1, lonlat=(lat,lon)=>[lon,lat];
const normalAt=(x,z,o)=>o.set(0,1,0), Y=new THREE.Vector3(0,1,0), scene={add(){}}, camera=Object.assign(new THREE.PerspectiveCamera(60,16/9,0.1,20000),{}), Q={shadowR:90}; camera.position.set(0,2000,-60); // v30: a real camera (updateLifts culls chairs against its view)
const LIFTS=[{n:'Test',c:'chair_lift',p:[[0,0],[0,150],[0,300],[0,450],[0,600],[0,750],[0,900]]},
             {n:'Seattle Ridge',c:'chair_lift',p:[[300,700],[300,500],[300,300],[300,100]]}]; // drawn top first
const sysStore=(k,d)=>Object.assign({},d,{save(){}}), system=(id,o)=>{SYSC[id]=o;}, KEYACTS=[], kmTable=()=>{}, kmName=c=>c, KMAP={};
const addEventListener=()=>{}, document={createElement:()=>({style:{},hidden:true}),body:{appendChild(){}}}, BUS={on(){},emit(){}}, flash=()=>{};
const SYSC={}, input={crouch:false}, head=new THREE.Object3D(), goggles=new THREE.Object3D();
const NPC={list:[],paths:[]}, NPCF={show:900,speed:1,turns:1}; let placed=null;
function npcSpawn(n){n.ox=n.oz=0; n.lq=null; n.onChair=null; n.P=NPC.paths[1]; n.s=50; n.ph=0.7; n.amp=5;}
const S={pos:new THREE.Vector3(),vel:new THREE.Vector3(),psi:0,crashed:0}, skier=new THREE.Object3D(), O=()=>new THREE.Object3D(), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const rider={root:skier,pelvis:O(),torso:O(),headG:O(),skis:[-0.13,0.13].map(x=>{const o=O(); o.position.set(x,0.005,0.04); return o;}),bind:[-0.13,0.13].map(x=>{const o=O(); o.position.set(x,0.05,-0.17); return o;}),
  legs:[-0.13,0.13].map(sx=>({mesh:{visible:false,geometry:{}},ankle:V(sx,0.26,0.03),ank0:V(sx,0.26,0.03),foot:O(),hip:V(),knee:V(),sx})),arms:[-1,1].map(sx=>({mesh:{geometry:{}},glove:O(),pole:O(),sx,sh:V(),el:V(),wr:V()}))};
let camMode=0; const CAM={arms:1}; /* v64 chest-cam arms read these in poseRider */
const FEEL={legDrive:1,ankleFlex:1,footLevel:1,plant:1}, MAXEDGE=THREE.MathUtils.degToRad(62), BOOTF={arms:1}, setTube=()=>{}, driveMix=()=>{}, clothStep=()=>{};
function placeAt(x,z){placed={x,z}; S.pos.set(x,H(x,z),z);} let camInit=false,camInit2=false,hcInit=false; const running=true,paused=false,CAR={in:false},BOOT={on:false},ED={on:false};
`;
const driver=`
const out=[]; let fails=0; const ok=(name,pass,info)=>{out.push((pass?'PASS ':'FAIL ')+name+'  '+info); if(!pass)fails++;};
padBuild(); buildLifts(); liftInit();
const chairs=riders.filter(r=>!r.gond), pos=chairs.map(()=>new THREE.Vector3()), last=chairs.map(()=>null);
const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), seen=chairs.map(()=>({up:0,down:0,arcs:0}));
_chairs.setMatrixAt=(i,m)=>{m.decompose(pos[i],q,sc);}; Q.shadowR=1e7; // chairs are indexed by rider here, so keep every chair drawn (culling has its own checks below)
const dt=1/60, LS=LIFTF.loadS; let maxJump=0, maxRatio=0, maxKink=0; const lastD=chairs.map(()=>null);
const back=liftW.find(L=>L.n==='Seattle Ridge'); ok('lift drawn top-first is reversed so the up side climbs', back.p[0][1]<back.p[back.p.length-1][1], 'bottom z '+back.p[0][1]);
for(const L of liftW){ const up=L.sides.find(s=>s.up); ok(L.n+': up side climbs', up.pts[up.pts.length-1].y>up.pts[0].y+50, 'rise '+(up.pts[up.pts.length-1].y-up.pts[0].y).toFixed(0)+' m');
  for(const sd of L.sides)for(const [k,s] of [['bottom',LS],['top',sd.len-LS]]){ liftSideAt(sd,s,_lv); const r={sd,s}; const seat=_lv.y-chairDip(r)-2.5-H(_lv.x,_lv.z)-0.02;
    ok(L.n+' '+(sd.up?'up':'down')+' side '+k+' spot: seat height', Math.abs(seat-LIFTF.seatH)<0.01, seat.toFixed(3)+' m (want '+LIFTF.seatH+')');}}
for(const L of liftW)for(const sd of L.sides){let lo=99; for(let s=0;s<=LS+2;s+=0.25)for(const q of [s,sd.len-s]){liftSideAt(sd,q,_lv); lo=Math.min(lo,_lv.y-chairDip({sd,s:q})-2.975-H(_lv.x,_lv.z));}
  ok(L.n+' '+(sd.up?'up':'down')+': an empty chair clears the snow all through the station', lo>0.12, 'lowest footrest '+lo.toFixed(2)+' m over the snow');
  ok(L.n+' '+(sd.up?'up':'down')+': chairs hang straight off the rope at both loading spots (no dip)', Math.max(sd.dipA,sd.dipB)<0.05, 'dip '+(Math.max(sd.dipA,sd.dipB)*100).toFixed(1)+' cm');
  {let a=liftSideAt(sd,0,new THREE.Vector3()).y, b=liftSideAt(sd,LS,new THREE.Vector3()).y, c=liftSideAt(sd,sd.len,new THREE.Vector3()).y, d=liftSideAt(sd,sd.len-LS,new THREE.Vector3()).y;
   ok(L.n+' '+(sd.up?'up':'down')+': the rope runs level from the bullwheel to the loading spot', Math.abs(a-b)<0.1&&Math.abs(c-d)<0.1, 'drop '+(a-b).toFixed(2)+' / '+(c-d).toFixed(2)+' m');}}
for(const P of PAD.list){const h0=H(P.x,P.z), h1=H(P.x+P.fx*LS,P.z+P.fz*LS), h2=H(P.x+P.fx*LS-P.fz*6,P.z+P.fz*LS+P.fx*6);
  ok('station pad is graded flat from the bullwheel to the loading spot', Math.abs(h1-h0)<0.01&&Math.abs(h2-h0)<0.01, 'slope '+(h1-h0).toFixed(3)+' m over '+LS+' m (bare slope '+(Hraw(P.x+P.fx*LS,P.z+P.fz*LS)-Hraw(P.x,P.z)).toFixed(1)+' m)');}
{let st=0; for(const L of liftW)for(const sd of L.sides)for(let s=0;s<sd.len-0.5;s+=0.5){liftSideAt(sd,s,_lv); st=Math.max(st,Math.abs(chairDip({sd,s:s+0.5})-chairDip({sd,s}))/0.5);}
  ok('the dip to the loading spot is no steeper than 38 degrees off the rope', Math.atan(st)*180/Math.PI<38, (Math.atan(st)*180/Math.PI).toFixed(1)+' deg');}
const sp=LSPOTS.find(s=>s.L.n==='Test');
const P0={n:'bottom run',pts:[[sp.x+40,sp.z+400],[sp.x+60,sp.z+120],[sp.x+30,sp.z-30]]}; P0.cum=[0]; for(let i=1;i<P0.pts.length;i++)P0.cum.push(P0.cum[i-1]+Math.hypot(P0.pts[i][0]-P0.pts[i-1][0],P0.pts[i][1]-P0.pts[i-1][1])); P0.len=P0.cum[P0.cum.length-1];
liftSideAt(sp.sd,sp.sd.len-LS,_lv); const P1={n:'top run',pts:[[_lv.x+50,_lv.z-20],[_lv.x+80,_lv.z-300]]}; P1.cum=[0,Math.hypot(30,280)]; P1.len=P1.cum[1]; NPC.paths.push(P0,P1);
const mkNpc=c=>({m:Object.assign(new THREE.Object3D(),{visible:false}),col:[c,0],lean:0,p:[0,0,0,0],P:P0,s:0,ph:0.7,amp:5,R:Math.random,lq:null,onChair:null});
const pool=[]; for(let i=0;i<40;i++){const m=mkNpc(LIFT_JK[i%LIFT_JK.length]); pool.push(m); NPC.list.push(m);} // skiers far away (hidden) that crowd riders can become
camera.position.set(150,2000,800); // both tops in sight, so every rider who reaches the top has to get off as a real skier
let seatsAtTop=0; const _unl=liftUnload; liftUnload=function(r){ if(!r.player)seatsAtTop+=r.rider; _unl(r);};
const n0=chairs.length; let unloads=0, riderOnDown=0, maxSeats=0, drawnMismatch=0;
for(let f=0;f<60*900;f++){ const before=chairs.map(r=>[r.sd.up,r.arc!=null]); updateLifts(dt);
  chairs.forEach((r,i)=>{ if(last[i]){const dd=new THREE.Vector3().subVectors(pos[i],last[i]), d=Math.hypot(dd.x,dd.z), v=Math.abs(r.speed)*LIFTF.speed*dt; maxJump=Math.max(maxJump,dd.length()); maxRatio=Math.max(maxRatio,d/v); if(lastD[i])maxKink=Math.max(maxKink,dd.distanceTo(lastD[i])); lastD[i]=dd;} (last[i]||(last[i]=new THREE.Vector3())).copy(pos[i]);
    if(r.arc!=null&&!before[i][1])seen[i].arcs++; if(r.sd.up)seen[i].up=1; else seen[i].down=1; if(!r.sd.up&&r.arc==null&&r.rider)riderOnDown++; maxSeats=Math.max(maxSeats,r.rider); if(r.rider>r.ns)drawnMismatch++; if(r.rider!==r.seats.length||new Set(r.seats.map(q=>q.x)).size!==r.seats.length)drawnMismatch++;});}
ok('no chair goes faster than the rope (sideways move per frame vs rope speed x dt)', maxRatio<1.02, 'ratio '+maxRatio.toFixed(3)+', largest 3D move '+maxJump.toFixed(3)+' m/frame');
ok('no chair jumps (frame-to-frame change in its move under 2 cm; the rope bending over a tower is about 1 cm)', maxKink<0.02, 'max '+(maxKink*1000).toFixed(1)+' mm');
ok('chair count kept', riders.filter(r=>!r.gond).length===n0, n0+' chairs');
ok('every chair rode both sides and both bullwheels', seen.every(s=>s.up&&s.down&&s.arcs>=2), seen.filter(s=>s.up&&s.down&&s.arcs>=2).length+'/'+n0);
ok('nobody rides a chair back down', riderOnDown===0, riderOnDown+' rider-frames on the down side');
ok('chairs carry groups of 1 to 4 (six on the six-pack), one rider per seat, never two on a seat', maxSeats>=3&&maxSeats<=6&&drawnMismatch===0, 'biggest group '+maxSeats+', '+drawnMismatch+' bad frames');
ok('everyone on a chair at the top gets off as a skier (riders shown = skiers off)', seatsAtTop>20&&LIFT_STATS.off===seatsAtTop&&LIFT_STATS.stay===0, seatsAtTop+' riders reached the top, '+LIFT_STATS.off+' got off, '+LIFT_STATS.stay+' stayed on');
{ // no free skiers at all: riders stay seated, ride down and are gone by the time the chair comes back up; nobody gets stuck on a chair
  for(const m of pool)m.m.visible=true; LIFT_STATS.off=LIFT_STATS.stay=0; let down=0, upLoaded=0;
  for(let f=0;f<60*400;f++){updateLifts(dt); for(const r of chairs){ if(!r.sd.up&&r.arc==null&&r.rider)down=1; if(r.sd.up&&r.arc==null&&r.s<LS-0.5&&r.rider)upLoaded++; }}
  ok('with no free skiers, riders stay on and ride down instead of vanishing in view', LIFT_STATS.stay>0&&down===1&&upLoaded===0&&!NPC.list.some(n=>n.onChair&&!n.onChair.seats.some(q=>q.npc===n)), LIFT_STATS.stay+' stayed on; chairs below the loading spot with riders: '+upLoaded);
  for(const m of pool)m.m.visible=false; LIFT_STATS.off=LIFT_STATS.stay=0;}
// chairs swing on their hangers (v28g): a little on the line (towers, leaving the terminal), held still by the rails in the terminal
{ let lineMax=0, railMax=0, still=0, n=0; for(let f=0;f<60*90;f++){ updateLifts(dt);
    for(const q of riders){ if(q.gond||q.vp<0)continue; const de=q.arc!=null?0:Math.min(q.s,q.sd.len-q.s), a=Math.max(Math.abs(q.pw),Math.abs(q.rw));
      if(q.arc!=null||de<LIFT_SWING.rail){ if(de<LIFTF.loadS+1)railMax=Math.max(railMax,a);} else if(de>60){lineMax=Math.max(lineMax,a); n++; if(a<0.002)still++;}}}
  const deg=x=>(x*180/Math.PI).toFixed(2);
  ok('chairs swing on the line, gently', lineMax>0.01&&lineMax<0.09, 'largest swing '+deg(lineMax)+' deg (want 0.6-5)');
  ok('...most of them are moving, not frozen', still/n<0.5, (100*still/n).toFixed(0)+'% of line samples under 0.1 deg');
  ok('chairs hang still at the loading and unloading spots (guide rails)', railMax<0.0035, 'largest '+deg(railMax)+' deg');}
// you: line up, board, ride, get off
liftCam=()=>{}; updateCamera=()=>{}; S.pos.set(sp.x+12,0,sp.z-8); liftStart(sp); ok('L near the loading spot puts you in line', LR.on&&LR.wait, 'wait '+LR.tg.toFixed(2)+' s skate');
let t=0, tBoard=null, tOff=null, minSeat=99, minClear=99, clearWho='', sawStep=false, atSpot=99; const r=LR.r, _cv=new THREE.Vector3();
// Kyle 11-26: "the first chair goes straight through me". While you wait, no other chair may come near you (chair is 2.36 m wide, so its
// centre must stay 1.9 m+ away), and you must be standing on the loading spot when your own chair gets there.
const clearCheck=()=>{ if(!LR.wait)return; if(LR.ph===2)sawStep=true; for(const q of riders){ if(q===r||q.gond)continue; if(q.arc!=null)liftArcPose(q,_cv); else liftSideAt(q.sd,q.s,_cv);
  const d=Math.hypot(_cv.x-S.pos.x,_cv.z-S.pos.z); if(d<minClear){minClear=d; clearWho='ph '+LR.ph+' at '+t.toFixed(1)+' s';}}
  if(r.arc==null&&r.sd===sp.sd){liftSideAt(r.sd,r.s,_cv); const d=Math.hypot(_cv.x-sp.x,_cv.z-sp.z); if(d<1.5)atSpot=Math.min(atSpot,Math.hypot(S.pos.x-sp.x,S.pos.z-sp.z));}};
let offAt=null, offJump=0, kAtOff=null; const prevP=new THREE.Vector3();
while(t<600&&LR.on){ updateLifts(dt); liftAfter(dt); t+=dt; clearCheck(); if(tBoard===null&&r.player)tBoard=t;
  if(LR.off&&!offAt){offAt=prevP.clone(); kAtOff=LR.k;} if(offAt)offJump=Math.max(offJump,skier.position.distanceTo(prevP)); prevP.copy(skier.position); if(r.player){const sY=LR.cpos.y-2.5-H(LR.cpos.x,LR.cpos.z);  minSeat=Math.min(minSeat,sY);} }
ok('no other chair comes through you while you wait in line', minClear>=1.9, 'closest chair centre '+minClear.toFixed(2)+' m ('+clearWho+')');
ok('you step onto the spot just before your own chair', sawStep&&atSpot<0.3, sawStep?('you were '+atSpot.toFixed(2)+' m from the spot as it arrived'):'never stepped up');
tOff=t; ok('the chair picked you up after you reached the spot', tBoard!==null&&tBoard>=LR.tg, 'boarded at '+(tBoard||0).toFixed(1)+' s, skate took '+LR.tg.toFixed(1)+' s');
const upLen=sp.sd.len-2*LS, want=upLen/(4.6*LIFTF.speed); ok('ride takes real time for the rope length', Math.abs((tOff-tBoard)-want)/want<0.12, (tOff-tBoard).toFixed(1)+' s ride, rope '+upLen.toFixed(0)+' m at 4.6 m/s = '+want.toFixed(1)+' s (chairs slow near the terminals)');
ok('you got off at the top spot', offAt&&Math.hypot(offAt.x-sp.top.x,offAt.z-sp.top.z)<1.5, offAt?('stood up '+Math.hypot(offAt.x-sp.top.x,offAt.z-sp.top.z).toFixed(2)+' m from the spot'):'never');
ok('...standing up and gliding off smoothly, no pop from the seat to the snow', offJump<0.12&&kAtOff>0.99, 'largest move in one frame '+(offJump*100).toFixed(1)+' cm (4 m/s is 6.7 cm a frame)');
ok('...and the glide hands over to skiing a few metres on', placed&&Math.hypot(placed.x-offAt.x,placed.z-offAt.z)>1.5&&Math.hypot(placed.x-offAt.x,placed.z-offAt.z)<8, placed?Math.hypot(placed.x-offAt.x,placed.z-offAt.z).toFixed(1)+' m from where you stood up':'never');
ok('your chair never dipped under 0.3 m of snow', minSeat>0.3, 'lowest seat '+minSeat.toFixed(2)+' m');
{const s=sp.sd.side, out=new THREE.Vector3(-sp.top.fz*s,0,sp.top.fx*s), dir=new THREE.Vector3(S.vel.x,0,S.vel.z).normalize(), f=new THREE.Vector3(sp.top.fx,0,sp.top.fz);
 ok('you ski off forward and away from the line', dir.dot(out)>0.5&&dir.dot(f)>0.4, 'outward '+dir.dot(out).toFixed(2)+', forward '+dir.dot(f).toFixed(2)+', '+S.vel.length().toFixed(1)+' m/s');
 liftSideAt(sp.sd.other,sp.sd.other.len-LS,_lv); ok('...which takes you away from the down side', Math.hypot(placed.x+dir.x*5-_lv.x,placed.z+dir.z*5-_lv.z)>Math.hypot(placed.x-_lv.x,placed.z-_lv.z), 'distance to the down line grows');}
ok('chair freed after you get off', !r.player&&!r.reserved&&!LR.on, '');
// T skips straight to the top
placed=null; S.pos.set(sp.x,0,sp.z); liftStart(sp); liftOff(true); ok('T from the line skips to the top', placed&&Math.hypot(placed.x-sp.top.x,placed.z-sp.top.z)<0.01&&!LR.on, '');
// NPC skiers: run bottom -> skate to the lift -> line -> chair -> top -> glide into a run
const npc={m:Object.assign(new THREE.Object3D(),{visible:false}),col:[LIFT_JK[2],0],lean:0,p:[0,0,0,0],P:P0,s:P0.len-1,ph:0.7,amp:5,R:Math.random,v:9}; npc.m.add(new THREE.Object3D()); NPC.list.push(npc);
ok('NPC at the bottom of a run heads for the nearest lift', liftNpcEnd(npc)&&npc.lq&&npc.lq.sp===sp, 'skate '+(npc.lq?npc.lq.d.toFixed(0):'-')+' m');
camera.position.set(sp.x,2000,sp.z); let tq=0, lastQ=null, qStep=0, stepped=false, sitU=1, sitJ=0, sitP=null; while(tq<120&&!npc.onChair){ if(npc.lq){liftNpcQueue(npc,dt,dt,camera.position.x,camera.position.z); const q=npc.lq; if(q.wait&&lastQ)qStep=Math.max(qStep,Math.hypot(q.x-lastQ[0],q.z-lastQ[1])); if(q.step){stepped=true; sitU=npc.offU; sitJ=Math.max(sitJ,Math.abs(npc.offU-(sitP??npc.offU))); sitP=npc.offU;} lastQ=[q.x,q.z];} updateLifts(dt); tq+=dt;}
const mySeat=npc.onChair&&npc.onChair.seats.find(q=>q.npc===npc);
ok('NPC waited in line and boarded a chair', !!mySeat&&npc.onChair.rider===npc.onChair.seats.length, 'boarded after '+tq.toFixed(1)+' s');
{const ci=chairs.indexOf(npc.onChair), c=pos[ci], sx=mySeat?mySeat.x:0, wx=c.x+sp.fz*sx, wz=c.z-sp.fx*sx, d=lastQ?Math.hypot(lastQ[0]-wx,lastQ[1]-wz):99;
 ok('NPC steps onto the loading spot under their own seat before the chair comes (no vanishing from beside the line)', stepped&&d<0.5&&qStep<0.12, 'last stood '+d.toFixed(2)+' m from their seat, at most '+(qStep*100).toFixed(1)+' cm a frame');
 ok('NPC sinks into a crouch as the chair comes, so they sit from low (no stand-to-seat pop)', sitU<0.12&&sitJ<0.06, 'crouch left '+sitU.toFixed(2)+' at boarding, at most '+sitJ.toFixed(3)+' a frame');}
const ch=npc.onChair; let tr=0; while(tr<600&&npc.onChair){updateLifts(dt); tr+=dt;}
ok('NPC got off at the top and started a run', !npc.onChair&&npc.P===P1&&npc.s===0&&!ch.seats.some(q=>q.npc===npc), 'ride '+tr.toFixed(0)+' s');
ok('NPC gets off crouched out of the seat at about chair speed, not standing at full skiing speed', npc.offU===0&&npc.vk>0.3&&npc.vk<0.6, 'stand-up '+npc.offU+', speed x'+(npc.vk??1).toFixed(2)+' of their own');
{const a=[]; npcAt(P1,0,a); const off=Math.sin(npc.ph)*npc.amp, x=a[0]+a[3]*off+npc.ox, z=a[1]-a[2]*off+npc.oz; liftSideAt(sp.sd,sp.sd.len-LS,_lv);
 ok('...starting from their own seat where the chair let them off', Math.abs(Math.hypot(x-_lv.x,z-_lv.z)-Math.abs(mySeat.x))<0.05, Math.hypot(x-_lv.x,z-_lv.z).toFixed(2)+' m from the chair centre (their seat is '+mySeat.x.toFixed(2)+' m)');}
// seated pose: your rider on the chair (chair at the origin, facing +z; seat pad top at y -2.5, front edge z 0.37, backrest z -0.18)
LR.cpos.set(0,0,0); LR.cq.identity(); LR.stand.set(0,-3,0); LR.standQ.identity(); liftPose(1/60,1);
{const W=v=>v.clone().add(skier.position), P=W(rider.pelvis.position), L=rider.legs[1], hip=W(L.hip), knee=W(L.knee), ank=W(L.ankle), ski=W(rider.skis[1].position);
 const thigh=Math.atan2(knee.y-hip.y,Math.hypot(knee.z-hip.z,knee.x-hip.x))*180/Math.PI, shin=Math.atan2(Math.hypot(ank.z-knee.z,ank.x-knee.x),knee.y-ank.y)*180/Math.PI;
 const e=new THREE.Euler().setFromQuaternion(rider.torso.quaternion,'YXZ'), wr=W(rider.arms[1].wr), tip=W(rider.arms[1].tip);
 ok('seated: hips on the seat pad, clear of the backrest', Math.abs(P.y-(-2.38))<0.02&&P.z>-0.12&&P.z<0.1, 'hips y '+P.y.toFixed(3)+' z '+P.z.toFixed(3));
 ok('seated: thighs level on the seat', Math.abs(thigh)<12, thigh.toFixed(1)+' deg');
 ok('seated: knees just past the seat front', knee.z>0.3&&knee.z<0.5, 'knee z '+knee.z.toFixed(2));
 ok('seated: shins hang down', shin<20, shin.toFixed(1)+' deg from vertical');
 ok('seated: skis hang under the chair frame (lowest part -2.975)', ski.y<-2.98&&ski.y>-3.25, 'ski base y '+ski.y.toFixed(3));
 ok('seated: torso upright, leaning back a touch at most', Math.abs(e.x)<0.26, 'pitch '+(e.x*180/Math.PI).toFixed(1)+' deg');
 ok('seated: hands rest over the thighs, in front of the hips', wr.z>P.z+0.15&&wr.y>knee.y-0.05&&wr.y<P.y+0.45, 'wrist y '+wr.y.toFixed(2)+' z '+wr.z.toFixed(2));
 ok('seated: poles point forward and down, tips in front of the chair', tip.z>0.5&&tip.y<wr.y-0.6, 'tip y '+tip.y.toFixed(2)+' z '+tip.z.toFixed(2));}
liftUnseat(); ok('getting off puts skis and bindings back', rider.skis[1].position.distanceTo(V(0.13,0.005,0.04))<1e-6&&rider.bind[1].position.distanceTo(V(0.13,0.05,-0.17))<1e-6, '');
// replay: ride a chair as yourself with the recorder on, then play it back. The seated frames must show you seated on a
// chair drawn where yours was at that moment (not standing in mid-air), and the frames before boarding standing.
{ liftCam=()=>{}; updateCamera=()=>{}; head.visible=true; REPLAY.seconds=60; REPLAY.alloc(); const rec=SYSC.replay; LR.base=null; liftUnseat();
  camera.position.set(sp.x,2000,sp.z); S.pos.set(sp.x+8,H(sp.x+8,sp.z-6),sp.z-6); skier.position.copy(S.pos); liftStart(sp);
  const truth=[]; let f=0;
  for(;f<60*40;f++){updateLifts(dt); liftAfter(dt); const h0=REPLAY.head; rec.update(dt,true); if(REPLAY.head!==h0)truth.push({on:LR.on&&!LR.wait, cp:LR.cpos.clone(), cq:LR.cq.clone(), k:LR.k||0, pos:skier.position.clone()});}
  const seatedF=truth.filter(t=>t.on&&t.k>0.999).length, standF=truth.filter(t=>!t.on).length;
  ok('replay records the chair ride', seatedF>200&&standF>5, seatedF+' seated frames, '+standF+' in line');
  let worst=0, worstPos=0, ghostOff=0, wrongMode=0, hipErr=0; const sm={pos:new THREE.Vector3(),q:new THREE.Quaternion()};
  for(let i=0;i<truth.length;i++){ const T=truth[truth.length-1-i]; rpSample(i/REPLAY.hz,sm); rpGhost(sm);
    if(T.on!==(sm.seat>0))wrongMode++; if(!T.on){ if(RPG.chair&&RPG.chair.visible)ghostOff++; continue;}
    worstPos=Math.max(worstPos,sm.pos.distanceTo(T.pos)); worst=Math.max(worst,RPG.chair.position.distanceTo(T.cp)+(1-Math.abs(RPG.chair.quaternion.dot(T.cq)))*10);
    if(T.k>0.999&&i%15===0){ skier.position.copy(sm.pos); skier.quaternion.copy(sm.q); liftSeatPose(rider,sm.seat,0,dt,sm.seatX);
      const hip=rider.pelvis.position.clone().applyQuaternion(skier.quaternion).add(skier.position).sub(RPG.chair.position).applyQuaternion(RPG.chair.quaternion.clone().invert());
      hipErr=Math.max(hipErr,Math.hypot(hip.x-LSEATX[LIFTF.seat],hip.y+2.38,hip.z+0.05));}}
  ok('replay: seated while you rode, standing before you got on', wrongMode===0, wrongMode+' frames wrong');
  ok('replay: your chair is drawn where it was, and only while you rode it', worst<0.02&&ghostOff===0, 'off by '+worst.toFixed(3)+' m at most');
  ok('replay: you sit on that chair (hips on its seat pad)', hipErr<0.03&&worstPos<0.02, 'hips '+(hipErr*100).toFixed(1)+' cm from the seat');
  rpSample((truth.length-1-truth.findIndex(t=>!t.on))/REPLAY.hz,sm); liftUnseat(); rpGhost(null);
  ok('replay: back on the snow the skis are under your feet again, and the chair is gone', rider.skis[1].position.distanceTo(V(0.13,0.005,0.04))<1e-6&&!RPG.chair.visible, '');
  liftClear();}
// v30 culling: chairs out of view and past the shadow radius are not drawn (instanced meshes are never culled by three); chairs near you
// always are (they can shadow the view), and seated riders past LIFTF.riderFar are left out
{ Q.shadowR=90; delete _chairs.setMatrixAt; const nc=riders.filter(r=>!r.gond).length, c=riders[0].sd.pts[Math.floor(riders[0].sd.pts.length/2)];
  camera.position.set(c.x+9000,c.y+50,c.z); camera.lookAt(c.x+20000,c.y+50,c.z); updateLifts(0);
  ok('culling: chairs 9 km behind you are not drawn', _chairs.count===0&&_rtopF.count===0, _chairs.count+' of '+nc+' drawn');
  camera.position.set(c.x+400,c.y+80,c.z); camera.lookAt(c.x,c.y,c.z); updateLifts(0); const seen=_chairs.count;
  camera.lookAt(c.x+2000,c.y+80,c.z); updateLifts(0); const away=_chairs.count;
  ok('culling: looking at the lift from 400 m draws its chairs, looking away draws fewer', seen>0&&away<seen, seen+' in view, '+away+' looking away');
  camera.position.set(c.x+30,c.y+5,c.z); camera.lookAt(c.x+2000,c.y+5,c.z); updateLifts(0); let near=0; for(const r of riders)if(!r.gond){const P=new THREE.Vector3(); if(r.arc==null){let k=1;while(k<r.sd.cum.length-1&&r.sd.cum[k]<r.s)k++; P.copy(r.sd.pts[k-1]);} else liftArcPose(r,P); if(P.distanceTo(camera.position)<Q.shadowR)near++;}
  ok('culling: chairs within the shadow radius are drawn even behind you', _chairs.count>=near, _chairs.count+' drawn, '+near+' within '+Q.shadowR+' m');}
// OSM buildings at a lift terminal (25_towns stationClear): the station house on the terminal is dropped, a hut that clips the
// housing slides just clear, one off the station is left as it is
{ const sq=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  const onTerm=stationClear(sq(-5,0,5,10)), clip=stationClear(sq(-9,0,-5,6)), far=sq(20,0,30,10), farOut=stationClear(far);
  ok('a building on a lift terminal is dropped (it is the station house the game draws)', onTerm===null, '');
  ok('a hut clipping a terminal slides clear by under 0.5 m and then clears it', !!clip&&stationClear(clip)===clip&&Math.max(...clip.map(q=>q[0]))<=-5.25&&clip[0][0]>-9.5, clip?'edge at x '+Math.max(...clip.map(q=>q[0])).toFixed(2):'dropped');
  ok('a building away from the station stays where OSM has it', farOut===far, '');}
{const six=riders.filter(r=>r.sd.L===back), sx=new Set(LSEAT[6]), quad=riders.filter(r=>r.sd.L!==back&&!r.gond);
  ok('six-pack: its chairs carry six seats on a 3.0 m rope gauge, the quad keeps four on 2.4 m', six.length&&six.every(r=>r.ns===6&&r.sd.gap===3)&&quad.every(r=>r.ns===4&&r.sd.gap===2.4), six.length+' six-seat chairs');
  let mx=0, bad=0; for(let i=0;i<4000;i++){const r={ns:6,seats:[]}; liftFillSeats(r,Math.random); mx=Math.max(mx,r.seats.length); for(const st of r.seats)if(!sx.has(st.x))bad++;}
  ok('six-pack: chairs fill with groups of up to six, every rider on one of its six seats', mx===6&&!bad, 'largest group '+mx+', '+bad+' off a seat');
  const keep=LIFTF.seat; LIFTF.seat=5; const a=liftMySeat({ns:6}), b=liftMySeat({ns:4}); LIFTF.seat=keep;
  ok('your seat: seat 5 is the right-hand seat on a six-pack and clamps to seat 3 on a quad', a===15&&b===3, a+' / '+b);}
console.log(out.join('\\n')); console.log(fails?fails+' FAILED':'all passed'); if(fails)process.exitCode=1;
`;
const hSrc=src('13_height.js'), pads=hSrc.slice(hSrc.indexOf('const PAD='));
const sysSrc=src('50_systems.js'), rpSrc=src('84_replay_photo.js');
const replay=sysSrc.slice(sysSrc.indexOf('const REPLAY_DEF'),sysSrc.indexOf('\n',sysSrc.indexOf("settings:[{g:'Replay'")))+'\n'+rpSrc.slice(rpSrc.indexOf('const RPF='),rpSrc.indexOf('const _rps='));
const tSrc=src('25_towns.js'), stn=tSrc.slice(tSrc.indexOf('const STN='),tSrc.indexOf('function bGround('));
const code=helpers+'\n'+stubs+'\n'+src('24_lifts.js')+'\n'+src('59_lift_ride.js')+'\n'+replay+'\n'+pads+'\n'+stn+'\n'+driver;
vm.runInNewContext(code,{THREE,console,Math,performance,process},{filename:'lift_ride_sandbox.js'});

// the Blender terminals must carry the rope at the game's TERMH (rope level through the loading spot), and the chair
// terminal's hood must reach the loading spot so riders load and unload under it
{ const lifts=src('24_lifts.js'), m=lifts.match(/const TERMH=\{chair:([\d.]+),gond:([\d.]+)\}/), loadS=+src('59_lift_ride.js').match(/loadS:([\d.]+)/)?.[1]||17;
  let bad=0; const lines=[];
  for(const [n,want] of [['lift_terminal_drive',+m[1]],['lift_terminal_gondola',+m[2]],['lift_terminal_drive_lod1',+m[1]],['lift_terminal_gondola_lod1',+m[2]]]){
    const d=JSON.parse(fs.readFileSync(path.join(root,'models',n+'.json'),'utf8')), w=d.nodes.find(o=>o.name==='bullwheel'), y=w&&w.translation?w.translation[1]:NaN;
    if(!(Math.abs(y-want)<0.01))bad++; lines.push(n+' '+(+y).toFixed(2)+'/'+want);}
  // world-space z extent of the mesh positions: compressed models (v83 meshopt + quantization) keep positions as normalized ints under a node scale/offset
  const acc=d=>{const a=d.accessors; let zmax=-1e9; const NS={5120:127,5121:255,5122:32767,5123:65535};
    for(const n of d.nodes||[]){ if(n.mesh==null)continue; const s=n.scale||[1,1,1], t=n.translation||[0,0,0];
      for(const pr of d.meshes[n.mesh].primitives){ const x=a[pr.attributes.POSITION]; if(!x||!x.max)continue; const k=x.normalized?1/(NS[x.componentType]||1):1;
        const ymax=x.max[1]*k*s[1]+t[1]; if(Math.abs(ymax)<40)zmax=Math.max(zmax,x.max[2]*k*s[2]+t[2],x.min[2]*k*s[2]+t[2]);}}
    return zmax;};
  const zd=acc(JSON.parse(fs.readFileSync(path.join(root,'models/lift_terminal_drive.json'),'utf8')));
  console.log((bad?'FAIL':'PASS')+' terminal models carry the rope at the game height  '+lines.join(', '));
  console.log((zd>=loadS+2?'PASS':'FAIL')+' chair terminal reaches past the loading spot  model to '+zd.toFixed(1)+' m, spot '+loadS+' m');
  if(bad||zd<loadS+2)process.exitCode=1; }
