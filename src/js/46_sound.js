// ---------- sound: every surface, landing, rail, crash, lift and the world is synthesized here (no samples, all original) ----------
// v30 (Kyle "do all of them": sound was wind + one snow hiss). Continuous layers below follow the physics state each frame (updAudio);
// one-shots (landings, pops, pole plants, crashes, trick stings) live in 55_sound_fx, the soundtrack in 57_music. All levels are settings (Settings > Sound).
const AUD_DEF={master:0.8,wind:1,snow:1,helmetMuffle:1,carve:1,skid:1,powder:1,rail:1,fx:1,world:1,music:0.45,ui:0.7};
const AUD=Object.assign({},AUD_DEF); try{Object.assign(AUD,JSON.parse(localStorage.getItem('baldy.audio')||'{}'));}catch(e){}
function audSave(){try{localStorage.setItem('baldy.audio',JSON.stringify(AUD));}catch(e){}}
let AC=null, aW=null, aS=null, aB=null, aC=null, aK=null, aP=null, aR=null, AN=null;
// shared noise buffers: white-ish (bright surfaces) and brown (rumble). Built once; every voice reads them from a random offset
function audNoise(sec,brown){const n=AC.createBuffer(1,Math.round(AC.sampleRate*sec),AC.sampleRate), d=n.getChannelData(0); let b=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1; if(brown){b=0.985*b+0.015*w; d[i]=b*7;} else {b=0.97*b+0.03*w; d[i]=w*0.35+b*2.2;}} return n;}
function audSrc(buf){const s=AC.createBufferSource(); s.buffer=buf; s.loop=true; s.start(0,Math.random()*buf.duration*0.9); return s;}
// a filtered noise layer: src -> filters... -> gain -> bus
function audLayer(buf,filters,bus){const L={g:AC.createGain(),f:[]}; L.g.gain.value=0; let n=audSrc(buf);
  for(const [type,freq,Q] of filters){const f=AC.createBiquadFilter(); f.type=type; f.frequency.value=freq; if(Q!=null)f.Q.value=Q; n.connect(f); n=f; L.f.push(f);}
  n.connect(L.g); L.g.connect(bus); return L;}
function initAudio(){ if(AC)return; try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  AN={w:audNoise(2,false),b:audNoise(3,true)};
  // master: a gentle compressor so a big landing over loud wind doesn't clip; rec taps the mix for clips (48_recording)
  AC.comp=AC.createDynamicsCompressor(); AC.comp.threshold.value=-14; AC.comp.knee.value=10; AC.comp.ratio.value=3.5; AC.comp.attack.value=0.004; AC.comp.release.value=0.22;
  AC.out=AC.createGain(); AC.out.gain.value=1; AC.out.connect(AC.comp); AC.comp.connect(AC.destination); AC.rec=AC.createMediaStreamDestination(); AC.comp.connect(AC.rec);
  // buses: sfx (muffled by the helmet in helmet cam), world (lifts, birds), music, ui (trick stings; never muffled)
  AC.sfxF=AC.createBiquadFilter(); AC.sfxF.type='lowpass'; AC.sfxF.frequency.value=20000; AC.sfx=AC.createGain(); AC.sfx.connect(AC.sfxF); AC.sfxF.connect(AC.out);
  AC.world=AC.createGain(); AC.world.connect(AC.sfx); AC.mus=AC.createGain(); AC.mus.gain.value=0; AC.mus.connect(AC.out); AC.ui=AC.createGain(); AC.ui.connect(AC.out);
  // a short mountain-air room: a generated decaying impulse, so landings and crashes have a little space round them
  const ir=AC.createBuffer(2,Math.round(AC.sampleRate*1.4),AC.sampleRate); for(let c=0;c<2;c++){const d=ir.getChannelData(c); for(let i=0;i<d.length;i++){const t=i/AC.sampleRate; d[i]=(Math.random()*2-1)*Math.exp(-t*4.2)*(t<0.012?t/0.012:1);}}
  AC.verb=AC.createConvolver(); AC.verb.buffer=ir; AC.verbIn=AC.createGain(); AC.verbIn.gain.value=0.16; AC.verbIn.connect(AC.verb); AC.verb.connect(AC.sfx);
  aW=audLayer(AN.w,[['lowpass',900]],AC.out);                                   // wind past the ears (outside the helmet muffle: it IS the helmet's sound)
  aB=audLayer(AN.b,[['lowpass',140]],AC.out);                                   // helmet buffeting
  aS=audLayer(AN.w,[['bandpass',1800,0.7]],AC.sfx);                             // glide hiss: skis running flat on the snow
  aC=audLayer(AN.w,[['highpass',1400,0.5],['peaking',3200,4]],AC.sfx); aC.f[1].gain.value=9; // carve: the edge cutting a clean line, a bright tearing hiss
  aC.am=AC.createGain(); aC.am.gain.value=1; aC.g.disconnect(); aC.g.connect(aC.am); aC.am.connect(AC.sfx); // amplitude grain (set per frame): corduroy and crust crunch
  aK=audLayer(AN.b,[['bandpass',420,0.6]],AC.sfx); aK.hi=audLayer(AN.w,[['bandpass',2400,1.1]],AC.sfx); // skid: low scrape + sideways spray
  aP=audLayer(AN.b,[['lowpass',520,0.8]],AC.sfx);                               // powder: the deep soft rush round the boots
  aR=audLayer(AN.w,[['bandpass',1250,14],['peaking',2750,12],['peaking',4300,10]],AC.sfx); aR.f[1].gain.value=14; aR.f[2].gain.value=10; // rail: steel resonances over the slide
  aR.box=audLayer(AN.w,[['bandpass',760,3],['peaking',1500,4]],AC.sfx); aR.box.f[1].gain.value=6; // box: plastic top, duller
}
addEventListener('keydown',()=>{initAudio(); if(AC&&AC.state==='suspended')AC.resume();});
addEventListener('pointerdown',()=>{initAudio(); if(AC&&AC.state==='suspended')AC.resume();});
const _aud={grain:0,ph:0};
function updAudio(on){ if(!AC||!aW)return; const t=AC.currentTime, sp0=on?S.vel.length():0, sp=sp0>=0&&sp0<1e4?sp0:0, helm=camMode===1?AUD.helmetMuffle:0, m=AUD.master;
  AC.out.gain.setTargetAtTime(m,t,0.05); AC.sfx.gain.setTargetAtTime(AUD.fx,t,0.05); AC.world.gain.setTargetAtTime(AUD.world,t,0.1); AC.ui.gain.setTargetAtTime(AUD.ui,t,0.05);
  AC.sfxF.frequency.setTargetAtTime(helm>0?20000-17500*helm:20000,t,0.08); // helmet cam: the snow under you is heard through the shell
  const wind=Math.min(1,(sp/32)**2)*AUD.wind; aW.g.gain.setTargetAtTime(wind*(0.45-0.15*helm),t,0.1); aW.f[0].frequency.setTargetAtTime((900+sp*45)*(1-0.6*helm),t,0.1);
  aB.g.gain.setTargetAtTime(wind*helm*(0.9+0.5*Math.sin(t*7.3)*Math.sin(t*3.1)),t,0.05); // helmet buffeting
  const grounded=on&&S.ground&&!S.crashed&&!S.rail&&!(typeof LR!=='undefined'&&LR.on);
  const v=Math.min(1,sp/20), skid=Math.min(1,(S.skid||0)/3), carve=Math.min(1,S.carveEng||(S.carving?0.7:0)), pow=Math.min(1,Math.max(0,(S.sink||0)-0.03)/0.25);
  let gr=0.6; try{gr=GROOM(S.pos.x,S.pos.z);}catch(e){} const hard=Math.max(0,(gr-0.5)*2); // groomed corduroy is firm and loud, ungroomed is soft
  // glide: flat running, quieter while the edge takes over and in powder
  const glide=grounded?v*(0.3+0.2*hard)*(1-0.6*carve)*(1-0.7*pow)*AUD.snow:0;
  aS.g.gain.setTargetAtTime(glide*0.32,t,0.06); aS.f[0].frequency.setTargetAtTime(1500+500*hard+sp*12,t,0.1);
  // carve: rises with edge angle and speed; on firm snow the corduroy gives it a fast grain
  const edge=Math.min(1,Math.abs(S.carveEdge||S.lean||0)/0.9), cv=grounded?carve*(0.35+0.65*edge)*Math.min(1,sp/14)*(1-0.8*pow)*AUD.carve:0;
  aC.g.gain.setTargetAtTime(cv*0.3,t,0.04); aC.f[1].frequency.setTargetAtTime(2600+900*edge+sp*20,t,0.08);
  _aud.ph+=sp*0.9*(1/60); const cord=0.75+0.25*hard*Math.sin(_aud.ph*6.283*1.4)*Math.sin(_aud.ph*6.283*0.37); aC.am.gain.setTargetAtTime(cord,t,0.01);
  // skid: scrape grows with sideways slide, brighter on hard snow
  const sk=grounded?skid*Math.min(1,sp/8)*(0.6+0.4*hard)*(1-0.5*pow)*AUD.skid:0;
  aK.g.gain.setTargetAtTime(sk*0.42,t,0.05); aK.hi.g.gain.setTargetAtTime(sk*0.22*(0.4+hard),t,0.05); aK.hi.f[0].frequency.setTargetAtTime(1800+sp*40,t,0.1);
  // powder: deep rush, opens up as you plane
  const pw=on&&S.ground&&!S.crashed?pow*Math.min(1,sp/10)*AUD.powder:0; aP.g.gain.setTargetAtTime(pw*0.5,t,0.08); aP.f[0].frequency.setTargetAtTime(380+sp*18,t,0.1);
  // rail / box: the slide sings with speed; a wobble shakes it
  const R=on&&S.rail, rv=R?Math.min(1,Math.abs(R.v||sp)/9):0, box=!!(R&&R.o&&RAILM[(R.o.p&&R.o.p.kind)|0]?.box), wob=Math.min(1,S.wobT||0);
  aR.g.gain.setTargetAtTime(R&&!box?(0.22+0.2*rv)*(1+0.6*wob*Math.sin(t*41))*AUD.rail:0,t,0.02);
  aR.box.g.gain.setTargetAtTime(R&&box?(0.25+0.2*rv)*AUD.rail:0,t,0.02);
  for(const f of aR.f)f.detune.setTargetAtTime(rv*180,t,0.1);
  if(typeof sfxFrame==='function')sfxFrame(on,sp,helm); // one-shots, world and lift sounds (55_sound_fx)
  if(typeof musFrame==='function')musFrame(on); // soundtrack (57_music)
}
