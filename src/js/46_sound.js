// ---------- sound: wind that rises with speed (muffled under the helmet in helmet cam) + snow hiss under the skis ----------
const AUD_DEF={master:0.8,wind:1,snow:1,helmetMuffle:1}; const AUD=Object.assign({},AUD_DEF); try{Object.assign(AUD,JSON.parse(localStorage.getItem('baldy.audio')||'{}'));}catch(e){}
let AC=null, aW=null, aS=null, aB=null;
function initAudio(){ if(AC)return; try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  const n=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate), d=n.getChannelData(0); let b=0; for(let i=0;i<d.length;i++){const w=Math.random()*2-1; b=0.97*b+0.03*w; d[i]=w*0.35+b*2.2;}
  const src=()=>{const s=AC.createBufferSource(); s.buffer=n; s.loop=true; s.start(0,Math.random()*2); return s;};
  AC.out=AC.createGain(); AC.out.connect(AC.destination); AC.rec=AC.createMediaStreamDestination(); AC.out.connect(AC.rec);
  aW={f:AC.createBiquadFilter(),g:AC.createGain()}; aW.f.type='lowpass'; src().connect(aW.f); aW.f.connect(aW.g); aW.g.connect(AC.out); aW.g.gain.value=0;
  aB={f:AC.createBiquadFilter(),g:AC.createGain()}; aB.f.type='lowpass'; aB.f.frequency.value=140; src().connect(aB.f); aB.f.connect(aB.g); aB.g.connect(AC.out); aB.g.gain.value=0;
  aS={f:AC.createBiquadFilter(),g:AC.createGain()}; aS.f.type='bandpass'; aS.f.Q.value=0.7; src().connect(aS.f); aS.f.connect(aS.g); aS.g.connect(AC.out); aS.g.gain.value=0;}
addEventListener('keydown',()=>{initAudio(); if(AC&&AC.state==='suspended')AC.resume();});
addEventListener('pointerdown',()=>{initAudio(); if(AC&&AC.state==='suspended')AC.resume();});
function updAudio(on){ if(!AC||!aW)return; const t=AC.currentTime, sp=on?S.vel.length():0, helm=camMode===1?AUD.helmetMuffle:0, m=AUD.master;
  const wind=Math.min(1,(sp/32)**2)*AUD.wind*m; aW.g.gain.setTargetAtTime(wind*(0.45-0.15*helm),t,0.1); aW.f.frequency.setTargetAtTime((900+sp*45)*(1-0.6*helm),t,0.1);
  aB.g.gain.setTargetAtTime(wind*helm*(0.9+0.5*Math.sin(t*7.3)*Math.sin(t*3.1)),t,0.05); // helmet buffeting
  const snow=on&&S.ground&&!S.crashed?Math.min(1,sp/20)*(0.25+0.6*Math.min(1,(S.skid||0)/3)+(S.carving?0.25:0))*AUD.snow*m:0;
  aS.g.gain.setTargetAtTime(snow*0.35*(1-0.35*helm),t,0.06); aS.f.frequency.setTargetAtTime(S.sink>0.05?900:S.carving?2600:1800,t,0.1);}
