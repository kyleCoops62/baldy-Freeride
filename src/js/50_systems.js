// ---------- SYSTEMS: the frame every roadmap step plugs into ----------
// BUS = events between systems (trick, crash, land, respawn, drop...). CLOCK = one game time for sun, lights, NPCs, lifts, traffic.
// SYS = one slot per roadmap step: {step,name,status,init(),update(dt),settings:[...]} ; settings join the Settings screen once a system is live.
const BUS={h:{},on(ev,f){(this.h[ev]||(this.h[ev]=[])).push(f);return f;},off(ev,f){const l=this.h[ev];if(l){const i=l.indexOf(f);if(i>=0)l.splice(i,1);}},
  emit(ev,d){const l=this.h[ev];if(l)for(const f of l.slice()){try{f(d);}catch(e){console.error('[bus '+ev+']',e);}}}};
const SYS=new Map();
function system(id,def){const s=Object.assign({id,step:0,name:id,status:'planned',live:false,settings:[],init:null,update:null,started:false},def); SYS.set(id,s); return s;}
function sysInit(){for(const s of SYS.values())if(s.live&&s.init&&!s.started){s.started=true;try{s.init();}catch(e){console.error('[sys '+s.id+']',e);s.live=false;}}}
function sysUpdate(dt,playing){for(const s of SYS.values())if(s.live&&s.update){try{s.update(dt,playing);}catch(e){console.error('[sys '+s.id+']',e);s.live=false;}}}
function sysSettings(L){for(const s of SYS.values())if(s.live)for(const it of s.settings)L.push(it);}
function sysStore(key,def){let v={}; try{v=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){} const o=Object.assign({},def,v);
  o.save=()=>{const c={};for(const k in def)c[k]=o[k];try{localStorage.setItem(key,JSON.stringify(c));}catch(e){}}; return o;}

// ---- game clock (step 6 drives the sun from it; lifts, NPCs and traffic read it too) ----
const CLOCK_DEF={mode:0,hour:13,speed:30}; // mode 0 fixed, 1 sped up, 2 real time
const CLOCK=Object.assign(sysStore('baldy.clock',CLOCK_DEF),{t:0});
CLOCK.now=()=>CLOCK.mode===2?(()=>{const d=new Date();return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;})():CLOCK.hour;
system('cloth',{step:9,name:'Outfit cloth',status:'live',live:true,
  settings:[['amount','Outfit movement overall',0,2,0.05],['weave','Jacket fabric weave (bump) strength',0,0.6,0.01],['wind','Wind blows the fabric back',0,3,0.05],['press','Wind presses baggy pants and sleeves on (and billows them behind)',0,3,0.05],['swing','Fabric swings with jumps, landings and carves',0,3,0.05],['flutter','Flutter at speed',0,3,0.05],['flare','Spins flare the jacket out',0,3,0.05],['stiff','Fabric stiffness',10,150,1],['bounce','Fabric damping (lower = bouncier)',0.1,1,0.02],['tail','Jacket tail swing (long jacket)',0,2,0.05],['tailStiff','Jacket tail stiffness',4,120,1],['tailDamp','Jacket tail damping',0.5,12,0.1],['tailWake','Wind on the jacket tail behind you (your wake shields it)',0,1,0.05],['tailSkin','Wind drag along the jacket tail',0,0.5,0.01],['tailFlutter','Jacket tail flutter at speed',0,10,0.1],['tailCone','Jacket tail: furthest it swings from its drape (deg)',20,120,1],['tailCarry','Jacket tail moves with your hips (1 = like worn, 0 = free swinging)',0,1,0.05],['tailAir','Jacket tail floats up in the air',0,1.5,0.05],['tailSideThigh','Jacket tail sides follow the thighs (crouch; reload)',0,1,0.05],['tailHang','Jacket tail hangs with gravity when your hips pitch',0,1,0.05],['clavicle','Shoulders drop with the arms (smooths the shoulder tops)',0,1,0.05],['model','Rider model: 1 Blender rider, 0 uploaded character (reload)',0,1,1]]
    .map(([k,lab,mn,mx,st])=>({g:'Rider · outfit movement',lab,mn,mx,st,get:()=>CLOTH[k],set:v=>{CLOTH[k]=v;CLOTH.save(); if(k==='weave'&&rider&&rider.mix)rider.mix.mat.jacketD.normalScale.set(v,v);},def:CLOTH_DEF[k]}))});
system('clock',{step:6,name:'Game clock',status:'live (sun hookup in step 6)',live:true,
  update(dt,playing){if(CLOCK.mode===1&&playing){CLOCK.hour=(CLOCK.hour+dt*CLOCK.speed/3600+24)%24;} CLOCK.t+=dt;},
  settings:[{g:'Time of day',lab:'Clock (0 fixed · 1 sped up · 2 real time)',mn:0,mx:2,st:1,get:()=>CLOCK.mode,set:v=>{CLOCK.mode=v;CLOCK.save();},def:CLOCK_DEF.mode},
            {g:'Time of day',lab:'Hour (fixed or start)',mn:0,mx:23.75,st:0.25,get:()=>CLOCK.hour,set:v=>{CLOCK.hour=v;CLOCK.save();},def:CLOCK_DEF.hour},
            {g:'Time of day',lab:'Sped-up rate (game minutes per real minute)',mn:1,mx:240,st:1,get:()=>CLOCK.speed,set:v=>{CLOCK.speed=v;CLOCK.save();},def:CLOCK_DEF.speed}]});

// ---- replay buffer (step 7: crash slow-mo, drone/replay cam, photo mode, clips all read this) ----
const REPLAY_DEF={seconds:30,hz:30};
const REPLAY=Object.assign(sysStore('baldy.replay',REPLAY_DEF),{buf:null,n:0,head:0,acc:0});
// one frame = pos xyz, quat xyzw, speed, crouch, air flag, lean, fore, body crouch, grab amount, grab type, ski roll, visual lean, visual height
// offset = 50 floats (Kyle 11-26: replays show the extra ski roll; 16-17 keep the skis on the snow and the feet levelled as you rode); v27g: 18-22 = superpipe stance, signed hand drag, glove snow point (rider frame); v28: 23 seat (0 skiing, 0-1 sitting into a chair, -1 inside a gondola), 24-30 chair pos+quat, 31 seat index; v29: 32-49 trick body (tuck, chest twist/sway, head lead, chest pitch/roll, arm wrap/tuck/out, spotting) + the air pivot x/z (53_air_tricks)
REPLAY.stride=50; REPLAY.alloc=()=>{REPLAY.n=Math.ceil(REPLAY.seconds*REPLAY.hz); REPLAY.buf=new Float32Array(REPLAY.n*REPLAY.stride); REPLAY.head=0; REPLAY.count=0;};
REPLAY.frame=(i)=>{const k=((REPLAY.head-1-i)%REPLAY.n+REPLAY.n)%REPLAY.n; return REPLAY.buf.subarray(k*REPLAY.stride,k*REPLAY.stride+REPLAY.stride);}; // i=0 newest
system('replay',{step:7,name:'Replay buffer',status:'recording (viewer in step 7)',live:true,init(){REPLAY.alloc();},
  update(dt,playing){if(!playing||!REPLAY.buf)return; REPLAY.acc+=dt; const step=1/REPLAY.hz; if(REPLAY.acc<step)return; REPLAY.acc%=step;
    const b=REPLAY.buf, o=REPLAY.head*REPLAY.stride, q=skier.quaternion, F=S.fluid||{}; b[o]=S.pos.x;b[o+1]=S.pos.y;b[o+2]=S.pos.z;b[o+3]=q.x;b[o+4]=q.y;b[o+5]=q.z;b[o+6]=q.w;b[o+7]=S.vel.length();b[o+8]=input.crouch?1:0;b[o+9]=S.ground?0:1; b[o+10]=F.lean??S.lean; b[o+11]=F.fore??S.fore; b[o+12]=F.c??0.3; b[o+13]=S.grabVis??S.grabAmt??0; b[o+14]=Math.max(0,Object.keys(GRABT).indexOf(S.grab||S.airGrab||'')); b[o+15]=F.skiRoll||0; b[o+16]=S.ground&&!S.crashed?(S.visLean||0):0; b[o+17]=skier.position.y-S.pos.y; {const hp=F.hdr>0.01&&F.hdP?F.hdP:null; b[o+18]=F.pst||0; b[o+19]=hp?F.hdr*(F.hdS||1):0; b[o+20]=hp?hp.x:0; b[o+21]=hp?hp.y:0; b[o+22]=hp?hp.z:0;} // superpipe stance + hand drag (signed by the hand) + the glove's snow point in the rider's frame
    {const on=typeof LR!=='undefined'&&LR.on&&!LR.wait&&LR.r; b[o+23]=on?(LR.r.gond?-1:Math.max(0.001,LR.k||0)):0; if(on){const c=LR.cpos,cq=LR.cq; b[o+24]=c.x;b[o+25]=c.y;b[o+26]=c.z;b[o+27]=cq.x;b[o+28]=cq.y;b[o+29]=cq.z;b[o+30]=cq.w;b[o+31]=liftMySeat(LR.r);}}
    if(typeof airRec==='function')airRec(b,o,F); // 32-49: trick body + the pivot offset (53_air_tricks)
    REPLAY.head=(REPLAY.head+1)%REPLAY.n; REPLAY.count=Math.min(REPLAY.n,(REPLAY.count||0)+1);},
  settings:[{g:'Replay',lab:'Seconds kept for replays',mn:5,mx:120,st:1,get:()=>REPLAY.seconds,set:v=>{REPLAY.seconds=v;REPLAY.save();REPLAY.alloc();},def:REPLAY_DEF.seconds}]});

// ---- session stats + best scores (step 12 favorites, step 13 comps and judges score runs from these events) ----
const STATS={run:{score:0,tricks:0,crashes:0,air:0,best:null,t0:0},best:sysStore('baldy.best',{score:0,trick:0,trickName:'',topMph:0,air:0})};
system('stats',{step:13,name:'Run stats and best scores',status:'live (judging in step 13)',live:true,
  init(){BUS.on('trick',d=>{const r=STATS.run;r.score+=d.total;r.tricks++;r.air=Math.max(r.air,d.air||0); const B=STATS.best;
      if(d.total>B.trick){B.trick=d.total;B.trickName=d.name;} if((d.air||0)>B.air)B.air=d.air; if(S.score>B.score)B.score=S.score; B.save();});
    BUS.on('crash',()=>{STATS.run.crashes++;});
    BUS.on('drop',()=>{STATS.run={score:0,tricks:0,crashes:0,air:0,t0:CLOCK.t};});},
  update(dt,playing){if(playing&&S.topMph>STATS.best.topMph+0.5){STATS.best.topMph=S.topMph; STATS.best.save();}}});

// ---- slots for the rest of the plan: each fills in init/update/settings when its step is built ----
for(const [id,step,name] of [
  ['mac',2,'Mac build + GitHub backup + feel test course'],['lidar',3,'Lidar terrain: Baldy, then Dollar + jump customizer'],['perf',4,'60 fps pass, objects stay editable'],
  ['rails',5,'Rails, boxes, corks, presses'],['weather',6,'Weather, night skiing, tower and groomer lights'],['ragdoll',7,'Ragdoll, crash slow-mo, drone cam, photo mode, MP4 clips'],
  ['lifts',8,'Ridable lifts (real time or skip)'],['rider',9,'Blender rider + layered clothing'],
  ['valley',10,'Wood River Valley terrain + backcountry'],['towns',10,'Towns, lodges, interiors (modular kit)'],['life',11,'Shops, townspeople, cars, wildlife, money'],
  ['boot',12,'Bootpacking'],['music',12,'Music (code soundtrack, swap in your own)'],['keys',12,'Remappable keys'],['comps',13,'Comps + story mode with judges']])
  if(!SYS.has(id))system(id,{step,name});

