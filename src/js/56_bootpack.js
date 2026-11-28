// ---------- BOOTPACK: B takes your skis off (they go on your back), walk or hike anywhere, B again to click back in ----------
const BOOT_DEF={walk:1.5,run:2.7,climb:0.55,posthole:1.4,turn:2.4,cadence:1,stride:1,lift:1,arms:1,bob:1};
const BOOTF=sysStore('baldy.boot',BOOT_DEF);
const BOOT={on:false,t:0,back:null,amp:0};
// your own skis (same model and topsheet) strapped A-frame to the pack, tips up
function bootBackSkis(){ if(!BOOT.back){const g=new THREE.Group(); for(const s of [-1,1]){const k=new THREE.Mesh(rider.skis[0].geometry,rider.skis[0].material); k.rotation.set(-Math.PI/2,0,0); const p=new THREE.Group(); p.rotation.z=-s*0.11; p.position.set(s*0.2,0,0); p.add(k); k.castShadow=true; g.add(p);}
    // pack straps: two bands holding the skis to the pack, plus the pack itself
    const strapM=MAT.strap||new THREE.MeshStandardMaterial({color:0x222222}); for(const y of [-0.25,0.12]){const st=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.035,0.04),strapM); st.position.set(0,y,0.01); g.add(st);}
    const pk=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.42,0.14),MAT.strap||strapM); pk.position.set(0,-0.15,0.09); pk.castShadow=true; g.add(pk); skier.add(g); BOOT.back=g;}
  const g=BOOT.back; g.traverse(k=>{if(k.isMesh&&k.material===rider.skis[0].material)k.geometry=rider.skis[0].geometry;}); g.position.set(0,1.3,-0.3); g.rotation.x=-0.08; return g;}
function bootGear(on){ for(const k of rider.skis)k.visible=!on; for(const b of rider.bind||[])b.visible=!on; if(on)bootBackSkis().visible=true; else {if(BOOT.back)BOOT.back.visible=false; rider.walk=null; for(const L of rider.legs){L.ankle.copy(L.ank0); L.foot.position.set(0,0,0); L.foot.rotation.set(0,0,0);}}}
// walk cycle: feet step heel-to-toe (no skating: stride matches your speed), swing foot lifts, arms swing opposite, hips bob
const _wq=new THREE.Quaternion(), _wv=new THREE.Vector3();
function bootWalkPose(sp,dt){ const w=rider.walk||(rider.walk={ph:0,amp:0});
  const om=(Math.abs(sp)*3.6+1.2)*BOOTF.cadence; const moving=Math.abs(sp)>0.05;
  BOOT.amp+=((moving?Math.min(0.4,Math.abs(sp)/om*BOOTF.stride):0)-BOOT.amp)*Math.min(1,dt*8);
  if(moving||BOOT.amp>0.01){BOOT.t+=om*dt*Math.sign(sp||1);} else BOOT.t+=(Math.round(BOOT.t/Math.PI)*Math.PI-BOOT.t)*Math.min(1,dt*6); // settle with feet together
  w.ph=BOOT.t; w.amp=BOOT.amp; const A=BOOT.amp;
  for(const L of rider.legs){const ph=BOOT.t+(L.sx<0?Math.PI:0);
    const z=A*Math.cos(ph), fz=z+L.pv.z, gx=S.pos.x+Math.sin(S.psi)*fz+Math.cos(S.psi)*L.sx, gz=S.pos.z+Math.cos(S.psi)*fz-Math.sin(S.psi)*L.sx, gy=Math.max(-0.3,Math.min(0.3,H(gx,gz)-S.pos.y)); // each boot finds the slope under it
    const y=gy+Math.max(0,-Math.sin(ph))*(0.05+0.3*A)*BOOTF.lift, pit=-Math.cos(ph)*0.9*A*(1-0.5*Math.max(0,Math.sin(ph)));
    _wq.setFromAxisAngle(Xv,pit); _wv.copy(L.pv).applyQuaternion(_wq); L.foot.quaternion.copy(_wq); L.foot.position.set(0,y,z).add(L.pv).sub(_wv);
    L.ankle.copy(L.ank0).sub(L.pv).applyQuaternion(_wq).add(L.pv); L.ankle.y+=y; L.ankle.z+=z;}
  const dbl=1-Math.abs(Math.sin(BOOT.t)); return 0.02+(0.04+0.2*A)*dbl*BOOTF.bob;} // hips lowest when both feet are down
function bootToggle(){ if(CAR.in||S.crashed)return;
  if(!BOOT.on){ if(!S.ground){flash('Land first','',800);return;} BOOT.on=true; S.vel.set(0,0,0); bootGear(true);
    flash('Skis off','W walk · Shift hike faster · A/D turn · B to click back in',2000); BUS.emit('boot',{on:true});}
  else { if(SKATE.on){flash('Off the ice first','Skate out through a gate',1200);return;} BOOT.on=false; bootGear(false); S.vel.set(0,0,0); flash('Clicked in','',900); BUS.emit('boot',{on:false});}}
function bootStep(dt){const k=keys, fw=((k.has('KeyW')||k.has('ArrowUp')?1:0)-(k.has('KeyS')||k.has('ArrowDown')?0.6:0))||(GP.on?(GP.ly<0?-GP.ly:-GP.ly*0.6):0), tr=((k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0))||(GP.on?GP.lx:0); // controller: left stick walks (09b)
  if(RINK.ok&&(SKATE.on?rinkSdf(S.pos.x,S.pos.z)<0.2:rinkIn(S.pos.x,S.pos.z))){skateEnter(true); skateStep(dt,fw,tr,k.has('ShiftLeft')||k.has('ShiftRight')||(GP.on&&GP.b&&GP.b[0])); return;} skateEnter(false); // on the ice you skate (25b)
  S.psi-=tr*BOOTF.turn*dt; const f=[Math.sin(S.psi),Math.cos(S.psi)];
  // steeper uphill and deeper snow both slow you down, like a real bootpack
  const grade=(H(S.pos.x+f[0]*1.5,S.pos.z+f[1]*1.5)-H(S.pos.x,S.pos.z))/1.5*Math.sign(fw||1), pd=POW(S.pos.x,S.pos.z);
  let sp=(k.has('ShiftLeft')||k.has('ShiftRight')?BOOTF.run:BOOTF.walk)*fw; sp*=1/(1+Math.max(0,grade)*(1/BOOTF.climb))/(1+pd*BOOTF.posthole*0.6);
  let nx=S.pos.x+f[0]*sp*dt, nz=S.pos.z+f[1]*sp*dt; if(nearTree(nx,nz)||(rvAt(nx,nz)>=1&&RV.d<-1)||(RINK.ok&&Math.abs(rinkSdf(nx,nz)+0.1)<0.35&&!rinkGate(nx,nz))){nx=S.pos.x;nz=S.pos.z;}
  S.pos.set(nx,H(nx,nz),nz); S.vel.set(f[0]*sp,0,f[1]*sp); S.ground=true; S.sink=Math.min(0.35,pd*0.5); S.lean=0; S.fore=grade>0.2?0.5:0;
  S.crouch=bootWalkPose(sp,dt); // knees bend with each step
  if(outOfWorld(S.pos.x,S.pos.z)){S.pos.x=WLD.on?Math.max(WLD.x0+31,Math.min(WLD.x1-31,S.pos.x)):Math.max(-W/2+31,Math.min(W/2-31,S.pos.x));S.pos.z=WLD.on?Math.max(WLD.z0+31,Math.min(WLD.z1-31,S.pos.z)):Math.max(-Hd/2+31,Math.min(Hd/2-31,S.pos.z));}}
system('boot',{step:12,name:'Bootpacking',status:'live: B to take skis off and hike',live:true,
  init(){BUS.on('drop',()=>{if(BOOT.on){BOOT.on=false;bootGear(false);}});},
  settings:[['walk','Walking speed (m/s)',0.5,4,0.1],['run','Hiking fast speed (m/s)',1,6,0.1],['climb','Uphill ease (higher = steeper is easier)',0.2,2,0.05],['posthole','Deep snow slows you',0,4,0.1],['turn','Turning speed',0.5,6,0.1],['cadence','Step rate',0.5,2,0.05],['stride','Stride length',0.3,2,0.05],['lift','Foot lift',0,2.5,0.05],['arms','Arm swing',0,2,0.05],['bob','Hip bob',0,2,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Bootpacking (B)',lab,mn,mx,st,get:()=>BOOTF[k],set:v=>{BOOTF[k]=v;BOOTF.save();},def:BOOT_DEF[k]}))});
addEventListener('keydown',e=>{if(e.code!=='KeyB'||e.repeat||!running||paused||ED.on)return; bootToggle();});

