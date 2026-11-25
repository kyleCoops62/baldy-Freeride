// screenshots of every test-map kicker from the side, from the landing and from the run-in (shape check: lip, knuckle, cut-in landing, side walls)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:960,height:540}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const ks=await p.evaluate(()=>{const G=__game; G.start('park'); window.__hold=true; return G.ED.objs.filter(o=>o.t==='kicker').map(o=>({x:o.x,z:o.z,rot:o.rot,K:{Lt:o.K.Lt,Lw:o.K.Lw,gap:o.K.gap,land:o.K.land,hw:o.K.hw,lip:o.K.lip,cut:o.K.cut,deck:o.K.deck},name:o.name}));});
 const only=process.argv[2]; let n=0; if(process.env.NOSH)await p.evaluate(()=>{for(const g of __game.ED.meshes.values())g.traverse(m=>{if(m.isMesh)m.castShadow=false;});});
 for(const k of ks){ if(only&&!k.name.includes(only))continue; const s=Math.sin(k.rot),c=Math.cos(k.rot), P=(u,v)=>[k.x+u*s+v*c,k.z+u*c-v*s], kn=k.K.Lt+k.K.Lw+k.K.gap;
  const views={side:[[kn*0.6,k.K.hw+14,3],[kn*0.6,0,1]], land:[[kn+k.K.land+16,k.K.hw*0.6,3],[kn,0,1.5]], runin:[[-12,2,3],[kn,0,0]], corner:[[kn+6,k.K.hw+9,4],[kn,-k.K.hw*0.3,0]]};
  for(const [vn,[a,l]] of Object.entries(views)){ await p.evaluate(([a,l])=>{const G=__game; window.__shot={p:[a[0],G.H(a[0],a[1])+a[2],a[1]],l:[l[0],G.H(l[0],l[1])+l[2],l[1]]};},[[...P(a[0],a[1]),a[2]].slice(0,2).concat(a[2]),[...P(l[0],l[1])].concat(l[2])]);
   await p.waitForTimeout(1500); await p.screenshot({path:`cap/${process.env.PRE||'kick'}_${k.name.replace(/\W+/g,'')}_${vn}.png`}); n++; }}
 console.log('shots',n); await b.close();})();
