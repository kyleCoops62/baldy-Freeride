// ---------- ski types ----------
// R = sidecut radius (m), grip = edge hold, glide = base friction (lower is faster), pop/spin = trick power,
// forgive = how crooked a landing you can ride away from, stab = steadiness at high speed
const SKIS={
  freeride:{name:'Freeride',len:1.80,tip:0.135,waist:0.100,tail:0.122,twin:0.45,R:17,grip:1.00,glide:1.00,pop:1.00,spin:1.00,forgive:1.00,stab:1.00,top:0x14d2c8,acc:0x0f1b2a,
    blurb:'All-mountain all-rounder. Good everywhere, best nowhere.'},
  race:{name:'Race',len:1.88,tip:0.104,waist:0.068,tail:0.090,twin:0,R:21,grip:1.40,glide:0.72,pop:0.80,spin:0.65,forgive:0.72,stab:1.40,top:0xd9262b,acc:0xf2f2f2,
    blurb:'Stiff GS skis. Fastest base and iron edge grip, but slow to spin and harsh on bad landings.'},
  park:{name:'Park',len:1.62,tip:0.118,waist:0.088,tail:0.116,twin:1,R:13,grip:0.82,glide:1.12,pop:1.35,spin:1.45,forgive:1.38,stab:0.68,top:0xffd23f,acc:0x7a3cff,
    blurb:'Short, soft twin tips. Big pop, quick spins, forgiving landings. They chatter when you go fast.'},
  powder:{name:'Powder',len:1.86,tip:0.148,waist:0.118,tail:0.132,twin:0.6,R:20,grip:0.88,glide:0.95,pop:1.10,spin:0.90,forgive:1.22,stab:1.05,top:0xf3efe6,acc:0x1d6e4f,
    blurb:'Fat, rockered skis. Float over bumps and forgive mistakes, but slower edge to edge.'},
};
const PALETTE={
  jacket:[0xff7a1a,0xe23b3b,0x2f7de1,0x1fa37a,0xf2c230,0x8e44ad,0xf4f4f4,0x1d1f24],
  pants:[0x1d2c44,0x2b2b2b,0x6b4f2a,0xe8e2d6,0x3a5a40,0xc0392b,0x5b6f8a],
  helmet:[0xeef5ff,0x111418,0xff7a1a,0x2f7de1,0xe23b3b,0x9aa3ad],
  lens:[0xffa12b,0x3ad1ff,0xff3fa4,0x7cff6b,0xc9c9c9,0x2a2a2a],
  gloves:[0x111418,0xff7a1a,0xeef5ff,0xe23b3b,0x2f7de1],
  skin:[0xf1c9a5,0xe0ac80,0xc68a5e,0x9a6440,0x6b4429],
};
const prefs={jacket:0xff7a1a,pants:0x1d2c44,helmet:0xeef5ff,lens:0xffa12b,gloves:0x111418,skin:0xe0ac80,ski:'freeride',jstyle:'tall',fit:'baggy',hat:'helmet',gog:'cyl',pack:'on'};
const STYLES={jstyle:[['shell','Shell'],['puffer','Puffer'],['anorak','Anorak'],['tall','Tall tee']],fit:[['slim','Slim'],['regular','Regular'],['baggy','Baggy']],hat:[['helmet','Helmet'],['beanie','Beanie'],['hood','Hood up']],gog:[['cyl','Cylindrical'],['sph','Spherical']],pack:[['on','On'],['off','Off']]};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('baldy.rider')||'{}'));}catch(e){}
if(!SKIS[prefs.ski])prefs.ski='freeride';
for(const k in STYLES)if(!STYLES[k].some(o=>o[0]===prefs[k]))prefs[k]=STYLES[k][0][0];
function savePrefs(){try{localStorage.setItem('baldy.rider',JSON.stringify(prefs));}catch(e){}}
for(const [id,T] of Object.entries(SKIS))T.id=id;
// v71 (roadmap "skis: adjustable length + stiffness, real physics"): prefs.skiLen = cm longer/shorter than the model's stock length (-15..+15),
// prefs.skiFlex = -1 soft .. +1 stiff. Same shape scaled: sidecut radius grows with length, swing weight (spin) falls ~1/L^1.5, a longer
// ski runs steadier; a stiffer one holds an edge and pops harder at speed but punishes a crooked landing, a soft one butters and forgives
// but chatters when you go fast.
function skiTune(T){const d=Math.max(-15,Math.min(15,+prefs.skiLen||0)), f=Math.max(-1,Math.min(1,+prefs.skiFlex||0)), r=(T.len+d/100)/T.len;
  return Object.assign({},T,{len:T.len*r, R:T.R*r, spin:T.spin*Math.pow(r,-1.5)*(1-0.08*f), stab:T.stab*Math.pow(r,1.5)*(1+0.22*f), grip:T.grip*Math.sqrt(r)*(1+0.15*f),
    pop:T.pop*(1+0.12*f), forgive:T.forgive*(1-0.18*f), lenD:d, flex:f});}
let SK=skiTune(SKIS[prefs.ski]);

