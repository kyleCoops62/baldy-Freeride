// pop consistency: off the test-map M kicker, different ways players press keys; reports air, rotation achieved
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('park'); window.__hold=true; const k=G.ED.objs.find(o=>o.name==='Test M'), K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot), dt=1/360;
  // [name, crouch window (u from..to, relative to lip), lean window, fore window]
  const cases=[['tap pop, spin in air',[-0.6,-0.3],'air',0],['hold pop 2 s, spin in air',[-30,-0.3],'air',0],['wind-up spin',[-6,-0.3],'ground',0],['no pop, spin in air',null,'air',0],['tap pop, flip in air',[-0.6,-0.3],0,'air'],['no pop, backflip in air',null,0,'airB']];
  for(const [n,cw,lw,fw] of cases){S.pos.set(k.x+sx*-30,0,k.z+cz*-30); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*12,0,cz*12); S.ground=true; S.crashed=0; S.spin=0; S.flip=0; Object.assign(I,{lean:0,fore:0,crouch:false});
   let air=0,maxSpin=0,maxFlip=0,to=false; for(let i=0;i<360*5;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz-K.Lt;
     I.crouch=!!cw&&S.ground&&u>cw[0]&&u<cw[1]; I.lean=lw==='air'?(!S.ground?1:0):lw==='ground'?(S.ground&&u>-6?1:!S.ground?1:0):0; I.fore=fw==='air'?(!S.ground?1:0):fw==='airB'?(!S.ground?-1:0):0;
     const g0=S.ground; G.step(dt); if(!S.ground){air+=dt;to=true;} maxSpin=Math.max(maxSpin,Math.abs(S.spin||0)); maxFlip=Math.max(maxFlip,Math.abs(S.flip||0)); if(to&&S.ground&&air>0.2)break;}
   out.push(`${n.padEnd(28)} air ${air.toFixed(2)} s  spin ${Math.round(maxSpin*57.3)}°  flip ${Math.round(maxFlip*57.3)}°`);}
  return out.join('\n');});
 console.log(r); await b.close();})();
