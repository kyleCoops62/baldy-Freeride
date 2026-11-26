// speedcheck: the v35b speed check (38b_speed_check), Kyle 11-26 "a little hip turn that helps bleed off speed". On a groomed pitch at
// 15 m/s: a tap of X takes off a little speed and a held check more, the path keeps going the same way (within 6°), the skis swing back to
// the path after you let go, the skid shows (for spray and sound), it is gentle next to a full stop (under 4 m/s² while held), it does
// nothing when you are barely moving, the tails swing out downhill when you are not leaning, and it is the same at 30 and 240 fps.
// MAP=test node tests/node/run.mjs tests/node/speedcheck.mjs
export default async G=>{const S=G.S,I=G.input,THREE=G.THREE,F=G.FEEL; G.start('park'); globalThis.__hold=true; let ok=true; const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k]; const p0=S.pos.clone();
  const n=G.normalAt(p0.x,p0.z,new THREE.Vector3()), fall=Math.atan2(n.x,n.z), psi0=fall+0.5; const MPH=2.23694;
  const run=(v,hold,fps=60,secs=2.5,lean=0)=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; S.pos.copy(p0); S.psi=psi0;
    S.vel.set(Math.sin(psi0)*v,0,Math.cos(psi0)*v); S.ground=true; S.crashed=0; S.yawRate=0; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false; Object.assign(I,{lean,fore:0,crouch:false,grab:false,analog:false,check:false});
    const dt=1/fps; let t=0, maxSkid=0, maxOff=0, side=0, prevV=v, maxDec=0, path0=null, pathMax=0; const h0=Math.atan2(S.vel.x,S.vel.z);
    for(let i=0;i<secs*fps;i++){I.check=t>=0.2&&t<0.2+hold; G.loopStep(dt); t+=dt; const sp=S.vel.length(); if(I.check){maxSkid=Math.max(maxSkid,S.skid); if(Math.abs(S.chkOff||0)>maxOff){maxOff=Math.abs(S.chkOff); side=Math.sign(S.chkOff);}}
      if(t>0.2&&t<0.2+Math.min(hold,0.6)){ /* the first 0.6 s of the check (later the park's own speed-check zone before a kicker can brake you) */const dd=(prevV-sp)/dt; if(dd>maxDec){maxDec=dd; if(process.env.TRACE)console.log("dec",t.toFixed(3),dd.toFixed(1),S.ground,S.chk);}} prevV=sp; if(t>0.2&&t<0.2+hold+0.6){const hh=Math.atan2(S.vel.x,S.vel.z), d=Math.abs(Math.atan2(Math.sin(hh-h0),Math.cos(hh-h0)))*180/Math.PI; pathMax=Math.max(pathMax,d);}}
    const vh=Math.atan2(S.vel.x,S.vel.z); return {sp:S.vel.length(), gap:Math.abs(Math.atan2(Math.sin(S.psi-vh),Math.cos(S.psi-vh)))*180/Math.PI, maxSkid, maxOff:maxOff*180/Math.PI, side, maxDec, pathMax, crashed:S.crashed, off:S.chkOff||0};};
  const base=run(15,0), tap=run(15,0.35), hold=run(15,1.2);
  const lt=base.sp-tap.sp, lh=base.sp-hold.sp;
  say(lt>0.4&&lt<2.5&&!tap.crashed,`a tap (0.35 s) takes off ${(lt*MPH).toFixed(1)} mph (${base.sp.toFixed(1)} → ${tap.sp.toFixed(1)} m/s)`);
  say(lh>lt*1.8&&hold.sp>base.sp*0.5&&!hold.crashed,`holding it 1.2 s takes off ${(lh*MPH).toFixed(1)} mph and you keep going at ${(hold.sp*MPH).toFixed(0)} mph`);
  say(hold.pathMax<6,`the path keeps going the same way (bends ${hold.pathMax.toFixed(1)}° at most)`);
  say(hold.maxOff>F.chkAngle*0.95&&hold.maxOff<F.chkAngle*1.05,`the skis turn ${hold.maxOff.toFixed(0)}° across (a little hip turn, not a hockey stop)`);
  say(Math.abs(hold.off)<1e-6&&hold.gap<3,`they swing back after you let go (${hold.gap.toFixed(1)}° off the path)`);
  say(hold.maxSkid>2,`the skid shows for spray and sound (${hold.maxSkid.toFixed(1)} m/s sideways)`);
  say(hold.maxDec<4,`gentle: at most ${hold.maxDec.toFixed(1)} m/s² while held`);
  const slow=run(0.5,0.2); say(slow.maxOff===0,'does nothing when you are barely moving (under 2 m/s)');
  // tails out downhill: the tips end up pointing a touch up the hill (heading closer to across the slope than the path)
  const dn=new THREE.Vector3(n.x,0,n.z).normalize(), r=new THREE.Vector3(-Math.cos(psi0),0,Math.sin(psi0)), want=Math.sign(r.dot(dn))||1; say(hold.side===want,`with no lean the tails swing out downhill (side ${hold.side}, wanted ${want})`);
  const L=run(15,0.6,60,2.5,1); say(L.side===-1,'leaning right swings them the way a right turn would');
  const a=run(15,0.6,240), b=run(15,0.6,30); say(Math.abs(a.sp-b.sp)<0.05,`same at 240 and 30 fps (${a.sp.toFixed(3)} vs ${b.sp.toFixed(3)} m/s)`);
  console.log(ok?'PASS speed check':'FAIL speed check'); return ok;};
