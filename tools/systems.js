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
system('clock',{step:6,name:'Game clock',status:'live (sun hookup in step 6)',live:true,
  update(dt,playing){if(CLOCK.mode===1&&playing){CLOCK.hour=(CLOCK.hour+dt*CLOCK.speed/3600+24)%24;} CLOCK.t+=dt;},
  settings:[{g:'Time of day',lab:'Clock (0 fixed · 1 sped up · 2 real time)',mn:0,mx:2,st:1,get:()=>CLOCK.mode,set:v=>{CLOCK.mode=v;CLOCK.save();},def:CLOCK_DEF.mode},
            {g:'Time of day',lab:'Hour (fixed or start)',mn:0,mx:23.75,st:0.25,get:()=>CLOCK.hour,set:v=>{CLOCK.hour=v;CLOCK.save();},def:CLOCK_DEF.hour},
            {g:'Time of day',lab:'Sped-up rate (game minutes per real minute)',mn:1,mx:240,st:1,get:()=>CLOCK.speed,set:v=>{CLOCK.speed=v;CLOCK.save();},def:CLOCK_DEF.speed}]});

// ---- replay buffer (step 7: crash slow-mo, drone/replay cam, photo mode, clips all read this) ----
const REPLAY_DEF={seconds:30,hz:30};
const REPLAY=Object.assign(sysStore('baldy.replay',REPLAY_DEF),{buf:null,n:0,head:0,acc:0});
// one frame = pos xyz, quat xyzw, speed, crouch, air flag = 10 floats
REPLAY.alloc=()=>{REPLAY.n=Math.ceil(REPLAY.seconds*REPLAY.hz); REPLAY.buf=new Float32Array(REPLAY.n*10); REPLAY.head=0; REPLAY.count=0;};
REPLAY.frame=(i)=>{const k=((REPLAY.head-1-i)%REPLAY.n+REPLAY.n)%REPLAY.n; return REPLAY.buf.subarray(k*10,k*10+10);}; // i=0 newest
system('replay',{step:7,name:'Replay buffer',status:'recording (viewer in step 7)',live:true,init(){REPLAY.alloc();},
  update(dt,playing){if(!playing||!REPLAY.buf)return; REPLAY.acc+=dt; const step=1/REPLAY.hz; if(REPLAY.acc<step)return; REPLAY.acc%=step;
    const b=REPLAY.buf, o=REPLAY.head*10, q=skier.quaternion; b[o]=S.pos.x;b[o+1]=S.pos.y;b[o+2]=S.pos.z;b[o+3]=q.x;b[o+4]=q.y;b[o+5]=q.z;b[o+6]=q.w;b[o+7]=S.vel.length();b[o+8]=input.crouch?1:0;b[o+9]=S.ground?0:1;
    REPLAY.head=(REPLAY.head+1)%REPLAY.n; REPLAY.count=Math.min(REPLAY.n,(REPLAY.count||0)+1);},
  settings:[{g:'Replay',lab:'Seconds kept for replays',mn:5,mx:120,st:1,get:()=>REPLAY.seconds,set:v=>{REPLAY.seconds=v;REPLAY.save();REPLAY.alloc();},def:REPLAY_DEF.seconds}]});

// ---- session stats + best scores (step 12 favorites, step 13 comps and judges score runs from these events) ----
const STATS={run:{score:0,tricks:0,crashes:0,air:0,best:null,t0:0},best:sysStore('baldy.best',{score:0,trick:0,trickName:'',topMph:0,air:0})};
system('stats',{step:13,name:'Run stats and best scores',status:'live (judging in step 13)',live:true,
  init(){BUS.on('trick',d=>{const r=STATS.run;r.score+=d.total;r.tricks++;r.air=Math.max(r.air,d.air||0); const B=STATS.best;
      if(d.total>B.trick){B.trick=d.total;B.trickName=d.name;} if((d.air||0)>B.air)B.air=d.air; if(S.score>B.score)B.score=S.score; B.save();});
    BUS.on('crash',()=>{STATS.run.crashes++;});
    BUS.on('drop',()=>{STATS.run={score:0,tricks:0,crashes:0,air:0,t0:CLOCK.t};});},
  update(dt,playing){if(playing&&S.topMph>STATS.best.topMph){STATS.best.topMph=S.topMph; if(!(CLOCK.t%2<dt))return; STATS.best.save();}}});

// ---- slots for the rest of the plan: each fills in init/update/settings when its step is built ----
for(const [id,step,name] of [
  ['mac',2,'Mac build + GitHub backup + feel test course'],['lidar',3,'Lidar terrain: Baldy, then Dollar + jump customizer'],['perf',4,'60 fps pass, objects stay editable'],
  ['rails',5,'Rails, boxes, corks, presses'],['weather',6,'Weather, night skiing, tower and groomer lights'],['ragdoll',7,'Ragdoll, crash slow-mo, drone cam, photo mode, MP4 clips'],
  ['lifts',8,'Ridable lifts (real time or skip)'],['npc',8,'NPC skiers, short lift lines'],['rider',9,'Blender rider + layered clothing'],
  ['valley',10,'Wood River Valley terrain + backcountry'],['towns',10,'Towns, lodges, interiors (modular kit)'],['life',11,'Shops, townspeople, cars, wildlife, money'],
  ['boot',12,'Bootpacking'],['music',12,'Music (code soundtrack, swap in your own)'],['keys',12,'Remappable keys'],['comps',13,'Comps + story mode with judges']])
  if(!SYS.has(id))system(id,{step,name});

// ---------- WORLD + CAREER skeleton: many resorts, you roll into town broke and work your way up ----------
// RESORTS: every resort is data. Baldy is live; others plug in with their own terrain pack (heightmap, features, lines, lifts, town).
const RESORTS={
  sunvalley:{name:'Sun Valley, Idaho',live:true,town:'Ketchum',mountains:{baldy:{name:'Bald Mountain',live:true},dollar:{name:'Dollar Mountain',live:false}},
    jobs:['dish','lift','shop','patrol','instructor','coach'],housing:['car','couch','bunk','condo','cabin']},
  // more resorts get added here (name, mountains, town, jobs, housing) as their terrain is built
};
// CAREER ladder data, all tweakable. pay = $ per shift, rep = reputation needed, ski = free hours on the hill per day
const JOBS={dish:{name:'Dishwasher',pay:90,rep:0,ski:6},lift:{name:'Lift operator',pay:120,rep:50,ski:5,perk:'free pass'},shop:{name:'Ski shop tech',pay:130,rep:150,ski:4,perk:'gear discount'},
  patrol:{name:'Ski patrol',pay:170,rep:600,ski:7,perk:'early tracks'},instructor:{name:'Instructor',pay:160,rep:400,ski:5},coach:{name:'Freeride coach',pay:240,rep:1500,ski:6},
  pro:{name:'Sponsored pro',pay:0,rep:5000,ski:10,perk:'sponsor pay + free gear'}};
const HOUSING={car:{name:'Sleeping in your car',rent:0,rest:0.6},couch:{name:'A friend\'s couch',rent:15,rest:0.75},bunk:{name:'Employee housing bunk',rent:30,rest:0.85},
  condo:{name:'Shared condo',rent:70,rest:1},cabin:{name:'Your own cabin',rent:150,rest:1.1}};
const CAREER_DEF={resort:'sunvalley',money:60,rep:0,day:1,job:'',home:'car',pass:'',energy:1,sponsors:[],gear:['starter'],sandbox:1,started:0};
const CAREER=sysStore('baldy.career',CAREER_DEF);
if(!Array.isArray(CAREER.sponsors))CAREER.sponsors=[]; if(!Array.isArray(CAREER.gear))CAREER.gear=['starter'];
const CAREER_TUNE=sysStore('baldy.careerTune',{repPerTrick:0.02,repPerCrash:-1,passPrice:120,dayPass:95,startMoney:60});
function careerMoney(){return CAREER.sandbox?Infinity:CAREER.money;}
function careerSpend(amt,what){if(CAREER.sandbox)return true; if(CAREER.money<amt){BUS.emit('broke',{amt,what});return false;} CAREER.money-=amt; CAREER.save(); BUS.emit('money',{d:-amt,what}); return true;}
function careerEarn(amt,why){CAREER.money+=amt; CAREER.save(); BUS.emit('money',{d:amt,what:why});}
function careerRep(d,why){CAREER.rep=Math.max(0,CAREER.rep+d); CAREER.save(); BUS.emit('rep',{d,why});}
function careerJobsOpen(){return Object.entries(JOBS).filter(([k,j])=>CAREER.rep>=j.rep).map(([k])=>k);}
function careerHire(job){if(!JOBS[job]||CAREER.rep<JOBS[job].rep)return false; CAREER.job=job; CAREER.save(); BUS.emit('hired',{job}); return true;}
function careerMove(home){if(!HOUSING[home])return false; CAREER.home=home; CAREER.save(); BUS.emit('moved',{home}); return true;}
// a day: work a shift (pay), pay rent, rest refills energy by housing quality. Story beats and town scenes hook the 'day' event.
function careerNextDay(worked){const j=JOBS[CAREER.job], h=HOUSING[CAREER.home]; if(worked&&j)careerEarn(j.pay,'shift: '+j.name); if(h.rent)careerSpend(h.rent,'rent');
  CAREER.energy=Math.min(1,h.rest); CAREER.day++; CAREER.save(); BUS.emit('day',{day:CAREER.day});}
function careerSummary(){const j=JOBS[CAREER.job], h=HOUSING[CAREER.home];
  return [['Day',CAREER.day],['Cash',CAREER.sandbox?'Unlimited (free mode)':'$'+Math.round(CAREER.money).toLocaleString()],['Rep',Math.round(CAREER.rep).toLocaleString()],['Job',j?j.name:'Looking for work'],['Home',h.name]];}
system('career',{step:11,name:'Career: ski bum to pro',status:'skeleton (town scenes, shops and story come in steps 10, 11, 13)',live:true,
  init(){BUS.on('trick',d=>careerRep(d.total*CAREER_TUNE.repPerTrick,'trick'));
    BUS.on('crash',()=>careerRep(CAREER_TUNE.repPerCrash,'crash'));},
  settings:[{g:'Career',lab:'Free money (sandbox) · 1 on, 0 career',mn:0,mx:1,st:1,get:()=>CAREER.sandbox,set:v=>{CAREER.sandbox=v;CAREER.save();},def:CAREER_DEF.sandbox},
    {g:'Career',lab:'Rep per trick point',mn:0,mx:0.2,st:0.005,get:()=>CAREER_TUNE.repPerTrick,set:v=>{CAREER_TUNE.repPerTrick=v;CAREER_TUNE.save();},def:0.02},
    {g:'Career',lab:'Rep lost per crash',mn:-20,mx:0,st:0.5,get:()=>CAREER_TUNE.repPerCrash,set:v=>{CAREER_TUNE.repPerCrash=v;CAREER_TUNE.save();},def:-1},
    {g:'Career',lab:'Season pass price ($)',mn:0,mx:2000,st:10,get:()=>CAREER_TUNE.passPrice,set:v=>{CAREER_TUNE.passPrice=v;CAREER_TUNE.save();},def:120},
    {g:'Career',lab:'Starting cash ($)',mn:0,mx:5000,st:10,get:()=>CAREER_TUNE.startMoney,set:v=>{CAREER_TUNE.startMoney=v;CAREER_TUNE.save();},def:60}]});
function careerNew(){Object.assign(CAREER,JSON.parse(JSON.stringify(CAREER_DEF)),{money:CAREER_TUNE.startMoney,started:Date.now(),sandbox:CAREER.sandbox}); CAREER.save(); BUS.emit('career-new',{});}
