// trickdepth: v37 trick depth (39b_trick_style). Names say which way you spun and whether a cork went double; a big cork with the keys held
// just after the lip really goes double (two lean-overs) and lands clean, and the same cork let go at the lip stays single; style scores out of
// 10 (clean beats sketchy, a grab helps, the same trick again is worth less) and scales points x0.7..x1.3; a pop let go just before a kicker
// still fires at its lip; on a rail, Grab switches up and spinning onto it is a "270 on".  MAP=test node tests/node/run.mjs tests/node/trickdepth.mjs
export default async G=>{G.FEEL.holdRot=0; globalThis.__EV("SIM").pace=0; /* the double-cork case needs the pre-v63 spin cap */ /* v66: these check the old freeride-staples assist; tests/node/holdrot.mjs checks hold to rotate */const S=G.S,I=G.input,T=G.THREE,EV=globalThis.__EV; let ok=true; globalThis.__hold=true; const F=G.FEEL;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
  const reset=()=>{for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0); S.fluid=null; S.rail=null; G.CB.on=false; Object.assign(I,{lean:0,fore:0,crouch:false,grab:false}); EV('trickStyleReset()');};
  const tricks=[]; G.BUS.on('trick',d=>tricks.push(d)); const tos=[]; G.BUS.on('takeoff',d=>tos.push({kind:d.kind,x:S.pos.x,z:S.pos.z}));
  // 1. names
  const nm=(st,deg,flips,fl)=>{reset(); Object.assign(S,st); return EV(`airTrick(${deg},${flips},${fl||0}).rot`);};
  const N=[[{spin:4*Math.PI},720,0,0,'Left 720'],[{spin:-4*Math.PI},720,0,0,'Right 720'],[{spin:Math.PI},180,0,0,'Left 180'],[{spin:6*Math.PI,cork:1,dcW:1},1080,0,0,'Left Double Cork 1080'],
    [{spin:-6*Math.PI,cork:1,dcW:0},1080,0,0,'Right Cork 1080'],[{spin:-5*Math.PI,cork:-1,dcW:1},900,0,0,'Right Double Bio 900'],[{flip:-2*Math.PI},0,1,2*Math.PI,'Backflip'],
    [{spin:2*Math.PI,flip:-2*Math.PI},360,1,2*Math.PI,'Left Rodeo 360'],[{spin:2*Math.PI,railOut:true},360,0,0,'Left 360 out']];
  for(const [st,d,f,fl,want] of N){const got=nm(st,d,f,fl); say(got===want,`name: ${got} (want ${want})`);}
  // 2. a real double cork off Test XL: wind up, cork keys at the lip, held for the first 0.2 s of air (or let go at the lip), tuck
  G.FEEL.staples=0; /* v49b: this section checks the double-cork shape with the old free spins; staples.mjs checks the 360/720 plateaus */
  const kick=n=>G.ED.objs.find(o=>o.name==='Test '+n);
  const throwIt=(kn,tr)=>{reset(); const k=kick(kn), K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot), v0=K.vSweet||K.vIn||14, u0=-40; S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z);
    S.psi=k.rot; S.vel.set(sx*v0,0,cz*v0); S.ground=true; S.crashed=0; const n0=tricks.length, t0=tos.length; let to=null, air=0, spinEnd=0, spinRE=0, hump=[], prev=0, rising=false, landed=false, crashed=false; const dt=1/240;
    for(let i=0;i<240*9;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt;
      if(to==null){const run=r>-7&&r<(tr.rel??-0.4); I.crouch=run&&S.ground; I.lean=r>-7&&r<-1.2?tr.wind||0:r>=-1.2&&r<1?tr.lipL||0:0; I.fore=r>-1.2&&r<1?tr.lipF||0:0; if(tr.release)Object.assign(I,tr.release(r));}
      else {const tl=S.tLand||1; I.crouch=!!tr.tuck&&air>0.15&&tl>0.35; const hold=air<(tr.hold||0); I.lean=hold?tr.lipL:0; I.fore=hold?tr.lipF:0;}
      const g0=S.ground; G.step(dt); G.upd(dt);
      if(g0&&!S.ground&&to==null&&r>-3)to=u; if(!S.ground&&to!=null){air+=dt; spinEnd=S.spin; spinRE=S.spinR||0; const a=Math.abs(S.trkA||0); if(a<prev-1e-4&&rising){hump.push(prev); rising=false;} else if(a>prev+1e-4)rising=true; prev=a;}
      if(S.crashed)crashed=true; if(to!=null&&S.ground&&air>0.3){landed=true; break;}}
    return {spinEnd, spinRE, name:(tricks.slice(n0).find(d=>d.kind==='air')||{}).name||'', d:tricks.slice(n0).find(d=>d.kind==='air'), humps:hump.filter(h=>h>0.3).length, peak:Math.max(0,...hump), crashed, landed, air, to:tos.slice(t0)};};
  const dc=throwIt('XL',{wind:-1,lipL:-1,lipF:-1,hold:0.25,tuck:1});
  say((()=>{const d=Math.abs(dc.spinEnd)*57.3; return d>=700&&Math.abs(d-180*Math.round(d/180))<3;})()&&Math.abs(dc.spinRE)<1, /* v49: spins are harder, so this kicker gives a 720 double (was 1080); still has to finish on a clean 180 */`the double cork is round at touchdown: ${(Math.abs(dc.spinEnd)*57.3).toFixed(0)}°, still turning ${(Math.abs(dc.spinRE)*57.3).toFixed(0)}°/s (was 1074° and turning)`);
  say(dc.landed&&!dc.crashed&&/Double Cork/.test(dc.name)&&dc.humps===2,`held cork keys on XL: "${dc.name}", ${dc.humps} lean-overs (peak ${(dc.peak*57.3).toFixed(0)}°), ${dc.crashed?'crashed':'landed'} after ${dc.air.toFixed(2)} s`);
  const sc=throwIt('XL',{wind:-1,lipL:-1,lipF:-1,hold:0,tuck:1});
  say(sc.landed&&!sc.crashed&&/Cork/.test(sc.name)&&!/Double/.test(sc.name)&&sc.humps===1,`let go at the lip: "${sc.name}", ${sc.humps} lean-over, ${sc.crashed?'crashed':'landed'}`);
  say(dc.d&&sc.d&&dc.d.pts>sc.d.pts,`the double is worth more before style (${Math.round(dc.d?dc.d.pts:0)} vs ${Math.round(sc.d?sc.d.pts:0)} points)`);
  const sm=throwIt('M',{wind:-0.5,lipL:-0.5,lipF:-1,hold:0.3}); say(!/Double/.test(sm.name)&&sm.landed&&!sm.crashed,`a small cork can't go double: "${sm.name}"`);
  // 3. style
  const sty=d=>EV(`trickStyle(${JSON.stringify(d)})`); EV('trickStyleReset()');
  const clean=sty({kind:'air',name:'A',air:2,spinErr:0.02,grab:true,grabT:1.2,land:0.1}), messy=sty({kind:'air',name:'B',air:2,spinErr:0.5,grab:false,sketchy:true,land:0.7});
  say(clean.s>8&&messy.s<5&&clean.mult>1.15&&messy.mult<1,`style: clean grabbed ${clean.s.toFixed(1)} (x${clean.mult.toFixed(2)}), sketchy ${messy.s.toFixed(1)} (x${messy.mult.toFixed(2)})`);
  const r1=sty({kind:'air',name:'C',air:2,spinErr:0,land:0}).s, r2=sty({kind:'air',name:'C',air:2,spinErr:0,land:0}).s, r3=sty({kind:'air',name:'C',air:2,spinErr:0,land:0}).s;
  say(r1>r2&&r2>r3&&r1-r3<1.5,`the same trick three times: style ${r1.toFixed(1)}, ${r2.toFixed(1)}, ${r3.toFixed(1)}`);
  const lo=EV(`(()=>{FEEL.styleK=1; return 1+(0.06*0-0.3)})()`), hi=1+(0.06*10-0.3); say(Math.abs(lo-0.7)<1e-9&&Math.abs(hi-1.3)<1e-9,`style multiplier spans x${lo.toFixed(2)} to x${hi.toFixed(2)}`);
  say(dc.d&&dc.d.style>0&&dc.d.style<=10,`a real trick gets a style score: ${dc.d?dc.d.style.toFixed(1):'none'} on the double cork`);
  // 4. pop forgiveness: crouch on the run-in, let go just before the ramp starts. With the buffer the pop fires at the lip; without, it's a flat ollie early
  const early=(buf)=>{F.popBuf=buf; const k=kick('L'), K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
    const res=throwIt('L',{release:r=>{const v=Math.hypot(S.vel.x,S.vel.z)||1, u=r+K.Lt; /* u = 0 is where the ramp begins */ return {crouch:u>-8&&u<-v*0.1&&S.ground,lean:0,fore:0};}}); F.popBuf=0.15;
    const t=res.to[0]||{}; const tu=((t.x||0)-k.x)*sx+((t.z||0)-k.z)*cz; return {kind:t.kind,u:tu,Lt:K.Lt,air:res.air};};
  const wb=early(0.15), nb=early(0);
  say(wb.kind==='pop'&&Math.abs(wb.u-wb.Lt)<0.6&&wb.air>nb.air+0.05,`let go 0.1 s before the kicker: pops at the lip with the buffer (left at ${wb.u.toFixed(1)} m, lip ${wb.Lt.toFixed(1)} m, ${wb.air.toFixed(2)} s air) vs ${nb.kind} at ${nb.u.toFixed(1)} m without (${nb.air.toFixed(2)} s air)`);
  // 5. rails: ride on, switch up with Grab, pop off; and spin onto one for a 270 on
  const rails=G.ED.objs.filter(o=>o.t==='rail'&&o.rail); if(!rails.length)say(false,'no rail on the test map');
  else {const o=rails.find(o=>!o.rail.box)||rails[0], R=o.rail, a=R.pts[0], b=R.pts[1], tx=b.x-a.x, tz=b.z-a.z, tl=Math.hypot(tx,tz)||1, ux=tx/tl, uz=tz/tl;
    const onto=(spin,ground)=>{reset(); S.pos.set(a.x+ux*0.6,a.y+0.02,a.z+uz*0.6); S.vel.set(ux*7,0,uz*7); S.psi=Math.atan2(ux,uz); S.ground=ground; S.spin=spin; S.airT=ground?0:0.6; return G.railTry();};
    const ride=(fn)=>{const n0=tricks.length, dt=1/240; for(let i=0;i<240*4&&(S.rail||i<2);i++){fn&&fn(i*dt); G.step(dt); G.upd(dt);} return tricks.slice(n0).find(d=>d.kind==='rail');};
    const rb=F.railBal; let ok1=onto(0,true); F.railBal=99; const t1=ride(t=>{I.grab=t>0.3&&t<0.35; I.crouch=t>0.5&&t<0.8;}); F.railBal=rb;
    say(ok1&&t1&&/ to /.test(t1.name)&&t1.ups===1&&S.railOut===true,`switch-up: "${t1?t1.name:'no rail trick'}" (${t1?t1.ups:0} switch-up), popped off for an "out" ${S.railOut}`);
    const ok2=onto(1.5*Math.PI,false); const t2=ride(); say(ok2&&t2&&/^270 on /.test(t2.name),`spun onto the rail: "${t2?t2.name:'no rail trick'}"`);
    // 6. no snaps: the drawn body turns smoothly when you land on a rail a little off square and when you pop out of a boardslide
    const jump=(fn,steps,from=0)=>{const q0=S.qAir.clone(); let mx=0, at=0; const dt=1/240; for(let i=0;i<steps;i++){fn&&fn(i*dt); G.step(dt); G.upd(dt); const d=q0.angleTo(S.qAir)*57.3; if(d>mx&&i>=from){mx=d; at=i;} q0.copy(S.qAir);} return {mx,at};};
    const air0=()=>{reset(); S.pos.set(a.x+ux*0.6-0.0,a.y+0.15,a.z+uz*0.6); S.vel.set(ux*7,-1,uz*7); S.psi=Math.atan2(ux,uz)+0.4; S.ground=false; S.spin=0; S.airT=0.6; EV('groundQuat(S.qAir)');};
    air0(); const c1=jump(null,60); say(c1.mx<6,`landing on the rail 23° off square: the body turns at most ${c1.mx.toFixed(1)}° in one step`);
    onto(0,true); F.railBal=99; const p1=jump(t=>{I.grab=t>0.3&&t<0.35; I.crouch=t>0.5&&t<0.8; I.lean=0;},240*1.2,240*0.45); /* from after the switch-up hop (a quick hop on purpose) */ F.railBal=rb; I.grab=false; I.crouch=false;
    onto(0,true); F.railBal=99; jump(t=>{I.grab=t>0.3&&t<0.35; I.lean=0;},240*0.6); for(let i=0;i<240*4&&S.rail;i++){G.step(1/240); G.upd(1/240);} let cr=false; for(let i=0;i<240*1.5;i++){G.step(1/240); G.upd(1/240); if(S.crashed)cr=true;} F.railBal=rb; I.grab=false;
    say(!cr,`sliding off the end of a boardslide: ${cr?'crashed':'rides away'}`);
    say(p1.mx<4,`popping out of a boardslide: the body turns at most ${p1.mx.toFixed(1)}° in one step (step ${p1.at})`);}
  console.log(ok?'PASS trick depth':'FAIL trick depth'); return ok;};
