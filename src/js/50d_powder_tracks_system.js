// ---------- lasting powder tracks: per frame work and settings (20b_powder_tracks) ----------
system('powtracks',{step:8,name:'Lasting tracks in powder',status:'live',live:true,
  init(){if(ptLoad()>0)PT.rb=0; /* drawn 300 points a frame */
    BUS.on('drop',()=>{PT.brk=PT.cbrk=true; PT.lx=PT.lz=PT.cx=PT.cz=1e9;});
    BUS.on('getup',d=>{if(d&&d.where==='here')ptCrater(S.pos.x,S.pos.z,S.psi); PT.brk=true;});
    const bye=()=>{if(PT.dirty)ptSave();}; addEventListener('pagehide',bye); document.addEventListener('visibilitychange',()=>{if(document.hidden)bye();});},
  update(dt,playing){PT.t+=dt; ptMesh.visible=PTR.on>0; if(!(PTR.on>0))return; ptRebuildStep(300);
    if(playing)ptHead(); ptFill(dt,(SKYS.cur.snow||0)*WX.snow);
    if(PT.saveT>0){PT.saveT-=dt; if(PT.saveT<=0)ptSave();}
    ptFlush();},
  settings:[{g:'Powder tracks',lab:'Lasting tracks in powder (0 off)',mn:0,mx:1,st:1,get:()=>PTR.on,set:v=>{PTR.on=v;PTR.save();},def:PTR_DEF.on},
    {g:'Powder tracks',lab:'Trench depth',mn:0.2,mx:2,st:0.05,get:()=>PTR.depth,set:v=>{PTR.depth=v;PTR.save();},def:PTR_DEF.depth},
    {g:'Powder tracks',lab:'Berm of pushed snow beside the trench',mn:0,mx:2,st:0.05,get:()=>PTR.berm,set:v=>{PTR.berm=v;PTR.save();ptRebuild();},def:PTR_DEF.berm},
    {g:'Powder tracks',lab:'Snowfall fills the tracks back in (0 never)',mn:0,mx:3,st:0.05,get:()=>PTR.fill,set:v=>{PTR.fill=v;PTR.save();},def:PTR_DEF.fill},
    {g:'Powder tracks',lab:'Keep your tracks for next time (0 no · 1 yes)',mn:0,mx:1,st:1,get:()=>PTR.keep,set:v=>{PTR.keep=v;PTR.save(); if(v>0)ptSave(); else try{localStorage.removeItem(PT_KEY);}catch(e){}},def:PTR_DEF.keep},
    {g:'Powder tracks',lab:'Erase every track on this map (set to 1)',mn:0,mx:1,st:1,get:()=>0,set:v=>{if(v>0)ptClear(false);},def:0}]});
