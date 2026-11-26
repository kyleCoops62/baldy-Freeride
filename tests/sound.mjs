// sound (no browser): runs 46_sound, 55_sound_fx and 57_music against a strict mock Web Audio graph. node tests/sound.mjs [src dir]
// The mock throws where a browser does (a non-finite value on a param, an exponential ramp to 0 or below), so a NaN from the physics state
// or a bad envelope fails here instead of going silent in the game. Checks each layer follows the riding state it should, one-shots fire
// on landings, crashes, rails and tricks (and not on a hop), the voice cap holds through a long tumble, and the music builds and stops.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url';
const HERE=path.dirname(new URL(import.meta.url).pathname), SRC=process.argv[2]||path.join(HERE,'..','src');
const rd=f=>fs.readFileSync(path.join(SRC,'js',f),'utf8');
const mod=`
globalThis.localStorage={getItem:()=>null,setItem(){}}; const window=globalThis; const addEventListener=()=>{};
let NODES=[]; const fin=(v,w)=>{if(typeof v!=='number'||!isFinite(v))throw new TypeError(w+': non-finite '+v);};
function Param(v){return {value:v,setTargetAtTime(x,t,c){fin(x,'setTargetAtTime');fin(t,'t');fin(c,'c');this.value=x;},setValueAtTime(x,t){fin(x,'setValueAtTime');fin(t,'t');this.value=x;},
  exponentialRampToValueAtTime(x,t){fin(x,'expRamp');fin(t,'t'); if(!(x>0))throw new RangeError('expRamp to '+x); this.value=x;},linearRampToValueAtTime(x,t){fin(x,'linRamp');this.value=x;}};}
function Node(kind,ac,ex){const n=Object.assign({kind,outs:[],connect(d){this.outs.push(d);return d;},disconnect(){this.outs=[];},start(t){if(t!=null)fin(t,'start');this.started=true;},stop(t){if(t!=null)fin(t,'stop');this.stopAt=t;}},ex||{}); NODES.push(n); return n;}
class MockAC{constructor(){this.currentTime=0; this.sampleRate=48000; this.state='running'; this.destination=Node('dest',this);}
  createBuffer(ch,len,sr){fin(len,'len'); const d=[...Array(ch)].map(()=>new Float32Array(len)); return {duration:len/sr,numberOfChannels:ch,getChannelData:c=>d[c]};}
  createGain(){return Node('gain',this,{gain:Param(1)});}
  createBiquadFilter(){return Node('filter',this,{type:'lowpass',frequency:Param(350),Q:Param(1),gain:Param(0),detune:Param(0)});}
  createBufferSource(){return Node('src',this,{buffer:null,loop:false});}
  createOscillator(){return Node('osc',this,{type:'sine',frequency:Param(440),detune:Param(0)});}
  createDynamicsCompressor(){return Node('comp',this,{threshold:Param(-24),knee:Param(30),ratio:Param(12),attack:Param(0.003),release:Param(0.25)});}
  createConvolver(){return Node('conv',this,{buffer:null});}
  createMediaStreamDestination(){return Node('msd',this,{stream:{getAudioTracks:()=>[]}});}
  createStereoPanner(){return Node('pan',this,{pan:Param(0)});}
  resume(){}}
globalThis.AudioContext=MockAC;
const V=(x,y,z)=>({x,y,z,length(){return Math.hypot(this.x,this.y,this.z);},set(a,b,c){this.x=a;this.y=b;this.z=c;return this;}});
const S={vel:V(0,0,12),pos:V(0,0,0),ground:true,crashed:0,rail:null,skid:0,carveEng:0,carveEdge:0,lean:0,sink:0,wobT:0,combo:0,airT:0,fluid:{tp:-1}};
let camMode=0; const LR={on:false,r:null,cpos:V(0,0,0)}; const towers=[[0,0,40,1,'tower'],[0,0,140,1,'tower']]; globalThis._terms=[[0,0,-60,0,0]];
const camera={position:V(0,0,0)}; const SKYS={day:1}; let GR=1, FO=0.5; function GROOM(){return GR;} function FOREST(){return FO;}
const RAILM=[{box:false},{box:false},{box:false},{box:false},{box:true},{box:true},{box:true}];
const BUS={h:{},on(e,f){(this.h[e]||(this.h[e]=[])).push(f);},emit(e,d){for(const f of this.h[e]||[])f(d);}};
const SYSL=[]; function system(id,def){SYSL.push(Object.assign({id},def)); if(def.init)def.init();}
function sysStore(k,d){return Object.assign({save(){}},d);}
${rd('46_sound.js')}
${rd('55_sound_fx.js')}
${rd('57_music.js')}
export const X={S,LR,AUD,AUD_DEF,SFX,SFXS,MUS,MUSS,SYSL,BUS,initAudio,updAudio,get AC(){return AC;},get L(){return {aW,aS,aB,aC,aK,aP,aR};},get NODES(){return NODES;},setGR:v=>{GR=v;},setCam:v=>{camMode=v;}};`;
const OUT=path.join(os.tmpdir(),'soundtest.mjs'); fs.writeFileSync(OUT,mod); const G=(await import(pathToFileURL(OUT).href+'?'+Date.now())).X;
let fails=0; const P=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
const {S}=G; G.initAudio(); const AC=G.AC; P(!!AC&&!!G.L.aC&&!!G.L.aR.box,'audio graph builds: buses, room, 8 layers');
const frames=(n,on=true)=>{let err=null; for(let i=0;i<n;i++){AC.currentTime+=1/60; try{G.updAudio(on);}catch(e){err=e; break;}} return err;};
const g=L=>L.g.gain.value;
const state=o=>{Object.assign(S,{ground:true,crashed:0,rail:null,skid:0,carveEng:0,carveEdge:0,lean:0,sink:0,wobT:0,airT:0},o); S.vel.set(0,0,o.sp??12);};
// music off for the layer checks
G.AUD.music=0;
state({}); let e=frames(30); P(!e,'glide frames run'+(e?': '+e.message:'')); const glide=g(G.L.aS);
P(glide>0.03&&g(G.L.aC)<0.01&&g(G.L.aK)<0.01,`glide: skis running flat hiss (${glide.toFixed(3)}), no carve or skid`);
state({carveEng:1,carveEdge:0.8,sp:16}); frames(30); P(g(G.L.aC)>0.1&&g(G.L.aC)>g(G.L.aS),`carve: the edge layer takes over (${g(G.L.aC).toFixed(3)} vs glide ${g(G.L.aS).toFixed(3)})`);
state({skid:3,sp:10}); frames(30); P(g(G.L.aK)>0.15,`skid: scrape follows the sideways slide (${g(G.L.aK).toFixed(3)})`);
G.setGR(1); state({skid:3,sp:10}); frames(30); const hardK=g(G.L.aK.hi); G.setGR(0.2); frames(30); P(hardK>g(G.L.aK.hi),'skid spray is brighter on groomed snow than ungroomed'); G.setGR(1);
state({sink:0.3,sp:12}); frames(30); P(g(G.L.aP)>0.2&&g(G.L.aS)<glide*0.6,`powder: deep rush up (${g(G.L.aP).toFixed(3)}), glide hiss down`);
state({ground:false,sp:18}); frames(30); P(g(G.L.aS)<0.003&&g(G.L.aC)<0.003&&g(G.L.aK)<0.003&&g(G.L.aW)>0.05,'in the air: snow layers silent, wind still there');
state({sp:30}); frames(30); const windT=g(G.L.aW); G.setCam(1); frames(30); P(G.AC.sfxF.frequency.value<5000&&g(G.L.aB)>0,'helmet cam: snow muffled through the shell, buffeting on'); G.setCam(0);
P(windT>0.3,`wind grows with speed (${windT.toFixed(3)} at 30 m/s)`);
// rails: metal layer for rails, the duller box layer for boxes, with the on and off hits
const n0=G.NODES.length; state({sp:8}); S.rail={o:{t:'rail',p:{kind:0}},v:8,fromAir:true}; frames(20); P(g(G.L.aR)>0.1&&g(G.L.aR.box)<0.01,'rail: steel slide sings');
const onHit=G.NODES.slice(n0).filter(n=>n.kind==='osc').length; P(onHit>=4,`rail: landing on it rings the metal (${onHit} partials)`);
S.rail={o:{t:'rail',p:{kind:5}},v:8}; frames(1); S.rail=null; frames(2); S.rail={o:{t:'rail',p:{kind:5}},v:8}; frames(20); P(g(G.L.aR.box)>0.1&&g(G.L.aR)<0.01,'box: duller plastic slide, no steel ring');
S.rail=null; frames(20); P(g(G.L.aR)<0.003&&g(G.L.aR.box)<0.003,'off the rail: slide stops');
// one-shots
const cnt=f=>{const a=G.NODES.length; f(); return G.NODES.length-a;};
state({sp:12}); G.SFXS.live=0;
P(cnt(()=>BUS().emit('land',{impact:0.6,air:0.2}))===0,'a hop off a roller makes no landing hit');
P(cnt(()=>BUS().emit('land',{impact:8,air:1.2}))>=8,'a real landing: boot thump, edge crunch, tail spray');
state({sink:0.3}); const pw=cnt(()=>BUS().emit('land',{impact:8,air:1.2})); P(pw>=8,'powder landing adds the soft whump');
function BUS(){return G.BUS;}
state({sp:12}); P(cnt(()=>BUS().emit('takeoff',{kind:'pop'}))>0&&cnt(()=>BUS().emit('takeoff',{kind:'pop',late:true}))===0,'pop snaps at takeoff, a late takeoff stays quiet');
S.combo=2; const st=cnt(()=>BUS().emit('trick',{name:'Cork 720',total:2000,pts:2000,sketchy:false})); P(st===12,`big trick: three-note sting (${st/4} notes)`); const sm=cnt(()=>BUS().emit('trick',{name:'180',total:200,pts:200,sketchy:false})); P(sm===4,'small trick: one note');
// crash: one big hit, then a tumble that thins out and never passes the voice cap
G.SFXS.live=0; state({sp:18}); BUS().emit('crash',{why:'test'}); S.crashed=2.4; let peak=0; for(let i=0;i<240;i++){AC.currentTime+=1/60; G.updAudio(true); peak=Math.max(peak,G.SFXS.live);}
P(G.SFXS.crashN>=4&&G.SFXS.crashN<=10,`crash tumble: ${G.SFXS.crashN} follow-up hits`); P(peak<=G.SFX.maxVoices,`voice cap holds through the tumble (peak ${peak}/${G.SFX.maxVoices})`);
G.SFXS.live=G.SFX.maxVoices; P(cnt(()=>BUS().emit('land',{impact:9,air:1}))===0,'at the cap a new hit is dropped, not queued'); G.SFXS.live=0;
// pole plant: the plant phase starting on the snow
state({}); S.fluid.tp=-1; frames(1); S.fluid.tp=0; P(cnt(()=>frames(1))>0,'pole plant ticks when the plant starts'); S.fluid.tp=-1;
// music: builds with speed, stops at 0
G.AUD.music=0.6; state({sp:4}); const mus=()=>G.NODES.filter(n=>n.outs.includes(AC.mus)).length; let m0=mus(); frames(600); const slow=mus()-m0;
state({sp:25}); S.ground=true; G.MUSS.hype=0.8; m0=mus(); frames(600); const fast=mus()-m0;
P(slow>0&&fast>slow*1.5,`music builds with how you ride (10 s slow: ${slow} voices, fast with tricks: ${fast})`);
G.AUD.music=0; frames(30); m0=mus(); frames(600); P(mus()-m0===0,'music at 0: nothing plays');
P(G.MUSS.prog>=0&&G.MUSS.bar>=6,'music walks the chord progressions bar by bar');
// a NaN from the physics must not reach the graph
state({}); S.vel.x=NaN; e=frames(5); S.vel.x=0; P(!e,'a NaN speed does not throw'+(e?': '+e.message:''));
// settings: every row in range
const rows=G.SYSL.flatMap(s=>s.settings||[]); const bad=rows.filter(r=>!(isFinite(r.def)&&r.def>=r.mn&&r.def<=r.mx));
P(rows.length>=25&&!bad.length,`${rows.length} sound settings, defaults in range`+(bad.length?' bad: '+bad.map(r=>r.lab).join(', '):''));
P(new Set(rows.map(r=>r.lab)).size===rows.length,'no duplicate setting rows');
console.log(fails?`${fails} FAIL`:'ALL PASS'); process.exit(fails?1:0);
