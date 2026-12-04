// ---------- loop ----------
let last=performance.now(), timeK=1; const slowK=document.getElementById('slowk'), slowBar=document.getElementById('slowbar');
const DYNRES=sysStore('baldy.dynres2',{on:0,target:60,floor:1}); // off by default: Kyle's rule is never lower quality for fps
const DR={acc:0,n:0,t:0,pr:0};
function dynRes(rawDt){ if(!DYNRES.on)return; const maxPr=Math.min(devicePixelRatio,Q.pr); if(!DR.pr)DR.pr=renderer.getPixelRatio();
  DR.acc+=rawDt; DR.n++; DR.t+=rawDt; if(DR.t<0.75)return; const fps=DR.n/DR.acc; DR.acc=0; DR.n=0; DR.t=0;
  let pr=DR.pr; if(fps<DYNRES.target-3)pr-=fps<DYNRES.target*0.75?0.25:0.1; else if(fps>DYNRES.target-0.5)pr+=0.05;
  pr=Math.max(Math.min(DYNRES.floor,maxPr),Math.min(maxPr,pr)); if(Math.abs(pr-DR.pr)<0.01)return; DR.pr=pr; renderer.setPixelRatio(pr); resize(); }
system('aa',{step:4,name:'Anti-aliasing (smooth edges with post effects on)',status:'live',live:true,settings:[
  {g:'Performance',lab:'Anti-aliasing with post effects (0 off · 1 SMAA)',mn:0,mx:1,st:1,get:()=>AAQ,set:v=>setAA(v),def:1}]});
system('dynres',{step:4,name:'Hold 60 fps: dynamic resolution',status:'live',live:true,settings:[
  {g:'Performance',lab:'Auto resolution to hold the frame rate (0 off · 1 on)',mn:0,mx:1,st:1,get:()=>DYNRES.on,set:v=>{DYNRES.on=v;DYNRES.save(); if(!v){DR.pr=0;renderer.setPixelRatio(Math.min(devicePixelRatio,Q.pr));resize();}},def:0},
  {g:'Performance',lab:'Target frame rate',mn:30,mx:144,st:1,get:()=>DYNRES.target,set:v=>{DYNRES.target=v;DYNRES.save();},def:60},
  {g:'Performance',lab:'Lowest resolution scale',mn:0.5,mx:2,st:0.05,get:()=>DYNRES.floor,set:v=>{DYNRES.floor=v;DYNRES.save();},def:1}]});
// v31 locked physics (Kyle: "really lock the physics in"): the ski physics always steps at PHYSL.hz (240 a second), whatever the frame rate,
// so the same run ridden the same way comes out the same at 30, 60 or 144 fps (it used to take 6 steps a frame, so the step size followed the
// frame rate and a run drifted half a metre to tens of metres apart; tests/node/fpslock.mjs). Between steps the drawn rider, camera and
// sounds see a blend of the last two steps (PHYSL.smooth) so a 144 Hz screen doesn't judder from 1-then-2 steps a frame.
const PHYSL_DEF={hz:240,smooth:1}; const PHYSL=sysStore('baldy.physlock',PHYSL_DEF);
const PHYS={acc:0,on:false,prev:new THREE.Vector3(),cur:new THREE.Vector3(),shown:new THREE.Vector3(),psiP:0,psiC:0,psiS:0,qP:new THREE.Quaternion(),qC:new THREE.Quaternion(),qS:new THREE.Quaternion(),has:false};
function physFrame(dt){ const P=PHYS, h=1/Math.max(60,PHYSL.hz||240);
  // put back the true state under the blend we showed last frame (unless something moved you since: a reset, a heli drop, the editor)
  if(P.on){ if(S.pos.equals(P.shown))S.pos.copy(P.cur); if(S.psi===P.psiS)S.psi=P.psiC; if(S.qAir.equals(P.qS))S.qAir.copy(P.qC); P.on=false; }
  P.acc+=dt; let n=0;
  while(P.acc>=h-1e-9&&n<16){ P.prev.copy(S.pos); P.psiP=S.psi; P.qP.copy(S.qAir); step(h); ptStep(); P.acc-=h; n++; P.has=true; }
  if(n>=16)P.acc=0; // a long stall: drop the backlog rather than fast-forward
  if(!P.has||!(PHYSL.smooth>0))return;
  P.cur.copy(S.pos); P.psiC=S.psi; P.qC.copy(S.qAir);
  if(P.prev.distanceToSquared(P.cur)>9)return; // a jump (respawn, crash reset): show it as it is
  const a=Math.min(1,P.acc/h), b=1-(1-a)*PHYSL.smooth; // blend from the last step toward this one
  S.pos.lerpVectors(P.prev,P.cur,b); S.psi=P.psiP+Math.atan2(Math.sin(P.psiC-P.psiP),Math.cos(P.psiC-P.psiP))*b; S.qAir.slerpQuaternions(P.qP,P.qC,b);
  P.shown.copy(S.pos); P.psiS=S.psi; P.qS.copy(S.qAir); P.on=true; }
system('physlock',{step:4,name:'Locked physics: same run at any frame rate',status:'live',live:true,settings:[
  {g:'Physics',lab:'Physics steps a second (same at any frame rate)',mn:120,mx:480,st:30,get:()=>PHYSL.hz,set:v=>{PHYSL.hz=v;PHYSL.save();},def:PHYSL_DEF.hz},
  {g:'Physics',lab:'Smooth drawing between physics steps (0 off · 1 on)',mn:0,mx:1,st:1,get:()=>PHYSL.smooth,set:v=>{PHYSL.smooth=v;PHYSL.save();},def:PHYSL_DEF.smooth}]});
function frame(now){
  requestAnimationFrame(frame); STREAM.t0=performance.now();
  dynRes(Math.max(0.001,(now-last)/1000));
  let dt=Math.min(0.05,Math.max(0,(now-last)/1000)); last=Math.max(last,now); // rAF's timestamp can be older than a 'last' set by a click handler (setPaused): a negative dt flung the skier
  if(ED.on){edFrame(dt); if(composer)composer.render(); else renderer.render(scene,camera); return;}
  if(RP.on||PH.on){if(RP.on)rpFrame(dt); else phFrame(dt); if(composer)composer.render(); else renderer.render(scene,camera); return;} // replay / photo mode: the run is frozen underneath
  if(running&&!paused){
    readInput();
    // slow time: hold F to take the world down to ~60% so you can link turns precisely
    const slowing=input.slow&&S.slowE>0.02&&!(S.slowLock>0); S.slowE=Math.max(0,Math.min(1,S.slowE+(slowing?-dt/FEEL.slowLen:dt/FEEL.slowRecharge))); if(S.slowE<=0.02&&input.slow)S.slowLock=0.6; if(!input.slow)S.slowLock=0; else if(S.slowLock>0&&S.slowE>0.25)S.slowLock=0;
    if(S.crashSlowT>0)S.crashSlowT-=dt; timeK+=(Math.min(slowing?FEEL.slowmo:1,S.crashSlowT>0?FEEL.crashSlow:1)-timeK)*Math.min(1,dt*(S.crashSlowT>0?14:8)); slowK.style.transform=`scaleX(${S.slowE.toFixed(3)})`; slowBar.classList.toggle('empty',S.slowE<0.05); dt*=timeK; document.body.classList.toggle('slowmo',timeK<0.95);
    if(window.__hold){} else if(CAR.in)carStep(dt); else if(LR.on){} else if(BOOT.on)bootStep(dt); else physFrame(dt);
    if(S.pos.y<S.lastY) S.vert+=S.lastY-S.pos.y; S.lastY=S.pos.y;
    if(outOfWorld(S.pos.x,S.pos.z)){flash('Out of bounds','Back to your last spot');respawn();}
  } else if(running)dt=0; /* v76 paused: the whole world holds still (spray, cloth, snowfall, water, chairs, people) */ else dt*=0.5;
  if(hgt&&res&&starts.summit){
    if(!running){ // idle flyover behind the menu
      const t=now/1000*0.04; const cx=starts.summit[0]+Math.cos(t)*1800, cz=starts.summit[1]+Math.sin(t)*1800;
      camera.position.set(cx,H(cx,cz)+420,cz); camera.lookAt(starts.summit[0],H(starts.summit[0],starts.summit[1])-150,starts.summit[1]);
      S.pos.set(starts.summit[0],H(starts.summit[0],starts.summit[1]),starts.summit[1]);
    } else if(CAR.in){carCam(dt);updateHUD(dt);} else if(LR.on){updateHUD(dt);} else {updateSkier(dt);updateCamera(dt);if(!BOOT.on)spray(dt);updateHUD(dt);}
    updAudio(running&&!paused);
    updateLifts(paused&&running?0:dt); if(running)liftAfter(paused?0:dt); // on a lift: seat pose + camera after the chairs move (59_lift_ride)
    updateHeli(dt); updateChunks(dt,camera.position.x,camera.position.z); updateWorldTerrain(camera.position.x,camera.position.y,camera.position.z); updateTowns(dt,camera.position.x,camera.position.z);
    if(patch.mesh)updatePatch(running?S.pos.x:camera.position.x,running?S.pos.z:camera.position.z); if(running&&!paused&&!CAR.in&&!BOOT.on&&!LR.on)updateTracks(); if(running&&!paused&&BOOT.on&&!CAR.in)updateBootPrints();
    sun.position.copy(S.pos).addScaledVector(SUNDIR,200); sun.target.position.copy(S.pos);
  }
  sysUpdate(dt,running&&!paused);
  if(!heliEl.hidden&&H3.on&&mapImg)renderHeli3D();
  if(window.__shot){const c=window.__shot;camera.position.set(...c.p);camera.lookAt(...c.l);updateChunks(1,c.p[0],c.p[2],true);updateWorldTerrain(c.p[0],c.p[1],c.p[2],true);updateTowns(1,c.p[0],c.p[2],true);if(patch.mesh&&c.patch)updatePatch(c.patch[0],c.patch[1]);}
  if(heliEl.hidden||window.__shot){if(composer)composer.render(); else renderer.render(scene,camera);} // the heli map covers the whole screen: skip the game view under it
  renderPreview(now);
}

(async()=>{
  try{ await loadDEM(); }catch(err){document.getElementById('loading').textContent='Could not load the elevation data. Reload the page to try again.';console.error(err);return;}
  // summit = highest point in the data
  let mi=0; for(let i=1;i<N*N;i++) if(hgt[i]>hgt[mi]) mi=i;
  const sx=(mi%N)*DX-W/2, sz=Math.floor(mi/N)*DZ-Hd/2;
  // start a few meters off the top, down the fall line
  const nn=normalAt(sx+15,sz+15,new THREE.Vector3());
  starts.summit=[sx+nn.x*25+8,sz+nn.z*25+8];
  // Roundhouse: just below the top of the Roundhouse Gondola
  const gt=lonlat(43.662487,-114.3885985), gb=lonlat(43.6703335,-114.3679541);
  starts.round=[gt[0]+(gt[0]-gb[0])*0.0+25,gt[1]+30];
  {let best=-1,bx=0,bz=0; const cand=[]; for(let j=8;j<N-8;j+=2)for(let i=8;i<N-8;i+=2){const x=i*DX-W/2,z=j*DZ-Hd/2,k=j*N+i;
     const gx=(hgt[k+1]-hgt[k-1])/(2*DX),gz=(hgt[k+N]-hgt[k-N])/(2*DZ),a=Math.atan(Math.hypot(gx,gz));
     if(a<0.4||a>0.62||cov[k]>0.35)continue; const sc=POW(x,z)+0.0004*hgt[k]; if(sc>0.3)cand.push([sc,x,z]); if(sc>best){best=sc;bx=x;bz=z;}}
   // pick the stash with the longest deep line below it (walk the fall line 200 m), not just the deepest single spot
   cand.sort((a,b)=>b[0]-a[0]); let bestL=-1; for(const [sc,x0,z0] of cand.slice(0,400)){let x=x0,z=z0,sum=0; for(let st=0;st<20;st++){const e=2, gx=Hb(x+e,z)-Hb(x-e,z), gz=Hb(x,z+e)-Hb(x,z-e), gl=Math.hypot(gx,gz)||1; x-=gx/gl*10; z-=gz/gl*10; sum+=Math.min(1,POW(x,z))*(1-ROCKM(x,z));} if(sum>bestL){bestL=sum;bx=x0;bz=z0;}}
   starts.powder=[bx,bz];}
  initPark(); starts.park=[PARK.a[0]-parkDir[0]*25,PARK.a[1]-parkDir[1]*25]; if(TESTMAP){tmStarts();tmMarkers();} if(WLD.on){dollarLifts(); dollarStarts(); townStarts();}
  padBuild(); if(!TESTMAP){ctBuild(); rvBuild();} buildMoguls(); townsInit(); buildTerrain(); buildRocks(); buildLifts(); liftModels(); buildTrees([...LINES.lines.map(l=>l.top),...LINES.runs.map(r=>[r.top[0]+3,r.top[1]+3]),starts.summit,starts.round,starts.park,starts.powder,...Array.from({length:13},(_,i)=>[PARK.a[0]+parkDir[0]*i*28,PARK.a[1]+parkDir[1]*i*28])]); treeModels().catch(e=>console.warn('tree models not loaded',e)); buildMap(); buildSigns(); buildLineList(); edLoad(); carSpawn(); sysInit();
  {if(chunks.length&&!chunks[0].hi)buildHiChunk(chunks[0]); const hidden=[]; scene.traverse(o=>{if((o.isMesh||o.isInstancedMesh)&&!o.visible){hidden.push(o);o.visible=true;}}); try{renderer.compile(scene,camera);
      // shadow-pass shaders only compile for things inside the sun's shadow box, and the helmet-cam lens pass only when on:
      // aim the shadow box at the hi-detail tree chunk and switch the lens on for this one render (was a 170 ms stall on
      // the first teleport / camera switch, measured on the Mac)
      const sp=sun.position.clone(), st=sun.target.position.clone(), fe=typeof fishPass!=="undefined"&&fishPass?fishPass.enabled:null;
      if(chunks.length){const c=chunks[0]; sun.target.position.set(c.x,H(c.x,c.z),c.z); sun.position.copy(sun.target.position).addScaledVector(SUNDIR,200); sun.target.updateMatrixWorld();}
      if(fe!==null)fishPass.enabled=true;
      renderer.shadowMap.needsUpdate=true; if(typeof composer!=="undefined"&&composer)composer.render(); else renderer.render(scene,camera);
      sun.position.copy(sp); sun.target.position.copy(st); sun.target.updateMatrixWorld(); if(fe!==null)fishPass.enabled=fe;
      renderer.shadowMap.needsUpdate=true; if(typeof composer!=="undefined"&&composer)composer.render(); else renderer.render(scene,camera);}catch(e){console.warn("precompile",e);} for(const o of hidden)o.visible=false;} // compile every shader (incl. shadow + post) now, not mid-ride
  document.getElementById('loading').textContent='Pick where to drop in'; document.getElementById('b-start').disabled=false;
  window.__game={placeAt,CAM,TT,wallLook,PT,PTR,ptStep,ptCrater,ptFill,ptSave,ptLoad,ptRebuild,ptClear,ptGeo,ptMesh,Q,SUNDIR,FS,FARSH,FARQ,sunFar,farShadowSetup,farShadowFrame,fsDraw,setQuality,QK:()=>QK,H3,HV,setHeliView,RV,rvAt,CT,ctAt,Hb,RES,wt:()=>({nodes:WT.nodes,drawn:WT.drawn,queue:WT.queue.length,built:WT.built,ms:Math.round(WT.ms)}),townCar,WLD,starts,THREE,crash,sky:{solarPos,WX,SKYS,CLOCK,sun,hemi,renderer},jc:{fly:jcFly,lipV:jcLipV,pop:jcPop,JC,sweet:kickSweet},terms:()=>_terms,bootPrints:()=>bootPrints,spray,edRebuildAll,renderer,scene,chunks,patch,patchAt:(x,z)=>updatePatch(x,z,true),treeList:()=>trees,tracks:typeof updateTracks!=="undefined"?updateTracks:null,camReset:()=>{camInit=false;camInit2=false;S.camRel=null;hcInit=false;},setCam:m=>{camMode=m;input.fp=m===2;hcInit=false;},outfit:o=>{if(o)Object.assign(prefs,o);applyColors();applyStyle(rider);return {...prefs};},railTry,updateLifts,KICK_:()=>KICK,groundY,NPC,CAR,BOOT,bootToggle,carEnter,carNear,CARF,SYS,BUS,CLOCK,REPLAY,STATS,CAREER,RESORTS,JOBS,HOUSING,careerNextDay,careerHire,careerNew,ED,treeAt:i=>trees[i],GROOM,FOREST,COV,scene:()=>scene,gtao:()=>gtao,drawnAt:drawnSnowY,towerAt:i=>towers[i],camera,park:()=>({PARK,parkDir,KICK,kickDims}),FEEL,setSkiType,SKIS,S,starts,input,start,step,H,heliDrop,openHeli,trees:()=>trees.length,riders:()=>riders.length,towers:()=>towers.length,upd:updateSkier,loopStep:dt=>{physFrame(dt); updateSkier(dt);},CB,CRASH,crashStart,crashGetUp,RAG,ragAudit,PHYS,PHYSL,normalAt,GOALS,CHL,GS,chBoard,chNext,SPR,SPRAY,sprayBurst,sprayLive:()=>{let n=0,k=[0,0,0];for(let i=0;i<pLife.length;i++)if(pLife[i]>0){n++;k[pA[i*4+2]]++;}return {n,k};},sprayAt:i=>[pPos[i*3],pPos[i*3+1],pPos[i*3+2],pFl[i],pA[i*4+2],pLife[i],pVel[i*3],pVel[i*3+1],pVel[i*3+2]],sideV:()=>s,sprayN:()=>pLife.length,rider,skier,updCam:updateCamera,LINES:()=>LINES,startLine,HV:()=>HV,zoomAt:typeof zoomAt!=="undefined"?zoomAt:null};
})();
requestAnimationFrame(frame);
