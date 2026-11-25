const {chromium}=require('playwright');
const only=process.argv[2]?process.argv[2].split(','):null;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html?map=test');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.waitForFunction(()=>__game.rider&&__game.rider.mix,null,{timeout:120000}).catch(()=>console.log('no mix'));
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[];
  for(const L of [0,1,1.6]){G.FEEL.loose=L; G.startLine(G.LINES().lines[3]); window.__hold=true; S.fluid=null; const dt=1/360;
   for(let i=0;i<360*3;i++)G.step(dt);
   let tw=[],sw=[],ar=[],lean=[],flipL=[],flipT=[],pl=0,pt=0;
   for(let i=0;i<360*6;i++){const t=i*dt; I.lean=Math.floor(t/0.7)%2?0.75:-0.75; G.step(dt); if(i%6==0){G.upd(1/60); const B=S.fluid; const mb=G.rider.mix&&G.rider.mix.b; if(mb){const q1=new G.camera.quaternion.constructor(),q2=q1.clone(); mb.Hips.getWorldQuaternion(q1); mb.Spine2.getWorldQuaternion(q2); q1.invert().multiply(q2); const e=new G.camera.rotation.constructor().setFromQuaternion(q1,'YXZ'); (window.__vis=window.__vis||[]).push(e.y);} tw.push(B.tw); sw.push(B.sw); ar.push(B.ar);
     const sl=Math.sign(B.lean), st=Math.sign(B.tw); if(sl!==pl){flipL.push(t);pl=sl;} if(st!==pt){flipT.push(t);pt=st;}}}
   const amp=a=>(Math.max(...a)-Math.min(...a))/2; let lag=0,n=0; for(const a of flipL.slice(2)){const b=flipT.find(x=>x>=a); if(b!=null&&b-a<0.7){lag+=b-a;n++;}}
   out.push(`loose ${L}: twist amp ${(amp(tw)*57.3).toFixed(0)}° sway amp ${(amp(sw)*57.3).toFixed(0)}° arms ${Math.min(...ar).toFixed(2)}-${Math.max(...ar).toFixed(2)} twist lag after lean ${(lag/Math.max(1,n)).toFixed(2)}s visible spine twist amp ${window.__vis?(amp(window.__vis)*57.3).toFixed(0):'-'}° mix ${!!G.rider.mix}`); window.__vis=[];}
  return out.join('\n');});
 console.log(r); await b.close();})();
