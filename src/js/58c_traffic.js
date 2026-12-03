// ---------- TOWN TRAFFIC (valley life, v88): cars driving the real town roads (RD.segs from 25_towns), on the right, turning at junctions ----------
// Each car follows the road graph (segment ends that meet = a junction), slows for turns, keeps a gap to the car ahead, and stops for you
// (on foot, on skis or in your own car). Cars are the Blender wagon (models/car_wagon) in different paints; only spawned on roads near the camera.
const TRAF_DEF={count:18,parked:8,near:450,speed:11,gap:8,lane:0.5,minW:5,turnSlow:0.55,draw:420,yield:12,beams:1,signalLead:20,signalAngle:30,signalPeriod:0.8};
const TRAFF=sysStore('baldy.traffic',TRAF_DEF);
const TRAF={occ:new Map(),beam:null,parked:[],cars:[],nodes:null,ok:null,nS:-1,cand:[],R:rng(4471),hi:null,lo:null,mats:{},reT:0,loading:false};
const TRAF_COLS=[0xdedcd6,0x1c1e21,0x7d1a1a,0x264766,0x56634a,0x9aa0a6,0x6b5638,0xe0d3b2,0x22402e,0xb8b2a4];
const _trK=(x,z)=>Math.round(x*2)+','+Math.round(z*2);
// junction graph: every end of a drivable segment, keyed by its position (OSM roads share their junction nodes)
function trafGraph(){ const G=RD.segs; if(TRAF.nS===G.length&&TRAF.nodes)return TRAF.nodes; TRAF.nS=G.length;
  for(const c of TRAF.cars){c.o.visible=false; c.init=false;} TRAF.occ.clear(); TRAF.reT=0; const N=new Map(); TRAF.ok=G.map(g=>g.hw*2>=TRAFF.minW);
  G.forEach((g,i)=>{ if(!TRAF.ok[i])return; for(const [e,x,z] of [[0,g.ax,g.az],[1,g.bx,g.bz]]){const k=_trK(x,z); (N.get(k)||N.set(k,[]).get(k)).push(i*2+e);} });
  TRAF.nodes=N; return N;}
function trafDirOf(si,dir){const g=RD.segs[si], dx=g.bx-g.ax, dz=g.bz-g.az, L=Math.hypot(dx,dz)||1; return [dir*dx/L,dir*dz/L];}
// pick where a car goes at the end of its segment: mostly straight on, sometimes a turn, a U-turn only at a dead end
function trafNext(c){ const g=RD.segs[c.si], end=c.dir>0?[g.bx,g.bz]:[g.ax,g.az], L=TRAF.nodes.get(_trK(end[0],end[1]))||[], h=trafDirOf(c.si,c.dir), opts=[];
  for(const e of L){const si=e>>1; if(si===c.si)continue; const dir=(e&1)?-1:1, d=trafDirOf(si,dir), cs=h[0]*d[0]+h[1]*d[1]; if(cs<-0.6)continue; const angle=L.length>2?Math.atan2(h[1]*d[0]-h[0]*d[1],cs):0; opts.push({si,dir,cs,angle,w:Math.exp(2.2*cs)});}
  if(!opts.length)return {si:c.si,dir:-c.dir,cs:-1};
  let s=0; for(const o of opts)s+=o.w; let r=TRAF.R()*s; for(const o of opts){r-=o.w; if(r<=0)return o;} return opts[opts.length-1];}
async function trafLoad(){ if(TRAF.loading)return; TRAF.loading=true;
  try{const {GLTFLoader}=await gltfMod(); const L=new GLTFLoader(), kinds=['car_wagon','car_suv','car_pickup'], M={};
    await Promise.all(kinds.map(async k=>{try{const [a,b]=await Promise.all([L.loadAsync('models/'+k+'.json'),L.loadAsync('models/'+k+'_lod1.json')]);
      for(const g of [a,b])g.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.name==='Glass'){o.material.transparent=true; o.material.opacity=0.8;}}); M[k]={hi:a.scene,lo:b.scene};}catch(e){console.warn('traffic '+k,e);}}));
    TRAF.models=kinds.filter(k=>M[k]).map(k=>M[k]); if(TRAF.models.length)TRAF.hi=TRAF.models[0].hi;}catch(e){console.warn('traffic cars',e);}}
// Source models face +Z. Their front-left wheel is on +X. Locate lenses on each model once, before placing it in the world.
function trafIndicators(model){
  if(!model.indicators){
    const lamps=new THREE.Group(), lens=new THREE.BoxGeometry(0.12,0.06,0.04);
    const amber=new THREE.MeshBasicMaterial({color:0xffad19,toneMapped:false});
    model.hi.updateMatrixWorld(true);
    model.hi.traverse(part=>{
      const name=part.material&&part.material.name;
      if(name!=='Amber'&&name!=='Taillight')return;
      const bounds=new THREE.Box3().setFromObject(part,true), front=name==='Amber';
      const lamp=new THREE.Mesh(lens,amber);
      lamp.position.set(bounds.max.x-0.06,(bounds.min.y+bounds.max.y)/2,front?bounds.max.z:bounds.min.z);
      lamps.add(lamp);
    });
    model.indicators=lamps;
  }
  return model.indicators.clone();
}
// Road meshes split streets into segments at most five metres long. Keep the chosen route through
// those splits so the lamp can start at the requested distance and the driver takes the advertised turn.
function trafUpcomingAngle(c,distance){
  let next=c.nx, i=0;
  while(next&&distance<=TRAFF.signalLead){
    if(Math.abs(next.angle||0)*180/Math.PI>=TRAFF.signalAngle)return next.angle;
    if(next.cs<0||i>=64)break;
    const g=RD.segs[next.si];
    distance+=Math.hypot(g.bx-g.ax,g.bz-g.az);
    if(distance>TRAFF.signalLead)break;
    if(!c.route[i])c.route[i]=trafNext(next);
    next=c.route[i++];
  }
  return 0;
}
function trafSignal(c,dt,distance){
  const angle=trafUpcomingAngle(c,distance);
  if(TRAFF.signalLead>0&&angle){
    const side=Math.sign(angle);
    if(c.signalSide!==side)c.signalTime=0;
    c.signalSide=side;
  }else if(!c.signalExit){c.signalSide=0;}
  if(c.signalSide)c.signalTime+=dt;
}
function trafBuild(col,mi){ const o=new THREE.Group(), md=TRAF.models[mi%TRAF.models.length], mk=src=>{const m=src.clone(true); m.traverse(n=>{if(!n.isMesh)return; n.castShadow=true; n.receiveShadow=true;
      if(n.material&&n.material.name==='Paint'){const k='p'+col; n.material=TRAF.mats[k]||(TRAF.mats[k]=(()=>{const m=n.material.clone(); m.name='Paint'; m.map=null; m.color.setHex(col); return m;})()); /* the baked paint map is the wagon's green: drop it, keep the rest */}}); return m;};
  const hi=mk(md.hi), lo=mk(md.lo); o.add(hi,lo); const wh=[]; for(const m of [hi,lo])for(const n of ['wheel_FL','wheel_FR','wheel_RL','wheel_RR']){const w=m.getObjectByName(n); if(w)wh.push(w);}
  const B=trafBeam(), bm=new THREE.Mesh(B.geo,B.mat); bm.renderOrder=2; o.add(bm); const indicators=trafIndicators(md); indicators.visible=false; o.add(indicators); scene.add(o); return {o,hi,lo,wh,bm,indicators,wr:wh[0]&&wh[0].position.y>0.2?wh[0].position.y:0.33};} /* hub height = wheel radius */
function trafBeam(){ if(TRAF.beam)return TRAF.beam; const cv=document.createElement('canvas'); cv.width=64; cv.height=128; const x=cv.getContext('2d');
  const g=x.createRadialGradient(32,8,2,32,40,90); g.addColorStop(0,'rgba(255,240,205,0.9)'); g.addColorStop(0.45,'rgba(255,232,190,0.35)'); g.addColorStop(1,'rgba(255,230,190,0)'); x.fillStyle=g; x.fillRect(0,0,64,128);
  const geo=new THREE.PlaneGeometry(4.2,11); geo.rotateX(-Math.PI/2); geo.translate(0,0.06,7.2);
  TRAF.beam={geo,mat:new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0})}; return TRAF.beam;}
function trafSpawn(c){ const C=TRAF.cand; if(!C.length)return false; const cam=camera.position;
  for(let k=0;k<30;k++){const si=C[Math.floor(TRAF.R()*C.length)], g=RD.segs[si], mx=(g.ax+g.bx)/2, mz=(g.az+g.bz)/2, d=Math.hypot(mx-cam.x,mz-cam.z);
    if(d<90&&TRAF.cars.length>2)continue; /* pop in out of the way, not under your nose */
    if(TRAF.cars.some(o=>o!==c&&o.init&&o.si===si))continue;
    c.si=si; c.dir=TRAF.R()<0.5?1:-1; c.t=c.dir>0?0.1:0.9; c.v=TRAFF.speed*(0.6+0.3*TRAF.R()); c.vMul=0.85+0.3*TRAF.R(); c.nx=trafNext(c); c.route=[]; c.signalTime=0; c.signalExit=false; c.signalSide=0; c.init=true; return true;}
  return false;}
function trafCands(){ const cam=camera.position, G=RD.segs, r=TRAFF.near, out=[]; for(let i=0;i<G.length;i++){if(!TRAF.ok[i])continue; const g=G[i]; if(Math.abs(g.ax-cam.x)<r&&Math.abs(g.az-cam.z)<r&&Math.hypot(g.ax-cam.x,g.az-cam.z)<r)out.push(i);} TRAF.cand=out;}
const _trQ=new THREE.Quaternion(), _trE=new THREE.Euler();
// Follow the same cached route as the indicators to find the first intersection in yielding range.
function trafStopDistance(c,distance){
  let segment=c, index=0;
  while(distance<=TRAFF.yield){
    const road=RD.segs[segment.si], x=segment.dir>0?road.bx:road.ax, z=segment.dir>0?road.bz:road.az;
    const key=_trK(x,z);
    if((TRAF.nodes.get(key)||[]).length>2){
      const owner=TRAF.occ.get(key)?.c;
      if(owner&&owner!==c&&owner.init&&Math.hypot(owner.x-x,owner.z-z)<TRAFF.yield+2)return Math.max(0,distance-5);
      if(owner!==c)TRAF.occ.set(key,{c});
      break;
    }
    if(index>=64)break;
    if(index===0)segment=c.nx;
    else segment=c.route[index-1]||(c.route[index-1]=trafNext(segment));
    if(!segment||segment.cs===-1)break;
    const next=RD.segs[segment.si];
    distance+=Math.hypot(next.bx-next.ax,next.bz-next.az);
    index++;
  }
  return Infinity;
}
function trafStep(c,dt,others){ const G=RD.segs; let g=G[c.si]; if(!g)return false; let L=Math.hypot(g.bx-g.ax,g.bz-g.az)||1;
  // target speed: cruise, slow into a sharp turn, keep the gap to whoever is ahead, stop for you
  const left=(c.dir>0?1-c.t:c.t)*L, turn=c.nx?c.nx.cs:1; let vT=TRAFF.speed*c.vMul;
  if(left<18)vT=Math.min(vT,TRAFF.speed*(TRAFF.turnSlow+(1-TRAFF.turnSlow)*Math.max(0,turn))+left*0.35);
  const fx=Math.sin(c.yaw), fz=Math.cos(c.yaw);
  const block=(x,z,gap)=>{const dx=x-c.x, dz=z-c.z, ah=dx*fx+dz*fz, lat=Math.abs(dx*fz-dz*fx); if(ah>0&&ah<gap*3&&lat<2.4)vT=Math.min(vT,Math.max(0,(ah-gap)*0.9));};
  for(const o of others)if(o!==c&&o.init){const hd=Math.sin(o.yaw)*fx+Math.cos(o.yaw)*fz; if(hd>0.2)block(o.x,o.z,TRAFF.gap);}
  const stopDistance=trafStopDistance(c,left);
  vT=Math.min(vT,stopDistance*0.9);
  if(!(typeof CAR!=='undefined'&&CAR.in))block(S.pos.x,S.pos.z,5); if(typeof CAR!=='undefined'&&CAR.obj)block(CAR.x,CAR.z,TRAFF.gap);
  c.v+=(vT-c.v)*Math.min(1,dt*(vT<c.v?2.5:0.8));
  trafSignal(c,dt,left);
  if(dt>0)c.v=Math.min(c.v,stopDistance/dt);
  c.t+=c.dir*c.v*dt/L;
  if(c.t>1||c.t<0){const over=(c.t>1?c.t-1:-c.t)*L, n=c.nx||trafNext(c); if(c.signalSide&&Math.sign(n.angle)===c.signalSide)c.signalExit=true; c.si=n.si; c.dir=n.dir; g=G[c.si]; L=Math.hypot(g.bx-g.ax,g.bz-g.az)||1; c.t=c.dir>0?Math.min(1,over/L):Math.max(0,1-over/L); c.nx=c.route.shift()||trafNext(c);}
  const dx=g.bx-g.ax, dz=g.bz-g.az, ux=c.dir*dx/L, uz=c.dir*dz/L, off=TRAFF.lane*g.hw; /* drive on the right */
  const tx=g.ax+dx*c.t-uz*off, tz=g.az+dz*c.t+ux*off, ty=g.ha+(g.hb-g.ha)*c.t, yawT=Math.atan2(ux,uz), pitchT=-Math.atan2((g.hb-g.ha)*c.dir,L);
  if(c.init===true){c.x=tx; c.z=tz; c.y=ty; c.yaw=yawT; c.pitch=pitchT; c.init=1;}
  const k=Math.min(1,dt*7); c.x+=(tx-c.x)*k; c.z+=(tz-c.z)*k; c.y+=(ty-c.y)*k; c.pitch+=(pitchT-c.pitch)*k;
  const dy=Math.atan2(Math.sin(yawT-c.yaw),Math.cos(yawT-c.yaw)); c.yaw+=dy*Math.min(1,dt*Math.max(2,c.v*0.45));
  if(c.signalExit&&Math.abs(dy)<0.05)c.signalExit=false;
  c.spin=(c.spin||0)+c.v*dt/c.wr; return true;}
// The driveway ends one meter inside the street. Leave room for a five-meter vehicle and both clearances.
function trafParkingSpot(drive){
  const [[ax,az],[bx,bz]]=drive.pts, dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
  if(length<9||drive.w<3)return null;
  const x=ax+4*dx/length,z=az+4*dz/length;
  const surface=(px,pz)=>(rdAt(px,pz)>=1?RD.h:Hb(px,pz)+RES(px,pz))+0.045;
  const front=surface(x+2*dx/length,z+2*dz/length),rear=surface(x-2*dx/length,z-2*dz/length);
  return {x,z,y:(front+rear)/2,yaw:Math.atan2(dx,dz),pitch:-Math.atan2(front-rear,4),id:drive.b.id};
}
function trafParkedUpdate(){
  const spots=[],cam=camera.position,limit=Math.round(TRAFF.parked);
  if(limit)for(const tile of TT.tiles.values()){
    if(!tile.near?.[0]?.visible||!tile.near.parking)continue;
    for(const spot of tile.near.parking){
      const distance=Math.hypot(cam.x-spot.x,cam.y-spot.y,cam.z-spot.z);
      if(distance<TRAFF.draw)spots.push({spot,distance,tile});
    }
  }
  spots.sort((a,b)=>a.distance-b.distance||a.spot.id-b.spot.id);
  // Reuse meshes by model so the same driveway keeps its vehicle when another house streams in.
  const used=new Set();
  for(const {spot,tile} of spots.slice(0,limit)){
    const model=TRAF.models[spot.id%TRAF.models.length];
    let car=TRAF.parked.find(c=>c.model===model&&!used.has(c));
    if(!car){
      if(!model.parked){
        model.parked=model.lo.clone(true);
        const lamps=new Map();
        model.parked.traverse(part=>{
          if(!part.isMesh)return;
          part.castShadow=true; part.receiveShadow=true;
          const source=part.material;
          if(!/Headlight|Taillight/.test(source.name))return;
          if(!lamps.has(source)){
            const unlit=source.clone();
            unlit.emissiveIntensity=0;
            lamps.set(source,unlit);
          }
          part.material=lamps.get(source);
        });
      }
      const o=model.parked.clone(true);
      scene.add(o); car={model,o}; TRAF.parked.push(car);
    }
    car.tile=tile; car.spot=spot; used.add(car);
    car.o.position.set(spot.x,spot.y,spot.z); car.o.rotation.set(spot.pitch,spot.yaw,0,'YXZ');
  }
  for(const car of TRAF.parked)if(!used.has(car)){car.tile=null; car.o.visible=false;}
}
function trafUpdate(dt,playing){ if(TESTMAP||!RD.segs.length||!(TRAFF.count>0||TRAFF.parked>0)){for(const c of TRAF.cars)c.o.visible=false; for(const c of TRAF.parked)c.o.visible=false; TRAF.reT=0; return;}
  if(!TRAF.hi){trafLoad(); return;} trafGraph();
  TRAF.reT-=dt; if(TRAF.reT<=0){TRAF.reT=2; trafCands(); trafParkedUpdate();}
  const want=TRAF.cand.length>20?Math.round(TRAFF.count):0, cam=camera.position;
  for(const c of TRAF.parked)c.o.visible=!!c.tile?.near?.[0]?.visible&&Math.hypot(c.spot.x-cam.x,c.spot.y-cam.y,c.spot.z-cam.z)<TRAFF.draw;
  while(TRAF.cars.length<want){const n=TRAF.cars.length, c=trafBuild(TRAF_COLS[(n*7)%TRAF_COLS.length],[1,2,0,1,2,1,0,2][n%8]); /* SUVs, pickups and wagons */ c.init=false; TRAF.cars.push(c);}
  const h=playing||!running?Math.min(dt,1/20):0;
  for(let i=TRAF.cars.length-1;i>=0;i--){const c=TRAF.cars[i];
    if(i>=want){c.o.visible=false; c.init=false; continue;}
    if(!c.init||Math.hypot(c.x-cam.x,c.z-cam.z)>TRAFF.near*1.15){c.o.visible=false; c.init=false; if(!trafSpawn(c))continue;}
    if(h>0&&!trafStep(c,h,TRAF.cars)){c.init=false; continue;} if(c.init===true)trafStep(c,0.0001,TRAF.cars);
    const d=Math.hypot(c.x-cam.x,c.y-cam.y,c.z-cam.z); c.o.visible=d<TRAFF.draw; if(!c.o.visible)continue;
    c.hi.visible=d<70; c.lo.visible=!c.hi.visible; c.o.position.set(c.x,c.y,c.z); _trE.set(c.pitch,c.yaw,0,'YXZ'); c.o.quaternion.setFromEuler(_trE);
    c.indicators.visible=TRAFF.signalLead>0&&!!c.signalSide&&c.signalTime%TRAFF.signalPeriod<TRAFF.signalPeriod/2;
    if(c.signalSide)c.indicators.scale.x=c.signalSide;
    for(const w of c.wh)w.rotation.x=c.spin%6.2832;}
  for(let i=want;i<TRAF.cars.length;i++)TRAF.cars[i].o.visible=false;
  const night=Math.max(0,Math.min(1,(0.45-(typeof wildDay==='function'?wildDay():1))/0.35))*TRAFF.beams; /* dusk to dark */
  if(TRAF.beam){TRAF.beam.mat.opacity=0.55*night; for(const c of TRAF.cars)c.bm.visible=night>0.01;}
  if(Math.abs(night-(TRAF.nl??-1))>0.02){TRAF.nl=night; for(const m of TRAF.models||[])for(const r of [m.hi,m.lo])r.traverse(o=>{const M=o.material; if(!o.isMesh||!M||!M.emissive)return;
    if(M.userData.e0===undefined)M.userData.e0=M.emissiveIntensity; if(/Headlight|Taillight/.test(M.name))M.emissiveIntensity=M.userData.e0*(1+night*5);});}}
system('traffic',{step:11,name:'Town traffic',status:'live: cars driving the town roads',live:true,update:(dt,playing)=>trafUpdate(dt,playing),
  settings:[['count','Cars near you (0 off)',0,30,1],['parked','Parked driveway cars (0 off)',0,20,1],['near','Spawn within this far (m)',200,1500,25],['speed','Town speed (m/s)',4,25,0.5],['gap','Gap to the car ahead (m)',3,20,0.5],
    ['lane','Lane offset (share of half the road)',0,0.9,0.02],['minW','Narrowest road they drive (m, rebuild)',3,12,0.5],['turnSlow','Speed share kept through sharp turns',0.2,1,0.05],['draw','Drawn within (m)',100,1200,20],['yield','Wait this far back from a busy junction (m)',4,30,1],['signalLead','Signal before turns (m, 0 off)',0,50,1],['signalAngle','Minimum signaled turn (degrees)',10,80,1],['signalPeriod','Indicator blink period (s)',0.4,1.5,0.05],['beams','Headlights at night (0 off)',0,1.5,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Town traffic',lab,mn,mx,st,get:()=>TRAFF[k],set:v=>{TRAFF[k]=v; TRAFF.save(); if(k==='parked')TRAF.reT=0; if(k==='minW')TRAF.nS=-1;},def:TRAF_DEF[k]}))});
window.__traf=TRAF; TRAF.F=TRAFF;
