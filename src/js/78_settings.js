// ---------- settings: every tuned number is a player setting (search, per-row + per-group reset, presets) ----------
const FEEL_GROUPS={Turning:['loose','turn','leanEase','edgeSnap','carveFlow','drift','angul','inSmooth','butterMin','butterLock','slowStance'],'Speed check':['chkAngle','chkBite','chkIn','chkOut','chkMin'],'Athlete posture (feel loop)':['bodyTilt','handsFwd','handsDrop','handsUpAir','counter','counterMax','fallHold','fallHoldFrom','fallHoldSpan','fallHoldMax','airTuck','airArms','landReach','reachLead','reachK','reachC','landShove','landSoft','landStick'],'Powder':['powTilt','powGrip','powSmear','powDrag','powCrouch','powHands'],'Carving body':['hipBend','ankleFlex','lowerBody','skiAngul','edgeLead','hipDrop','legDrive','footLevel','footDrawn','carveLoad'],'Snow contact':['legReach','foot','hopAir','lipPop'],'Balance and crashes':['wipeTol','wipeTime','landClean','landCrash'],
  Air:['pop','spinBase','spin','flip','flipSpread','airCtl','assist'],'Air rotation':['spotLead','settle','spinMax','flipMax','tuckSpin','tuckFlip','airOver','airAddT','bodyTime','openUp','skiSpinK','airSpinRate','airSpinCap','airFlipRate','airFlipCap'],Landing:['landSquash','squashTime','squashRise','squashDepth','landSpray','landBurst','straighten'],Body:['bodyK','bodyD','headSteady','legsTerrain','pump','absorb'],Camera:['camBack','camUp','camLag','camFollowY','camAirUp','camAirIn'],Snow:['bite','carveDepth','carveGroove','grooveLip','powSink','powSpray','carveSpray','sprayAmt'],Rails:['railBal','railFric','railCatch'],Abilities:['slowmo','slowLen','slowRecharge','poleF'],Poles:['plant','plantTime']};
function settingsList(){const L=[], fu=Object.fromEntries(FEEL_UI.map(r=>[r[0],r]));
  for(const [grp,keys] of Object.entries(FEEL_GROUPS))for(const k of keys){const r=fu[k]; if(r)L.push({g:'Ski feel · '+grp,lab:r[1],mn:r[2],mx:r[3],st:r[4],get:()=>FEEL[k],set:v=>{FEEL[k]=v;saveFeel();},def:FEEL_DEF[k]});}
  const W2=(k,lab,mn,mx,st,after)=>L.push({g:'Snow and world',lab,mn,mx,st,get:()=>WORLD[k],set:v=>{WORLD[k]=v;saveWorld();after&&after();},def:WORLD_DEF[k]});
  W2('powDepth','Powder depth',0,3,0.05); W2('crust','Crust',0,2,0.05); W2('friction','Snow friction (higher = slower)',0.4,2.5,0.05); W2('gravity','Gravity',0.5,1.5,0.01,()=>{g=9.81*WORLD.gravity;});
  const T2=(k,lab,mn,mx,st,live)=>L.push({g:live?'View':'Terrain (press Rebuild world)',lab,mn,mx,st,get:()=>TER[k],set:v=>{TER[k]=v;try{localStorage.setItem('baldy.terrain',JSON.stringify(TER));}catch(e){} live&&live();},def:TER_DEF[k]});
  T2('relief','Lidar detail strength',0,2,0.05); T2('features','Cornices, pillows, spines height',0,2.5,0.05); T2('moguls','Mogul height',0,3,0.05); T2('sastrugi','Wind ridges (sastrugi)',0,3,0.1);
  T2('ripples','Snow surface ripples',0,3,0.1,()=>updatePatch(S.pos.x,S.pos.z,true)); T2('rockSlope','Rock shows above slope',0.1,0.8,0.01); T2('rockAmt','Rock color strength',0,1,0.02); T2('satBlend','Satellite color blend',0,1,0.05);
  T2('treeDensity','Tree density',0,2.4,0.05); for(const [k,lab,mn,mx,st] of [['haze','Far ranges: haze distance (m, higher = clearer)',20000,200000,1000],['hazeMax','Far ranges: most haze',0,1,0.05]])L.push({g:'View',lab,mn,mx,st,get:()=>HORIZ[k],set:v=>{HORIZ[k]=v; if(HZ.u){HZ.u.uHaze.value=HORIZ.haze; HZ.u.uHazeMax.value=HORIZ.hazeMax;} try{localStorage.setItem('baldy.horizon',JSON.stringify(HORIZ));}catch(e){}},def:HORIZ_DEF[k]}); L.push({g:'View',lab:'Full-detail Blender trees within (m)',mn:0,mx:200,st:5,get:()=>TREEB.near,set:v=>{TREEB.near=v;try{localStorage.setItem('baldy.treeb',JSON.stringify(TREEB));}catch(e){}},def:TREEB_DEF.near}); T2('treeSize','Tree size',0.5,1.8,0.05); T2('treeClear','Clearing around starts (m)',0,80,1);
  T2('view','View distance',0.4,2.5,0.05,()=>{scene.fog.near=600*TER.view;scene.fog.far=Q.fog*TER.view;}); T2('fov','Field of view (°)',45,95,1,()=>{camera.fov=TER.fov;camera.updateProjectionMatrix();});
  const C2=(k,lab,mn,mx,st)=>L.push({g:'Helmet cam (C to switch)',lab,mn,mx,st,get:()=>CAM[k],set:v=>{CAM[k]=v;try{localStorage.setItem('baldy.cam',JSON.stringify(CAM));}catch(e){}},def:CAM_DEF[k]});
  C2('fov','Lens width (°)',60,150,1); C2('fisheye','Fisheye bend',0,1,0.05); C2('pitch','Mount tilt down (°)',-10,70,1); C2('roll','Horizon tilts with body',0,1,0.05);
  C2('shake','Shake',0,3,0.05); C2('stiff','Mount stiffness',4,80,1); C2('near','Hide body closer than (m)',0.01,0.8,0.01); C2('airSteady','Steady view in the air',0,1,0.05); C2('airPitch','Air view tilt down (°)',0,80,1); C2('steepUp','Tilt up on steep slopes (°)',0,40,1); C2('switchLook','Riding switch: look over your shoulder where you are going',0,1,0.05); C2('crouchUp','Tilt up in a deep crouch or landing (°)',0,50,1);
  C2('arms','Hands forward into view (0 = same pose as third person)',0,2,0.05); C2('chestOut','Mount distance in front of chest (m)',0.05,0.5,0.01); C2('up','Mount height (m)',-0.6,0.4,0.01); C2('fwd','Mount forward (m)',-0.5,0.5,0.01);
  for(const [k,lab,mn,mx,st] of [['res','3D map terrain detail',0.4,2,0.1],['trees','3D map trees shown',0,1,0.05],['overlay','3D map run/cliff sharpness',0.5,2,0.25],['relief','3D map relief shading',0,2,0.05]])
    L.push({g:'Heli map (reopen to apply)',lab,mn,mx,st,get:()=>MAP3D[k],set:v=>{MAP3D[k]=v;MAP3D.save();H3.built=false;if(h3S){h3S.traverse(o=>{if(o.geometry)o.geometry.dispose();});h3l.innerHTML='';h3Labels=[];}},def:MAP3D_DEF[k]});
  // 3D map close-up (73_heli_map_detail): live ones re-pick tiles next frame, the rest rebake tiles (and the far map) when the map opens
  for(const [k,lab,mn,mx,st,live] of [['on','Close-up detail tiles (1 on)',0,1,1,0],['maxLvl','Close-up deepest level (4 = 25 cm pixels)',1,5,1,1],['split','Close-up sharpness (higher = finer tiles further out)',1.2,4,0.1,1],
      ['ms','Close-up build time a frame (ms)',2,30,1,1],['cache','Close-up tiles kept in memory (most)',20,300,10,1],['memMB','Close-up graphics memory (MB)',32,256,8,1],['worker','Close-up built in a background thread (1 on)',0,1,1,1],['fade','Close-up fade-in (ms, 0 = pop)',0,600,20,1],['prefetch','Close-up loads nearby squares ahead (1 on)',0,1,1,1],['px','Close-up tile texture size (px)',256,1024,256,0],['grid','Close-up terrain mesh per tile (cells)',32,256,32,0],
      ['contour','Contour lines (density, 0 = off)',0,2,0.25,0],['runW','Run corridor width',0.3,2.5,0.05,0],['runFill','Run corridor tint',0,0.8,0.02,0],['runLine','Run line width (0 = corridors only)',0,2,0.1,0],['arrows','Downhill arrows on runs (1 on)',0,1,1,0],
      ['trees3d','Detailed 3D trees up close (1 on)',0,1,1,1],['treeNear','Detailed trees within (m)',200,5000,100,1],['bld3d','Real building shapes up close (1 on)',0,1,1,1],['bldNear','Building shapes within (m)',200,6000,100,1],
      ['chairs','Chairs on the lift ropes (1 on)',0,1,1,0],['minD','Closest zoom (m)',40,400,10,1]])
    L.push({g:'Heli map close-up',lab,mn,mx,st,get:()=>MAPD[k],set:v=>{MAPD[k]=v;MAPD.save(); if(live){if(k==='worker'){try{MD.wk&&MD.wk.terminate();}catch(e){} MD.wk=undefined; MD.wkDead=undefined;} if(k==='fade'||k==='prefetch')return; if(k==='trees3d'||k==='bld3d'||k==='treeNear'||k==='bldNear')return; mdClearTiles(); return;}
      H3.built=false; if(h3S){h3S.traverse(o=>{if(o.geometry)o.geometry.dispose();});h3l.innerHTML='';h3Labels=[];}},def:MAPD_DEF[k]});
  const TW=(k,lab,mn,mx,st,geo)=>L.push({g:'Towns',lab,mn,mx,st,get:()=>TOWN[k],set:v=>{TOWN[k]=v;saveTown(); geo?townRebuild():townLive();},def:TOWN_DEF[k]});
  TW('wallTex','Photo walls (0 = plain colour)',0,1,0.05); TW('wallBump','Wall relief (siding, brick, stone)',0,2,0.05); TW('texScale','Wall texture size',0.5,2,0.05); TW('roadTex','Asphalt texture on the streets (0 = plain)',0,1,0.05); TW('roadBump','Street relief (asphalt, packed snow)',0,2,0.05); TW('bankBump','Snowbank clods',0,2,0.05); TW('roofSnow','Wind-packed snow on roofs',0,2,0.05);
  TW('stoneBase','Houses with a stone base (share)',0,1,0.05,true); TW('baseStone','Stone base: 6 fieldstone photo, 11 ledgestone',6,11,5); TW('housePitched','Houses always pitched (1 on, 0 trust photo)',0,1,1,true);
  TW('doors','Doors, porches and steps (1 on)',0,1,1,true); TW('signs','Shop sign boards (1 on)',0,1,1,true); TW('chimney','Houses with a chimney (share)',0,1,0.05,true); TW('deck','Houses with a deck (share)',0,1,0.05,true); TW('deckDepth','Deck depth (m)',1.2,4,0.1,true); TW('deckLen','Deck length, longest (m)',3,12,0.5,true); TW('baluster','Deck baluster gap (m, 0 = none)',0,1,0.05,true);
  TW('garage','Houses with a garage door and driveway (share)',0,1,0.05,true); TW('driveBank','Driveway snowbank size',0,1.5,0.05,true); TW('eaveHouse','House eave overhang (m)',0.2,1.6,0.05,true); TW('corners','House corner boards (1 on)',0,1,1,true); TW('metalShare','Houses with a standing-seam metal roof (share)',0,1,0.05,true); TW('seams','Metal roof seams (strength)',0,1,0.05); TW('glow','Window and porch light at night (brightness)',0,3,0.05); TW('glowLit','Windows lit at night (share)',0,1,0.05);
  TW('buildMs','Town build time a frame, at least (ms)',0.25,4,0.25); TW('pitchMin','Roof pitch, lowest (degrees)',10,45,1,true); TW('pitchMax','Roof pitch, steepest (degrees)',10,50,1,true); TW('maxRise','Tallest roof rise (m)',2,10,0.25,true); TW('eave','Eave overhang (m)',0,1.5,0.05,true); TW('wingMinArea','Angled wing roof, smallest patch (m²)',4,40,1,true); TW('wingFill','Angled wing roof, how boxy a patch must be',0.5,0.95,0.01,true); TW('wingOut','Angled wing roof, most it may hang past the walls',0,0.4,0.01,true); TW('wingSplit','Angled wing roof, most pieces an L or T patch splits into',0,6,1,true); TW('wingThin','Angled wing roof, narrowest half width (m)',0.8,3,0.1,true);
  sysSettings(L);
  return L;}
function saveWorld(){try{localStorage.setItem('baldy.world',JSON.stringify(WORLD));}catch(e){}}
function savePark(){try{localStorage.setItem('baldy.park',JSON.stringify(KICK.map(K=>({lip:K.lip,ang:K.ang,gap:K.gap,vIn:K.vIn}))));}catch(e){}}
const PRESETS=[
  {n:'Fresh powder',s:{powDepth:1.7,crust:0.15,friction:1}},{n:'Packed',s:{powDepth:0.45,crust:0.3,friction:0.9}},
  {n:'Wind crust',s:{powDepth:0.7,crust:1.8,friction:1}},{n:'Spring slush',s:{powDepth:0.3,crust:0.1,friction:1.6}},
  {n:'Arcade feel',f:{assist:0.9,wipeTol:1.8,spin:1.25,airCtl:1.4,flip:1.2}},{n:'Default feel',f:{...FEEL_DEF}},{n:'Realistic feel',f:{assist:0.2,wipeTol:0.8,spin:0.9,airCtl:0.6,flip:0.85}},{n:'Flowy feel',f:{carveFlow:4.5,drift:1.55,bodyD:0.5,inSmooth:1.3,plant:1.2}},{n:'Close chase cam',f:{camBack:3.2,camUp:1.6,camAirUp:0.8}},{n:'Classic chase cam',f:{camBack:6.5,camUp:2.4,camAirUp:1.6}}];
function buildSettings(){const host=document.getElementById('setgroups'), q=(document.getElementById('setq').value||'').toLowerCase().trim(); host.innerHTML='';
  const pr=document.getElementById('presets'); if(!pr.childElementCount){pr.innerHTML='<span class="eyebrow">Presets</span>';
    for(const P of PRESETS){const b=document.createElement('button');b.className='ghost';b.textContent=P.n;b.onclick=()=>{if(P.s){Object.assign(WORLD,P.s);saveWorld();}if(P.f){Object.assign(FEEL,P.f);saveFeel();}buildSettings();flashSet(P.n+' on');};pr.appendChild(b);}}
  const groups={}; for(const it of settingsList()){if(q&&!(it.lab+' '+it.g).toLowerCase().includes(q))continue;(groups[it.g]=groups[it.g]||[]).push(it);}
  for(const [gname,items] of Object.entries(groups)){const sec=document.createElement('section');sec.className='sgroup';
    sec.innerHTML=`<header><h3>${gname}</h3><button class="ghost sm">Reset group</button></header>`; sec.querySelector('button').onclick=()=>{for(const it of items)it.set(it.def);buildSettings();};
    for(const it of items){const r=document.createElement('div');r.className='srow'+(Math.abs(it.get()-it.def)>1e-9?' changed':'');
      r.innerHTML=`<label>${it.lab}<input type="range" min="${it.mn}" max="${it.mx}" step="${it.st}" value="${it.get()}"></label><input type="number" min="${it.mn}" max="${it.mx}" step="${it.st}" value="${+(+it.get()).toFixed(3)}" aria-label="${it.lab}"><button class="rst" title="Reset to ${it.def}" aria-label="Reset ${it.lab}">↺</button>`;
      const [rg,nb]=r.querySelectorAll('input'), up=v=>{v=Math.min(it.mx,Math.max(it.mn,+v)); if(!isFinite(v))return; it.set(v); rg.value=v; nb.value=+v.toFixed(3); r.classList.toggle('changed',Math.abs(v-it.def)>1e-9);};
      rg.oninput=()=>up(rg.value); nb.onchange=()=>up(nb.value); r.querySelector('.rst').onclick=()=>up(it.def); sec.appendChild(r);}
    host.appendChild(sec);}
  if(!host.childElementCount)host.innerHTML='<p class="note">No settings match that search.</p>';}
function flashSet(t){const h=document.querySelector('#s-set h2');h.dataset.t=t;h.classList.remove('pinged');void h.offsetWidth;h.classList.add('pinged');}
document.getElementById('setq').oninput=()=>buildSettings();
document.getElementById('setrebuild').onclick=()=>location.reload();
document.getElementById('setall').onclick=()=>{Object.assign(FEEL,FEEL_DEF);saveFeel();Object.assign(WORLD,WORLD_DEF);saveWorld();g=9.81;Object.assign(TER,TER_DEF);Object.assign(CAM,CAM_DEF);try{localStorage.removeItem('baldy.cam');}catch(e){}try{localStorage.removeItem('baldy.terrain');}catch(e){}KICK.forEach((K,i)=>Object.assign(K,KICK_DEF[i]));savePark();rebuildPark();Object.assign(TOWN,TOWN_DEF);saveTown();townRebuild();townLive();buildSettings();};
fillReport&&setTimeout(()=>fillReport(),0);
function fillReport(){const sn=WORLD.powDepth>1.3?'Fresh powder':WORLD.crust>1.3?'Wind crust':WORLD.friction>1.3?'Spring slush':WORLD.powDepth<0.6?'Packed':'Packed powder';
  const rows=[['Surface',sn],['Powder',Math.round(WORLD.powDepth*100)+'%'],['Park',ED.objs.filter(o=>o.t==='kicker').length+' jumps open'],['Lifts',LIFTS.length+' running'],['Summit','9,150 ft'],...careerSummary().map(([a,b],i)=>[(i?'':'<i class="rsep"></i>')+a,b])];
  document.getElementById('reportdl').innerHTML=rows.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('');}
document.getElementById('b-resume').onclick=()=>setPaused(false);
function setPaused(p){paused=p;menu.hidden=!p;if(p)showScreen('home');if(!p)last=performance.now();}
function lineEntry(L){let x=L.top[0],z=L.top[1];const v=new THREE.Vector3(); const dx0=L.bot[0]-x,dz0=L.bot[1]-z,l0=Math.hypot(dx0,dz0);
  for(let i=0;i<60;i++){normalAt(x,z,v); const sl=Math.acos(Math.min(1,v.y)); if(sl>THREE.MathUtils.degToRad(14))break;
    // step downhill, biased toward the bottom of the line
    let sx=v.x,sz=v.z,sl2=Math.hypot(sx,sz); if(sl2<0.02){sx=dx0/l0;sz=dz0/l0;}else{sx/=sl2;sz/=sl2;} sx=sx*0.6+dx0/l0*0.4; sz=sz*0.6+dz0/l0*0.4; const q=Math.hypot(sx,sz);
    x+=sx/q*4; z+=sz/q*4; if(nearTree(x,z))break;}
  return [x,z];}
function startLine(L){RESTART.fn=()=>startLine(L); if(L.tm!=null){tmGo(L.tm);return;} const [ex,ez]=lineEntry(L); placeAt(ex,ez); // face toward the bottom of the line
  const dx=L.bot[0]-ex,dz=L.bot[1]-ez; const n=normalAt(ex,ez,new THREE.Vector3()); const fall=Math.atan2(n.x,n.z), toward=Math.atan2(dx,dz);
  let d=toward-fall; d=Math.atan2(Math.sin(d),Math.cos(d)); S.psi=fall+THREE.MathUtils.clamp(d,-0.7,0.7);
  S.safe.psi=S.psi; S.vert=0; camInit=false; running=true; setPaused(false);
  flash(L.t,`${Math.round(L.drop*3.28084).toLocaleString()} ft of vertical · ${L.runs.join(' → ')}`,2600);}
function buildLineList(){const el=document.getElementById('linelist'); el.innerHTML='';
  for(const L of LINES.lines){const b=document.createElement('button');b.className='start k-'+(L.k==='glade'?'g':L.k==='chute'?'dd':'d');b.innerHTML=`<b>${L.t}</b><span>${Math.round(L.drop*3.28084).toLocaleString()} ft · ${L.tm!=null?'test lane '+(L.tm+1)+' (key '+((L.tm+1)%10)+')':L.k==='bowl'?'bowl':L.k==='chute'?'chutes':L.k==='glade'?'trees':'top to bottom'}</span>`;
    b.onclick=()=>startLine(L); el.appendChild(b);}}
// run signs at the top of every named run (Kyle 11-25: where resorts put them, never in the middle of the run):
// at the run's entrance, set off to the side just past the groomed edge (or ~9 m out on open runs), clear of trees
function signSpot(r){ const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); const [x,z]=r.top;
  let q=sg[0]; for(const p of sg)if(Math.hypot(p[0]-x,p[1]-z)>25){q=p;break;} const dl=Math.hypot(q[0]-x,q[1]-z)||1, dx=(q[0]-x)/dl, dz=(q[1]-z)/dl, nx=-dz, nz=dx;
  const ax=x+dx*6, az=z+dz*6; let best=null;
  for(const s of [1,-1]){ let o=4; while(o<26&&GROOM(ax+nx*s*o,az+nz*s*o)>0.35)o+=1; o=Math.min(26,Math.max(o+2.5,9)); const px=ax+nx*s*o, pz=az+nz*s*o;
    const sc=(nearTree(px,pz)?10:0)+o+(GROOM(px,pz)>0.35?20:0)+Math.abs(Hb(px,pz)-Hb(ax,az))*0.5; if(!best||sc<best[2])best=[px,pz,sc];}
  return [best[0],best[1]];}
const signs=[];
function buildSigns(){
  for(const r of LINES.runs){const cv=document.createElement('canvas');cv.width=512;cv.height=128;const c=cv.getContext('2d');
    c.fillStyle='#14324f';c.fillRect(0,0,512,128);c.strokeStyle='#e8eef5';c.lineWidth=6;c.strokeRect(6,6,500,116);
    const col=r.k==='bowl'||r.k==='chute'?'#111':r.drop>380?'#111':'#1b5fbf'; c.fillStyle=col==='#111'?'#0b0b0b':'#1b5fbf';
    if(col==='#111'){c.save();c.translate(64,64);c.rotate(Math.PI/4);c.fillRect(-26,-26,52,52);c.restore();} else {c.beginPath();c.arc(64,64,30,0,7);c.fill();}
    c.fillStyle='#fff';c.font='700 46px Archivo, Arial Narrow, sans-serif';c.textBaseline='middle';c.fillText(r.n.slice(0,22),112,66);
    const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
    // a real board on two posts, planted 1.2 m into the snow so it never floats over the coarser far terrain; faces uphill, readable both sides
    const [px,pz]=signSpot(r); const gy=Math.min(H(px,pz),Hb(px,pz)-0.45,H(px-1.6,pz),H(px+1.6,pz),H(px,pz-1.6),H(px,pz+1.6));
    const nrm=normalAt(px,pz,new THREE.Vector3()), face=Math.atan2(-nrm.x,-nrm.z);
    const sp=new THREE.Group(); sp.position.set(px,gy,pz); sp.rotation.y=face; const bm=new THREE.MeshStandardMaterial({map:t,roughness:0.7});
    for(const ry of [0,Math.PI]){const b=new THREE.Mesh(new THREE.PlaneGeometry(3.2,0.8),bm); b.position.set(0,2.75,ry?-0.03:0.03); b.rotation.y=ry; sp.add(b);}
    const post=new THREE.Group(); const pm=new THREE.MeshStandardMaterial({color:0x6b4a2e,roughness:0.9});
    for(const sx of [-1.3,1.3]){const pp=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,4.4,6),pm); pp.position.set(sx,1.0,0); post.add(pp);} sp.add(post);
    sp.visible=false; scene.add(sp);
    signs.push({sp,post,x:px,z:pz});}}
function start(where){ RESTART.fn=()=>start(where);
  if(typeof snowStickClear==='function')snowStickClear(); /* a new run starts with a clean outfit */
  const p=starts[where]; placeAt(p[0],p[1]); worldForce(p[0],p[1]); S.vert=0; camInit=false; running=true; setPaused(false);
  if(where==='park'&&!TESTMAP){S.psi=Math.atan2(parkDir[0],parkDir[1]);}
  if(where==='dollarPipe'&&DL.pipeO)S.psi=DL.pipeO.rot; else if(where==='dollarPark'&&DL.lineDir)S.psi=Math.atan2(DL.lineDir[0],DL.lineDir[1]); else if(where==='dollar'){const [dx,dz]=dlDown(p[0],p[1],10); S.psi=Math.atan2(dx,dz);} else if(where==='rotarun'){const [dx,dz]=dlDown(p[0],p[1],10); S.psi=Math.atan2(dx,dz);}
  if(where==='rink'){S.vel.set(0,0,0); S.psi=RINK.ang; if(!BOOT.on)bootToggle(); S.pos.y=H(S.pos.x,S.pos.z);}
  // v51 (Kyle "give a little speed boost when you spawn in"): you start already moving down your heading at FEEL.spawnSpeed (m/s), along the snow
  if(FEEL.spawnSpeed>0&&where!=='car'&&!/^town/.test(where)&&where!=='rink'&&S.ground!==false){const fx=Math.sin(S.psi), fz=Math.cos(S.psi), x=S.pos.x, z=S.pos.z, dy=H(x+fx,z+fz)-H(x-fx,z-fz); S.vel.set(fx,dy/2,fz).normalize().multiplyScalar(FEEL.spawnSpeed);}
  flash({summit:'Summit',round:'Roundhouse',park:'Terrain park',powder:'Powder stash',car:'River Run lot',dollar:'Dollar Mountain',dollarPark:'Dollar big jump line',dollarPipe:'Dollar superpipe',halfDollar:'Half Dollar',rotarun:'Rotarun',rink:'Sun Valley ice rink'}[where]||'',where==='dollarPipe'?'Cut across into a wall and let the line carry you · let go of Space up the transition to pump':where==='park'||where==='dollarPark'?'Tuck to the first jump, pop at the lip':where==='powder'?'Keep your speed up and sit back a touch to float':'Lean to start moving',1800);
}
document.getElementById('go-summit').onclick=()=>start('summit');
// physics test map: a separate small world (reloads the page); the same button takes you back to Baldy
{const b=document.getElementById('go-test'); if(TESTMAP){b.querySelector('b').textContent='Back to Baldy'; b.querySelector('span').textContent='Leave the test map';
   for(const [id,t] of [['go-summit','Black groomer 30°'],['go-round','Blue groomer 20°'],['go-powder','Deep powder 26°'],['go-park','Park lane: kickers S to XL, rails']]){const e=document.getElementById(id); if(e)e.querySelector('span').textContent=t;}}
 b.onclick=()=>{try{localStorage.setItem('baldy.map',TESTMAP?'baldy':'test');}catch(e){} const u=new URL(location.href); u.searchParams.delete('map'); location.href=u.toString();};}
// open world: Dollar + towns are places in the same map (no reload). Towns put you in your car on the main street.
for(const [id,w] of [['go-dollar','dollarPark'],['go-dollarPipe','dollarPipe'],['go-dollarTop','dollar'],['go-rotarun','rotarun']]){const b=document.getElementById(id); if(b){b.hidden=!!TESTMAP; b.onclick=()=>{if(starts[w])start(w);};}}
{const b=document.getElementById('go-rink'); if(b){b.hidden=!!TESTMAP; b.onclick=()=>{if(starts.rink)start('rink');};}}
for(const t of ['ketchum','village','hailey','bellevue']){const b=document.getElementById('go-town-'+t); if(b){b.hidden=!!TESTMAP; b.onclick=()=>{if(starts['town_'+t]){townCar(t);}};}}
document.getElementById('go-car').onclick=()=>{start('car'); carEnter();};
document.getElementById('go-round').onclick=()=>start('round');
document.getElementById('go-park').onclick=()=>start('park');
document.getElementById('go-powder').onclick=()=>start('powder');
FEEL_GROUPS['Snow contact'].push('skiContact'); // v28 landing ski contact (own line so it merges cleanly with other branches' group edits)
FEEL_GROUPS['Tricks and style']=['styleK','dblCork','popBuf']; // v37 trick depth (39b)
