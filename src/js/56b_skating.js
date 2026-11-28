// ---------- SKATING settings (the ice rink and skate step live in 25b_ice_rink) ----------
system('skate',{step:12,name:'Ice skating',status:'live: walk onto the Sun Valley rink with your skis off',live:true,
  settings:[['push','Stride push (m/s²)',0.5,6,0.1],['top','Cruising speed (m/s)',2,10,0.1],['sprint','Sprint speed, Shift (m/s)',3,14,0.1],['glide','Glide friction',0,0.5,0.005],['drag','Air drag',0,0.05,0.001],
    ['grip','Blade grip (sideways)',1,15,0.1],['carry','Turns keep your speed',0,1,0.05],['turn','Turning speed',0.5,5,0.05],['brake','Hockey stop strength (m/s²)',1,15,0.1],['bounce','Board bounce',0,1,0.05],['stride','Stride rate',0.4,2,0.05],['lean','Lean into turns',0,2,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Ice skating',lab,mn,mx,st,get:()=>SKATE_F[k],set:v=>{SKATE_F[k]=v;SKATE_F.save();},def:SKATE_DEF[k]}))});
window.__rink={RINK,SKATE,SKATE_F,rinkSdf,st:()=>({sk:SKATE.on,boot:BOOT.on,v:+Math.hypot(S.vel.x,S.vel.z).toFixed(2),sdf:+rinkSdf(S.pos.x,S.pos.z).toFixed(2),pos:[+S.pos.x.toFixed(1),+S.pos.y.toFixed(2),+S.pos.z.toFixed(1)],ok:RINK.ok,h:RINK.h,roll:+SKATE.roll.toFixed(2),cr:+S.crouch.toFixed(2)})};
