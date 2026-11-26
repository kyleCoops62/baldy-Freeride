// corks: pop off test M/L/XL with D+S (cork) or D+W (bio) wound up; reports trick, peak axis lean (body up vs world up) and whether it lands
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://localhost:8765/baldy.html?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('park'); window.__hold=true; let last='',why=''; G.BUS.on('trick',e=>last=e.name); G.BUS.on('crash',e=>why=e.why); const dt=1/360;
  for(const nm of ['Test M','Test L','Test XL'])for(const fore of [-1,1]){const k=G.ED.objs.find(o=>o.name===nm), K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
   S.pos.set(k.x+sx*-30,0,k.z+cz*-30); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*14,0,cz*14); S.ground=true; S.crashed=0; S.spin=0; S.flip=0; last=''; why=''; Object.assign(I,{lean:0,fore:0,crouch:false});
   let tilt=0,to=false,air=0; for(let i=0;i<360*6;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz-K.Lt; I.crouch=S.ground&&u>-6&&u<-0.3; I.lean=(u>-3||!S.ground)?1:0; I.fore=(u>-3&&u<1)?fore:0;
     G.step(dt); if(!S.ground){to=true;air+=dt; const q=S.qAir, uy=1-2*(q.x*q.x+q.z*q.z); tilt=Math.max(tilt,Math.acos(Math.max(-1,Math.min(1,uy)))*57.3);} if(to&&S.ground&&air>0.3)break;}
   out.push(`${nm} ${fore<0?'D+S':'D+W'}: air ${air.toFixed(2)} trick "${last}" peak lean ${tilt.toFixed(0)}° ${why?'CRASH '+why:'landed'}`);}
  return out.join('\n');});
 console.log(r); await b.close();})();
