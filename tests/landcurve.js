const {chromium}=require('playwright');
const only=process.argv[2]?process.argv[2].split(','):null;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,dt=1/360;G.start('park');window.__hold=true;
  for(let i=0;i<360;i++){G.step(dt);if(i%6==0)G.upd(6*dt);} const base=S.fluid.c; S.pos.y+=2.5; S.ground=false; S.vel.y=0; let tl=null,q=[];
  for(let i=0;i<600;i++){G.step(dt); if(i%6==0){G.upd(6*dt); if(S.ground&&tl===null)tl=i*dt; if(tl!==null&&q.length<40)q.push((i*dt-tl).toFixed(2)+':'+S.fluid.c.toFixed(2));}}
  return 'base '+base.toFixed(2)+' | '+q.filter((x,i)=>i%2==0).join(' ');});
 console.log(r); await b.close();})();
