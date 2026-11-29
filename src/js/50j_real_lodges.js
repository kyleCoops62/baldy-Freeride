// ---------- real lodges (25c_real_lodges): load the Blender models, seat them on the terrain, LOD by distance ----------
// Full model within RLODGE.near m of the camera, LOD1 to RLODGE.far, hidden beyond. Seated at the lowest ground under the walls so no
// wall floats on a slope (the uphill side sinks into the snow, like a building dug into the hill).
const RLODGE_DEF={on:1,near:320,far:4500,sink:0.15};
const RLODGE=Object.assign(sysStore('baldy.reallodges',RLODGE_DEF),{n:0});
function realLodgeSeat(L){ let y=H(L.x,L.z); for(const [x,z] of L.p)y=Math.min(y,H(x,z));
  for(let i=0;i<L.p.length;i++){const a=L.p[i],b=L.p[(i+1)%L.p.length]; for(let t=0.25;t<1;t+=0.25)y=Math.min(y,H(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));}
  L.y=y-RLODGE.sink; if(L.g)L.g.position.set(L.x,L.y,L.z);}
async function realLodgeLoad(L){ const [hi,lo]=await Promise.all(['','_lod1'].map(s=>gltfParts('models/'+L.f+s+'.json')));
  const g=new THREE.Group(); g.name='lodge_'+L.f; const mk=parts=>parts.map(p=>{const m=new THREE.Mesh(p.geo,p.mat); m.castShadow=m.receiveShadow=true; g.add(m); return m;});
  L.hi=mk(hi); L.lo=mk(lo); L.g=g; realLodgeSeat(L); scene.add(g); RLODGE.n++;}
function realLodgesUpdate(){ const cp=camera.position, n2=RLODGE.near**2, f2=RLODGE.far**2;
  for(const L of REAL_LODGES){ if(!L.g)continue; if(!L.s2&&TT.ready){realLodgeSeat(L); L.s2=1;} /* re-seat once the valley terrain is in */ const d2=(L.x-cp.x)**2+(L.z-cp.z)**2, on=RLODGE.on&&d2<f2, near=d2<n2;
    L.g.visible=on; if(!on)continue; for(const m of L.hi)m.visible=near; for(const m of L.lo){m.visible=!near; m.castShadow=d2<(Q.shadowR+60)**2;}}}
window.__lodges=REAL_LODGES; /* test hook */
system('reallodges',{step:10,name:'Real lodges (1:1 Blender)',status:'live',live:true,
  init(){ if(typeof TESTMAP!=='undefined'&&TESTMAP)return; for(const L of REAL_LODGES)realLodgeLoad(L).catch(e=>console.warn('[lodge '+L.f+']',e)); },
  update(){ realLodgesUpdate(); },
  settings:[{g:'World · real lodges',lab:'Show the 1:1 lodges (River Run, Seattle Ridge, Roundhouse, Tamarack)',mn:0,mx:1,st:1,get:()=>RLODGE.on,set:v=>{RLODGE.on=v;RLODGE.save();},def:RLODGE_DEF.on},
    {g:'World · real lodges',lab:'Full detail within (m)',mn:80,mx:1500,st:10,get:()=>RLODGE.near,set:v=>{RLODGE.near=v;RLODGE.save();},def:RLODGE_DEF.near},
    {g:'World · real lodges',lab:'Draw distance (m)',mn:500,mx:9000,st:50,get:()=>RLODGE.far,set:v=>{RLODGE.far=v;RLODGE.save();},def:RLODGE_DEF.far},
    {g:'World · real lodges',lab:'Sink into the ground (m)',mn:0,mx:2,st:0.05,get:()=>RLODGE.sink,set:v=>{RLODGE.sink=v;RLODGE.save();for(const L of REAL_LODGES)if(L.g)realLodgeSeat(L);},def:RLODGE_DEF.sink}]});
