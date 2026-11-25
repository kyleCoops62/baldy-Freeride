const {chromium}=require('playwright');
const file=process.argv[2]||'baldy.html', tag=process.argv[3]||'new', view=process.argv[4]||'side', ki=+(process.argv[5]||1);
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:480,height:300}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+file+'?map=test');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.waitForFunction(()=>__game.rider&&__game.rider.mix,null,{timeout:120000}).catch(()=>console.log('no mix'));
 await p.evaluate(([ki,view])=>{const G=__game,S=G.S,I=G.input; G.start('park'); window.__hold=true; if(view==='helmet')G.setCam(2);
  const k=G.ED.objs.filter(o=>o.t==='kicker')[ki],K=k.K,sx=Math.sin(k.rot),cz=Math.cos(k.rot); window.__k={k,K,sx,cz};
  S.pos.set(k.x-sx*16,0,k.z-cz*16); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*(K.vs||12),0,cz*(K.vs||12)); S.ground=true; S.crashed=0; Object.assign(I,{lean:0,fore:0,crouch:false}); G.camReset();
  window.__adv=sec=>{const dt=1/60,n=Math.round(sec/dt); for(let i=0;i<n;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz; I.crouch=S.ground&&u>K.Lt-5&&u<K.Lt-0.3; G.step(dt);G.upd(dt);G.updCam(dt);}
   const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz;
   if(view==='side'){window.__shot={p:[S.pos.x+cz*7,S.pos.y+0.6,S.pos.z-sx*7],l:[S.pos.x,S.pos.y+0.8,S.pos.z]};}
   return u.toFixed(1)+(S.ground?' G':' air');};},[ki,view]);
 const times=[1.85,0.2,0.12,0.12,0.12,0.2,0.25,0.25,0.25,0.15,0.12,0.12,0.2,0.3];let out=[];
 for(let i=0;i<times.length;i++){const s=await p.evaluate(t=>window.__adv(t),times[i]); await p.waitForTimeout(250); await p.screenshot({path:`strip/lip_${tag}_${view}_${String(i).padStart(2,'0')}.png`}); out.push(s);}
 console.log(tag,view,out.join(' | ')); await b.close();})();
