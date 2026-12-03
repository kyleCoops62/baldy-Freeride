// v93 air shape: what the drawn body does through the air on a park kicker (M by default, env KICK). Checks the old GAME_PLAN air-trick weak items:
// (1) the drawn body shows the landing assist's tuck and open (legacy holdRot 0: B.shT while it tucks, B.shO before touchdown);
// (2) a backflip that finishes early does not float open for the rest of the air: the legs stay compact (B.c) until the landing reach;
// (3) spins held to touchdown stay at real rates (M kicker: no 1080; holdRot spins cap at spinTop) and land.
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/airshape.mjs   env HOLDROT=0|1 VERBOSE=1
export default async G=>{const S=G.S,I=G.input; G.start('park'); globalThis.__hold=true; if(process.env.HOLDROT!==undefined)G.FEEL.holdRot=+process.env.HOLDROT;
 const only=(process.env.KICK||'M').split(',');
 const k=G.ED.objs.find(o=>o.t==='kicker'&&only.some(n=>o.name.endsWith(n)))||G.ED.objs.find(o=>o.t==='kicker'); const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const kk of Object.keys(S))if(prim(S[kk]))S0[kk]=S[kk];
 function ride(plan){ for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null; S.hs=null; const u0=-30;
  S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*14,0,cz*14);
  let toU=null,air=0; const dt=1/240, log=[];
  for(let i=0;i<240*10;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt; const t=toU==null?null:air;
    const inp=plan(r,t); I.crouch=toU==null&&r>-6&&r<-0.3; I.lean=inp.lean||0; I.fore=inp.fore||0;
    const g0=S.ground; G.step(dt); G.upd(dt);
    if(g0&&!S.ground&&toU==null&&u>-3)toU=u;
    if(!S.ground&&toU!=null){air+=dt; const B=S.fluid||{}; if(i%6===0)log.push({t:air,tl:S.tLand,spin:Math.abs(S.spin)*57.3,flip:Math.abs(S.flip)*57.3,sR:Math.abs(S.spinR||0)*57.3,fR:Math.abs(S.flipR||0)*57.3,c:B.c,tk:B.tk,shT:B.shT,shO:B.shO,shS:S.shS,shF:S.shF});}
    if(!g0&&S.ground&&toU!=null&&air>0.2)break;}
  return {air,log,spin:Math.abs(S.spin)*57.3,flip:Math.abs(S.flip)*57.3,crash:S.crashed>0};}
 const pr=(name,R)=>{console.log(`${name}: air ${R.air.toFixed(2)} s, spin ${R.spin.toFixed(0)}°, flip ${R.flip.toFixed(0)}°${R.crash?' CRASH':''}`); if(process.env.VERBOSE)for(const q of R.log)console.log('  '+Object.entries(q).map(([a,b])=>a+' '+(typeof b==='number'?b.toFixed(2):b)).join(' '));};
 let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
 for(const hr of [0,1]){G.FEEL.holdRot=hr; const tag=hr?'hold-to-rotate':'legacy assist';
  const bf=ride((r,t)=>({fore:(r>-6&&(t==null||t<0.9))?1:0})); pr(tag+' backflip held 0.9 s',bf);
  const done=bf.log.find(q=>q.fR<10&&q.t>0.3), mid=bf.log.filter(q=>q.tl>(G.FEEL.landReach??0.8)&&q.t>0.3);
  say(!bf.crash,`${tag}: backflip lands (flip ${bf.flip.toFixed(0)}°)`);
  say(mid.every(q=>q.c>=0.5),`${tag}: legs stay compact until the landing reach (lowest crouch ${Math.min(...mid.map(q=>q.c)).toFixed(2)} >= 0.5${done?', rotation done at '+(done.t/bf.air*100).toFixed(0)+'% of the air':''})`);
  if(!hr){const pT=Math.max(...bf.log.map(q=>q.shT||0)), pO=Math.max(...bf.log.filter(q=>q.tl<0.4).map(q=>q.shO||0)); say(pT>0.3&&pO>0.5,`${tag}: the body shows the assist's tuck (${pT.toFixed(2)}) and open before touchdown (${pO.toFixed(2)})`);}
  const sp=ride((r,t)=>({lean:(r>-6)?-1:0})); pr(tag+' spin held to touchdown',sp);
  const top=Math.max(...sp.log.map(q=>q.sR)); say(!sp.crash&&sp.spin<900&&top<=560,`${tag}: spin held to touchdown on M: ${sp.spin.toFixed(0)}° at up to ${top.toFixed(0)}°/s (real: no 1080 off an M kicker, <=560°/s)${sp.crash?' CRASH':''}`);}
 console.log(ok?'PASS air shape':'FAIL air shape'); return ok;};
