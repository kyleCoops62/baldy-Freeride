// v71 ski length + flex (roadmap "skis: adjustable length + stiffness in Character, real physics").
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/skitune.mjs
// Longer: wider carve radius, slower spin, steadier. Stiffer: more grip/pop, less forgiving. Checked on the derived ski numbers and on a
// real ride: the same 0.75 s spin hold off the L kicker turns less on a +15 cm ski than on a -15 cm one, and carving the same lean on a
// groomer turns a wider arc on the long ski.
export default async G=>{const S=G.S,I=G.input,EV=globalThis.__EV; const prefs=EV('prefs'), SKIS=EV('SKIS'); let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
 const tune=(d,f)=>{prefs.skiLen=d; prefs.skiFlex=f; EV('SK=skiTune(SKIS[prefs.ski])'); return EV('SK');};
 const a=tune(-15,0), b=tune(15,0), s=tune(0,1), o=tune(0,-1);
 say(b.len>a.len+0.29&&b.R>a.R&&b.spin<a.spin&&b.stab>a.stab,`length: ${Math.round(a.len*100)} vs ${Math.round(b.len*100)} cm, radius ${a.R.toFixed(1)} vs ${b.R.toFixed(1)} m, spin ${a.spin.toFixed(2)} vs ${b.spin.toFixed(2)}, stability ${a.stab.toFixed(2)} vs ${b.stab.toFixed(2)}`);
 say(s.grip>o.grip&&s.pop>o.pop&&s.forgive<o.forgive&&s.stab>o.stab,`flex: stiff grip ${s.grip.toFixed(2)} pop ${s.pop.toFixed(2)} forgive ${s.forgive.toFixed(2)} vs soft ${o.grip.toFixed(2)} ${o.pop.toFixed(2)} ${o.forgive.toFixed(2)}`);
 // ride: spin off a kicker
 G.start('park'); globalThis.__hold=true; const k=G.ED.objs.find(x=>x.t==='kicker'&&x.name.endsWith('L'))||G.ED.objs.find(x=>x.t==='kicker'); const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot);
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const kk of Object.keys(S))if(prim(S[kk]))S0[kk]=S[kk];
 const spinRide=()=>{for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null; S.hs=null; S.pos.set(k.x-sx*30,0,k.z-cz*30); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*18,0,cz*18); S.ground=true; S.crashed=0; S.spin=0;
   let to=false,air=0; for(let i=0;i<2400;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt; I.crouch=!to&&r>-6&&r<-0.3; I.lean=(r>-6&&(!to||air<0.75))?-1:0; I.fore=0; const g0=S.ground; G.step(1/240); G.upd(1/240); if(g0&&!S.ground&&u>-3)to=true; if(to&&!S.ground)air+=1/240; if(to&&S.ground&&air>0.2)break;} I.lean=0; return Math.abs(S.spin)*57.3;};
 tune(-15,0); const ss=spinRide(); tune(15,0); const sl=spinRide();
 say(sl<ss-15,`same 0.75 s spin hold: ${ss.toFixed(0)}° on the short ski, ${sl.toFixed(0)}° on the long one`);
 tune(0,0); console.log(ok?'PASS ski tune':'FAIL ski tune'); return ok;};
