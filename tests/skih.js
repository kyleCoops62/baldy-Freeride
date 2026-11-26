// both skis on the snow while carving: world height of each ski's middle above the snow, for footLevel 0 / -1 / +1
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://localhost:8765/baldy.html?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate((LEAN)=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('summit'); window.__hold=true; const lane=G.LINES().lines.find(l=>/Blue/.test(l.t)); const sk=G.rider.skis;
  for(const fl of [0,1,-1]){G.FEEL.footLevel=fl; S.pos.set(lane.top[0],0,lane.top[1]+60); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,14); S.ground=true; S.crashed=0; Object.assign(I,{lean:LEAN,fore:0,crouch:false});
   for(let i=0;i<360*1.2;i++){G.step(1/360); if(i%6===0)G.upd(1/60);} G.skier.updateMatrixWorld(true);
   const hs=sk.map(s=>{const e=s.matrixWorld.elements; const x=e[12],y=e[13],z=e[14]; return (y-G.H(x,z)).toFixed(3);});
   out.push(`footLevel ${fl}: ski mid heights above snow ${hs.join(' , ')}  (lean ${S.lean.toFixed(2)})`);}
  return out.join('\n');},+(process.env.LEAN??1));
 console.log(r); await b.close();})();
