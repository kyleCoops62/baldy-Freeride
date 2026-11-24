const {chromium}=require('playwright');
const SHOTS=process.argv[2]==='shots', idx=+(process.argv[3]||2), mode=process.argv[4]||'back';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const info=await p.evaluate(([idx,mode])=>{const G=__game,S=G.S,I=G.input; G.start('park'); window.__hold=true;
   const k=G.ED.objs.filter(o=>o.t==='kicker')[idx]; const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
   const u0=-14; S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; const v=Math.max(k.p.vIn||0,13); S.vel.set(sx*v,0,cz*v); S.ground=true; S.crashed=0;
   window.__k={lipU:K.Lt,k}; window.__t=0;
   window.__ctl=t=>{const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz; I.lean=0;
     if(S.ground&&!S.__done){ I.crouch=u<K.Lt-0.35 && u>K.Lt-9; I.fore=(mode==='back'&&u>K.Lt-6)?-0.9:(mode==='front'&&u>K.Lt-6)?0.9:0; if(mode==='spin'&&u>K.Lt-6)I.lean=-1; }
     if(!S.ground){S.__done=true; I.crouch=false; I.fore=0; I.lean=0;} };
   window.__adv=(sec)=>{const dt=1/360,n=Math.round(sec/dt); for(let i=0;i<n;i++){window.__ctl(window.__t);G.step(dt);window.__t+=dt; if(i%6==5){G.upd(1/60);G.updCam(1/60);G.spray(1/60);G.tracks&&G.tracks();}}};
   G.camReset(); for(let i=0;i<30;i++){G.upd(1/60);G.updCam(1/60);} return k.name+' lip '+K.lip+' Lt '+K.Lt.toFixed(1)+' v '+v;},[idx,mode]);
 console.log(info);
 if(+process.argv[6])await p.evaluate(n=>window.__adv(n),+process.argv[6]);
 for(let i=0;i<(+process.argv[5]||34);i++){const s=await p.evaluate(()=>{window.__adv(0.1);const S=__game.S,k=window.__k.k;const u=(S.pos.x-k.x)*Math.sin(k.rot)+(S.pos.z-k.z)*Math.cos(k.rot);
   return `t=${window.__t.toFixed(1)} u=${u.toFixed(1)} g=${S.ground?1:0} vy=${S.vel.y.toFixed(1)} v=${S.vel.length().toFixed(1)} h=${(S.pos.y-__game.H(S.pos.x,S.pos.z)).toFixed(1)} flip=${Math.round(S.flip*57.3)} spin=${Math.round(S.spin*57.3)} fr=${Math.round((S.flipR||0)*57.3)} sr=${Math.round((S.spinR||0)*57.3)} c=${(S.fluid?S.fluid.c:0).toFixed(2)} cr=${S.crashed>0?1:0} cam=${__game.camera.position.distanceTo(S.pos).toFixed(1)}`;});
   if(SHOTS&&i%1==0){await p.waitForTimeout(300);await p.screenshot({path:`strip/k${mode}_${String(i).padStart(2,'0')}.png`,timeout:240000});}
   console.log(s);}
 console.log(await p.evaluate(()=>document.getElementById('msg')?document.getElementById('msg').textContent:''));
 await b.close();})();
