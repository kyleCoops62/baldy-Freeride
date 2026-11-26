// ---------- snow spray (42_spray): takeoff kicks, crash bursts, clearing on a drop, and the settings ----------
system('spray',{step:6,name:'Snow spray and powder clouds',status:'live',live:true,
  init(){
    BUS.on('takeoff',d=>{if(!d||d.late||S.rail||!sprayFeet())return; const pw=Math.min(1,(S.sink||0)/0.25), m=Math.floor((10+25*pw)*FEEL.sprayAmt);
      for(let j=0;j<2;j++){const T=SPR.tail[j]; for(let q=0;q<m;q++){const k=Math.random()<0.7?0:1;
        sprayEmit(k,T.x,T.y+0.03,T.z,S.vel.x*0.3+rnd()*2,0.8+Math.random()*1.5,S.vel.z*0.3+rnd()*2,k?0.7:0.35+Math.random()*0.25,k?0.12:0.035,k?0.5:0.05,T.y-0.05);}}});
    BUS.on('crash-hit',d=>{if(!(typeof CB!=='undefined'&&CB.on)||SPRAY.crash<=0)return; const now=sprayMat.uniforms.t.value; if(now-SPR.lastHit<0.06)return; SPR.lastHit=now; SPR.crashN++;
      const v=Math.min(14,(d&&d.v)||2), gy=H(CB.p.x,CB.p.z), pc=Math.min(1,POW(CB.p.x,CB.p.z)); sprayBurst(CB.p.x,gy+0.05,CB.p.z,Math.min(3,v/5)*SPRAY.crash*(0.6+0.8*pc),pc,CB.v.x,CB.v.z);});
    BUS.on('drop',()=>{for(let i=0;i<PN;i++){pLife[i]=0; pPos[i*3+1]=-1e5; pA[i*4]=1;} SPR.acc.fill(0);});},
  settings:[
    {g:'Snow spray',lab:'Size of the puffs and clouds',mn:0.3,mx:2.5,st:0.05,get:()=>SPRAY.size,set:v=>{SPRAY.size=v;SPRAY.save();},def:SPRAY_DEF.size},
    {g:'Snow spray',lab:'Powder clouds hang in the air (x)',mn:0.2,mx:3,st:0.05,get:()=>SPRAY.linger,set:v=>{SPRAY.linger=v;SPRAY.save();},def:SPRAY_DEF.linger},
    {g:'Snow spray',lab:'Crystals glint in the sun',mn:0,mx:3,st:0.05,get:()=>SPRAY.sparkle,set:v=>{SPRAY.sparkle=v;SPRAY.save();},def:SPRAY_DEF.sparkle},
    {g:'Snow spray',lab:'Snow thrown up in a crash',mn:0,mx:3,st:0.05,get:()=>SPRAY.crash,set:v=>{SPRAY.crash=v;SPRAY.save();},def:SPRAY_DEF.crash},
    {g:'Snow spray',lab:'Brightness',mn:0.3,mx:2,st:0.05,get:()=>SPRAY.bright,set:v=>{SPRAY.bright=v;SPRAY.save();},def:SPRAY_DEF.bright},
    {g:'Snow spray',lab:'Wind carries the clouds (x weather wind)',mn:0,mx:3,st:0.05,get:()=>SPRAY.wind,set:v=>{SPRAY.wind=v;SPRAY.save();},def:SPRAY_DEF.wind},
    {g:'Snow spray',lab:'Face shots: deep powder up to your chest',mn:0,mx:3,st:0.05,get:()=>SPRAY.face,set:v=>{SPRAY.face=v;SPRAY.save();},def:SPRAY_DEF.face},
    {g:'Snow spray',lab:'Crystals off the tails when gliding fast',mn:0,mx:3,st:0.05,get:()=>SPRAY.glide,set:v=>{SPRAY.glide=v;SPRAY.save();},def:SPRAY_DEF.glide}]});
