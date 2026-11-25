const {chromium}=require('playwright');
const map=process.argv[2]||'test', ki=+(process.argv[3]||1), pop=+(process.argv[4]||1), cam=+(process.argv[5]||0);
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html'+(map==='test'?'?map=test':''));
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(([ki,pop,cam])=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('park'); window.__hold=true; G.setCam(cam);
  const ks=G.ED.objs.filter(o=>o.t==='kicker'), k=ks[ki], K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
  S.pos.set(k.x-sx*30,0,k.z-cz*30); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*16,0,cz*16); S.ground=true; S.crashed=0; Object.assign(I,{lean:0,fore:0,crouch:false}); G.camReset();
  const V3=S.pos.constructor, fw=new V3(), q=new (G.camera.quaternion.constructor)(); const dt=1/60; let landed=-1;
  out.push(`${k.name} Lt ${K.Lt.toFixed(1)} kn ${(K.Lt+K.Lw+K.gap).toFixed(1)} vs ${(K.vs||0).toFixed(1)}`);
  out.push('  t     u    spd  gnd gapH  drawnGap velP  bodyP  bodyRoll crouch camP  camDy');
  for(let i=0;i<60*7;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz; if(pop)I.crouch=S.ground&&u>K.Lt-5&&u<K.Lt-0.3; const g0=S.ground;
   G.step(dt); G.upd(dt); G.updCam(dt);
   if(!g0&&S.ground&&landed<0)landed=i;
   const u2=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz; if(u2<-6)continue; if(landed>=0&&i>landed+50)break;
   const sk=G.skier; sk.updateMatrixWorld(true); sk.getWorldQuaternion(q); fw.set(0,0,1).applyQuaternion(q); const up=new V3(0,1,0).applyQuaternion(q);
   const bodyP=Math.asin(fw.y)*57.3, bodyR=Math.asin(new V3(1,0,0).applyQuaternion(q).y)*57.3;
   const v=S.vel; const velP=Math.atan2(v.y,Math.hypot(v.x,v.z))*57.3; const c=G.camera; c.getWorldDirection(fw); const camP=Math.asin(fw.y)*57.3;
   let dg=0; try{dg=S.pos.y-G.drawnAt(S.pos.x,S.pos.z);}catch(e){}
   out.push(`${(i*dt).toFixed(2).padStart(5)} ${u2.toFixed(1).padStart(6)} ${v.length().toFixed(1).padStart(5)} ${S.ground?'G':'.'}  ${(S.pos.y-G.H(S.pos.x,S.pos.z)).toFixed(2).padStart(5)} ${dg.toFixed(2).padStart(6)} ${velP.toFixed(1).padStart(6)} ${bodyP.toFixed(1).padStart(6)} ${bodyR.toFixed(1).padStart(6)} ${(S.crouch||0).toFixed(2)} ${camP.toFixed(1).padStart(6)} ${(c.position.y-S.pos.y).toFixed(2)}`);}
  return out.join('\n');},[ki,pop,cam]);
 console.log(r); await b.close();})();
