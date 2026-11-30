// Deterministic junctions exercise the same route selection, signal state and graph rebuild as town traffic.
import assert from 'node:assert/strict';

export default function traffic(){
  const {RD, TRAF, TRAFF, trafGraph, trafNext, trafSignal, trafStopDistance, trafSpawn} =
    globalThis.__EV('({RD,TRAF,TRAFF,trafGraph,trafNext,trafSignal,trafStopDistance,trafSpawn})');
  const road=(ax,az,bx,bz)=>({ax,az,bx,bz,hw:4,ha:0,hb:0});
  RD.segs=[road(0,-100,0,0),road(0,0,100,0),road(0,0,-100,0)];
  const car={si:0,dir:1,route:[],o:{visible:true},init:1};
  TRAF.cars.push(car);
  TRAF.occ.set('0,0',{c:car});
  trafGraph();
  assert.equal(TRAF.cars.includes(car),true);
  assert.equal(car.init,false);
  assert.equal(TRAF.occ.size,0);
  for(const [sample,side] of [[0,1],[0.99,-1]]){
    TRAF.R=()=>sample;
    car.nx=trafNext(car);
    car.signalExit=false;
    trafSignal(car,0.1,TRAFF.signalLead+1);
    assert.equal(car.signalSide,0);
    trafSignal(car,0.1,1);
    assert.equal(car.signalSide,side);
    assert.equal(car.signalTime,0.1);
    car.signalExit=true;
    car.nx={cs:1,angle:0};
    trafSignal(car,0.1,50);
    assert.equal(car.signalSide,side);
    car.signalExit=false;
    trafSignal(car,0.1,50);
    assert.equal(car.signalSide,0);
  }
  RD.segs.pop();
  trafGraph();
  car.nx=trafNext(car);
  trafSignal(car,0.1,1);
  assert.equal(car.signalSide,0,'ordinary road bends do not signal');
  RD.segs=[road(0,-15,0,-10),road(0,-10,0,-5),road(0,-5,0,0),road(0,0,100,0),road(0,0,-100,0)];
  trafGraph();
  car.route=[];
  car.nx=trafNext(car);
  trafSignal(car,0.1,4);
  assert.equal(car.signalSide,-1,'signal through intermediate segments 14 m before the junction');
  assert.equal(car.route[1].si,4,'the cached route turns on the advertised side');
  const leader={si:2,dir:1,init:1,x:0,z:-3};
  assert.equal(trafStopDistance(leader,3),Infinity);
  car.si=1;
  car.nx={si:2,dir:1,cs:1};
  car.route=[];
  assert.equal(trafStopDistance(car,4),4,'start braking on the preceding segment, nine meters from the junction');
  assert.equal(trafStopDistance(car,0),0,'hold five meters back');
  leader.z=30;
  assert.equal(trafStopDistance(car,0),Infinity,'resume once the intersection clears');
  TRAF.cand=[0];
  TRAF.cars.push({si:0,init:false});
  assert.equal(trafSpawn(car),true,'inactive cars cannot reserve a road');
  const {trafParkingSpot,trafParkedUpdate,TT,camera,THREE}=globalThis.__EV('({trafParkingSpot,trafParkedUpdate,TT,camera,THREE})');
  const drive={pts:[[0,0],[0,8]],w:3.6,b:{id:2}};
  assert.equal(trafParkingSpot(drive),null,'leave the street and garage door clear');
  drive.pts[1][1]=12;
  const spot=trafParkingSpot(drive);
  assert.equal(spot.z,4);
  assert.equal(spot.yaw,0);
  camera.position.set(0,spot.y,0);
  const tile={near:[{visible:true}]};
  tile.near.parking=[spot,{...spot,id:3,z:10}];
  TT.tiles.set('test-driveways',tile);
  const movingModel=new THREE.Group();
  for(const name of ['Headlight','Taillight','Paint']){
    const material=new THREE.MeshStandardMaterial({name,emissiveIntensity:2});
    movingModel.add(new THREE.Mesh(new THREE.BoxGeometry(),material));
  }
  TRAF.models=[{lo:movingModel}];
  TRAFF.parked=1;
  trafParkedUpdate();
  const parked=TRAF.parked[0];
  for(const index of [0,1]){
    const movingLamp=movingModel.children[index].material;
    movingLamp.emissiveIntensity=6;
    assert.equal(parked.o.children[index].material.emissiveIntensity,0,'parked lamps stay off at dusk');
  }
  assert.equal(parked.o.children[2].material,movingModel.children[2].material,'paint stays shared');
  assert.equal(parked.spot,spot,'select nearest driveway');
  trafParkedUpdate();
  assert.equal(TRAF.parked.length,1,'reuse the vehicle');
  tile.near=null;
  trafParkedUpdate();
  assert.equal(parked.o.visible,false,'hide vehicles on unloaded tiles');
  console.log('PASS driveway clearance, nearest parking, model reuse and tile unloading');
  console.log('PASS traffic direction, lead distance, cancellation, bends and inactive cars');
}
