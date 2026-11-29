// ---------- GLIDE LIFE settings (the system itself is 40b_glide_life) ----------
system('glide',{step:12,name:'Glide life: body on straight runs',status:'live',live:true,
  settings:[['on','Body stays alive on straight runs (0 = old still pose)',0,2,0.05],['chatter','Knees soak up small bumps',0,3,0.05],['sway','Weight drifts fore/aft and side to side',0,3,0.05],['arms','Hands balance with the body',0,3,0.05],['speedTuck','Settle lower as speed builds',0,3,0.05],['stance','Ready stance: knees and ankles flexed, hands forward',0,3,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Glide life',lab,mn,mx,st,get:()=>GLIDEF[k],set:v=>{GLIDEF[k]=v;GLIDEF.save();},def:GLIDE_DEF[k]}))});
window.__glide=GLIDEF;
