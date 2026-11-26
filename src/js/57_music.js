// ---------- music: an original generative soundtrack, played by the Web Audio synth (no samples, no recordings) ----------
// v30 (Kyle: "make the game look crisp and fun to play"). A laid-back groove in D major / B minor that builds with how you ride:
// standing still or on a lift it is a soft pad; skiing adds bass and a kick, speed adds hats, air and tricks bring in the arpeggio,
// a crash pulls it back to the pad. Chords walk through a few progressions picked at random so it never loops the same 8 bars.
// Volume: Settings > Sound > Music (0 turns it off). Tempo, swing and how fast it builds are settings too.
const MUS_DEF={bpm:96,swing:0.12,build:1,pad:1,bass:1,drums:1,arp:1};
const MUS=sysStore('baldy.music',MUS_DEF);
const MUSS={next:0,step:0,bar:0,prog:0,chord:0,E:0,hype:0,pad:null,started:false};
// chords as scale-degree roots in D major (0 = D) with a minor/major flag; four 4-chord progressions
const MUS_PROG=[[[0,0],[5,1],[3,0],[4,0]],[[5,1],[3,0],[0,0],[4,0]],[[0,0],[4,0],[5,1],[3,0]],[[3,0],[0,0],[4,0],[5,1]]];
const MUS_SCALE=[0,2,4,5,7,9,11];
const musHz=(semi)=>146.83*Math.pow(2,semi/12); // D3
function musChord(){const [r,mn]=MUS_PROG[MUSS.prog][MUSS.chord], root=MUS_SCALE[r]; return {root, third:root+(mn?3:4), fifth:root+7, sev:root+(mn?10:11)};}
// pad: four detuned saws through a slow lowpass, retuned on each chord change
function musPadInit(){const f=AC.createBiquadFilter(), g=AC.createGain(); f.type='lowpass'; f.frequency.value=700; f.Q.value=0.5; g.gain.value=0; f.connect(g); g.connect(AC.mus);
  const os=[]; for(let i=0;i<4;i++){const o=AC.createOscillator(); o.type='sawtooth'; o.detune.value=(i-1.5)*7; o.connect(f); o.start(); os.push(o);} MUSS.pad={f,g,os};}
function musPadSet(t){const c=musChord(), P=MUSS.pad, notes=[c.root-12,c.third,c.fifth,c.sev]; P.os.forEach((o,i)=>o.frequency.setTargetAtTime(musHz(notes[i]),t,0.08));}
function musNote(t,hz,dur,g,type,cut){if(g<0.003)return; const o=AC.createOscillator(), f=AC.createBiquadFilter(), e=AC.createGain(); o.type=type||'triangle'; o.frequency.value=hz;
  f.type='lowpass'; f.frequency.setValueAtTime(cut||hz*6,t); f.frequency.exponentialRampToValueAtTime(Math.max(80,hz*1.2),t+dur);
  e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(g,t+0.01); e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(f); f.connect(e); e.connect(AC.mus); o.start(t); o.stop(t+dur+0.05);}
function musKick(t,g){if(g<0.003)return; const o=AC.createOscillator(), e=AC.createGain(); o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(42,t+0.14);
  e.gain.setValueAtTime(g,t); e.gain.exponentialRampToValueAtTime(0.0001,t+0.22); o.connect(e); e.connect(AC.mus); o.start(t); o.stop(t+0.25);}
function musHat(t,g,open){if(g<0.003||!AN)return; const s=AC.createBufferSource(), f=AC.createBiquadFilter(), e=AC.createGain(); s.buffer=AN.w; f.type='highpass'; f.frequency.value=7000;
  const d=open?0.18:0.04; e.gain.setValueAtTime(g,t); e.gain.exponentialRampToValueAtTime(0.0001,t+d); s.connect(f); f.connect(e); e.connect(AC.mus); s.start(t,Math.random()); s.stop(t+d+0.02);}
function musSnare(t,g){if(g<0.003||!AN)return; const s=AC.createBufferSource(), f=AC.createBiquadFilter(), e=AC.createGain(); s.buffer=AN.w; f.type='bandpass'; f.frequency.value=1800; f.Q.value=0.8;
  e.gain.setValueAtTime(g,t); e.gain.exponentialRampToValueAtTime(0.0001,t+0.16); s.connect(f); f.connect(e); e.connect(AC.mus); s.start(t,Math.random()); s.stop(t+0.2);}
// one 16th step: what plays depends on the energy E (0 still .. 1 flying) and hype (recent tricks)
function musStep(t,k){const E=MUSS.E, H=MUSS.hype, c=musChord(), beat=k%4===0, half=k%8===0;
  if(k===0){musPadSet(t);}
  // bass: root on 1, fifth on the "and" of 2, octave pickup when riding hard
  const B=MUS.bass*Math.min(1,E*2.2); if(k===0||k===8)musNote(t,musHz(c.root-12),0.42,0.16*B,'triangle',600); if(k===6)musNote(t,musHz(c.fifth-12),0.2,0.1*B,'triangle',500);
  if(k===14&&E>0.55)musNote(t,musHz(c.root),0.12,0.08*B,'triangle',700);
  // drums
  const D=MUS.drums; if(E>0.18){if(half||(k===10&&E>0.6))musKick(t,0.3*D*Math.min(1,(E-0.18)*3)); if((k===4||k===12)&&E>0.4)musSnare(t,0.07*D*Math.min(1,(E-0.4)*3));}
  if(E>0.5&&k%2===0)musHat(t,(k%4===2?0.045:0.025)*D*Math.min(1,(E-0.5)*3),false); if(E>0.8&&k===14)musHat(t,0.03*D,true);
  // arpeggio: chord tones climbing over two octaves, brighter with hype
  const A=MUS.arp*Math.max(0,Math.min(1,(H-0.15)*1.6)); if(A>0&&k%2===0){const tones=[c.root,c.third,c.fifth,c.sev,c.root+12,c.third+12,c.fifth+12,c.sev+12]; const n=tones[(k/2+MUSS.bar*3)%tones.length];
    musNote(t,musHz(n+12),0.22,0.05*A,'square',2400+2000*H);}
  if(beat&&Math.random()<0.04*E)musNote(t+0.02,musHz(c.fifth+24),0.3,0.02,'sine');}
// per frame from updAudio (46_sound): schedule the next ~0.15 s of 16ths
function musFrame(on){if(!AC||!AC.mus)return; const t=AC.currentTime, vol=AUD.music;
  AC.mus.gain.setTargetAtTime(vol*0.55,t,0.4); if(vol<=0.001){MUSS.started=false; if(MUSS.pad)MUSS.pad.g.gain.setTargetAtTime(0,t,0.2); return;}
  if(!MUSS.pad)musPadInit();
  // energy: speed, air and tricks (smoothed so it breathes with the run, not every bump)
  const sp0=on&&S.vel?S.vel.length():0, sp=sp0>=0&&sp0<1e4?sp0:0, lift=typeof LR!=='undefined'&&LR.on, air=on&&!S.ground&&!S.crashed;
  let eT=lift||!on?0.05:Math.min(1,sp/26)*0.85+(air?0.2:0); if(S.crashed)eT=0.05; const r=eT>MUSS.E?0.25:0.08;
  MUSS.E+=(eT-MUSS.E)*Math.min(1,r*MUS.build*(1/60)*4); MUSS.hype=Math.max(0,MUSS.hype-(1/60)*0.06)+(air&&S.airT>0.5?0.004:0);
  MUSS.pad.g.gain.setTargetAtTime(0.03*MUS.pad*(0.6+0.4*(1-MUSS.E)),t,0.5); MUSS.pad.f.frequency.setTargetAtTime(500+1400*MUSS.E+600*MUSS.hype,t,0.4);
  const sixteenth=60/MUS.bpm/4; if(!MUSS.started||MUSS.next<t-0.2){MUSS.started=true; MUSS.next=t+0.05; MUSS.step=0;}
  while(MUSS.next<t+0.15){const k=MUSS.step%16, sw=k%2?MUS.swing*sixteenth:0; musStep(MUSS.next+sw,k);
    MUSS.next+=sixteenth; MUSS.step++; if(MUSS.step%16===0){MUSS.bar++; MUSS.chord=(MUSS.chord+1)%4; if(MUSS.chord===0&&MUSS.bar%8===0)MUSS.prog=Math.floor(Math.random()*MUS_PROG.length);}}}
system('music',{step:7,name:'Music: original generative soundtrack that builds with how you ride',status:'live',live:true,
  init(){BUS.on('trick',d=>{MUSS.hype=Math.min(1,MUSS.hype+0.15+Math.min(0.4,(d.total||0)/3000));}); BUS.on('crash',()=>{MUSS.hype*=0.3; MUSS.E*=0.4;});},
  settings:[['bpm','Music tempo (beats a minute)',70,140,1],['swing','Music swing (0 straight)',0,0.4,0.01],['build','How fast the music builds with speed and tricks',0.2,3,0.1],
    ['pad','Music pad level',0,2,0.05],['bass','Music bass level',0,2,0.05],['drums','Music drums level',0,2,0.05],['arp','Music arpeggio level (comes in with tricks)',0,2,0.05]]
   .map(([k,lab,mn,mx,st])=>({g:'Sound',lab,mn,mx,st,get:()=>MUS[k],set:v=>{MUS[k]=v;MUS.save();},def:MUS_DEF[k]}))});
