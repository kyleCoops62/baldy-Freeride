// switch (backwards) vs forward carving on the test map's blue groomer: hold one edge, then link turns.
// Reports per run: which way the travel path turns for lean=+1 (screen right when the chase cam is behind you = 'R'),
// turn radius, speed kept, skid angle (skis vs travel, 0 = clean carve), body roll sign vs turn side, edge-change time.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out={}; G.start('summit'); window.__hold=true;
  const lane=G.LINES().lines.find(l=>/Blue/.test(l.t)); const dt=1/360;
  const run=(sw,plan)=>{S.pos.set(lane.top[0],0,lane.top[1]+60); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=sw?Math.PI:0; S.vel.set(0,0,12); S.ground=true; S.crashed=0; S.lean=0; S.leanV=0; S.yawRate=0; Object.assign(I,{lean:0,fore:0,crouch:false});
   const rec=[]; let t=0; const v0=12;
   for(const [lean,dur] of plan){I.lean=lean; for(let i=0;i<dur*360;i++){G.step(dt); t+=dt; if(i%36===0){const hv=Math.atan2(S.vel.x,S.vel.z), sk=Math.atan2(Math.sin(S.psi+(sw?Math.PI:0)-hv),Math.cos(S.psi+(sw?Math.PI:0)-hv)); G.upd(dt*36);
     rec.push({t:+t.toFixed(2),lean,hv,sk:sk*57.3,v:S.vel.length(),crash:S.crashed>0,ground:S.ground,roll:G.rider&&G.rider.rotation?0:0,Sl:S.lean,yr:S.yawRate});}}}
   return rec;};
  for(const sw of [0,1]){const hold=run(sw,[[1,2.0]]); const h0=hold[0].hv, h1=hold[hold.length-1].hv, d=Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0));
   // travelling +z, a turn to screen-right (camera behind) is toward -x: heading decreases
   const side=d<0?'R':'L'; const sk=hold.slice(5).reduce((a,q)=>a+Math.abs(q.sk),0)/(hold.length-5);
   const lk=run(sw,[[1,0.8],[-1,0.8],[1,0.8],[-1,0.8],[1,0.8],[-1,0.8]]); let flips=0, last=0; for(let i=1;i<lk.length;i++){const dh=lk[i].hv-lk[i-1].hv; const s=Math.sign(dh); if(s&&last&&s!==last)flips++; if(s)last=s;}
   const skl=lk.reduce((a,q)=>a+Math.abs(q.sk),0)/lk.length;
   out[sw?'switch':'forward']={lean1_turns:side, headingChange:+(d*57.3).toFixed(0), vEnd:+hold[hold.length-1].v.toFixed(1), skidHold:+sk.toFixed(1), linked:{flips,skid:+skl.toFixed(1),vEnd:+lk[lk.length-1].v.toFixed(1),crash:lk.some(q=>q.crash)}};}
  return JSON.stringify(out,null,1);});
 console.log(r); await b.close();})();
