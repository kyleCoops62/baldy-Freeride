// ---------- BOOTPACK: B takes your skis off (they go on your back), walk or hike anywhere, B again to click back in ----------
const BOOT_DEF={walk:1.5,run:2.7,climb:0.55,posthole:1.4,turn:2.4};
const BOOTF=sysStore('baldy.boot',BOOT_DEF);
const BOOT={on:false,t:0,back:null};
function bootBackSkis(){ if(BOOT.back)return BOOT.back; const g=new THREE.Group(); const mat=rider.skis[0]?rider.skis[0].material:new THREE.MeshStandardMaterial({color:0x2a6f9e});
  for(const s of [-1,1]){const k=new THREE.Mesh(new THREE.BoxGeometry(0.09,1.7,0.02),mat); k.position.set(s*0.05,0,0); k.rotation.z=s*0.06; k.castShadow=true; g.add(k);}
  g.position.set(0,1.25,-0.24); skier.add(g); BOOT.back=g; return g;}
function bootToggle(){ if(CAR.in||S.crashed)return;
  if(!BOOT.on){ if(!S.ground){flash('Land first','',800);return;} BOOT.on=true; S.vel.set(0,0,0); for(const k of rider.skis)k.visible=false; bootBackSkis().visible=true;
    flash('Skis off','W walk · Shift hike faster · A/D turn · B to click back in',2000); BUS.emit('boot',{on:true});}
  else { BOOT.on=false; for(const k of rider.skis)k.visible=true; if(BOOT.back)BOOT.back.visible=false; S.vel.set(0,0,0); flash('Clicked in','',900); BUS.emit('boot',{on:false});}}
function bootStep(dt){const k=keys, fw=(k.has('KeyW')||k.has('ArrowUp')?1:0)-(k.has('KeyS')||k.has('ArrowDown')?0.6:0), tr=(k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0);
  S.psi-=tr*BOOTF.turn*dt; const f=[Math.sin(S.psi),Math.cos(S.psi)];
  // steeper uphill and deeper snow both slow you down, like a real bootpack
  const grade=(H(S.pos.x+f[0]*1.5,S.pos.z+f[1]*1.5)-H(S.pos.x,S.pos.z))/1.5*Math.sign(fw||1), pd=POW(S.pos.x,S.pos.z);
  let sp=(k.has('ShiftLeft')||k.has('ShiftRight')?BOOTF.run:BOOTF.walk)*fw; sp*=1/(1+Math.max(0,grade)*(1/BOOTF.climb))/(1+pd*BOOTF.posthole*0.6);
  let nx=S.pos.x+f[0]*sp*dt, nz=S.pos.z+f[1]*sp*dt; if(nearTree(nx,nz)){nx=S.pos.x;nz=S.pos.z;}
  S.pos.set(nx,H(nx,nz),nz); S.vel.set(f[0]*sp,0,f[1]*sp); S.ground=true; S.sink=Math.min(0.35,pd*0.5); S.lean=0; S.fore=grade>0.2?0.5:0;
  BOOT.t+=Math.abs(sp)*dt*2.6; S.crouch=0.12+0.1*Math.abs(Math.sin(BOOT.t)); // knees bend with each step
  if(Math.abs(S.pos.x)>W/2-30||Math.abs(S.pos.z)>Hd/2-30){S.pos.x=Math.max(-W/2+31,Math.min(W/2-31,S.pos.x));S.pos.z=Math.max(-Hd/2+31,Math.min(Hd/2-31,S.pos.z));}}
system('boot',{step:12,name:'Bootpacking',status:'live: B to take skis off and hike',live:true,
  init(){BUS.on('drop',()=>{if(BOOT.on){BOOT.on=false;for(const k of rider.skis)k.visible=true;if(BOOT.back)BOOT.back.visible=false;}});},
  settings:[['walk','Walking speed (m/s)',0.5,4,0.1],['run','Hiking fast speed (m/s)',1,6,0.1],['climb','Uphill ease (higher = steeper is easier)',0.2,2,0.05],['posthole','Deep snow slows you',0,4,0.1],['turn','Turning speed',0.5,6,0.1]]
    .map(([k,lab,mn,mx,st])=>({g:'Bootpacking (B)',lab,mn,mx,st,get:()=>BOOTF[k],set:v=>{BOOTF[k]=v;BOOTF.save();},def:BOOT_DEF[k]}))});
addEventListener('keydown',e=>{if(e.code!=='KeyB'||e.repeat||!running||paused||ED.on)return; bootToggle();});
