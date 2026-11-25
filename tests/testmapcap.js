const {chromium}=require('playwright');
const only=process.argv[2]?process.argv[2].split(','):null;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html?map=test');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.evaluate(()=>{__game.start('summit');window.__hold=true;
   window.__T={I:__game.input,S:__game.S,G:__game,
    reset(w){const G=__game;window.__shot=null;G.start(w);window.__hold=true;Object.assign(G.input,{lean:0,fore:0,crouch:false,pole:false,revert:false,grab:false});G.S.crashed=0;G.setCam(0);},
    run(sec,f){const dt=1/360,n=Math.round(sec/dt);for(let i=0;i<n;i++){f&&f(i*dt);__game.step(dt);}},
    side(d=3.2,h=0.9,ang=Math.PI/2){const S=__game.S,a=S.psi+ang;window.__shot={p:[S.pos.x+Math.sin(a)*d,S.pos.y+h,S.pos.z+Math.cos(a)*d],l:[S.pos.x,S.pos.y+0.9,S.pos.z]};}}; });
 const shot=async(name,setup,settle=5000)=>{if(only&&!only.includes(name))return; try{const info=await p.evaluate(setup); await p.waitForTimeout(settle); await p.screenshot({path:'cap/t_'+name+'.png',timeout:240000}); console.log(name,info||'');}catch(e){console.log(name,'ERR',e.message.slice(0,200));}};
 await shot('overview',()=>{const G=__game;G.start('summit');window.__hold=true;window.__shot={p:[0,G.H(0,-80)+140,40],l:[0,G.H(0,-330),-330]};return 'objs '+G.ED.objs.length+' runs '+G.LINES().runs.length;},6000);
await shot('park',()=>{const T=__T;T.reset('park');T.run(1);T.side(6,2,Math.PI*0.75);return 'y '+T.S.pos.y.toFixed(1);},6000);
await shot('cliffs',()=>{const G=__game;const x=-350+8.5*70;window.__shot={p:[x+60,G.H(x,-350)+25,-380],l:[x,G.H(x,-300),-300]};return '';},6000);
await shot('rollers',()=>{const G=__game;const x=-350+2.5*70;window.__shot={p:[x+30,G.H(x,-380)+12,-420],l:[x,G.H(x,-330),-330]};return 'H '+[-400,-393,-386,-379].map(z=>G.H(x,z).toFixed(1)).join(',');},6000);
await shot('kickers',()=>{const G=__game;const x=-350+1.5*70;window.__shot={p:[x+45,G.H(x,-380)+18,-400],l:[x,G.H(x,-340),-340]};return G.ED.objs.filter(o=>o.t==='kicker').map(o=>o.z.toFixed(0)).join(',');},6000);
await shot('powderLane',()=>{const T=__T;T.reset('powder');T.run(3,t=>T.I.lean=(Math.floor(t/0.7)%2?0.6:-0.6));__game.camReset();return 'pow '+T.S.powder.toFixed(2)+' sink '+T.S.sink.toFixed(2);},6000);
await b.close();})();
