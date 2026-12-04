// steep38 (Fix list 1.6.1, weak item "a scripted rider can't ski a 38° pitch cleanly"): a closed-loop rider links turns down the 38°
// test lane (lane 10, tmGo(9)) like a steep-skiing freerider: short turns that swing the skis STEER° across the fall line and back.
// Pass checks over 10 linked turns: no crash; the drawn chest holds the fall line (median off it <= CHEST°); the edges hold (median
// sideways slide <= SKID m/s while the skis are across the hill); speed stays under VMAX m/s. Main before Fix list 1.6.1: crashed after 4
// turns at 21 m/s (a skidding ski got 92% of its scrubbed speed back as if it were carving). Log only: the longest skidded finish (WASH s).
// MAP=test NODE_OPTIONS=--max-old-space-size=8000 node tests/node/run.mjs tests/node/steep38.mjs
export default async G=>{const S=G.S,X=globalThis.__X,I=G.input,T=G.THREE; let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
  const STEER=Number(process.env.STEER||55), VCHK=Number(process.env.VCHK??0), CHEST=30, SKID=3.0, WASH=0.6, VMAX=19, TURNS=10;
  X.tmGo(9); for(let k=0;k<30;k++)G.loopStep(1/60);
  const fallAt=()=>{const x=S.pos.x,z=S.pos.z; return Math.atan2((G.H(x-1,z)-G.H(x+1,z))/2,(G.H(x,z-1)-G.H(x,z+1))/2);};
  const ang=(a)=>Math.atan2(Math.sin(a),Math.cos(a))*57.2958;
  const fall0=fallAt(); S.psi=fall0; S.vel.set(Math.sin(fall0)*4,0,Math.cos(fall0)*4); Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,analog:false,check:false});
  let side=1, turns=0, crashed=false, vmax=0, wash=0, washMax=0, t=0; const chest=[], skid=[]; const z0=S.pos.z;
  const q=new T.Quaternion(), ax=new T.Vector3();
  while(turns<TURNS&&t<45){const fall=fallAt(), rel=ang(S.psi-fall), tgt=side*STEER;
    I.lean=Math.max(-1,Math.min(1,(tgt-rel)/-12)); /* lean>0 = D: steers psi down (see slowturn: want=-sign(L)) */
    {const sp=Math.hypot(S.vel.x,S.vel.z); I.check=VCHK>0&&sp>VCHK&&side*rel>STEER*0.5;} /* a steep skier scrubs speed at the end of each turn with a speed check (X) */
    if(side*rel>=STEER-8){side=-side; turns++;}
    G.loopStep(1/60); t+=1/60; if(process.env.TRACE&&Math.round(t*60)%15===0)console.log(`t ${t.toFixed(2)} rel ${rel.toFixed(0)} tgt ${tgt} lean ${I.lean.toFixed(2)} sp ${Math.hypot(S.vel.x,S.vel.z).toFixed(1)} skid ${(S.skid||0).toFixed(1)} edge ${(S.lean||0).toFixed(2)} gnd ${S.ground}`); if(S.crashed){crashed=true; break;}
    const sp=Math.hypot(S.vel.x,S.vel.z); if(t>2)vmax=Math.max(vmax,sp);
    if(Math.abs(rel)>25&&S.ground&&!(S.chk>0)){skid.push(S.skid); if(S.skid>SKID*1.5){wash+=1/60; washMax=Math.max(washMax,wash);} else wash=0;}
    if(t>2&&G.rider&&G.rider.torso){G.rider.root.updateMatrixWorld(true); ax.set(1,0,0).applyQuaternion(G.rider.torso.getWorldQuaternion(q));
      const fx=Math.sin(fall),fz=Math.cos(fall); chest.push(Math.abs(90-Math.acos(Math.max(-1,Math.min(1,(ax.x*fx+ax.z*fz)/Math.hypot(ax.x,ax.z))))*57.2958));}}
  const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:NaN, p90=a=>a.length?[...a].sort((x,y)=>x-y)[Math.floor(a.length*0.9)]:NaN;
  console.log(`38° lane: ${turns} turns in ${t.toFixed(1)} s, ${Math.abs(S.pos.z-z0).toFixed(0)} m down; vmax ${vmax.toFixed(1)} m/s; chest off the fall line median ${med(chest).toFixed(0)}° p90 ${p90(chest).toFixed(0)}°; skid median ${med(skid).toFixed(2)} p90 ${p90(skid).toFixed(2)} m/s, longest wash ${washMax.toFixed(2)} s`);
  say(!crashed,`no crash${crashed?` (crashed after ${turns} turns, ${t.toFixed(1)} s)`:''}`);
  say(turns>=TURNS,`${TURNS} linked turns (got ${turns})`);
  say(med(chest)<=CHEST,`chest holds the fall line: median ${med(chest).toFixed(0)}° off it (<= ${CHEST}°)`);
  say(med(skid)<=SKID,`the edges hold most of the way round: median sideways slide ${med(skid).toFixed(2)} m/s (<= ${SKID})`);
  console.log(`log only (still weak, Fix list 1.6.1): longest skidded finish ${washMax.toFixed(2)} s (a crisp steep turn would be <= ${WASH} s); the turns are long arcs, not quick pivots`);
  say(vmax<=VMAX,`linked turns hold the speed: under ${VMAX} m/s (about 42 mph) all the way down (max ${vmax.toFixed(1)})`);
  console.log(ok?'PASS steep 38° linked turns':'FAIL steep 38° linked turns'); return ok;};
