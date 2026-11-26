// side-on frames of a 50-50, nose press and tail press on test rail 1 and box 6 (cap/press_*.png)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:800,height:450}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.waitForFunction(()=>__game.ED.objs.filter(o=>o.t==='rail').every(o=>o.rail),null,{timeout:60000}).catch(()=>{});
 for(const name of ['Test rail 1','Test rail 6'])for(const fore of [0,1,-1]){
  await p.evaluate(([name,fore])=>{const G=__game,S=G.S,I=G.input; G.start('park'); window.__hold=true; const o=G.ED.objs.find(o=>o.name===name), a=o.rail.pts[0], bb=o.rail.pts[o.rail.pts.length-1], dx=bb.x-a.x, dz=bb.z-a.z, L=Math.hypot(dx,dz);
   S.pos.set(a.x+dx/L*0.6,a.y+0.08,a.z+dz/L*0.6); S.psi=Math.atan2(dx,dz); S.vel.set(dx/L*7,-0.6,dz/L*7); S.ground=false; S.airT=0.3; S.rail=null; S.crashed=0; S.fore=fore; S.lean=0; Object.assign(I,{lean:0,fore,crouch:false});
   for(let i=0;i<360*0.8;i++){I.lean=S.rail?Math.sign(S.railBal||0)*Math.min(1,Math.abs(S.railBal)*4):0; G.step(1/360);} G.upd(1/60);
   const nx=-dz/L, nz=dx/L; window.__shot={p:[S.pos.x+nx*4.5,S.pos.y+1.0,S.pos.z+nz*4.5],l:[S.pos.x,S.pos.y+0.7,S.pos.z]};},[name,fore]);
  await p.waitForTimeout(1200); await p.screenshot({path:`cap/${process.env.PRE||'press'}_${name.replace(/\W/g,'')}_${fore}.png`});}
 await b.close();})();
