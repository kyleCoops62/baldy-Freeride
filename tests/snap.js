// upper-body snaps linking turns: 60 Hz trace of root angular speed and torso twist/roll speed while linking full-lean turns; reports peaks and their ratio to the median (a snap = a spike)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://localhost:8765/'+(process.env.PAGE||'baldy.html')+'?map=test'); await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate((AIRV)=>{const process={env:{AIR:AIRV}}; const G=__game,S=G.S,I=G.input; G.start('summit'); window.__hold=true; const lane=G.LINES().lines.find(l=>/Blue/.test(l.t));
  S.pos.set(lane.top[0],0,lane.top[1]+40); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,12); S.ground=true; S.crashed=0;
  const q0=G.skier.quaternion.clone(), rootW=[], twW=[], chW=[], dt=1/60; let ptw=null,pch=null;
  for(let f=0;f<60*6;f++){I.lean=(process.env.AIR||S.ground)?((Math.floor(f/(60*0.75))%2)?-1:1):0; for(let k=0;k<6;k++)G.step(dt/6); G.upd(dt);
    const q=G.skier.quaternion; const d=q0.angleTo(q)/dt; q0.copy(q); if(f>30)rootW.push(d); if(f>30&&d>8&&(window.__ev=(window.__ev||[])).length<8)window.__ev.push(`f${f} root ${d.toFixed(1)} lean ${S.lean.toFixed(2)} vis ${(S.visLean||0).toFixed(2)} yaw ${(S.yawRate||0).toFixed(2)} psi ${S.psi.toFixed(2)} sw ${S.swRide} gnd ${S.ground} air ${S.airT.toFixed(2)} sl ${(S.sinceLand||0).toFixed(2)}`); const B=S.fluid; if(B){if(ptw!==null&&f>30){twW.push(Math.abs(B.tw-ptw)/dt); chW.push(Math.abs((B.ch??0)-pch)/dt);} ptw=B.tw; pch=B.ch??0;}}
  const st=a=>{const s=a.slice().sort((x,y)=>x-y); const med=s[s.length>>1], pk=s[s.length-1], p99=s[Math.floor(s.length*0.99)]; return `median ${med.toFixed(2)} p99 ${p99.toFixed(2)} peak ${pk.toFixed(2)} rad/s (peak/median ${(pk/Math.max(1e-3,med)).toFixed(1)})`;};
  return (window.__ev||[]).join('\n')+'\nroot '+st(rootW)+'\ntwist '+st(twW)+'\nchest roll '+st(chW);},process.env.AIR||'');
 console.log(r); await b.close();})();
