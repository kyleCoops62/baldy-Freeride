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
 const shot=async(name,setup,settle=5000)=>{if(only&&!only.includes(name))return; try{const info=await p.evaluate(setup); await p.waitForTimeout(settle); await p.screenshot({path:'cap/'+name+'.png',timeout:240000}); console.log(name,info||'');}catch(e){console.log(name,'ERR',e.message.slice(0,200));}};
 await shot('carve3p',()=>{const T=__T;T.reset('summit');T.run(4,t=>T.I.lean=(Math.floor(t/0.55)%2?0.8:-0.8));__game.camReset();return 'v='+T.S.vel.length().toFixed(1);});
 await shot('riderSide',()=>{const T=__T;T.side(3.2,0.9);return '';});
 await shot('riderFront',()=>{const T=__T;T.side(3.2,1.0,0);return '';});
 await shot('riderBack',()=>{const T=__T;T.side(3.2,1.2,Math.PI);return '';});
 await shot('chestCarve',()=>{const T=__T;window.__shot=null;__game.setCam(1);T.run(0.5,t=>T.I.lean=0.8);return '';});
 await shot('chestAir',()=>{const T=__T;T.reset('park');T.run(1);T.S.pos.y+=6;T.S.ground=false;T.S.vel.y=4;T.S.spinV=9;__game.setCam(1);T.run(0.6);return 'spin='+Math.round(T.S.spin*57.3);});
 await shot('firstPerson',()=>{const T=__T;T.reset('summit');T.run(2);__game.setCam(2);return '';});
 await shot('landSquash',()=>{const T=__T;T.reset('park');T.run(0.5);T.S.pos.y+=3;T.S.ground=false;T.S.vel.y=0;let i=0;while(!T.S.ground&&i<2000){__game.step(1/360);i++;}T.run(0.1);__game.camReset();T.side(3.5,0.8);return 'c='+(T.S.squash||0).toFixed(2);},2500);
 await shot('powder3p',()=>{const T=__T;T.reset('powder');T.run(5,t=>T.I.lean=(Math.floor(t/0.7)%2?0.6:-0.6));__game.camReset();return 'sink='+T.S.sink.toFixed(2)+' v='+T.S.vel.length().toFixed(1);});
 await shot('powderSide',()=>{__T.side(3.5,0.6);return '';});
 await shot('rail',()=>{const T=__T,G=__game;T.reset('summit');const o=G.ED.objs.find(o=>o.t==='rail'&&o.p.kind===0);const r=o.rail,a=r.pts[0],b2=r.pts[1];const t=b2.clone().sub(a).normalize();T.S.pos.copy(a).addScaledVector(t,0.5);T.S.pos.y+=0.1;T.S.vel.copy(t).multiplyScalar(7);T.S.ground=false;T.S.psi=Math.atan2(t.x,t.z)+1.57;T.run(0.4);__game.camReset();T.side(4,1.2,Math.PI/2.5);return (T.S.rail?'ON '+o.name:'off')+' rel='+(T.S.rail?Math.round(T.S.rail.rel*57.3):'-');});
 await shot('rail3p',()=>{window.__shot=null;__game.camReset();for(let i=0;i<20;i++){__game.upd(0.05);__game.updCam(0.05);}return '';},3000);
 await shot('kickerSide',()=>{const T=__T,G=__game;T.reset('park');const k=G.ED.objs.filter(o=>o.t==='kicker')[2];const s=Math.sin(k.rot),c=Math.cos(k.rot);const cx=k.x+s*12,cz=k.z+c*12;window.__shot={p:[cx+c*30,G.H(cx,cz)+6,cz-s*30],l:[cx,G.H(cx,cz)+2,cz]};return k.name;});
 await shot('liftTower',()=>{const G=__game;const t=window._chairTw[5];window.__shot={p:[t[0]+14,t[1]+5,t[2]+10],l:[t[0],t[1]+7,t[2]]};return 'n='+_chairTw.length;});
 await shot('crash',()=>{const T=__T;T.reset('summit');T.run(2);T.S.crashed=0;__game.camReset();T.run(0.01);return '';});
 await shot('car',()=>{const T=__T,G=__game;T.reset('car');const ok=G.carNear();if(ok)G.carEnter();window.__hold=false;return 'near='+ok+' in='+G.CAR.in;},6000);
 await shot('carSide',()=>{const G=__game;window.__hold=true;const C=G.CAR;window.__shot={p:[C.x+5,G.H(C.x+5,C.z+2)+1.2,C.z+2],l:[C.x,G.H(C.x,C.z)+0.6,C.z]};return 'y='+(C.obj?C.obj.position.y-G.H(C.x,C.z):0).toFixed(2);});
 await shot('boot',()=>{const T=__T,G=__game;if(G.CAR.in)G.carEnter&&document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG'}));T.reset('summit');G.bootToggle();window.__hold=false;window.__shot=null;__game.camReset();return 'boot='+G.BOOT.on;},6000);
 await shot('npcNear',()=>{const T=__T;T.reset('summit');T.run(1);const N=__game.NPC;const vis=N.list.filter(n=>n.m.visible);vis.sort((a,b)=>a.m.position.distanceTo(T.S.pos)-b.m.position.distanceTo(T.S.pos));const n=vis[0];T.S.pos.set(n.m.position.x+6,n.m.position.y+2,n.m.position.z+6);__game.upd(1/60);for(let i=0;i<10;i++)__game.updateNPC&&__game.updateNPC(1/60);const R=(N.pool||[]).find(r=>r.root.visible);const q=R?R.root.position:n.m.position;window.__shot={p:[q.x+3,q.y+1.5,q.z+3],l:[q.x,q.y+0.9,q.z]};return 'pool '+(N.pool||[]).filter(r=>r.root.visible).length;});
await shot('skiTop',()=>{const T=__T;T.reset('summit');T.run(1);const S=T.S;window.__shot={p:[S.pos.x+Math.sin(S.psi)*0.3,S.pos.y+2.2,S.pos.z+Math.cos(S.psi)*0.3],l:[S.pos.x+Math.sin(S.psi)*0.2,S.pos.y,S.pos.z+Math.cos(S.psi)*0.2]};return '';});
await shot('airPoseFront',()=>{const T=__T;T.reset('park');T.run(1);T.S.pos.y+=6;T.S.ground=false;T.S.vel.y=4;T.S.spinV=9;T.run(0.6);for(let i=0;i<6;i++){__game.upd(1/60);}const q=__game.skier.position,f=__game.skier.getWorldDirection(q.clone());window.__shot={p:[q.x+f.x*1.6-f.z*0.8,q.y+1.6,q.z+f.z*1.6+f.x*0.8],l:[q.x,q.y+1.1,q.z]};return '';});
await shot('chestFrontFlip',()=>{const T=__T;T.reset('park');T.run(1);T.S.pos.y+=8;T.S.ground=false;T.S.vel.y=5;T.S.flipV=5;__game.setCam(1);T.I.crouch=true;T.run(0.72);return 'flip='+Math.round(T.S.flip*57.3);});
await shot('heli3d',()=>{const G=__game;window.__hold=true;if(G.BOOT.on)G.bootToggle();G.openHeli();return '';},8000);
 await b.close();})();
