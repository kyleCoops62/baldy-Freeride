// rails/boxes: ride each test-map rail straight with no press, a nose press (W) and a tail press (S); report the trick awarded, slide time, body pitch
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.waitForFunction(()=>__game.ED.objs.filter(o=>o.t==='rail').every(o=>o.rail),null,{timeout:60000}).catch(()=>{});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('park'); window.__hold=true; let last=null; G.BUS.on('trick',e=>last=e); let why=''; G.BUS.on('crash',e=>why=e.why);
  for(const o of G.ED.objs.filter(o=>o.t==='rail'&&o.rail))for(const fore of [0,1,-1]){const sx=Math.sin(o.rot),cz=Math.cos(o.rot), u0=-8;
   const a=o.rail.pts[0], bb=o.rail.pts[o.rail.pts.length-1], dx=bb.x-a.x, dz=bb.z-a.z, L=Math.hypot(dx,dz); S.pos.set(a.x+dx/L*0.6,a.y+0.08,a.z+dz/L*0.6); S.psi=Math.atan2(dx,dz); S.vel.set(dx/L*7,-0.6,dz/L*7); S.ground=false; S.airT=0.3; S.crashed=0; S.rail=null; S.fore=0; S.lean=0; last=null; why=''; Object.assign(I,{lean:0,fore:0,crouch:false});
   let on=0,pitch=0,n=0; for(let i=0;i<360*5;i++){I.fore=S.rail?fore:0; I.lean=S.rail?Math.sign(S.railBal||0)*Math.min(1,Math.abs(S.railBal)*4):0; G.step(1/360); if(S.rail){on+=1/360; const q=S.qAir, fy=2*(q.y*q.z-q.w*q.x); pitch+=Math.asin(Math.max(-1,Math.min(1,-fy))); n++;} if(!S.rail&&on>0&&S.ground)break;}
   out.push(`${o.name.padEnd(16)} fore ${String(fore).padStart(2)} slide ${on.toFixed(2)}s pitch ${(n?pitch/n*57.3:0).toFixed(0)}° trick ${last?last.name+' +'+last.total:'-'} ${why}`);}
  return out.join('\n');});
 console.log(r); await b.close();})();
