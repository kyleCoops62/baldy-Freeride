// ---------- sound one-shots + world: landings, pops, pole plants, rails, crashes, trick stings, lifts, birds (v30) ----------
// All synthesized on the fly from 46_sound's buses and noise buffers; nothing is sampled. Each voice is a few nodes that stop and are
// collected when their envelope ends. SFX.voices caps how many play at once (a tumble down a cliff can't flood the graph).
const SFX_DEF={landK:1,crashK:1,stingK:1,poleK:1,liftK:1,birds:1,maxVoices:24};
const SFX=sysStore('baldy.sfx',SFX_DEF);
const SFXS={live:0,crashNext:0,crashN:0,tp:-1,rail:null,lastTower:-1,towerD:1e9,birdT:3,hum:null,on:true};
function sfxOk(n){ return AC&&AC.sfx&&AC.state!=='closed'&&SFXS.live+(n||1)<=SFX.maxVoices; } // n = voices the sound will start
function sfxEnd(node,at){ SFXS.live++; node.onended=()=>{SFXS.live=Math.max(0,SFXS.live-1);}; node.stop(at); }
// a pitched body hit: a sine that drops (the thump you feel in the boots)
function sfxThump(g,f0,f1,dur,bus,verb){ if(!sfxOk()||g<0.005)return; const t=AC.currentTime, o=AC.createOscillator(), e=AC.createGain();
  o.type='sine'; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(g,t+0.006); e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(e); e.connect(bus||AC.sfx); if(verb)e.connect(AC.verbIn); o.start(t); sfxEnd(o,t+dur+0.02); }
// a filtered noise burst: crunch, spray, click
function sfxBurst(g,type,freq,Q,att,dur,brown,bus,verb,pan){ if(!sfxOk()||g<0.005)return; const t=AC.currentTime, s=AC.createBufferSource(), f=AC.createBiquadFilter(), e=AC.createGain();
  s.buffer=brown?AN.b:AN.w; f.type=type; f.frequency.value=freq; f.Q.value=Q;
  e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(g,t+Math.max(0.002,att)); e.gain.exponentialRampToValueAtTime(0.0001,t+att+dur);
  s.connect(f); f.connect(e); let out=e; if(pan&&AC.createStereoPanner){const p=AC.createStereoPanner(); p.pan.value=pan; e.connect(p); out=p;}
  out.connect(bus||AC.sfx); if(verb)out.connect(AC.verbIn); s.start(t,Math.random()*1.5); sfxEnd(s,t+att+dur+0.02); }
// a struck metal tone: a few inharmonic partials decaying at their own rates (rail clank, lift sheaves)
function sfxMetal(g,base,dur,bus){ if(!sfxOk(4)||g<0.005)return; const t=AC.currentTime;
  for(const [r,a,d] of [[1,1,1],[2.76,0.55,0.6],[5.4,0.3,0.35],[8.93,0.16,0.22]]){ const o=AC.createOscillator(), e=AC.createGain(); o.type='sine'; o.frequency.value=base*r;
    e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(g*a,t+0.003); e.gain.exponentialRampToValueAtTime(0.0001,t+dur*d); o.connect(e); e.connect(bus||AC.sfx); o.start(t); sfxEnd(o,t+dur*d+0.02);} }
// a soft plucked note for the trick sting (ui bus: not muffled by the helmet)
function sfxPluck(g,freq,dur,delay){ if(!sfxOk(2))return; const t=AC.currentTime+(delay||0), o=AC.createOscillator(), o2=AC.createOscillator(), f=AC.createBiquadFilter(), e=AC.createGain();
  o.type='triangle'; o2.type='sine'; o.frequency.value=freq; o2.frequency.value=freq*2.005; f.type='lowpass'; f.frequency.setValueAtTime(freq*7,t); f.frequency.exponentialRampToValueAtTime(freq*1.5,t+dur);
  e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(g,t+0.008); e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(f); o2.connect(f); f.connect(e); e.connect(AC.ui); o.start(t); o2.start(t); sfxEnd(o,t+dur+0.02); sfxEnd(o2,t+dur+0.02); }
// ---- events ----
// landing: impact = speed into the snow (m/s, normal to it). Firm snow thumps and crunches, powder swallows it
function sfxLand(d){ const imp=d.impact||0, k=SFX.landK, pow=Math.min(1,Math.max(0,(S.sink||0)-0.03)/0.25); if(imp<1.2)return;
  const a=Math.min(1,(imp-1.2)/9);
  sfxThump((0.12+0.5*a)*(1-0.7*pow)*k,95+30*a,42,0.16+0.12*a,null,a>0.4);
  sfxBurst((0.08+0.3*a)*(1-0.5*pow)*k,'bandpass',900+700*(1-pow),0.9,0.003,0.09+0.08*a,false,null,a>0.5); // crunch of the edges biting
  if(pow>0.05)sfxBurst((0.1+0.35*a)*pow*k,'lowpass',420,0.7,0.02,0.35+0.25*a,true,null,true);    // powder: a deep soft whump
  if(d.air>0.6)sfxBurst(0.06*a*k,'highpass',3000,0.6,0.004,0.18,false);                             // a little spray hiss off the tails
}
// takeoff: the skis leave the snow (the pop's snap is bigger than rolling off a lip)
function sfxTakeoff(d){ if(d.late)return; const sp=S.vel.length(), k=SFX.landK; sfxBurst((d.kind==='pop'?0.12:0.05)*Math.min(1,sp/12)*k,'bandpass',2200,1.2,0.002,0.06,false); }
// crash: one big hit, then tumbling hits that thin out while S.crashed counts down, plus gear rattle
function sfxCrash(){ const sp=S.vel.length(), a=Math.min(1,sp/18), k=SFX.crashK;
  sfxThump((0.3+0.4*a)*k,110,38,0.32,null,true); sfxBurst((0.25+0.3*a)*k,'lowpass',700,0.7,0.004,0.45,true,null,true); sfxBurst(0.18*a*k,'highpass',2500,0.7,0.005,0.35,false);
  SFXS.crashN=0; SFXS.crashNext=AC?AC.currentTime+0.18:0; }
function sfxTumble(sp){ if(!AC||!S.crashed||SFXS.crashN>9||AC.currentTime<SFXS.crashNext)return; const a=Math.min(1,sp/14)*(1-SFXS.crashN/10), k=SFX.crashK;
  sfxThump((0.08+0.3*a)*k,80+Math.random()*50,40,0.14+Math.random()*0.1,null,true); sfxBurst((0.06+0.2*a)*k,'bandpass',600+Math.random()*900,0.8,0.003,0.12+Math.random()*0.15,Math.random()<0.5,null,false,(Math.random()-0.5)*0.6);
  if(Math.random()<0.5)sfxMetal(0.03*a*k,700+Math.random()*500,0.18); // a ski or pole knocking
  SFXS.crashN++; SFXS.crashNext=AC.currentTime+0.12+Math.random()*0.22+SFXS.crashN*0.03; }
// v31 crash hits: the rigid-body wipeout (61_crash_ragdoll) reports each real impact (a shoulder, the head, a ski) with its speed
function sfxHit(d){ if(!AC||AC.currentTime<(SFXS.hitNext||0))return; const a=Math.min(1,(d.v||0)/9), k=SFX.crashK; if(a<0.08)return;
  sfxThump((0.06+0.34*a)*k,75+Math.random()*55,38,0.12+0.12*a,null,true); sfxBurst((0.05+0.22*a)*k,'bandpass',500+Math.random()*900,0.8,0.003,0.1+0.15*a,Math.random()<0.5,null,false,(Math.random()-0.5)*0.6);
  if(d.part===1||Math.random()<0.25)sfxMetal(0.04*a*k,650+Math.random()*500,0.18); // a ski or pole knocking
  SFXS.hitNext=AC.currentTime+0.05; }
// trick sting: notes from a major pentatonic; bigger tricks play more notes, the combo climbs the scale, a sketchy landing drops it
const STING=[0,2,4,7,9,12,14,16,19,21,24];
function sfxTrick(d){ if(!SFX.stingK)return; const big=d.total>=1500?3:d.total>=500?2:1, base=330*Math.pow(2,(d.sketchy?-5:0)/12), c=Math.min(5,S.combo||0);
  for(let i=0;i<big;i++)sfxPluck(0.16*SFX.stingK*(i===big-1?1:0.8),base*Math.pow(2,STING[Math.min(STING.length-1,c+i*2)]/12),0.5+0.15*i,i*0.075); }
function sfxRailOn(box,fromAir){ const k=SFX.landK; if(box){sfxThump(0.25*k,180,90,0.12); sfxBurst(0.12*k,'bandpass',700,1.2,0.002,0.08,false);}
  else {sfxMetal((fromAir?0.16:0.08)*k,520,0.5); sfxBurst(0.08*k,'highpass',2500,1,0.002,0.05,false);} }
function sfxRailOff(box){ const k=SFX.landK; if(box)sfxThump(0.08*k,160,90,0.08); else sfxMetal(0.05*k,640,0.25); sfxBurst(0.06*k,'bandpass',1100,0.9,0.003,0.08,false); }
// pole plant: the basket tick into the snow
function sfxPole(){ sfxBurst(0.09*SFX.poleK,'bandpass',3400,4,0.001,0.025,false); sfxBurst(0.05*SFX.poleK,'bandpass',1200,1,0.002,0.05,false); }
// lifts: riding, each tower's sheave train clatters as your chair rolls through (5 quick metal knocks); boarding gives the seat's bump
function sfxSheaves(k){ for(let i=0;i<5;i++)setTimeout(()=>{sfxMetal(0.05*k,240+i*9,0.2,AC.world); sfxThump(0.07*k,90,60,0.07,AC.world);},i*95); }
function sfxLiftWorld(sp){ if(typeof LR==='undefined'||typeof towers==='undefined'||!AC)return; const k=SFX.liftK;
  // the bullwheel hum of the nearest terminal (low drone, fades out by ~150 m)
  if(!SFXS.hum&&AC.world){const o=AC.createOscillator(), o2=AC.createOscillator(), f=AC.createBiquadFilter(), g=AC.createGain(); o.type='sawtooth'; o.frequency.value=49; o2.type='triangle'; o2.frequency.value=98.6;
    f.type='lowpass'; f.frequency.value=260; g.gain.value=0; o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.world); o.start(); o2.start(); SFXS.hum={g};}
  let dT=1e9; if(typeof _terms!=='undefined'){const p=camera.position; for(const tt of _terms){const d=Math.hypot(tt[0]-p.x,tt[1]-p.y,tt[2]-p.z); if(d<dT)dT=d;}}
  if(SFXS.hum)SFXS.hum.g.gain.setTargetAtTime(0.09*k*Math.max(0,1-dT/150)**2,AC.currentTime,0.3);
  if(!LR.on||!LR.r)return; // on a chair: sheaves at each tower
  let best=1e9, bi=-1; const p=LR.cpos||skier.position; for(let i=0;i<towers.length;i++){const T=towers[i]; const d=(T[0]-p.x)**2+(T[2]-p.z)**2; if(d<best){best=d;bi=i;}}
  best=Math.sqrt(best); if(bi===SFXS.lastTower&&best>SFXS.towerD&&SFXS.towerD<6&&!SFXS.fired){SFXS.fired=true; sfxSheaves(k);} // closest approach to a tower just passed
  if(bi!==SFXS.lastTower){SFXS.lastTower=bi; SFXS.fired=false;} SFXS.towerD=best; }
// birds: a few chirps now and then in daylight when you're slow among the trees (a quiet mountain is part of it)
function sfxBirds(dt,sp){ if(!SFX.birds||!AC||typeof SKYS==='undefined'||SKYS.day<0.5||sp>8)return; SFXS.birdT-=dt; if(SFXS.birdT>0)return; SFXS.birdT=5+Math.random()*12;
  let near=false; try{near=FOREST(S.pos.x,S.pos.z)>0.15;}catch(e){near=true;} if(!near)return;
  const n=2+Math.floor(Math.random()*4), f0=2800+Math.random()*1800, pan=(Math.random()-0.5)*1.6;
  for(let i=0;i<n;i++)setTimeout(()=>{ if(!sfxOk())return; const t=AC.currentTime, o=AC.createOscillator(), e=AC.createGain(), pn=AC.createStereoPanner?AC.createStereoPanner():null;
    o.type='sine'; o.frequency.setValueAtTime(f0*(0.95+Math.random()*0.1),t); o.frequency.exponentialRampToValueAtTime(f0*(1.25+Math.random()*0.3),t+0.07);
    e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(0.025*SFX.birds,t+0.01); e.gain.exponentialRampToValueAtTime(0.0001,t+0.09);
    o.connect(e); if(pn){pn.pan.value=pan; e.connect(pn); pn.connect(AC.world);} else e.connect(AC.world); o.start(t); sfxEnd(o,t+0.11);},i*(120+Math.random()*80)); }
// per frame from updAudio (46): edge-triggered sounds read straight from the physics state
let _sfxLast=0;
function sfxFrame(on,sp){ const now=performance.now(), dt=Math.min(0.1,(now-(_sfxLast||now))/1000); _sfxLast=now; if(!on)return;
  const tp=S.fluid?S.fluid.tp:-1; if(tp>=0&&SFXS.tp<0&&S.ground)sfxPole(); SFXS.tp=tp;
  const R=S.rail?S.rail.o:null, isBox=o=>!!RAILM[(o.p&&o.p.kind)|0]?.box; if(R&&!SFXS.rail)sfxRailOn(isBox(R),!!S.rail.fromAir); else if(!R&&SFXS.rail)sfxRailOff(isBox(SFXS.rail)); SFXS.rail=R;
  if(S.crashed&&!(typeof CB!=='undefined'&&CB.on))sfxTumble(sp); sfxLiftWorld(sp); sfxBirds(dt,sp); }
system('sound',{step:7,name:'Sound: snow, edges, landings, rails, crashes, lifts, music',status:'live',live:true,
  init(){ BUS.on('land',d=>{if(AC)sfxLand(d);}); BUS.on('takeoff',d=>{if(AC)sfxTakeoff(d);}); BUS.on('crash',()=>{if(AC)sfxCrash();}); BUS.on('crash-hit',d=>{if(AC)sfxHit(d);}); BUS.on('medal',d=>{if(AC)sfxTrick({total:[0,600,1600,4000][d.tier]||600,sketchy:false});}); /* 69_challenges */ BUS.on('trick',d=>{if(AC)sfxTrick(d);});
    BUS.on('lift-on',()=>{if(AC){sfxThump(0.2*SFX.liftK,120,60,0.15,AC.world); sfxMetal(0.05*SFX.liftK,300,0.3,AC.world);}}); },
  settings:[...[['master','Master volume'],['music','Music'],['fx','Sound effects'],['ui','Trick sounds'],['world','World (lifts, birds)'],['wind','Wind'],['snow','Skis gliding'],['carve','Carving edge'],
    ['skid','Skid / scrape'],['powder','Powder'],['rail','Rails and boxes'],['helmetMuffle','Helmet muffle in helmet cam']].map(([k,lab])=>({g:'Sound',lab:lab+' (0 off · 1 normal)',mn:0,mx:k==='master'?1:2,st:0.05,get:()=>AUD[k],set:v=>{AUD[k]=v;audSave();},def:AUD_DEF[k]})),
    ...[['landK','Landing hits'],['crashK','Crash hits'],['stingK','Trick sting'],['poleK','Pole plants'],['liftK','Lift sounds'],['birds','Birds']].map(([k,lab])=>({g:'Sound',lab:lab+' (0 off · 1 normal)',mn:0,mx:2,st:0.05,get:()=>SFX[k],set:v=>{SFX[k]=v;SFX.save();},def:SFX_DEF[k]}))]});
