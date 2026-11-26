// switch carving frames (chase cam + helmet cam) on the test map blue groomer, linked turns; strip/sw_*.png
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const pre=process.argv[2]||'sw', sw=process.argv[3]!=='fwd';
 for(const cam of [0,1]){
  await p.evaluate(([sw,cam])=>{const G=__game,S=G.S; G.start('summit'); const lane=G.LINES().lines.find(l=>/Blue/.test(l.t)); G.setCam(cam);
   S.pos.set(lane.top[0],0,lane.top[1]+60); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=sw?Math.PI:0; S.vel.set(0,0,12); S.ground=true; G.camReset(); window.__hold=false;},[sw,cam]);
  for(let i=0;i<16;i++){await p.evaluate(i=>{__game.input.lean=(Math.floor(i/4)%2)?-1:1;},i); await p.waitForTimeout(220); await p.screenshot({path:`strip/${pre}_${cam}_${String(i).padStart(2,'0')}.png`});}
 }
 await b.close();})();
