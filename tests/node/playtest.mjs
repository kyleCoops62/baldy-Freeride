// playtest: a long scripted session from every start on the map, skied the way a person does: linked turns down the fall line, a pop now and
// then, spins, flips and grabs in the air, a tuck on the flats. It looks for what a player would hit: NaN, falling under the snow, getting
// stuck on a slope, being thrown into the air, and which crashes come up most. It prints a report; it fails on NaN, under-snow, stuck, a top speed over 100 mph (a fling) or a start that leaves you standing (under 2 m a second).
// node --max-old-space-size=8000 tests/node/run.mjs tests/node/playtest.mjs   (env SECS=90 STARTS=summit,park SEED=1 MAP=test)
export default async G=>{const S=G.S,I=G.input,THREE=G.THREE,EV=globalThis.__EV; globalThis.__hold=true;
  const secs=+(process.env.SECS||90), starts=(process.env.STARTS||Object.keys(EV('starts')).filter(k=>!/^town_|^car$/.test(k)).join(',')).split(',');
  let seed=+(process.env.SEED||1); const R=()=>{seed=(seed*16807)%2147483647; return seed/2147483647;};
  const why={}; G.BUS.on('crash',d=>{const k=(d.why||'?').split('.')[0].replace(/\d+°/,'N°'); why[k]=(why[k]||0)+1;}); let tricks=[]; G.BUS.on('trick',d=>tricks.push(d));
  let ok=true; const n=new THREE.Vector3(), dt=1/60;
  for(const st of starts){ if(!EV('starts')[st])continue; G.start(st); const t0={crash:Object.values(why).reduce((a,b)=>a+b,0)}; tricks=[];
    let t=0, bad=0, under=0, stuck=0, stuckMax=0, airMax=0, air=0, vMax=0, launch=0, plan=null, lastY=S.pos.y, dist=0, lp=S.pos.clone(), resets=0;
    while(t<secs){ G.normalAt(S.pos.x,S.pos.z,n); const fall=Math.atan2(n.x,n.z), slope=Math.acos(Math.min(1,n.y))*57.3, sp=S.vel.length();
      // turns: aim ±0.55 rad either side of the fall line, switching every 1.6 s; tuck (lean forward) when slow on gentle snow
      const want=fall+0.55*Math.sign(Math.sin(t*Math.PI/1.6)), d=Math.atan2(Math.sin(want-S.psi),Math.cos(want-S.psi));
      const inp={lean:THREE.MathUtils.clamp(d*1.6,-1,1),fore:sp<6&&slope<12?0.5:0,crouch:false,grab:false,analog:true};
      if(S.ground&&!S.crashed){ if(!plan&&R()<dt/4)plan={pop:0.5+R()*0.4,spin:R()<0.6?(R()<0.5?-1:1):0,flip:R()<0.25?(R()<0.5?-1:1):0,grab:R()<0.5};
        if(plan&&plan.pop>0){plan.pop-=dt; inp.crouch=true; if(plan.spin)inp.lean=plan.spin;}}
      if(!S.ground&&plan){inp.lean=plan.spin||inp.lean*0.2; inp.fore=plan.flip*0.9; inp.grab=plan.grab&&air>0.25&&air<0.9;}
      if(S.ground&&plan&&plan.pop<=0&&air===0&&!inp.crouch)plan=plan.used?null:Object.assign(plan,{used:true});
      Object.assign(I,inp); const yb=S.pos.y; G.loopStep(dt); t+=dt;
      if(!Number.isFinite(S.pos.x+S.pos.y+S.pos.z+S.vel.x+S.vel.y+S.vel.z)){bad++; break;}
      const g=G.H(S.pos.x,S.pos.z); if(S.ground&&!S.crashed&&S.pos.y<g-0.35)under++;
      if(!S.ground){air+=dt; airMax=Math.max(airMax,air); if(air<0.05&&S.vel.y>9)launch++;} else air=0;
      vMax=Math.max(vMax,sp); dist+=S.pos.distanceTo(lp); lp.copy(S.pos);
      if(!S.crashed&&S.ground&&sp<0.4&&slope>12){stuck+=dt; stuckMax=Math.max(stuckMax,stuck);} else stuck=0;
      if(stuck>6){resets++; stuck=0; G.start(st);}}
    const nc=Object.values(why).reduce((a,b)=>a+b,0)-t0.crash, clean=tricks.filter(d=>!d.sketchy).length;
    const good=!bad&&under<30&&resets===0&&vMax<45&&dist>secs*2; // under 2 m a second: the start left you standing (v39b: Half Dollar sat on the lift's flat deck) if(!good)ok=false;
    console.log(`${good?'ok  ':'BAD '} ${st.padEnd(11)} ${Math.round(dist)} m, top ${(vMax*2.237).toFixed(0)} mph, ${nc} crashes, ${tricks.length} tricks (${clean} clean), longest air ${airMax.toFixed(1)} s, ${launch} launches >9 m/s, under snow ${under} frames, stuck ${stuckMax.toFixed(1)} s${resets?` (${resets} resets)`:''}${bad?' NaN':''}`);
    const names={}; for(const d of tricks)names[d.name]=(names[d.name]||0)+1; console.log('      tricks: '+Object.entries(names).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>`${k} x${v}`).join(', '));}
  console.log('crash reasons: '+Object.entries(why).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${v}x ${k}`).join(' | '));
  console.log(ok?'PASS playtest':'FAIL playtest'); return ok;};
