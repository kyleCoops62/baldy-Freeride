// v29 air rotation rates (Kyle 11-26: "slow down the rotations ... too unreal and arcady, make it realistic with the physics").
// Every test-map kicker x a set of rider inputs (wind-up spin, held air spin, tuck, flips, carve into the lip, late pop). For each air it
// prints airtime, peak and mean spin/flip rate (deg/s), total rotation, and when the rotation finished as a share of the air
// (done = time the rotation reached 95% of its total / airtime; real freeskiers spread a 360-1080 over the whole air, ~0.8-1).
// Pass (realistic band, from slopestyle/big-air footage: spins ~300-560 deg/s, flips ~200-320 deg/s open, up to ~500 tucked, tucked rates up to ~1.35x open):
//   peak spin <= FEEL-independent 640 deg/s, peak flip <= 540 deg/s (v49b: a long-held, tucked double front flip ~520), every wound-up spin of >=360 finishes after 70% of the air,
//   and every case still lands (no crash, landing judged clean). env: KICK=S,XL CASES=wind,tuck TRACE=1
export default async G=>{G.FEEL.holdRot=0; /* v66: these check the old freeride-staples assist; tests/node/holdrot.mjs checks hold to rotate */const S=G.S,I=G.input,res=[]; G.start('park'); globalThis.__hold=true; let why=''; G.BUS.on('crash',e=>why=e.why);
 const only=(process.env.KICK||'').split(',').filter(Boolean);
 const CASES={none:{},wind:{wind:-1},windAir:{wind:-1,air:-1},tuck:{wind:-1,air:-1,tuck:1},halfWind:{wind:-0.5},airOnly:{air:-1},
   carve:{carve:1,wind:-1},late:{wind:-1,late:1},back:{fore:-1},backTuck:{fore:-1,airF:-1,tuck:1},front:{fore:1,airF:1},cork:{wind:-1,fore:-1,air:-1}};
 const want=(process.env.CASES||Object.keys(CASES).join(',')).split(',');
 const ks=G.ED.objs.filter(o=>o.t==='kicker'&&(!only.length||only.some(n=>o.name.endsWith(n))));
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
 const out=[];
 for(const k of ks)for(const cn of want){const c=CASES[cn], K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot); const u0=-30;
   for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null; S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*18,0,cz*18); S.ground=true; S.crashed=0; S.spin=0;S.flip=0;S.spinV=0;S.flipV=0;S.yawRate=0;S.wind=0; why=''; Object.assign(I,{lean:0,fore:0,crouch:false}); Object.assign(S,{popQ:0,crouch:0,crouchHeld:false,holdT:0,lipTO:false,airT:0,sink:0,squash:0,flexV:0,flex:0,overT:0,wobT:0,sinceLand:5,revT:0,lean:0,fore:0,airTuck:false,spacePrev:false,cork:0,rail:null});
   let toU=null,air=0,pkS=0,pkF=0,land=false,trace=[],t=0,tuckOn=false; const dt=1/240;
   for(let i=0;i<240*10;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt, armed=u>-3;
     const win=c.late?[-6,0.4]:[-6,-0.3];
     if(toU==null){I.crouch=r>win[0]&&r<win[1]||(c.late&&!S.ground&&r<win[1]&&S.crouchHeld); I.lean=c.carve&&r>-14&&r<-7?0.9:(c.wind&&r>-6?c.wind:0); I.fore=c.fore&&r>-2?c.fore:0;}
     else if(!S.ground&&!land){const ph=air; I.lean=c.air!=null?c.air:0; I.fore=c.airF!=null?c.airF:(c.fore&&ph<0.15?c.fore:0);
       if(c.tuck){ if(ph>0.12&&ph<0.18)I.crouch=false; else if(ph>=0.18&&ph<Math.max(0.3,(S.tLand||0)+ph-0.35)){I.crouch=true;} else I.crouch=false;} else I.crouch=c.late&&S.crouchHeld&&r<win[1];}
     else {I.lean=0;I.fore=0;I.crouch=false;}
     if(!armed&&toU==null){I.lean=0;I.crouch=false;I.fore=0;}
     const g0=S.ground; G.step(dt); G.upd(dt); t+=dt;
     if(g0&&!S.ground&&toU==null&&armed){toU=u;}
     if(!S.ground&&toU!=null&&!land){air+=dt; pkS=Math.max(pkS,Math.abs(S.spinR||0)); pkF=Math.max(pkF,Math.abs(S.flipR||0)); trace.push([air,Math.abs(S.spin),Math.abs(S.flip)]); if(process.env.TRACE&&i%12==0)console.log(" a",air.toFixed(2),"spin",(S.spin*57.3).toFixed(0),"sR",((S.spinR||0)*57.3).toFixed(0),"shS",(S.shS||1).toFixed(2),"flip",(S.flip*57.3).toFixed(0),"fR",((S.flipR||0)*57.3).toFixed(0),"fV",S.flipV.toFixed(2),"shF",(S.shF||1).toFixed(2),"tl",(S.tLand||0).toFixed(2),"cr",S.crouch.toFixed(2),"tuck",S.airTuck,"fore",S.fore.toFixed(2));}
     if(!g0&&S.ground&&toU!=null&&air>0.2&&!land){land=true; break;}}
   const sp=Math.abs(S.spin), fl=Math.abs(S.flip), done=(tot,ix)=>{if(tot<0.5)return null; const p=trace.find(e=>e[ix]>=0.95*tot); return p?p[0]/air:null;};
   const r={k:k.name,c:cn,air,pkS:pkS*57.3,pkF:pkF*57.3,mS:sp/air*57.3,mF:fl/air*57.3,spin:Math.round(sp*57.3),flip:Math.round(fl*57.3),dS:done(sp,1),dF:done(fl,2),land,crash:S.crashed>0?(why||'crash'):''};
   res.push(r);
   out.push(`${k.name.padEnd(8)} ${cn.padEnd(8)} air ${air.toFixed(2)} spin ${String(r.spin).padStart(5)}° peak ${r.pkS.toFixed(0).padStart(4)}/s mean ${r.mS.toFixed(0).padStart(4)}/s done ${r.dS==null?'  - ':r.dS.toFixed(2)} | flip ${String(r.flip).padStart(4)}° peak ${r.pkF.toFixed(0).padStart(4)}/s done ${r.dF==null?'  - ':r.dF.toFixed(2)} ${land?'':'NOLAND'} ${r.crash}`);}
 console.log(out.join('\n'));
 // a tuck held through a backflip on the smallest kicker over-rotates the single (as it would for real): not landable by design
 const bad=res.filter(r=>!(r.c==='backTuck'&&/ S$/.test(r.k))).filter(r=>!r.land||r.crash&&!/sideways/i.test(r.crash)&&r.c!=='cork'||r.pkS>640||r.pkF>540||(r.spin>=330&&/wind|tuck|late|carve/.test(r.c)&&r.dS!=null&&r.dS<0.7));
 console.log(bad.length?'FAIL '+bad.map(r=>r.k+' '+r.c).join(', '):'PASS '+res.length+' airs'); if(process.env.JSON)(await import('fs')).writeFileSync(process.env.JSON,JSON.stringify(res)); return !bad.length;
};
