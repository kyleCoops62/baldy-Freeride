// ---------- HELICOPTER settings (the heli itself is 26_helicopter) ----------
system('heli',{step:12,name:'Helicopter (heli drops)',status:'live',live:true,
  settings:[['rotor','Main rotor speed (rad/s)',0,60,1],['tail','Tail rotor speed (rad/s)',0,200,5],['blur','Rotor blur disc',0,0.5,0.01],['pitch','Nose down as it leaves',0,0.6,0.01],['bank','Bank away as it leaves',0,0.6,0.01]]
    .map(([k,lab,mn,mx,st])=>({g:'Helicopter',lab,mn,mx,st,get:()=>HELIF[k],set:v=>{HELIF[k]=v;HELIF.save();},def:HELI_DEF[k]}))});
window.__heli=heli;
