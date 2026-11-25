// triangle + draw-call budget at a few spots (node tris.js) : renderer.info after one render
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.argv[2]||'baldy.html'));
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 for(const w of ['summit','round','park','car']){
  await p.evaluate(w=>{__game.start(w);window.__hold=true;},w); await p.waitForTimeout(6000);
  const r=await p.evaluate(()=>{const R=__game.renderer;R.info.autoReset=false;R.info.reset();return new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const i=R.info.render;res({tris:i.triangles,calls:i.calls,mem:R.info.memory});R.info.autoReset=true;})));});
  console.log(w,JSON.stringify(r));}
 await b.close();})();
