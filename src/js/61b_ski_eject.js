// 61b_ski_eject (v72, roadmap "ragdoll crash + ejected skis"): in a hard, twisting wipeout your bindings let go and the skis come off and
// go their own way: tumbling in the air, then sliding on the snow (glide along the base, bite sideways), slowing to a stop. A yard sale.
// Each ski can release on an impact (BUS 'crash-hit') in the first EJ.window s of the crash, with a chance that grows with the hit, the
// tumble's spin (vs EJ.spin rad/s) and the speed (vs EJ.speed m/s). Ski brakes stop a loose ski after a few metres. They come back on when you get up (or reset). Drawn as copies of
// your ski meshes; your own skis hide while they're off. Flash 'Yard sale!' when both go.
const EJ_DEF={on:1,speed:7,spin:4,window:1.5,chance:1,brake:0.6};
const EJ=sysStore('baldy.eject',EJ_DEF);
const SKE={skis:[null,null],n:0,yard:false,_q:new THREE.Quaternion(),_q2:new THREE.Quaternion(),_v:new THREE.Vector3(),_n:new THREE.Vector3(),_a:new THREE.Vector3(),_m:new THREE.Matrix4()};
function ejectSki(i){ const src=rider.skis[i]; if(!src||SKE.skis[i])return; src.updateMatrixWorld(true);
  const m=new THREE.Mesh(src.geometry,src.material); m.castShadow=true; m.receiveShadow=true; src.matrixWorld.decompose(m.position,m.quaternion,m.scale); scene.add(m);
  const w=new THREE.Vector3((Math.random()-0.5)*8,(Math.random()-0.5)*10,(Math.random()-0.5)*8).addScaledVector(CB.w,0.8);
  const v=CB.v.clone().multiplyScalar(0.6).add(new THREE.Vector3((Math.random()-0.5)*3,1.5+Math.random()*2.5,(Math.random()-0.5)*3));
  SKE.skis[i]={m,v,w,rest:0}; if(typeof ragEject==='function'&&RAG.on)ragEject(i); src.visible=false; const bd=(rider.bind||[])[i]; if(bd)bd.visible=false; SKE.n++;
  if(SKE.n===2&&!SKE.yard){SKE.yard=true; if(typeof flash==='function')flash('Yard sale!','both skis off',1400); BUS.emit('yardsale',{});}}
function ejectStep(h){ for(const s of SKE.skis){ if(!s)continue; const m=s.m, p=m.position;
    s.v.y-=9.81*h; p.addScaledVector(s.v,h);
    const gy=H(p.x,p.z)+0.03;
    if(p.y<=gy){ p.y=gy; const n=normalAt(p.x,p.z,SKE._n);
      const vn=s.v.dot(n); if(vn<0)s.v.addScaledVector(n,-vn*(1+0.15)); // land: lose the speed into the snow, a little bounce
      // slide: along the ski's length it glides until the ski brakes flip down (EJ.brake), sideways it bites
      const ax=SKE._a.set(0,0,1).applyQuaternion(m.quaternion); ax.addScaledVector(n,-ax.dot(n)).normalize();
      const va=s.v.dot(ax), vt=SKE._v.copy(s.v).addScaledVector(ax,-va).addScaledVector(n,-s.v.dot(n));
      const N=9.81*n.y, dv=h*N; s.snow=(s.snow||0)+h; const mu=s.snow>0.25?EJ.brake:0.08; const nva=Math.sign(va)*Math.max(0,Math.abs(va)-mu*dv), vtl=vt.length(), nvt=Math.max(0,vtl-0.9*dv);
      s.v.copy(ax).multiplyScalar(nva).add(vtl>1e-6?vt.multiplyScalar(nvt/vtl):vt.set(0,0,0)).addScaledVector(n,Math.max(0,s.v.dot(n)));
      // settle flat on the snow (base down) and stop tumbling
      s.w.multiplyScalar(Math.exp(-6*h)); const up=SKE._a.set(0,1,0).applyQuaternion(m.quaternion);
      const fl=up.dot(n)<0?-1:1; SKE._q2.setFromUnitVectors(up,SKE._v.copy(n).multiplyScalar(fl)); m.quaternion.premultiply(SKE._q.identity().slerp(SKE._q2,Math.min(1,8*h)));
      if(s.v.lengthSq()<0.04&&s.w.lengthSq()<0.2)s.rest+=h; }
    const wl=s.w.length(); if(wl>1e-4)m.quaternion.premultiply(SKE._q.setFromAxisAngle(SKE._a.copy(s.w).multiplyScalar(1/wl),wl*h)); m.quaternion.normalize();}}
function ejectReturn(){ const boot=typeof BOOT!=='undefined'&&BOOT.on; for(let i=0;i<2;i++){const s=SKE.skis[i]; if(s){scene.remove(s.m); SKE.skis[i]=null; if(!boot){if(rider.skis[i])rider.skis[i].visible=true; const bd=(rider.bind||[])[i]; if(bd)bd.visible=true;}}} SKE.n=0; SKE.yard=false;}
system('skieject',{step:4,name:'Crashes: skis come off in a hard wipeout',status:'live',live:true,
  init(){ BUS.on('drop',ejectReturn); BUS.on('getup',ejectReturn);
    // bindings let go on an impact, not in the air: the harder the hit and the faster you tumble and move, the likelier (a ski or boot hitting more so)
    BUS.on('crash',()=>{SKE.v0=S.vel.length();}); // the speed you went down at: a slow sit-down never releases, however the body lands
    BUS.on('crash-hit',d=>{ if(!CB.on||EJ.on<=0||CB.t>EJ.window||!d||(SKE.v0||0)<EJ.speed)return; const sp=CB.v.length(), wr=CB.w.length();
      const p=Math.min(1,Math.max(0,(d.v-2)/6)*(0.4+0.6*Math.min(1.5,wr/EJ.spin))*THREE.MathUtils.smoothstep(sp,EJ.speed*0.6,EJ.speed)*(d.part?1.4:1)*EJ.chance);
      for(let i=0;i<2;i++)if(!SKE.skis[i]&&Math.random()<p)ejectSki(i);}); },
  update(dt){
    if(SKE.n){ if(!CB.on&&!S.crashed){ejectReturn(); return;} const h=Math.min(dt,1/30)/3; for(let k=0;k<3;k++)ejectStep(h);} },
  settings:[['on','Crashes: skis can come off (0 never)',0,1,1],['speed','Crashes: skis come off above this speed (m/s)',3,20,0.5],['spin','Crashes: ...and this much tumble (rad/s)',1,12,0.5],['chance','Crashes: how readily the bindings let go',0.2,3,0.1],['brake','Crashes: how hard a loose ski\'s brakes stop it',0,1.5,0.05]]
   .map(([k,lab,mn,mx,st])=>({g:'Crashes',lab,mn,mx,st,get:()=>EJ[k],set:v=>{EJ[k]=v;EJ.save();},def:EJ_DEF[k]}))});
