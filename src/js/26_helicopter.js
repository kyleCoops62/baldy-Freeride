// ---------- helicopter ----------
const heli=new THREE.Group(); scene.add(heli); heli.visible=false;
{const bm=new THREE.MeshLambertMaterial({color:0xe6492d}),dm=new THREE.MeshLambertMaterial({color:0x1d2633});
 const cab=new THREE.Mesh(new THREE.SphereGeometry(1.6,12,10),bm);cab.scale.set(1,0.9,1.5);heli.add(cab);
 const tail=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.35,6,6),bm);tail.rotation.x=Math.PI/2;tail.position.set(0,0.3,-4.2);heli.add(tail);
 const skidG=new THREE.BoxGeometry(0.12,0.12,3.6);for(const sx of[-1,1]){const k=new THREE.Mesh(skidG,dm);k.position.set(sx*1.1,-1.6,0);heli.add(k);}
 const rotor=new THREE.Mesh(new THREE.BoxGeometry(10,0.06,0.35),dm);rotor.position.y=1.7;heli.add(rotor);heli.userData.rotor=rotor;
 const r2=rotor.clone();r2.rotation.y=Math.PI/2;rotor.add(r2);}
let heliT=0;
// v87: the Blender heli (tools/blender/make_heli.py: generic light utility helicopter, own livery). Origin at the skids, nose +Z;
// rotor_hub spins about Y, tail_hub about X. The procedural one above stays as the fallback until it loads (or if it fails).
const HELI_DEF={rotor:28,tail:90,blur:0.14,pitch:0.18,bank:0.12};
const HELIF=sysStore('baldy.heli',HELI_DEF);
(async()=>{try{const {GLTFLoader}=await gltfMod(); const g=await new GLTFLoader().loadAsync('models/heli.json'), m=g.scene;
  m.position.y=-1.6; m.traverse(o=>{if(o.isMesh){o.castShadow=true; o.receiveShadow=true; if(o.material&&o.material.transparent)o.material.depthWrite=false;}});
  const hub=m.getObjectByName('rotor_hub'), tail=m.getObjectByName('tail_hub'); if(!hub||!tail)throw new Error('heli: no rotor hubs');
  const disc=new THREE.Mesh(new THREE.CircleGeometry(5.35,48),new THREE.MeshBasicMaterial({color:0x14171b,transparent:true,opacity:HELIF.blur,depthWrite:false,side:THREE.DoubleSide}));
  disc.rotation.x=-Math.PI/2; disc.position.y=-0.06; hub.add(disc);
  for(const c of [...heli.children])c.visible=false; heli.add(m); heli.userData={rotor:hub,tail,disc,model:m};
}catch(e){console.warn('heli model',e);}})();
function updateHeli(dt){if(!heli.visible)return;heliT+=dt; const U=heli.userData; U.rotor.rotation.y+=dt*HELIF.rotor; if(U.tail)U.tail.rotation.x+=dt*HELIF.tail;
  if(U.disc)U.disc.material.opacity=HELIF.blur;
  const f=Math.max(0,heliT-1.2); /* leaves: noses down and banks away as it pulls forward and up */
  if(U.model){U.model.rotation.x=HELIF.pitch*Math.min(1,f/1.5); U.model.rotation.z=-HELIF.bank*Math.min(1,f/2);}
  if(f>0){heli.position.x+=Math.sin(heli.rotation.y)*dt*f*14;heli.position.z+=Math.cos(heli.rotation.y)*dt*f*14;heli.position.y+=dt*f*5; heli.position.y=Math.max(heli.position.y,H(heli.position.x,heli.position.z)+9);} /* never flies into rising ground */
  if(heliT>8)heli.visible=false;}
