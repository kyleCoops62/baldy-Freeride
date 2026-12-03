// pipe (no browser): superpipe ride harness. node tests/pipe.mjs [scenario] from a dir with npm/package (three 0.160).
// Loads the real 13_height, 14_superpipe, 36_state_feel, 38_physics, 38b_speed_check, 39_air_landing and 63_superpipe_ride on a synthetic
// 17° slope with one pipe on it, then rides it with a simple bot and prints every wall hit: height out of the coping, air time,
// landing result + trick name, speed, and how the body is lined up at touchdown. Env FJ / PJ = JSON overrides for FEEL / PIPEF.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url';
const SRC=process.env.SRC||path.join(path.dirname(new URL(import.meta.url).pathname),'..','src'), OUT=path.join(os.tmpdir(),'pipe_mod.mjs'), THREEP=path.resolve('npm/package/build/three.module.js');
const rd=f=>fs.readFileSync(path.join(SRC,'js',f),'utf8');
const sstep=rd('14_park_kickers.js').match(/const sstep=[^\n]*/)[0], edLocal=rd('60_editor_types.js').match(/function edLocal[^\n]*/)[0], pipeT=rd('60_editor_types.js').match(/  pipe:\{n:'Superpipe',p:(\{[^\n]*\})\},\n/)[1];
const TMAP=!!process.env.TMAP, t15=rd('15_testmap.js'), tmSrc=[t15.match(/const TM=\{[\s\S]*?\]\};/)[0],...['tmLaneH','tmH'].map(f=>t15.slice(t15.indexOf('function '+f+'('),t15.indexOf('\n',t15.indexOf('return',t15.indexOf('function '+f+'(')))+1))].join('\n');
const mod=`import * as THREE from '${pathToFileURL(THREEP).href}';
const flashes=[]; globalThis.localStorage={getItem:()=>null,setItem(){}}; globalThis.location={search:''};
function sysStore(k,d){const o=Object.assign({},d); o.save=()=>{}; return o;} function system(){}
const BUS={emit(){},on(){}}, msgEl={style:{},set innerHTML(v){flashes.push(v.split('<small>').join(' | ').split('</small>').join(''));}}, WORLD={gravity:1,friction:1}, TER={moguls:1,sastrugi:1,ripples:1}, WLD={on:false}, DEM={lon0:0,lon1:1,lat0:0,lat1:1};
const N=${TMAP?601:401}, W=1200, Hd=1200, DX=W/(N-1), DZ=Hd/(N-1), BASE=1700, PITCH=+(process.env.SLOPE||17); const hgt=new Float32Array(N*N), cov=new Float32Array(N*N);
${TMAP?tmSrc:''}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*DX-W/2,z=j*DZ-Hd/2; hgt[j*N+i]=${TMAP?'tmH(x,z)':'-z*Math.tan(PITCH*Math.PI/180)+3*Math.sin(x/90)+2*Math.sin(z/70)'};}
const RES=()=>0, ctAt=()=>0, CT={glide:1,h:0}, rvCarve=(x,z,h)=>h, rdAt=()=>0, RD={h:0}, GROOM=()=>1, MOG=()=>0, vnoise=()=>0.5, stA=null, STYPE=()=>0, parkH=()=>0, FEAT=()=>0, editH=()=>0;
const inB=()=>true, edgeW=()=>1, regHb=()=>0, POW=()=>0, CRUST=()=>0, ROCKM=()=>0, kickRampAt=()=>null, rampFoot=(x,z,e)=>e, railTry=()=>false, railStep=()=>{}, parkCheck=()=>0, rvAt=()=>0, RV={d:0}, nearTree=()=>null, trackBreak=()=>{};
const SK={len:1.8,waist:0.1,R:17,grip:1,glide:1,pop:1,spin:1,forgive:1,stab:1}, SKIS={powder:{}};
${sstep}
const ED={grid:new Map(),objs:[]}; const EDK=(i,j)=>(i+4096)*8192+(j+4096); ${edLocal}
${rd('13_height.js')}
const terrainColor=(x,z,n,c)=>c.setRGB(1,1,1), snowMat=null;
${rd('14_superpipe.js')}
${rd('36_state_feel.js')}
${rd('37_sim_pace.js')}
${rd('38_physics.js')}
${rd('38b_speed_check.js')}
${rd('38c_hold_rotate.js')}
${rd('39_air_landing.js')}
${rd('39b_trick_style.js')}
${rd('53_air_tricks.js')}
${rd('63_superpipe_ride.js')}
function crashStart(){} /* 61 crash body is visual only */
${(t=>t.slice(t.indexOf('function bodyTiltNow('),t.indexOf('\n',t.indexOf('function bodyTiltNow('))))(rd('40_body_pose.js'))} /* v91 drawn body tilt (38 groundQuat) */
function addPipe(p){const o={id:1,t:'pipe',x:${TMAP?'TM.x0+10.5*TM.w':0},z:${TMAP?'TM.top+50':-300},rot:0,p:Object.assign(${pipeT.replace(/\[([-\d.]+),[^\]]*\]/g,'$1')},p||{})}; pipeDims(o); ED.objs=[o]; PIPE.list=[o]; ED.grid.clear();
  const r=o.R; for(let i=Math.floor((o.x-r)/32);i<=Math.floor((o.x+r)/32);i++)for(let j=Math.floor((o.z-r)/32);j<=Math.floor((o.z+r)/32);j++)ED.grid.set(EDK(i,j),[o]); return o;}
export {THREE,S,FEEL,PIPEF,input,step,H,pipeAt,pipeSurf,pipeProf,addPipe,flashes,normalAt,placeAt,g,pipeMesh};`;
fs.writeFileSync(OUT,mod);
const G=await import(pathToFileURL(OUT).href+'?'+Date.now());
const {S,FEEL,PIPEF,input,THREE}=G; if(process.env.FJ)Object.assign(FEEL,JSON.parse(process.env.FJ)); if(process.env.PJ)Object.assign(PIPEF,JSON.parse(process.env.PJ));
const o=G.addPipe(process.env.PP?JSON.parse(process.env.PP):null), P=o.P, D=180/Math.PI;
const sc=process.argv[2]||'all';
// ---- 1. shape: cross-section at the middle, floor pitch, coping, footprint continuity
if(sc==='all'||sc==='shape'){const u=P.L/2, T=x=>{G.PIPE?0:0; return 0;}; const row=[]; let maxJump=0, prev=null;
  for(let v=-P.W2-P.dOut-2;v<=P.W2+P.dOut+2;v+=0.05){const h=G.H(o.x+v,o.z+u); if(prev!=null)maxJump=Math.max(maxJump,Math.abs(h-prev)); prev=h;}
  for(const v of [0,P.W2,P.W2+2,P.W2+4,P.W2+P.dArc,P.W2+P.dTop,P.W2+P.dTop+1,P.W2+P.dDeck,P.W2+P.dDeck+3])row.push(v.toFixed(1)+':'+(G.H(o.x+v,o.z+u)-G.H(o.x,o.z+u)).toFixed(2));
  let maxU=0; prev=null; for(let uu=P.u0-5;uu<P.u1+5;uu+=0.1){const h=G.H(o.x,o.z+uu); if(prev!=null)maxU=Math.max(maxU,(h-prev)/0.1); prev=h;}
  const n=G.normalAt(o.x+P.W2+P.dArc*0.7,o.z+u,new THREE.Vector3(),3);
  console.log(`shape: pitch ${P.pitchDeg.toFixed(1)}°, wall ${o.p.wall} m, top-to-top ${(2*(P.W2+P.dTop)).toFixed(1)} m; across (v:h above floor) ${row.join(' ')}; biggest 5 cm step across ${maxJump.toFixed(2)} m; steepest rise along the centre ${maxU.toFixed(2)} (>0 = uphill bump); wall normal at 70% of the arc tilts ${(Math.acos(n.y)*D).toFixed(0)}° (profile says ${(Math.asin(0.7*P.dArc/P.r)*D).toFixed(0)}°)`);}
// ---- 2. ride: drop in from the top, the bot lines up ~55° across the pipe on the floor and does nothing on the walls
const RUNS=[]; let MESH=null;
function ride(name,ctl,secs=40){G.placeAt(o.x,o.z-P.E-6); S.psi=0; S.vel.set(0,0,3); Object.assign(input,{lean:0,fore:0,crouch:false,pole:false,revert:false,grab:false});
  const dt=1/360, hits=[]; if(process.env.DECK){G.placeAt(o.x+P.W2+P.dTop+2,o.z+30); S.vel.set(0,0,6);} let cur=null, crashes=0, wasCr=0, t=0, topSp=0, wrongY=0;
  const onFlash=G.flashes.length;
  for(;t<secs;t+=dt){ctl&&ctl(t); G.step(dt); if(S.crashed>0&&!wasCr){crashes++; hits.push({crash:G.flashes[G.flashes.length-1]+` (u ${(S.pos.z-o.z).toFixed(0)} m, ${S.vel.length().toFixed(1)} m/s, in pipe ${!!S.pipeZ})`});} wasCr=S.crashed>0;
    topSp=Math.max(topSp,S.vel.length()); if(S.ground&&!S.crashed&&Math.abs(S.pos.y-G.H(S.pos.x,S.pos.z))>0.05)wrongY++;
    if(S.pipeAir&&!cur){cur={t0:t,u:S.pos.z-o.z,side:Math.sign(S.pos.x-o.x),sp:S.vel.length(),cop:S.pipeAir.cop,top:-1e9};}
    if(cur){if(!S.ground)cur.top=Math.max(cur.top,S.pos.y); else {const fl=G.flashes[G.flashes.length-1]||''; cur.air=t-cur.t0; cur.res=fl; cur.spOut=S.vel.length(); hits.push(cur); cur=null;}}
    if(S.pos.z-o.z>P.L+P.Lo+30)break;}
  console.log(`\n${name}: ${hits.filter(h=>!h.crash).length} wall airs, ${crashes} crashes, ${t.toFixed(1)} s, reached u=${(S.pos.z-o.z).toFixed(0)} m, top speed ${topSp.toFixed(1)} m/s, ground off-surface frames ${wrongY}`);
  for(const h of hits){ if(h.crash){console.log('   CRASH '+h.crash);continue;} console.log(`   u ${h.u.toFixed(0).padStart(4)} ${h.side>0?'R':'L'} in ${h.sp.toFixed(1)} m/s  out ${(h.top-h.cop).toFixed(2)} m  air ${h.air.toFixed(2)} s  -> ${h.spOut.toFixed(1)} m/s  ${h.res}`);}
  RUNS.push({name,hits,crashes,wrongY,reached:S.pos.z-o.z}); return hits;}
const bot=(extra)=>t=>{ const Z=S.pipeZ; input.lean=0; input.crouch=false; extra&&extra(t);
  if(S.ground&&Z&&Z.d<0.2&&S.vel.length()>3){ // floor: carve toward the wall you're heading to at ~55°
    const ac=S.vel.x, al=S.vel.z, side=ac>=0?1:-1, want=side*PIPEF.lineAng*Math.PI/180, now=Math.atan2(Math.sin(S.psi),Math.cos(S.psi)); let e=want-now; e=Math.atan2(Math.sin(e),Math.cos(e)); input.lean=Math.max(-0.6,Math.min(0.6,-e*2));}};
if(sc==='all'||sc==='ride'){PIPEF.line=0; const kick=t=>{if(t<0.05)S.psi=0;};
  // nudge out of the ramp toward the right wall
  ride('steering bot, no line help (carves toward lineAng on the floor, hands off on the walls)',bot());}
if(sc==='all'||sc==='help'){PIPEF.line=0.35; S.kicked=0; ride('hands off, line help 0.35',t=>{input.lean=0; });}
if(sc==='all'||sc==='pump'){PIPEF.line=0.35; S.kicked3=0; ride('line help + pumping (crouch on the floor, extend up the transition)',t=>{const Z=S.pipeZ; input.crouch=!!(S.ground&&Z&&Z.d<1.5); });}
if(sc==='all'||sc==='spin'){PIPEF.line=0.35; S.k4=0; let n=0; ride('line help + a 360 on every other wall (hold Space + lean up the wall, release at the coping)',t=>{const Z=S.pipeZ;
  
  if(S.ground&&Z&&Z.d>Z.dTop*0.45&&Z.d<Z.dTop&&S.vel.y>0&&(Math.round(S.pos.z-o.z)/40|0)%2===0){input.crouch=true; input.lean=0.8;} else if(!S.ground){if(S.airT<0.04)input.crouch=false; if(Math.abs(S.spin||0)>=+(process.env.SPINREL||290)*Math.PI/180)input.lean=0;} /* v66 hold-to-rotate: let go near 290° and the stall carries it round (was: lean held all air = over-rotated) */ else if(S.ground){input.crouch=false; input.lean=0;}});}
if(sc==='trace'){PIPEF.line=+(process.env.LINE||0.35); G.placeAt(o.x,o.z-P.E-6); S.vel.set(0,0,3); let k=0; const dt=1/360;
  for(let t=0;t<(+process.env.T||12);t+=dt){ if(process.env.KICK&&S.pipeZ&&S.pos.z-o.z>0&&S.pos.z-o.z<3&&!S.kk){S.kk=1;S.psi=+process.env.KICK;}
    G.step(dt); if(++k%(+process.env.EV||90)===0){const Z=S.pipeZ; console.log(`t ${t.toFixed(2)} u ${(S.pos.z-o.z).toFixed(1)} v ${(S.pos.x-o.x).toFixed(2)} y-fl ${Z?(S.pos.y-(G.PIPE?0:0)).toFixed(1):'-'} d ${Z?Z.d.toFixed(2):'-'} ang ${Z?(Z.ang*57.3).toFixed(0):'-'} sp ${S.vel.length().toFixed(1)} vel ${S.vel.x.toFixed(1)},${S.vel.y.toFixed(1)},${S.vel.z.toFixed(1)} psi ${(S.psi*57.3).toFixed(0)} gr ${S.ground?1:0} cr ${S.crashed>0?1:0} air ${S.pipeAir?1:0} ${G.flashes.slice(-1)[0]||''}`);}}}
if(sc==='sum'){const hits=[]; G.placeAt(o.x,o.z-P.E-6); S.vel.set(0,0,3); const dt=1/360; let cur=null, cr=0, wc=0, t=0;
  for(;t<60;t+=dt){ input.lean=0; input.crouch=process.env.PUMP?!!(S.ground&&S.pipeZ&&S.pipeZ.d<1.5):false; input.grab=false;
    if(process.env.SPIN){const Z=S.pipeZ, k=hits.length, sp=+process.env.SPIN; // every other wall: hold Space + lean up the wall, let go just after the coping
      if(k%2===1&&S.ground&&Z&&Z.d>Z.dTop*0.5&&S.vel.y>0){input.crouch=true; input.lean=sp*(process.env.OOP?-Z.side:Z.side);} else if(!S.ground&&S.airT<0.03&&S.crouchHeld){input.crouch=true; input.lean=sp*(process.env.OOP?-1:1);} if(!S.ground&&S.airT>0.3&&process.env.GRAB)input.grab=S.airT<1.2;} G.step(dt); if(S.crashed>0&&!wc){cr++; hits.push('X');} wc=S.crashed>0;
    if(S.pipeAir&&!cur)cur={t0:t,u:S.pos.z-o.z,cop:S.pipeAir.cop,top:-1e9,al:Math.hypot(S.vel.x,S.vel.z)}; if(cur){if(!S.ground)cur.top=Math.max(cur.top,S.pos.y); else {hits.push(`${(cur.top-cur.cop).toFixed(1)}m/${(t-cur.t0).toFixed(1)}s@${cur.u.toFixed(0)}${process.env.SPIN?'['+(G.flashes.slice(-1)[0]||'').split(' | ')[0]+']':''}`); cur=null;}}
    if(S.pos.z-o.z>P.L+10||S.crashed>0)break;}
  console.log(`${process.env.PJ||''} ${hits.length} airs ${cr} crash, end u ${(S.pos.z-o.z).toFixed(0)} t ${t.toFixed(0)}s: ${hits.join(' ')}`);}
if(sc==='deck'){G.placeAt(o.x+P.W2+P.dTop+2,o.z+30); S.vel.set(0,0,6); const dt=1/360; let k=0;
  for(let t=0;t<8;t+=dt){input.lean=0; input.crouch=false; const v=S.pos.x-o.x; if(S.ground&&v>P.W2+P.dTop-0.5)input.lean=+(process.env.L||0.6); G.step(dt);
    if(++k%60===0)console.log(`t ${t.toFixed(2)} u ${(S.pos.z-o.z).toFixed(1)} v ${(S.pos.x-o.x).toFixed(2)} d ${S.pipeZ?S.pipeZ.d.toFixed(2):'-'} sp ${S.vel.length().toFixed(1)} vel ${S.vel.x.toFixed(1)},${S.vel.y.toFixed(1)},${S.vel.z.toFixed(1)} psi ${(S.psi*57.3).toFixed(0)} gr ${S.ground?1:0} cr ${S.crashed>0?1:0} air ${S.pipeAir?(S.pipeAir.drop?'drop':'out'):0} | ${G.flashes.slice(-1)[0]||''}`);}}
// ---- 3. mesh: the drawn pipe (true vert + coping lip) against the physics surface, mid-pipe, right wall
if(sc==='all'||sc==='mesh'){const m=G.pipeMesh(o), a=m.geometry.attributes.position; let nan=0; for(let i=0;i<a.array.length;i++)if(!isFinite(a.array[i]))nan++;
  const u=P.u0+Math.round((P.L/2-P.u0)/0.6)*0.6, pts=[]; for(let k=0;k<a.count;k++){const x=a.getX(k), z=a.getZ(k); if(Math.abs(z-(o.z+u))<0.02&&x-o.x>P.W2&&x-o.x-P.W2<P.dTopV+0.3)pts.push([x-o.x-P.W2,a.getY(k)]);}
  const fl=G.H(o.x,o.z+u), cop=fl+o.p.wall; let vMin=1e9,vMax=-1e9,lipIn=1e9,maxGap=0;
  for(const [d,y] of pts){if(y>fl+P.hArcV+0.02&&y<cop-0.12){vMin=Math.min(vMin,d);vMax=Math.max(vMax,d);} if(y>cop-0.3&&y<=cop+0.01)lipIn=Math.min(lipIn,d);
    if(d>0.1&&d<P.dTop){const hp=G.H(o.x+P.W2+d,o.z+u); if(y<cop-0.35)maxGap=Math.max(maxGap,Math.abs(y-0.02-hp)<0.5?0:0);}}
  // horizontal gap between the drawn wall and the physics wall at the same height
  let hg=0; for(const [d,y] of pts){if(d<=0||y>cop-0.3)continue; let lo=0,hi=P.dTop; for(let i=0;i<40;i++){const mm=(lo+hi)/2; if(G.H(o.x+P.W2+mm,o.z+u)<y-0.02)lo=mm; else hi=mm;} hg=Math.max(hg,Math.abs(lo-d));}
  MESH={nan,hg}; console.log(`mesh: ${a.count} verts, ${nan} NaN; vert face from ${(P.hArcV).toFixed(2)} m to the lip spans ${(vMax-vMin).toFixed(3)} m across (0 = true vert); lip reaches ${(P.dTopV-lipIn).toFixed(2)} m out over the wall (P.lip ${P.lip}); drawn wall to ridden wall at the same height: ${(hg*100).toFixed(1)} cm at most`);}
// pass checks (sc 'all'): every ride crash-free and on the surface, the 360 bot lands clean 360s, the mesh has no NaN and matches the ridden wall
if(sc==='all'){const ck=[]; const C=(n,ok)=>{ck.push(ok); console.log((ok?'PASS ':'FAIL ')+n);};
  for(const r of RUNS){C(`${r.name.split(' (')[0]}: 0 crashes (${r.crashes}), ${r.hits.filter(h=>!h.crash).length} wall airs >= 3`,r.crashes===0&&r.hits.filter(h=>!h.crash).length>=3); C(`  on the snow surface every grounded frame (${r.wrongY} off by >5 cm)`,r.wrongY===0);}
  const sp=RUNS.find(r=>/360/.test(r.name)); const n360=sp?sp.hits.filter(h=>/360/.test(h.res||'')&&!/Wipeout|sketchy/i.test(h.res||'')).length:0; C(`spin bot lands >= 2 clean 360s (${n360})`,n360>=2);
  if(MESH)C(`pipe mesh: 0 NaN (${MESH.nan}), drawn wall within 5 cm of the ridden wall (${(MESH.hg*100).toFixed(1)} cm)`,MESH.nan===0&&MESH.hg<0.05);
  console.log(ck.every(x=>x)?'ALL PASS':'SOME FAIL'); if(!ck.every(x=>x))process.exitCode=1;}
