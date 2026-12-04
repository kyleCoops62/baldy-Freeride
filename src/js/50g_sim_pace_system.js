// 50g: the Sim pace settings group (system() lives in 50_systems; SIM itself in 37_sim_pace so the physics can read it)
system('simpace',{step:2,name:'Sim pace: heavier, slower-reacting skiing',status:'live',live:true,
  settings:[['pace','Sim pace: overall (0 old arcade pace, 1 full simulator)',0,1,0.05],['edge','Sim pace: how much slower your edges build and change',0,1.2,0.05],
    ['body','Sim pace: how much heavier your body reacts (softer, slower springs, slower crouch)',0,1,0.05],['air','Sim pace: how much slower spins and flips wind up',0,0.6,0.05],
    ['legs','Sim pace: how much slower your legs flex and extend through linked turns',0,1,0.05],
    ['pivot','Sim pace: how much slower skids pivot and turns build',0,1,0.05],['glide','Sim pace: extra snow resistance (speed builds slower; top speed barely changes)',0,1,0.05],
    ['slowFree','Sim pace: walking-speed turns stay quick below this speed (pivot + edge pace fade in from half of it, m/s; 0 = always sim pace)',0,15,0.5]]
   .map(([k,lab,mn,mx,st])=>({g:'Sim pace',lab,mn,mx,st,get:()=>SIM[k],set:v=>{SIM[k]=v;SIM.save();},def:SIM_DEF[k]}))});
