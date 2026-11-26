// carve quality per ski: hold one edge (lean 1 and 0.6) from 10/16/22 m/s on the blue groomer; skid angle (skis vs travel, 0 = pure carve), speed kept, radius
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('summit'); window.__hold=true; const lane=G.LINES().lines.find(l=>/Blue/.test(l.t)); const dt=1/360;
  for(const ski of Object.keys(G.SKIS)){G.setSkiType(ski); const row=[ski.padEnd(9)];
   for(const lean of [1,0.6])for(const v0 of [10,16,22]){S.pos.set(lane.top[0],0,lane.top[1]+60); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,v0); S.ground=true; S.crashed=0; S.lean=0; S.leanV=0; S.yawRate=0; S.fore=0; Object.assign(I,{lean,fore:0,crouch:false});
    let sk=0,n=0,h0=null,h1=0,t=0; for(let i=0;i<360*1.6;i++){G.step(dt); t+=dt; if(t>0.5){const hv=Math.atan2(S.vel.x,S.vel.z); if(h0===null)h0=hv; h1=hv; const d=Math.atan2(Math.sin(S.psi-hv),Math.cos(S.psi-hv)); sk+=Math.abs(d); n++;}}
    const dh=Math.abs(Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0))), R=S.vel.length()*1.1/Math.max(0.01,dh);
    row.push(`L${lean} v${v0}: skid ${(sk/n*57.3).toFixed(0)}° keep ${(S.vel.length()/v0).toFixed(2)} R ${R.toFixed(0)}m${S.crashed?' CRASH':''}`);}
   out.push(row.join(' | '));}
  return out.join('\n');});
 console.log(r); await b.close();})();
