// ---------- NPC SKIERS: people skiing the real runs, linking turns, then "riding up" to start another run ----------
const NPC_DEF={count:60,speed:1,turns:1,show:900,near:6,nearDist:160,rest:1,hops:1};
const NPCF=sysStore('baldy.npc',NPC_DEF);
const NPC={list:[],paths:[],geo:null};
function npcPaths(){ if(NPC.paths.length)return NPC.paths;
  for(const r of LINES.runs){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); if(!sg||sg.length<4)continue;
    // walk the run downhill: flip it if it was drawn bottom to top
    let pts=sg.map(q=>[q[0],q[1]]); if(H(pts[0][0],pts[0][1])<H(pts[pts.length-1][0],pts[pts.length-1][1]))pts.reverse();
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    if(cum[cum.length-1]<180)continue; const hard=r.k==='bowl'||r.k==='chute'||r.drop>380;
    NPC.paths.push({n:r.n,pts,cum,len:cum[cum.length-1],hard,glade:r.k==='glade'});}
  return NPC.paths;}
function npcAt(P,s,out){let i=1; while(i<P.cum.length-1&&P.cum[i]<s)i++; const a=P.pts[i-1],b=P.pts[i],t=(s-P.cum[i-1])/Math.max(0.01,P.cum[i]-P.cum[i-1]);
  out[0]=a[0]+(b[0]-a[0])*t; out[1]=a[1]+(b[1]-a[1])*t; const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; out[2]=(b[0]-a[0])/l; out[3]=(b[1]-a[1])/l; return out;}
// far stand-in skier: one merged, vertex-coloured mesh (1 draw call) in an athletic stance: bent knees, torso forward,
// hands out front, helmet + goggles, boots, real sidecut skis with turned-up tips, poles
function npcGeo(jc,pc,hc,kc){ if(!NPC.ski)NPC.ski=lowSki(1.7,0);
  const C=(r,l,rs=10)=>new THREE.CapsuleGeometry(r,l,3,rs), parts=[], lean=0.38;
  for(const s of [-1,1]){ const x=s*0.12;
    parts.push([new THREE.BoxGeometry(0.11,0.15,0.3).translate(x,0.1,0.06),0x2b2f35],      // boot
      [C(0.072,0.36).rotateX(0.45).translate(x,0.36,0.14),pc],[C(0.085,0.36).rotateX(-0.55).translate(x,0.76,0.15),pc], // shin, thigh
      [NPC.ski.clone().translate(x,0.0,0.06),kc],
      [C(0.055,0.24).rotateZ(s*0.25).rotateX(-0.5).translate(s*0.24,1.2,0.12),jc],[C(0.05,0.2).rotateX(-1.2).translate(s*0.28,1.0,0.3),jc], // upper arm, forearm
      [C(0.045,0.04).translate(s*0.29,0.93,0.43),0x1b1b1b],                                                // glove
      [new THREE.CylinderGeometry(0.009,0.009,1.15,6).rotateX(-0.35).translate(s*0.34,0.62,0.25),0x9aa0a6]); } // pole
  parts.push([C(0.19,0.34,12).scale(1.15,1,0.85).rotateX(lean).translate(0,1.16,0.12),jc],[C(0.15,0.1).scale(1.3,0.7,1).translate(0,1.0,0.12),pc], // jacket, hips
    [C(0.1,0.05).translate(0,1.42,0.22),jc],                                                                      // collar
    [new THREE.SphereGeometry(0.125,12,6,0,Math.PI*2,0,Math.PI*0.62).translate(0,1.58,0.27),hc],              // helmet
    [new THREE.SphereGeometry(0.1,10,7).translate(0,1.54,0.28),0xd9a888],
    [new THREE.CylinderGeometry(0.118,0.118,0.05,18,1,true,-0.9,1.8).translate(0,1.54,0.28),0x1a1d22]);         // goggles
  const g=mergeColored(parts.filter(p=>p[0])); g.computeBoundingSphere(); return g;}
function npcMesh(R){const g=new THREE.Group();
  if(!NPC.geo)NPC.geo={mat:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75}),cache:{}};
  const jackets=[0xc8392b,0x245d96,0xeea93a,0x2f7d4a,0x7a3a8a,0xe8e4d8,0x1b1b1b,0xff7a1a,0x4fa3c7], pants=[0x1b1b1b,0x2d3440,0x4a4038,0x6b6f76,0x223a5a];
  const jc=jackets[Math.floor(R()*jackets.length)], pc=pants[Math.floor(R()*pants.length)]; g.userData.col=[jc,pc];
  const hc=[0xf2f2f2,0x111111,0xc8392b,0x245d96][Math.floor(R()*4)], kc=[0x2a6f9e,0xd9b23a,0x111111,0xc8392b][Math.floor(R()*4)], key=[jc,pc,hc,kc].join();
  g.add(new THREE.Object3D()); // children[0]: legacy torso pivot (pose code tilts it); the lean is baked into the merged mesh
  const m=new THREE.Mesh(NPC.geo.cache[key]||(NPC.geo.cache[key]=npcGeo(jc,pc,hc,kc)),NPC.geo.mat); m.castShadow=true; g.add(m);
  scene.add(g); return g;}
function npcSpawn(n,R){const P=NPC.paths[Math.floor(R()*NPC.paths.length)]; n.P=P; n.s=R()*P.len*0.9; n.ph=R()*6.28; n.amp=(P.hard?4:7)*(0.6+R()*0.8); n.v=(P.hard?8:11)*(0.7+R()*0.6); n.wav=(P.hard?14:22)*(0.7+R()*0.6); n.y=0; n.ox=n.oz=0; n.lq=null; n.onChair=null; npcLifeReset(n,R);}
// v38 life on the hill: skiers stop at the side of the run now and then (others coming down often pull up beside them, so you pass little
// groups taking a breather), and on the easier runs they pop small hops over rollers. n.vk scales their speed (0 stopped), n.rk blends them
// from their turns to the stopping spot n.side metres off the run line, n.hy is a hop's height. Both are settings (People on the mountain).
function npcGap(R){return (320+R()*700)/Math.max(0.05,NPCF.rest??1);}
function npcLifeReset(n,R){n.vk=1; n.rk=0; n.rest=0; n.side=0; n.hy=0; n.hu=-1; n.join=null; n.restAt=n.s+npcGap(R); n.hopAt=n.s+40+R()*160;}
function npcStop(n,r){const P=n.P, R=n.R; n.rest=5+R()*10; if(!r){const sg=Math.sign(Math.sin(n.s/n.wav*Math.PI+n.ph))||1; r={s:n.s,side:sg*(n.amp*0.7+3+R()*2),t:n.rest,n:0}; (P.rests||(P.rests=[])).push(r);}
  n.side=r.side+(r.n?(R()-0.5)*3+Math.sign(r.side)*r.n*0.4:0); r.n++; r.t=Math.max(r.t,n.rest); n.join=r;}
function npcLife(n,pv){ if(n.vk==null)npcLifeReset(n,n.R); if(!(pv>0))return; const P=n.P, R=n.R;
  if(P.rests)for(let i=P.rests.length-1;i>=0;i--){const r=P.rests[i]; if(r.last!==NPC.fr){r.last=NPC.fr; r.t-=pv;} if(r.t<=0)P.rests.splice(i,1);}
  if(n.hu>=0){n.hu+=pv/0.6; if(n.hu>=1){n.hu=-1; n.hy=0; n.hopAt=n.s+80+R()*260;} else n.hy=1.8*n.hu*(1-n.hu);}
  if(n.rest>0){n.rest-=pv; n.vk=Math.max(0,n.vk-pv*1.3); n.rk=Math.min(1,n.rk+pv*0.9); if(n.rest<=0){n.rest=0; n.join=null; n.restAt=n.s+npcGap(R); n.hopAt=n.s+30+R()*120;} return;}
  if(n.rk>0){n.rk=Math.max(0,n.rk-pv*0.55); n.vk=Math.min(1,n.vk+pv*0.45); return;} // pushing off: back into their turns
  n.vk=Math.min(1,n.vk+pv*0.45); if(!(NPCF.rest>0)||n.s>P.len-60)return;
  if(n.join){if(n.s>=n.join.s-2)npcStop(n,n.join); return;} // pulling up beside someone stopped below
  if(P.rests)for(const r of P.rests){const d=r.s-n.s; if(d>6&&d<30&&r.n<4&&!(r.seen||(r.seen=new Set())).has(n)){r.seen.add(n); if(R()<0.3*NPCF.rest){n.join=r; return;}}}
  if(n.s>=n.restAt){npcStop(n,null); return;}
  if(NPCF.hops>0&&n.hu<0&&n.s>=n.hopAt){if(!P.hard&&n.vk>0.9&&R()<0.6*NPCF.hops)n.hu=0; else n.hopAt=n.s+50+R()*200;}}
const npcAng=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
// the skiers nearest you swap their stand-in figure for a full rider (same body, outfit cloth and pose system as yours, in their own colours)
function npcColor(R){const M=R.mix; if(!M)return; M.mat.jacket.color.setHex(R.npcCol[0]); if(M.mat.jacketD)M.mat.jacketD.color.setHex(R.npcCol[0]); /* v81: the draped jacket uses jacketD (others all wore your colour) */ M.mat.puff.color.setHex(R.npcCol[0]); M.mat.pants.color.setHex(R.npcCol[1]);}
function npcPool(){NPC.pool=[]; for(let i=0;i<NPCF.near;i++){const R=buildRider(); R.root.visible=false; R.root.traverse(o=>{if(o.isMesh)o.castShadow=true;}); scene.add(R.root); R.npcCol=[0,0]; if(MIX)attachMix(R); NPC.pool.push(R);}}
const _nq=new THREE.Quaternion(),_nq2=new THREE.Quaternion(),_nn=new THREE.Vector3(),_ny=new THREE.Vector3(0,1,0);
function npcNear(dt){ if(!NPC.pool)return; const cx=S.pos.x, cz=S.pos.z; const cand=NPC.list.filter(n=>n.m.visible).map(n=>[n,Math.hypot(n.m.position.x-cx,n.m.position.z-cz)]).filter(a=>a[1]<NPCF.nearDist).sort((a,b)=>a[1]-b[1]).slice(0,NPC.pool.length);
  const used=new Set(); for(const [n] of cand){ let R=n.full&&NPC.pool.includes(n.full)&&!used.has(n.full)?n.full:NPC.pool.find(r=>!used.has(r)&&!NPC.list.some(o=>o!==n&&o.full===r&&cand.some(c=>c[0]===o)));
    if(!R)continue; used.add(R); n.full=R; if(R.npcCol[0]!==n.col[0]||R.npcCol[1]!==n.col[1]){R.npcCol=n.col; npcColor(R);}
    n.m.visible=false; R.root.visible=true; R.root.position.copy(n.m.position); normalAt(n.m.position.x,n.m.position.z,_nn); _nq.setFromUnitVectors(_ny,_nn); _nq2.setFromAxisAngle(_ny,n.yaw); R.root.quaternion.copy(_nq).multiply(_nq2).multiply(_nq2.setFromAxisAngle(Zv,n.lean*0.9));
    const t=performance.now()/1000, B=n.B||(n.B={ang:1,ar:0,pole:-1,sw:0,tp:-1,tpS:1,tw:0,wob:0}); B.tw+=(-n.lean*0.6-B.tw)*Math.min(1,dt*5); B.sw=0; B.t=t;
    // Kyle 11-26: other skiers get the same edge roll as you: the root tilts n.lean*0.9 rad, i.e. vl lean units of a 0.75*MAXEDGE body tilt; skis
    // roll further on edge and lead the edge changes (edgeRoll, 40_body_pose; tests/carvegroove.mjs); vlean levels the feet for that tilt (was lean*1.5: inside ski too high)
    {const u=0.9/(MAXEDGE*0.75), vl=n.lean*u, li=(n.lean+((n.tl??n.lean)-n.lean)*0.3)*u, lv=(li-(B.pli??li))/Math.max(dt,1e-3); B.pli=li; B.vlean=vl; edgeRoll(B,true,li,THREE.MathUtils.clamp(lv,-8,8),vl,false,dt);} // input lean: a little ahead of the body, which eases after the turn (the body lags your lean the same way)
    // stand on the drawn snow like you do (was the stand-in's height, 4 cm under it, burying the skis): the low edge sits FEEL.bite cm in (snowSurfY: patch fade band too)
    {const ed=Math.abs(n.lean*0.9+(B.skiRoll||0)); R.root.position.y=snowSurfY(n.m.position.x,n.m.position.z)-0.01*FEEL.bite+SK.waist*0.5*Math.sin(ed)+(n.hy||0);}
    poseRider(R,(0.32+0.12*Math.abs(Math.sin(t*0.7+n.ph)))*(1-0.55*(n.rk||0))+(n.hu>=0?0.3*Math.sin(Math.PI*n.hu):0)+0.6*(1-npcRise(n)),0.1,n.lean*1.5,t,null,B); driveMix(R);}
  for(const R of NPC.pool)if(!used.has(R))R.root.visible=false; for(const n of NPC.list)if(n.full&&!used.has(n.full))n.full=null;}
function npcInit(){ npcPaths(); if(!NPC.paths.length)return; npcPool(); const R=rng(4242); for(let i=0;i<NPCF.count;i++){const n={m:npcMesh(R),lean:0,yaw:0,p:[0,0,0,0],R,offU:1}; n.col=n.m.userData.col; npcSpawn(n,R); NPC.list.push(n);}}
// height for a stand-in's root so its low ski's low edge is FEEL.bite cm in (measured straight down) and no part of that edge deeper: the
// figure is rigid and tips about its feet, so the low ski drops 0.12 m·sin(lean) and its edge another half its width (wider at tip and tail:
// npcGeo's lowSki sidecut). Each of the ski's stations along that edge goes through the figure's own rotation q (slope x yaw x lean) and is set on the
// drawn snow; the highest wins (bumps under a 1.7 m ski).
const NPC_US=[0,1,2,3,4,5,6,7,8].map(k=>k/9), _nsv=new THREE.Vector3(); // lowSki's own 9 stations along the ski (the last is on the start of the tip rise)
function npcStandY(x,z,q,lean){const sg=Math.sign(lean)||1, L=1.7; let y=-1e9;
  for(const u of NPC_US){const hw=(0.09+0.035*Math.pow(Math.abs(u-0.5)*2,2))*0.5; _nsv.set(-sg*(0.12+hw),u>0.85?Math.pow((u-0.85)/0.15,2)*0.08:0,-L/2+u*L+0.06).applyQuaternion(q);
    y=Math.max(y,snowSurfY(x+_nsv.x,z+_nsv.z)-_nsv.y);}
  return y-0.01*FEEL.bite;}
function npcUpdate(dt,playing){ if(!NPC.list.length)return; NPC.fr=(NPC.fr||0)+1; const cx=camera.position.x, cz=camera.position.z, pv=dt*(playing||!running?1:0);
  for(const n of NPC.list){ if(n.onChair){n.m.visible=false; continue;} if(n.lq){liftNpcQueue(n,dt,pv,cx,cz); continue;} // riding a chair, or skating to one / waiting in its line (59_lift_ride)
    const P=n.P; npcLife(n,pv); if(n.offU<1)n.offU=Math.min(1,n.offU+pv/0.9); /* just off a chair: standing up (59_lift_ride liftNpcOff) */ n.s+=n.v*NPCF.speed*pv*(n.vk??1); if(n.s>=P.len-2){ if(liftNpcEnd(n))continue; npcSpawn(n,n.R); n.s=0; npcLifeReset(n,n.R);} // bottom of the run: ski to the nearest lift and ride it, else start another run
    npcAt(P,n.s,n.p); const [px,pz,dx,dz]=n.p; const ph=n.s/n.wav*Math.PI+n.ph, rx=dz, rz=-dx, rk=n.rk>0?n.rk*n.rk*(3-2*n.rk):0; let off=Math.sin(ph)*n.amp*NPCF.turns; if(rk)off+=(n.side-off)*rk;
    let x=px+rx*off, z=pz+rz*off, gx=0, gz=0;
    if(n.ox||n.oz){const t=Math.min(1,n.s/n.oL), f=1-t*t*(3-2*t), df=6*t*(1-t)/n.oL; if(t>=1)n.ox=n.oz=0; else {x+=n.ox*f; z+=n.oz*f; gx=-n.ox*df; gz=-n.oz*df;}} // just off a chair: glide from the unloading spot into the run
    const d=Math.hypot(x-cx,z-cz), vis=d<NPCF.show; n.m.visible=vis; if(!vis)continue;
    const slope=Math.cos(ph)*n.amp*NPCF.turns*Math.PI/n.wav; // sideways drift per meter along the run
    let yaw=Math.atan2(dx+rx*slope+gx,dz+rz*slope+gz); n.tl=-Math.sin(ph)*0.5*NPCF.turns*(1-rk);
    if(rk){const sg=Math.sign(n.side)||1; yaw=npcAng(yaw,Math.atan2(dx*0.2+rx*sg,dz*0.2+rz*sg),rk);} /* stopped across the hill, skis pointing to the side they pulled out to */
    n.lean+=(n.tl-n.lean)*Math.min(1,dt*6);
    // stand-in on the snow as drawn (snowSurfY: was 4 cm under the detail patch and ~0.4 m above the far terrain), squared to the slope like the
    // full riders (was upright: on a 30° run the tails sat 0.4 m in the snow and the tips 0.4 m up) and tilted on edge about its feet
    n.yaw=yaw; normalAt(x,z,_nn); n.m.quaternion.setFromUnitVectors(_ny,_nn).multiply(_nq2.setFromAxisAngle(_ny,yaw)).multiply(_nq2.setFromAxisAngle(Zv,n.lean));
    n.m.position.set(x,npcStandY(x,z,n.m.quaternion,n.lean)+(n.hy||0),z); n.m.children[0].rotation.x=0.35+0.55*(1-npcRise(n));}
  npcNear(dt);}
function npcRise(n){const u=n.offU; return u>=1?1:u*u*(3-2*u);} // 0 crouched out of the chair seat, 1 skiing tall
system('npc',{step:8,name:'NPC skiers on the runs',status:'live: skiers ski the real runs',live:true,init(){npcInit();},update(dt,playing){npcUpdate(dt,playing);},
  settings:[['count','Skiers on the mountain (reload)',0,300,5],['speed','Their speed',0.3,2,0.05],['turns','How wide they turn',0,2,0.05],['show','Draw them within (m)',100,3000,50],['near','Full-detail skiers near you (reload)',0,16,1],['nearDist','Full detail within (m)',30,400,10],['rest','How often they stop for a breather (0 never)',0,3,0.1],['hops','How often they hop rollers (0 never)',0,3,0.1]]
    .map(([k,lab,mn,mx,st])=>({g:'People on the mountain',lab,mn,mx,st,get:()=>NPCF[k],set:v=>{NPCF[k]=v;NPCF.save();},def:NPC_DEF[k]}))});

