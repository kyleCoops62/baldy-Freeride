// jump customizer: ride toward a Dollar big jump, press J, screenshot the editor with flight arcs + readout; then apply a preset
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html?map='+(process.argv[2]||'dollar')); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.evaluate(()=>{__game.start('park'); window.__hold=true;}); await p.waitForTimeout(1500);
 await p.keyboard.press('KeyJ'); await p.waitForTimeout(2500); await p.screenshot({path:'cap/jc_open.png'});
 console.log(await p.evaluate(()=>document.getElementById('jcread')?.innerText));
 await p.getByText('Pro 20 m').click(); await p.waitForTimeout(2500); await p.screenshot({path:'cap/jc_pro.png'});
 console.log(await p.evaluate(()=>document.getElementById('jcread')?.innerText));
 await b.close();})();
