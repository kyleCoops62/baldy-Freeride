const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:800,height:500}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.evaluate(()=>{__game.start('summit');window.__hold=true;}); await p.waitForTimeout(3000);
 const out=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,F=G.FEEL,dt=1/360,R={};
  const reset=(where)=>{const s=G.starts[where];G.start(where);window.__hold=true;Object.assign(I,{lean:0,fore:0,crouch:false,pole:false,revert:false,grab:false,slow:false});S.crashed=0;};
  const run=(sec,f)=>{const n=Math.round(sec/dt);for(let i=0;i<n;i++){f&&f(i*dt);G.step(dt);}};
  // F11+F1: linked carves 30 s from the summit start
  reset('summit'); let crashes=0,flips=[],last=0,prevSign=0,maxSp=0,leanT=[]; let cr=0;
  run(30,t=>{const ph=Math.floor(t/0.55)%2; I.lean=ph?0.8:-0.8; if(S.crashed&&!cr){crashes++;} cr=S.crashed>0; const sg=Math.sign(S.yawRate||0); if(sg&&sg!==prevSign){flips.push(t);prevSign=sg;} maxSp=Math.max(maxSp,S.vel.length());});
  const gaps=flips.slice(2).map((t,i)=>t-flips[i+1]); R.carve={crashes,meanHalfCycle:(gaps.reduce((a,b)=>a+b,0)/Math.max(1,gaps.length)).toFixed(2),maxSpeed:maxSp.toFixed(1)};
  // edge change time: lean from -0.8 to +0.8 -> time to reach 90%
  reset('summit'); run(2,()=>I.lean=-0.8); let tEdge=null; run(1,t=>{I.lean=0.8; if(tEdge===null&&S.lean>0.72)tEdge=t;}); R.edgeChange=tEdge&&tEdge.toFixed(2);
  // F4 pole: on the park start (gentle), from 2 m/s
  reset('park'); S.vel.set(0,0,0); const f0=S.vel.clone().set(Math.sin(S.psi),0,Math.cos(S.psi)); S.vel.copy(f0).multiplyScalar(2); const v0=S.vel.length(); run(0.05,()=>I.pole=true); run(0.8,()=>I.pole=false); R.pole={v0:v0.toFixed(2),v1:S.vel.length().toFixed(2)};
  // F6 spin: wind-up 0.5 s then pop
  reset('park'); run(1); run(0.5,()=>{I.crouch=true;I.lean=-1;}); I.crouch=false; let maxR=0,air=0; run(1.2,t=>{I.lean=0; if(!S.ground){air=t;maxR=Math.max(maxR,Math.abs(S.spinR||0));}}); R.spin={degps:Math.round(maxR*180/Math.PI),air:air.toFixed(2),spun:Math.round(Math.abs(S.spin)*180/Math.PI)};
  reset('park'); run(1); run(0.5,()=>{I.crouch=true;I.lean=-1;}); I.crouch=false; maxR=0; run(0.1); I.crouch=true; run(1.0,()=>{I.lean=0; if(!S.ground)maxR=Math.max(maxR,Math.abs(S.spinR||0));}); I.crouch=false; R.spinTuck=Math.round(maxR*180/Math.PI);
  // F8 revert
  reset('park'); run(1); const p0=S.psi; run(0.02,()=>I.revert=true); run(0.85,()=>I.revert=false); R.revert={deg:Math.round(Math.abs(S.psi-p0)*180/Math.PI),crashed:S.crashed>0};
  // F5 landing squash: drop from 2.5 m
  reset('park'); run(0.5); S.pos.y+=2.5; S.ground=false; S.vel.y=0; let cmax=0,c0=null,tl=null,tq=[]; for(let i=0;i<500;i++){G.step(dt); if(i%6==0){G.upd(6*dt); const c=S.fluid?S.fluid.c:0; if(S.ground&&tl===null)tl=i*dt; if(tl!==null){tq.push([+(i*dt-tl).toFixed(2),+c.toFixed(2)]); cmax=Math.max(cmax,c);}}} R.land={cmax:cmax.toFixed(2),curve:tq.filter((x,i)=>i%5==0).slice(0,10).map(x=>x.join(':')).join(' ')};
  // F3 powder sink at speed
  reset('powder'); var pk=[]; run(3,t=>{I.lean=0; if(Math.round(t*360)%180==0)pk.push(S.sink.toFixed(2)+'/'+S.powder.toFixed(2)+'/'+S.surface);}); R.powTrace=pk.join(' '); R.powder={sink:S.sink.toFixed(2),visSink:((S.visSink||0)*F.powSink).toFixed(2),speed:S.vel.length().toFixed(1),surface:S.surface,crashed:S.crashed>0};
  // C1 camera: distance and roll after riding
  reset('summit'); for(let k=0;k<40;k++){run(0.05,()=>I.lean=0.3); G.upd(0.05); G.updCam(0.05);} const cam=G.camera; const d=cam.position.distanceTo(S.pos); const up=cam.position.clone().set(0,1,0).applyQuaternion(cam.quaternion); const right=cam.position.clone().set(1,0,0).applyQuaternion(cam.quaternion);
  R.cam={dist:d.toFixed(1),height:(cam.position.y-S.pos.y).toFixed(1),fov:cam.fov,rollDeg:(Math.asin(right.y)*180/Math.PI).toFixed(1)};
  // F12 slow time
  R.slow={slowmo:F.slowmo,len:F.slowLen};
  // W2 NPC
  R.npc={n:G.NPC.list?G.NPC.list.length:(G.NPC.n||'?')};
  return R;});
 console.log(JSON.stringify(out,null,1));
 await b.close();})();
