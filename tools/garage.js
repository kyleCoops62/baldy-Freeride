// ---------- GARAGE: own more cars, swap which one you drive, Blender-built bodies (folds into baldy.html after tools/car.js) ----------
// Needs from car.js: CAR, CARF, CAR_DEF, buildCar, carPose. From systems.js: BUS, CAREER, careerSpend, sysStore, system.
// Every car is data: physics overrides (merged over CARF while you drive it) + a model: 'proc' (car.js buildCar) or a glTF path.
// glTF contract (tools/blender/make_hatchback.py): +Y up, front +Z, origin on the ground under the car, nodes wheel_FL/FR/RL/RR (spin on local X).
const CARS={
  hatch:{name:"'98 Hatchback",price:0,model:'car/hatchback.gltf',desc:'Rusty, loud, yours. Front-wheel drive, roof rack.',
    phys:{top:30,accel:6.5,grip:4.5}},
  wagon:{name:'AWD Wagon',price:6500,rep:150,model:'proc',color:0x7a2f2a,desc:'The mountain-town classic. Grips in a storm.',
    phys:{top:34,accel:7.5,grip:7}},
  pickup:{name:'Old Pickup',price:9000,rep:600,model:'proc',color:0x3b5f7a,desc:'Tows sleds, hauls kickers. Torquey.',
    phys:{top:32,accel:9,grip:6}},
  van:{name:'Camper Van',price:22000,rep:1500,model:'proc',color:0xe8e2d0,desc:'A house on wheels. Sleep anywhere.',housing:true,
    phys:{top:28,accel:6,grip:6}},
  sponsor:{name:'Sponsor Truck',price:0,rep:5000,model:'proc',color:0x111111,desc:'Wrapped in your sponsor\'s colors.',sponsorOnly:true,
    phys:{top:40,accel:11,grip:8}},
};
const GARAGE=sysStore('baldy.garage',{owned:['hatch'],drive:'hatch'});
if(!Array.isArray(GARAGE.owned))GARAGE.owned=['hatch'];
const garageModels={};

async function garageModel(id){
  const c=CARS[id]; if(garageModels[id])return garageModels[id].clone(true);
  let g;
  if(c.model==='proc'){g=buildCar(); if(c.color!==undefined)g.traverse(o=>{if(o.isMesh&&o.material&&o.material.color&&o.material.metalness>0.3&&o.material.roughness>0.5)o.material=o.material.clone(),o.material.color.setHex(c.color);});
    // car.js keeps the wheel meshes in CAR.wheels; remember which children they are so clones map back
    g.userData.wheelIdx=CAR.wheels.map(w=>g.children.indexOf(w.parent));}
  else{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'); const gl=await new GLTFLoader().loadAsync(c.model); g=new THREE.Group(); g.add(gl.scene);
    // hub (at the wheel's position) → steer pivot (carPose resets its position to 0 and sets rotation.y) → wheel (carPose spins rotation.x)
    const idx=[]; for(const n of ['wheel_FL','wheel_FR','wheel_RL','wheel_RR']){const w=gl.scene.getObjectByName(n); if(!w)continue;
      w.updateWorldMatrix(true,false); const p=new THREE.Vector3().setFromMatrixPosition(w.matrixWorld);
      const hub=new THREE.Group(), steer=new THREE.Group(); hub.position.copy(p); w.parent.remove(w); w.position.set(0,0,0); w.rotation.set(0,0,0);
      steer.add(w); hub.add(steer); g.add(hub); idx.push(g.children.indexOf(hub));}
    g.userData.wheelIdx=idx;
    g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true; if(o.material&&o.material.transparent)o.material.depthWrite=false;}});}
  garageModels[id]=g; return g.clone(true);
}
async function garageDrive(id){
  if(!CARS[id]||!GARAGE.owned.includes(id))return false;
  GARAGE.drive=id; GARAGE.save();
  Object.assign(CARF,CAR_DEF,CARS[id].phys||{}); // physics for this car (still tweakable in Settings while you drive it)
  if(!CAR.obj)return true;
  const g=await garageModel(id); const old=CAR.obj; g.position.copy(old.position); g.quaternion.copy(old.quaternion);
  scene.remove(old); scene.add(g); CAR.obj=g;
  // car.js spins CAR.wheels[i] (rotation.x) and steers CAR.wheels[i].parent (rotation.y)
  CAR.wheels=g.userData.wheelIdx.map(i=>{const c=g.children[i]; return c.children[0].isMesh?c.children[0]:c.children[0].children[0];});
  carPose(0); BUS.emit('car-swap',{id}); return true;
}
function garageBuy(id){const c=CARS[id]; if(!c)return 'No such car';
  if(GARAGE.owned.includes(id))return garageDrive(id)&&'';
  if(c.sponsorOnly&&!(CAREER.sponsors||[]).length)return 'Sponsors only';
  if(CAREER.rep<(c.rep||0))return 'Needs '+c.rep+' rep';
  if(!careerSpend(c.price,c.name))return 'Not enough cash';
  GARAGE.owned.push(id); GARAGE.save(); garageDrive(id); BUS.emit('car-bought',{id}); return '';}
system('garage',{step:11,name:'Garage: more cars, Blender bodies',status:'live',live:true,
  init(){const t=setInterval(()=>{if(CAR.obj){clearInterval(t); garageDrive(GARAGE.drive).catch(e=>console.warn('[garage]',e));}},500);}});
