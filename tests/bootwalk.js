const {chromium}=require('playwright');
const only=process.argv[2]?process.argv[2].split(','):null;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.evaluate(()=>{__game.start('summit');window.__hold=true;
   window.__T={I:__game.input,S:__game.S,G:__game,
    reset(w){const G=__game;window.__shot=null;G.start(w);window.__hold=true;Object.assign(G.input,{lean:0,fore:0,crouch:false,pole:false,revert:false,grab:false});G.S.crashed=0;G.setCam(0);},
    run(sec,f){const dt=1/360,n=Math.round(sec/dt);for(let i=0;i<n;i++){f&&f(i*dt);__game.step(dt);}},
    side(d=3.2,h=0.9,ang=Math.PI/2){const S=__game.S,a=S.psi+ang;window.__shot={p:[S.pos.x+Math.sin(a)*d,S.pos.y+h,S.pos.z+Math.cos(a)*d],l:[S.pos.x,S.pos.y+0.9,S.pos.z]};}}; });
 await p.evaluate(()=>{const T=__T,G=__game;T.reset('summit');T.run(0.5);G.S.vel.set(0,0,0);G.bootToggle();window.__hold=false;});
 await p.keyboard.down('w');
 const log=[];
 for(let i=0;i<6;i++){await p.waitForTimeout(400);
   const r=await p.evaluate(()=>{const G=__game,S=G.S,R=G.rider;const v=new (G.camera.position.constructor)();
     const f=R.legs.map(L=>{L.foot.getWorldPosition(v);return [+v.x.toFixed(2),+(v.y-G.H(v.x,v.z)).toFixed(2),+v.z.toFixed(2)];});
     const q=S.pos;const a=S.psi+Math.PI/2;window.__shot={p:[q.x+Math.sin(a)*3,q.y+1.0,q.z+Math.cos(a)*3],l:[q.x,q.y+0.8,q.z]};
     return {sp:Math.hypot(S.vel.x,S.vel.z).toFixed(2),amp:G.BOOT.amp.toFixed(2),feet:f,skisVis:R.skis.map(k=>k.visible),bindVis:R.bind.some(b=>b.visible),back:!!(G.BOOT.back&&G.BOOT.back.visible)};});
   log.push(r); await p.screenshot({path:`cap/walk_${i}.png`,timeout:240000});}
 await p.keyboard.up('w'); await p.waitForTimeout(1200);
 log.push(await p.evaluate(()=>{const G=__game,R=G.rider;const v=new (G.camera.position.constructor)();return {stopped:R.legs.map(L=>{L.foot.getWorldPosition(v);return v.toArray().map(x=>+x.toFixed(2));}),amp:G.BOOT.amp.toFixed(3)};}));
 await p.screenshot({path:'cap/walk_stop.png',timeout:240000});
 await p.evaluate(()=>{const G=__game;window.__shot=null;G.camReset();});await p.waitForTimeout(1500);await p.screenshot({path:'cap/walk_chase.png',timeout:240000});
 log.push(await p.evaluate(()=>{const G=__game,R=G.rider;G.bootToggle();return {after:G.BOOT.on,skis:R.skis.map(k=>k.visible),bind:R.bind.every(b=>b.visible),foot:R.legs.map(L=>L.foot.position.length())};}));
 for(const l of log)console.log(JSON.stringify(l)); await b.close();})();
