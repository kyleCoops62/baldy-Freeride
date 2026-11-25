// Dollar Mountain screenshots: overview, big-jump line, small line, rider at the top of the jump line (chase cam), heli map
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html?map=dollar'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.screenshot({path:'cap/dollar_menu.png'});
 const ks=await p.evaluate(()=>{const G=__game; G.start('park'); window.__hold=true; const k=n=>G.ED.objs.find(o=>o.name===n); return {b1:k('Dollar big 1'),b3:k('Dollar big 3'),s1:k('Dollar small 1'),sum:G.starts.summit,car:G.starts.car};});
 const shot=async(name,pp,l)=>{await p.evaluate(([pp,l])=>{const G=__game; window.__shot={p:[pp[0],G.H(pp[0],pp[1])+pp[2],pp[1]],l:[l[0],G.H(l[0],l[1])+(l[2]||0),l[1]]};},[pp,l]); await p.waitForTimeout(2500); await p.screenshot({path:`cap/dollar_${name}.png`});};
 const o=(k,u,v,h)=>[k.x+u*Math.sin(k.rot)+v*Math.cos(k.rot),k.z+u*Math.cos(k.rot)-v*Math.sin(k.rot),h];
 await shot('overview',[ks.car[0]-60,ks.car[1]-60,25],[ks.sum[0],ks.sum[1],0]);
 await shot('bigline_side',o(ks.b1,60,45,6),[...o(ks.b1,110,0,0).slice(0,2),0]);
 await shot('bigline_up',o(ks.b3,80,8,4),[...o(ks.b1,0,0,0).slice(0,2),2]);
 await shot('small_side',o(ks.s1,30,30,4),[...o(ks.s1,30,0,0).slice(0,2),0]);
 await p.evaluate(()=>{window.__shot=null; window.__hold=false; __game.start('park');}); await p.waitForTimeout(3000); await p.screenshot({path:'cap/dollar_chase.png'});
 await b.close();})();
