// ---------- helicopter ----------
const heli=new THREE.Group(); scene.add(heli); heli.visible=false;
{const bm=new THREE.MeshLambertMaterial({color:0xe6492d}),dm=new THREE.MeshLambertMaterial({color:0x1d2633});
 const cab=new THREE.Mesh(new THREE.SphereGeometry(1.6,12,10),bm);cab.scale.set(1,0.9,1.5);heli.add(cab);
 const tail=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.35,6,6),bm);tail.rotation.x=Math.PI/2;tail.position.set(0,0.3,-4.2);heli.add(tail);
 const skidG=new THREE.BoxGeometry(0.12,0.12,3.6);for(const sx of[-1,1]){const k=new THREE.Mesh(skidG,dm);k.position.set(sx*1.1,-1.6,0);heli.add(k);}
 const rotor=new THREE.Mesh(new THREE.BoxGeometry(10,0.06,0.35),dm);rotor.position.y=1.7;heli.add(rotor);heli.userData.rotor=rotor;
 const r2=rotor.clone();r2.rotation.y=Math.PI/2;rotor.add(r2);}
let heliT=0;
function updateHeli(dt){if(!heli.visible)return;heliT+=dt;heli.userData.rotor.rotation.y+=dt*28;
  if(heliT>1.2){heli.position.x+=Math.sin(heli.rotation.y)*dt*(heliT-1.2)*14;heli.position.z+=Math.cos(heli.rotation.y)*dt*(heliT-1.2)*14;heli.position.y+=dt*(heliT-1.2)*5;}
  if(heliT>8)heli.visible=false;}

