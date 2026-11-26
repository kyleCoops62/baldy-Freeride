// how easily a full-lean carve wipes you out: hold full lean 3 s and link full-lean turns, from 6-26 m/s, on green/blue/black groomers; reports crashes + peak balance meter
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('summit'); window.__hold=true; let why=''; G.BUS.on('crash',e=>why=e.why); const dt=1/360;
  for(const ln of ['Green','Blue','Black','Deep','Steep','Mogul'])for(const mode of ['hold','link']){const lane=G.LINES().lines.find(l=>l.t.startsWith(ln)); const row=[ln.padEnd(6)+mode];
   for(const v0 of [6,10,16,22,26]){S.pos.set(lane.top[0],0,lane.top[1]+60); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,v0); S.ground=true; S.crashed=0; S.lean=0; S.leanV=0; S.yawRate=0; S.overT=0; why=''; Object.assign(I,{lean:1,fore:0,crouch:false});
    let pk=0,cr=0; for(let i=0;i<360*3&&!cr;i++){if(mode==='link')I.lean=(Math.floor(i/(360*0.7))%2)?-1:1; G.step(dt); pk=Math.max(pk,S.bal||0); if(S.crashed>0)cr=1;}
    row.push(`v${v0}:${cr?'CRASH':'ok'} ${pk.toFixed(2)}`);}
   out.push(row.join(' | ')+(why?'  ('+why+')':''));}
  return out.join('\n');});
 console.log(r); await b.close();})();
