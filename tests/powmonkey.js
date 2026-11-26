// powder crash rate: a "random rider" (turns every 0.4-1.2 s, sometimes W/S, sometimes pops) for 20 s on the deep-powder and glade lanes, 6 seeds each
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('summit'); window.__hold=true; const why={}; let LN=''; G.BUS.on('crash',e=>{const k=LN+': '+e.why.replace(/[0-9]+°/,'N°'); why[k]=(why[k]||0)+1;}); const dt=1/360;
  let seed=1; const rnd=()=>{seed=(seed*16807)%2147483647; return seed/2147483647;};
  let crashes=0, runs=0;
  for(const ln of ['Deep','Steep','Black'])for(let sd=1;sd<=6;sd++){seed=sd*7919; LN=ln; const lane=G.LINES().lines.find(l=>l.t.startsWith(ln)); S.pos.set(lane.top[0],0,lane.top[1]+20); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,8); S.ground=true; S.crashed=0; S.lean=0; Object.assign(I,{lean:0,fore:0,crouch:false}); runs++;
   let nextT=0,t=0, popT=-1; for(let i=0;i<360*20;i++){t+=dt; if(t>nextT){nextT=t+0.4+rnd()*0.8; I.lean=rnd()<0.5?-1:1; I.lean*=0.5+rnd()*0.5; I.fore=rnd()<0.2?(rnd()<0.5?1:-1):0; if(rnd()<0.15)popT=t+0.3;}
     I.crouch=popT>0&&t<popT; if(t>popT)popT=-1; if(!S.ground&&S.airT>0.15){I.lean=0;I.fore=0;} G.step(dt); if(S.crashed>0){crashes++; break;}}}
  return 'crashes '+crashes+'/'+runs+'  '+JSON.stringify(why);});
 console.log(r); await b.close();})();
