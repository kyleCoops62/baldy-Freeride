// ---------- far shadows (16b_far_shadow): per-frame check and the settings ----------
system('farShadow',{step:7,name:'Far shadows: ridges and trees past the near shadow',status:'live',live:true,
  update(dt){farShadowFrame(dt);},
  settings:[
    {g:'Shadows',lab:'Far shadows: ridges and trees far away (0 off)',mn:0,mx:1,st:1,get:()=>FARSH.on,set:v=>{FARSH.on=v;FARSH.save();farShadowSetup();},def:FARSH_DEF.on},
    {g:'Shadows',lab:'Far shadow reach (x, bigger = further but softer)',mn:0.5,mx:2,st:0.05,get:()=>FARSH.dist,set:v=>{FARSH.dist=v;FARSH.save();farShadowSetup();},def:FARSH_DEF.dist},
    {g:'Shadows',lab:'Far shadows redraw at least every (s, 0 = only when you move or the sun moves)',mn:0,mx:60,st:1,get:()=>FARSH.every,set:v=>{FARSH.every=v;FARSH.save();},def:FARSH_DEF.every},
    {g:'Shadows',lab:'Far shadows: redraw after you move this share of their reach',mn:0.05,mx:0.6,st:0.05,get:()=>FARSH.move,set:v=>{FARSH.move=v;FARSH.save();},def:FARSH_DEF.move},
    {g:'Shadows',lab:'Mountains cast far shadows (0 off)',mn:0,mx:1,st:1,get:()=>FARSH.terrain,set:v=>{FARSH.terrain=v;FARSH.save();FS.want=true;},def:FARSH_DEF.terrain},
    {g:'Shadows',lab:'Trees cast far shadows (0 off)',mn:0,mx:1,st:1,get:()=>FARSH.trees,set:v=>{FARSH.trees=v;FARSH.save();FS.want=true;},def:FARSH_DEF.trees}]});
