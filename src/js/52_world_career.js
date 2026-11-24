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

