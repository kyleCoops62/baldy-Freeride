// v49b freeride staples (Kyle 11-27: "more common to go to 3 and 7 and single backflip ... still allow those tricks but make it so you
// have to be more deliberate and hold down the buttons for longer"). On every test-map kicker, a spin held for a short time (wind-up
// only) must land a 360, a medium hold (into the air) a 720 where the air allows it, and only a long hold anything else (540 switch,
// 900, 1080); a short back hold lands one backflip, a long one may go further. Every case has to land (no crash).
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/staples.mjs     env KICK=L,XL
export default async G=>{G.FEEL.holdRot=0; globalThis.__EV("SIM").pace=0; /* v66: these check the old freeride-staples assist; tests/node/holdrot.mjs checks hold to rotate */const S=G.S,I=G.input,res=[]; G.start('park'); globalThis.__hold=true; let why=''; G.BUS.on('crash',e=>why=e.why);
 const only=(process.env.KICK||'').split(',').filter(Boolean);
 const CASES={spinShort:{spin:0.3},spinMid:{spin:0.85},spinLong:{spin:2.5},flipShort:{flip:0.3},flipLong:{flip:2.5}};
 const ks=G.ED.objs.filter(o=>o.t==='kicker'&&(!only.length||only.some(n=>o.name.endsWith(n))));
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
 const out=[]; let ok=true;
 for(const k of ks)for(const [cn,c] of Object.entries(CASES)){const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot); const u0=-30;
   for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null; S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*18,0,cz*18); S.ground=true; S.crashed=0; S.spin=0;S.flip=0;S.spinV=0;S.flipV=0;S.yawRate=0;S.wind=0;S.spinHold=0;S.flipHold=0; why=''; Object.assign(I,{lean:0,fore:0,crouch:false}); Object.assign(S,{popQ:0,crouch:0,crouchHeld:false});
   let toU=null,air=0,land=false,held=0; const dt=1/240;
   for(let i=0;i<240*10;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt;
     if(toU==null){I.crouch=r>-6&&r<-0.3; const on=r>-6; I.lean=c.spin&&on&&held<c.spin?-1:0; I.fore=c.flip&&r>-2&&held<c.flip?-1:0; if(I.lean||I.fore)held+=dt;}
     else if(!S.ground&&!land){I.crouch=false; I.lean=c.spin&&held<c.spin?-1:0; I.fore=c.flip&&held<c.flip?-1:0; if(I.lean||I.fore)held+=dt;}
     else {I.lean=0;I.fore=0;I.crouch=false;}
     const g0=S.ground; G.step(dt); G.upd(dt);
     if(g0&&!S.ground&&toU==null&&u>-3)toU=u;
     if(!S.ground&&toU!=null){air+=dt; if(process.env.TRACE===cn&&i%24==0)console.log(k.name,"  a",air.toFixed(2),"hold",(S.spinHold||0).toFixed(2),"spin",(S.spin*57.3).toFixed(0),"rate",((S.spinR||0)*57.3).toFixed(0),"sh",(S.shS||1).toFixed(2),"tl",(S.tLand||0).toFixed(2));}
     if(!g0&&S.ground&&toU!=null&&air>0.2){land=true; break;}}
   const sp=Math.round(Math.abs(S.spin)*57.3/90)*90, fl=Math.round(Math.abs(S.flip)*57.3/90)*90, crash=S.crashed>0?(why||'crash'):'';
   let pass=land&&!crash;
   if(cn==='spinShort')pass&&=sp===360; if(cn==='spinMid')pass&&=sp===720||(sp===360&&air<1.3); if(cn==='flipShort')pass&&=fl===360;
   if(!pass)ok=false;
   out.push(`${(pass?'ok   ':'FAIL ')}${k.name.padEnd(8)} ${cn.padEnd(10)} held ${held.toFixed(2)} s  air ${air.toFixed(2)}  spin ${String(sp).padStart(5)}°  flip ${String(fl).padStart(4)}° ${crash}`);}
 console.log(out.join('\n')); console.log(ok?'PASS freeride staples':'FAIL freeride staples'); return ok;};
