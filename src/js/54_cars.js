// ---------- CARS: your beat-up ski-bum wagon (G to get in or out). More cars, roads and town traffic plug into CARS later. ----------
const CAR_DEF={top:30,accel:7,brake:14,steer:0.62,grip:5,camDist:9,camUp:3.2,susp:9};
const CARF=sysStore('baldy.car',CAR_DEF);
const CAR={in:false,obj:null,x:0,y:0,z:0,yaw:0,v:0,side:0,steer:0,pitch:0,roll:0,vy:0,cam:new THREE.Vector3(),camInit:false,wheels:[],exiting:false};
function buildCar(){const g=new THREE.Group();
  const paint=new THREE.MeshPhysicalMaterial({color:0x7a2a26,roughness:0.38,metalness:0.5,clearcoat:0.8,clearcoatRoughness:0.25}),
    trim=new THREE.MeshStandardMaterial({color:0x18181a,roughness:0.7}), glass=new THREE.MeshPhysicalMaterial({color:0x1a2632,roughness:0.05,metalness:0.2,transmission:0,opacity:0.92,transparent:true,clearcoat:1}),
    chrome=new THREE.MeshStandardMaterial({color:0xd8dcdf,roughness:0.18,metalness:1}), rubber=new THREE.MeshStandardMaterial({color:0x111112,roughness:0.92}),
    rim=new THREE.MeshStandardMaterial({color:0x9ea3a8,roughness:0.3,metalness:0.9}), rust=new THREE.MeshStandardMaterial({color:0x6e4a30,roughness:1}),
    head=new THREE.MeshStandardMaterial({color:0xfff6dc,emissive:0xffe8b0,emissiveIntensity:0.6,roughness:0.1}), tail=new THREE.MeshStandardMaterial({color:0x9a1111,emissive:0x550000,roughness:0.2}),
    snowM=new THREE.MeshStandardMaterial({color:0xf4f7fb,roughness:0.85});
  const add=(geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.castShadow=o.receiveShadow=true; g.add(o); return o;};
  // body: a rounded side profile of an old hatchback wagon, extruded across the width with bevelled edges
  const L=4.4, Wd=1.76, prof=new THREE.Shape();
  prof.moveTo(-L/2,0.36); prof.lineTo(L/2-0.15,0.36); prof.quadraticCurveTo(L/2+0.05,0.38,L/2+0.02,0.62); prof.lineTo(L/2-0.05,0.86); prof.quadraticCurveTo(L/2-0.2,0.98,L/2-0.6,1.0);
  prof.lineTo(0.62,1.03); prof.lineTo(0.1,1.52); prof.quadraticCurveTo(0,1.58,-0.2,1.59); prof.lineTo(-L/2+0.35,1.57); prof.quadraticCurveTo(-L/2+0.08,1.55,-L/2+0.04,1.35);
  prof.lineTo(-L/2,0.9); prof.lineTo(-L/2,0.36);
  const bg=new THREE.ExtrudeGeometry(prof,{depth:Wd-0.12,bevelEnabled:true,bevelThickness:0.06,bevelSize:0.05,bevelSegments:4,curveSegments:10}); bg.translate(0,0,-(Wd-0.12)/2); bg.rotateY(Math.PI/2);
  add(bg,paint);
  // windows: inset dark glass on each side, windshield and rear hatch
  const side=new THREE.Shape(); side.moveTo(0.55,1.06); side.lineTo(0.08,1.5); side.lineTo(-L/2+0.4,1.5); side.lineTo(-L/2+0.25,1.08); side.lineTo(0.55,1.06);
  for(const sx of [-1,1]){const wg=new THREE.ShapeGeometry(side); wg.rotateY(-Math.PI/2*sx); const w=add(wg,glass,sx*(Wd/2+0.005),0,0); w.castShadow=false;
    for(const zp of [-0.32,-1.15]){add(new THREE.BoxGeometry(0.02,0.46,0.06),paint,sx*(Wd/2+0.01),1.28,zp);} // pillars
    add(new THREE.BoxGeometry(0.06,0.06,0.16),trim,sx*(Wd/2+0.1),1.07,0.48); add(new THREE.BoxGeometry(0.03,0.12,0.18),chrome,sx*(Wd/2+0.14),1.1,0.48); // mirrors
    add(new THREE.BoxGeometry(0.03,0.04,0.22),chrome,sx*(Wd/2+0.02),0.8,0.05);} // door handles
  const ws=add(new THREE.PlaneGeometry(Wd-0.18,0.62),glass,0,1.28,0.36); ws.rotation.x=-0.9; ws.castShadow=false;
  const rw=add(new THREE.PlaneGeometry(Wd-0.24,0.4),glass,0,1.3,-L/2-0.035); rw.rotation.y=Math.PI; rw.rotation.x=0.12; rw.castShadow=false;
  // bumpers, grille, lights, plate
  add(new THREE.BoxGeometry(Wd+0.06,0.2,0.18),trim,0,0.48,L/2+0.02); add(new THREE.BoxGeometry(Wd+0.06,0.2,0.18),trim,0,0.48,-L/2-0.02);
  add(new THREE.BoxGeometry(0.9,0.2,0.03),trim,0,0.74,L/2+0.04);
  for(const sx of [-1,1]){add(new THREE.BoxGeometry(0.34,0.15,0.04),head,sx*0.6,0.76,L/2+0.03); add(new THREE.BoxGeometry(0.22,0.24,0.04),tail,sx*0.66,0.98,-L/2-0.03);}
  add(new THREE.BoxGeometry(0.5,0.12,0.02),new THREE.MeshStandardMaterial({color:0xe8e2c8,roughness:0.6}),0,0.62,-L/2-0.06);
  add(new THREE.BoxGeometry(0.42,0.26,0.02),rust,Wd/2+0.01,0.58,-1.55).rotation.y=Math.PI/2; // rust over the rear arch: it's a ski-bum car
  // wheel arches + tyres with rims and hub caps
  CAR.wheels=[]; const tg=new THREE.CylinderGeometry(0.34,0.34,0.24,28); tg.rotateZ(Math.PI/2); const rg=new THREE.CylinderGeometry(0.21,0.21,0.25,20); rg.rotateZ(Math.PI/2);
  const sg=new THREE.TorusGeometry(0.3,0.035,6,24); sg.rotateY(Math.PI/2);
  for(const [x,z] of [[0.8,1.38],[-0.8,1.38],[0.8,-1.42],[-0.8,-1.42]]){const piv=new THREE.Group(); piv.position.set(x,0.34,z); g.add(piv);
    const w=new THREE.Group(); piv.add(w); const t=new THREE.Mesh(tg,rubber); t.castShadow=true; w.add(t); w.add(new THREE.Mesh(rg,rim));
    for(let k=0;k<5;k++){const sp=new THREE.Mesh(new THREE.BoxGeometry(0.26,0.04,0.05),rim); sp.rotation.x=k/5*Math.PI*2; sp.position.x=Math.sign(x)*0.02; w.add(sp);}
    const sn=new THREE.Mesh(sg,snowM); sn.position.x=Math.sign(x)*0.02; w.add(sn); // packed snow in the tread
    const arch=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.06,6,16,Math.PI),trim); arch.rotation.y=Math.PI/2; arch.position.set(x+Math.sign(x)*0.06,0.36,z); g.add(arch);
    CAR.wheels.push(w);}
  // roof rack with your skis, and a little snow on the roof
  for(const sx of [-0.62,0.62])add(new THREE.BoxGeometry(0.05,0.05,2.3),chrome,sx,1.66,-0.75);
  for(const zp of [-0.2,-1.3])add(new THREE.BoxGeometry(1.35,0.04,0.06),trim,0,1.69,zp);
  [0xd9b23a,0x2a6f9e].forEach((c,i)=>{const sk=add(new THREE.BoxGeometry(0.09,0.025,1.8),new THREE.MeshStandardMaterial({color:c,roughness:0.35}),-0.2+i*0.14,1.73,-0.75); const tip=add(new THREE.BoxGeometry(0.09,0.025,0.16),sk.material,-0.2+i*0.14,1.76,0.2); tip.rotation.x=-0.35;});
  const roofSnow=add(new THREE.BoxGeometry(1.2,0.05,1.0),snowM,0.18,1.62,-1.5); roofSnow.rotation.z=0.03;
  return g;}
function carSpawn(){const rr=LIFTS.find(l=>l.n==='River Run')||LIFTS[0], dl=null; const a=rr?lonlat(rr.p[0][1],rr.p[0][0]):dl?dl[dl.length-1]:[TM.x0+TM.w*0.5,TM.top+TM.len+120], b=rr?lonlat(rr.p[1][1],rr.p[1][0]):dl?dl[Math.max(0,dl.length-8)]:[a[0],a[1]-60]; // Dollar: the car waits at the bottom of the face // test map: the car waits on the runout
  const dx=a[0]-b[0], dz=a[1]-b[1], l=Math.hypot(dx,dz)||1; // park ~45 m past the bottom terminal, nose toward the lift
  CAR.x=a[0]+dx/l*45+dz/l*12; CAR.z=a[1]+dz/l*45-dx/l*12; CAR.yaw=Math.atan2(-dx,-dz); CAR.y=H(CAR.x,CAR.z); CAR.v=0;
  starts.car=[CAR.x+Math.cos(CAR.yaw)*3,CAR.z-Math.sin(CAR.yaw)*3];
  if(!CAR.obj){CAR.obj=buildCar(); scene.add(CAR.obj); carLoadModel();} carPose(0);}
// the Blender-built hatchback replaces the stand-in as soon as it loads: ground origin, +Z forward, four named wheels
async function carLoadModel(){ try{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'); const L=new GLTFLoader(); let gl; try{gl=await L.loadAsync('models/car_wagon.json'); CAR.wr=0.325;}catch(e){gl=await L.loadAsync('car/hatchback.json'); CAR.wr=0.34;}
  const root=gl.scene, body=root.getObjectByName('Body'); const wheels=[];
  for(const n of ['wheel_FL','wheel_FR','wheel_RL','wheel_RR']){const w=root.getObjectByName(n); if(!w)continue; const piv=new THREE.Group(), spin=new THREE.Group(); piv.position.copy(w.position); w.position.set(0,0,0); piv.add(spin); spin.add(w); body.parent.add(piv); wheels.push(spin);}
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true; if(o.material&&o.material.name==='Glass'){o.material.transparent=true;o.material.opacity=0.75;}}});
  const g=CAR.obj; while(g.children.length)g.remove(g.children[0]); g.add(root); if(wheels.length===4)CAR.wheels=wheels; carPose(0);
  // compile the car's paint/glass shaders in the background now, not on the first frame you see it (Mac: hitch at the powder start)
  if(renderer.compileAsync)renderer.compileAsync(root,camera,scene).catch(()=>{});}catch(e){console.warn('car model',e);}}
function carPose(dt){const s=Math.sin(CAR.yaw),c=Math.cos(CAR.yaw), fx=s,fz=c, rx=c,rz=-s;
  const hf=H(CAR.x+fx*1.5,CAR.z+fz*1.5), hb=H(CAR.x-fx*1.5,CAR.z-fz*1.5), hl=H(CAR.x-rx*0.86,CAR.z-rz*0.86), hr=H(CAR.x+rx*0.86,CAR.z+rz*0.86);
  const fs=fineSnow(CAR.x,CAR.z)*0.85, gy=Math.min((hf+hb+hl+hr)/4,(hf+hb)/2,(hl+hr)/2)+fs-0.09-Math.min(0.22,POW(CAR.x,CAR.z)*0.35), pitch=Math.atan2(hf-hb,3), roll=Math.atan2(hl-hr,1.72);
  if(dt>0){const k=Math.min(1,dt*CARF.susp); CAR.pitch+=(pitch-CAR.pitch)*k; CAR.roll+=(roll-CAR.roll)*k; // light suspension so bumps feel soft
    if(CAR.y>gy+0.05){CAR.vy-=9.81*dt; CAR.y+=CAR.vy*dt; if(CAR.y<gy){CAR.y=gy;CAR.vy=0;}} else {CAR.vy=Math.max(0,(gy-CAR.y)/Math.max(dt,1e-3))*0.0; CAR.y=gy;}}
  else {CAR.pitch=pitch;CAR.roll=roll;CAR.y=gy;}
  const o=CAR.obj; o.position.set(CAR.x,CAR.y,CAR.z); o.rotation.set(0,0,0); o.rotateY(CAR.yaw); o.rotateX(-CAR.pitch); o.rotateZ(CAR.roll);
  for(let i=0;i<4;i++){const w=CAR.wheels[i]; w.rotation.x+=CAR.v*dt/(CAR.wr||0.34); w.parent.rotation.y=i<2?CAR.steer:0;}}
function carNear(){return CAR.obj&&Math.hypot(S.pos.x-CAR.x,S.pos.z-CAR.z)<10;}
function carEnter(){if(!CAR.obj||CAR.in)return; CAR.in=true; CAR.camInit=false; skier.visible=false; S.vel.set(0,0,0); flash('In the car','W/S drive · A/D steer · Space handbrake · G get out',2200); BUS.emit('car-in',{});}
function carLeave(place=true){if(!CAR.in)return; CAR.in=false; skier.visible=true; CAR.v=0;
  if(place){const s=Math.sin(CAR.yaw),c=Math.cos(CAR.yaw); CAR.exiting=true; placeAt(CAR.x-c*2.6,CAR.z+s*2.6); CAR.exiting=false; S.psi=CAR.yaw; camInit=false;}
  BUS.emit('car-out',{});}
function carStep(dt){const k=keys, g=GP.on, f=Math.max(k.has('KeyW')||k.has('ArrowUp')?1:0,g?GP.rt:0), b=Math.max(k.has('KeyS')||k.has('ArrowDown')?1:0,g?GP.lt:0), st=((k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0))||(g?GP.lx:0), hb=k.has('Space'); // controller: RT gas, LT brake, left stick steers (09b)
  // throttle, brake then reverse, rolling drag, and the slope pulling you downhill
  if(f)CAR.v+=CARF.accel*dt*(1-Math.max(0,CAR.v)/CARF.top); if(b){if(CAR.v>0.5)CAR.v-=CARF.brake*dt; else CAR.v-=CARF.accel*0.5*dt*(1+CAR.v/8);}
  CAR.v-=CAR.v*(0.06+(hb?1.2:0))*dt; if(!f&&!b&&Math.abs(CAR.v)<0.3)CAR.v*=0.9;
  CAR.v-=9.81*Math.sin(CAR.pitch)*dt*0.85; CAR.v=Math.max(-8,Math.min(CARF.top*1.15,CAR.v));
  const maxSt=CARF.steer/(1+Math.abs(CAR.v)/14); CAR.steer+=(st*maxSt-CAR.steer)*Math.min(1,dt*6);
  const yawRate=CAR.v*Math.tan(CAR.steer)/2.95; CAR.yaw-=yawRate*dt*(hb?1.6:1);
  // a little slide when the handbrake is on or you turn hard at speed, then grip pulls it back
  CAR.side+=(hb?yawRate*CAR.v*0.03:0)*dt*10; CAR.side-=CAR.side*Math.min(1,CARF.grip*dt);
  const s=Math.sin(CAR.yaw),c=Math.cos(CAR.yaw); let nx=CAR.x+(s*CAR.v+c*CAR.side)*dt, nz=CAR.z+(c*CAR.v-s*CAR.side)*dt;
  const t=nearTree(nx,nz)||nearTree(nx+s*2,nz+c*2)||(rvAt(nx,nz)>=1&&RV.d<-1&&!roadMask(nx,nz)?[nx,0,nz,1,'river']:null); if(t){CAR.v*=-0.25; flash('Bonk',t[4]==='river'?'That is the Big Wood River':t[4]==='building'?'Buildings are harder than they look':'Trees are harder than they look',900); nx=CAR.x; nz=CAR.z;}
  if(WLD.on){nx=Math.max(WLD.x0+40,Math.min(WLD.x1-40,nx)); nz=Math.max(WLD.z0+40,Math.min(WLD.z1-40,nz));} else {nx=Math.max(-W/2+40,Math.min(W/2-40,nx)); nz=Math.max(-Hd/2+40,Math.min(Hd/2-40,nz));} CAR.x=nx; CAR.z=nz; carPose(dt);
  S.pos.set(CAR.x,CAR.y,CAR.z); S.vel.set(s*CAR.v,0,c*CAR.v); S.psi=CAR.yaw; S.topMph=Math.max(S.topMph,Math.abs(CAR.v)*2.237); S.ground=true;}
function carCam(dt){const s=Math.sin(CAR.yaw),c=Math.cos(CAR.yaw), want=new THREE.Vector3(CAR.x-s*CARF.camDist,0,CAR.z-c*CARF.camDist);
  want.y=Math.max(H(want.x,want.z)+1.2,CAR.y+CARF.camUp); if(!CAR.camInit){CAR.cam.copy(want);CAR.camInit=true;} CAR.cam.lerp(want,Math.min(1,dt*4));
  camera.position.copy(CAR.cam); camera.lookAt(CAR.x+s*4,CAR.y+1.2,CAR.z+c*4); if(fishPass)fishPass.enabled=false;}
// shows a prompt as you get close to your car
function carPrompt(){ if(!running||paused||CAR.in||!CAR.obj){CAR.nearShown=false;return;} const n=carNear(); if(n&&!CAR.nearShown)flash('Your car','Press G or Enter to get in',1800); CAR.nearShown=n;}
system('cars',{step:11,name:'Cars: your wagon now, town traffic and more cars later',status:'live: drive your own car',live:true,
  init(){BUS.on('drop',()=>{if(CAR.in&&!CAR.exiting){CAR.in=false;skier.visible=true;}});},
  update(){carPrompt();},
  settings:[['top','Top speed (m/s)',8,60,1],['accel','Acceleration',2,20,0.5],['brake','Brakes',4,30,0.5],['steer','Steering lock',0.2,1,0.02],['grip','Tire grip on snow',0.5,12,0.25],['susp','Suspension stiffness',2,30,0.5],['camDist','Camera distance (m)',4,20,0.5],['camUp','Camera height (m)',1,8,0.1]]
    .map(([k,lab,mn,mx,st])=>({g:'Car (G near your car)',lab,mn,mx,st,get:()=>CARF[k],set:v=>{CARF[k]=v;CARF.save();},def:CAR_DEF[k]}))});
addEventListener('keydown',e=>{if(!(e.code==='KeyG'||e.code==='Enter'||e.code==='NumpadEnter')||e.repeat||!running||paused||ED.on)return; if(BOOT.on&&!CAR.in&&carNear()){BOOT.on=false;bootGear(false);} if(CAR.in)carLeave(); else if(carNear())carEnter(); else if(CAR.obj)flash('Your car is at the River Run lot',Math.round(Math.hypot(S.pos.x-CAR.x,S.pos.z-CAR.z))+' m away',1400);});

