// ---------- state ----------
// real aerodynamics: drag = ½·ρ·CdA·v², with air thinning at altitude (ρ ≈ 0.95 kg/m³ up here)
const MASS=85; // skier + gear, kg
function dragK(){const alt=S.pos.y+BASE, rho=1.225*Math.exp(-alt/8500);
  const cda=0.62-0.40*S.crouch-0.04*Math.max(0,S.fore); // standing tall ≈0.62 m², full tuck ≈0.22 m²
  return 0.5*rho*cda/MASS;}
let g=9.81*WORLD.gravity; const MAXEDGE=THREE.MathUtils.degToRad(62);
// every value that shapes how the skiing feels lives here; the tuning panel (` key) edits it live
const FEEL_DEF={hipBend:0.65,lowerBody:1,skiAngul:0.8,edgeLead:0.6,carveDepth:1.5,carveGroove:1,landAlign:11,corkTilt:40,footLevel:1,leanOutTol:1.5,powForgive:0.45,powDive:0.6,airSpinRate:9,airSpinCap:6.5,airFlipRate:9,airFlipCap:6,popHoldMax:8,tumbleTime:1.6,leanInTol:1.9,rpBack:10,crashSlow:0.3,crashSlowLen:1.2,revTime:0.7,nbTilt:0.32,nbBend:0.12,carveLoad:1,hipDrop:0.6,legDrive:0.75,ankleFlex:1,pressTilt:0.22,pressPts:250,switchSteer:1,bodyFoot:1.4,airFollow:1,legReach:1,loose:1,foot:0.9,hopAir:0.3,lipPop:0.35,turn:1,leanEase:10,wipeTol:1,wipeTime:0.5,spin:1,airCtl:1,flip:1,pop:1,landClean:30,landCrash:60,pump:1,absorb:1,assist:0.45,bodyK:44,bodyD:0.52,inSmooth:1,drift:1.3,angul:1,camLag:1,slowmo:0.48,poleF:1,carveFlow:6,slowLen:4,slowRecharge:30,plant:1,plantTime:0.55,camFollowY:10,bite:1,powSink:0.45,powSpray:1,landSquash:1,squashTime:0.12,squashRise:0.15,squashDepth:0.45,edgeSnap:1.45,landSpray:1,carveSpray:1,legsTerrain:1,flipSpread:1,straighten:0.3,camAirUp:1.6,camAirIn:0.45,spinBase:6,headSteady:1,sprayAmt:1,camBack:6.5,camUp:2.4,landBurst:1,railBal:1,railFric:1,railCatch:1};
const FEEL_UI=[['turn','Turn speed',0.5,2,0.05],['leanEase','Lean responsiveness',3,15,0.5],['wipeTol','Wipeout tolerance',0.5,2.5,0.05],['wipeTime','Wipeout delay (s)',0.2,1.5,0.05],
  ['spin','Spin rate',0.5,2,0.05],['airCtl','Air control',0,2,0.05],['flip','Flip rate',0.5,2,0.05],['pop','Pop',0.5,2,0.05],
  ['landClean','Clean landing (°)',10,50,1],['landCrash','Crash landing (°)',40,85,1],['pump','Pumping',0,2,0.05],['absorb','Roller absorb',0,2,0.05],
  ['assist','Spin landing assist',0,1,0.05],['bodyK','Body stiffness',15,160,1],['bodyD','Body damping',0.2,1.4,0.05],['inSmooth','Input smoothing',0,2,0.05],
  ['landAlign','Landing: how fast the body squares up to the snow (higher = snappier)',4,30,1],['corkTilt','Corks: how far the spin axis leans over mid-air (°; spin + S = cork, spin + W = bio)',0,75,1],['footLevel','Carving: inside leg folds so both skis stay on the snow (0 = rigid legs)',0,1.5,0.05],['leanOutTol','Forgiveness for not leaning enough for a turn (higher = harder to high-side)',1,3,0.05],['powForgive','Powder forgives messy landings (extra angle you can land off by in deep snow)',0,1.5,0.05],['powDive','Powder: how easily your tips dive if you drive your shins slow',0,2,0.05],['airSpinRate','Spin started in the air: how fast it winds up',1,20,0.5],['airSpinCap','Spin started in the air: top rate',1,12,0.5],['airFlipRate','Flip started in the air: how fast it winds up',1,20,0.5],['airFlipCap','Flip started in the air: top rate',1,12,0.5],['popHoldMax','Pop still fires after holding Space this long (s)',1,20,0.5],['tumbleTime','Wipeouts: how long you tumble before you come to rest (s)',0.3,3,0.1],['leanInTol','Forgiveness for leaning into a turn too far (higher = harder to fall inside)',1,3,0.05],['rpBack','Replay (Y) starts this many seconds back',3,60,1],['crashSlow','Crash slow-mo speed (1 = off)',0.1,1,0.05],['crashSlowLen','Crash slow-mo length (s)',0.2,3,0.1],['revTime','Butter 180 (Q): time to come round (s)',0.25,1.2,0.05],['nbTilt','Butter 180: how far up onto the tips (rad)',0,0.5,0.01],['nbBend','Butter 180: how much the skis bend',0,0.25,0.01],['carveLoad','Carve grip from your weight on the edge (1 = real, 0 = old tail-sliding carves)',0,1.5,0.05],['hipDrop','Hips drop toward the snow in fast carves',0,2,0.05],['legDrive','Legs work through turns (knees into the hill, flex and extend)',0,2,0.05],['ankleFlex','Ankles flex: shins press forward into the boots as you sink and load',0,2,0.05],['hipBend','Hips fold forward as you sink (1 = old, lower = taller chest, more bend in the ankles)',0.4,1.2,0.02],['lowerBody','Lower body works the turn: hips and knees drive inside, legs flex and extend edge to edge (0 = old)',0,2,0.05],['skiAngul','Skis tip further on edge than the body leans (knees and ankles angulate; 0 = skis match the body)',0,1.5,0.05],['edgeLead','Edge changes: skis roll onto the new edges ahead of the body (0 = skis and body together)',0,1.5,0.05],['carveDepth','Carving: how deep the edge cuts into the snow (cm)',0,6,0.1],['carveGroove','Carving: how strongly the cut groove shows behind the skis (0 = old thin line)',0,2,0.05],['pressTilt','Rail/box press: how far you tip over the pressed ski end (rad)',0,0.5,0.01],['pressPts','Rail/box press bonus points',0,1000,10],['switchSteer','Riding switch: A/D turn where you are going (1) or to your own left/right (0)',0,1,1],['loose','Loose body linking turns (0 = old stiff, 2 = very loose)',0,2,0.05],['bodyFoot','Body follows the snow shape (m, lower = tighter to ramps and bumps)',0.4,4,0.1],['airFollow','In the air, skis go from the lip angle to the landing slope (0 = stay at lip angle)',0,1.5,0.05],['legReach','Legs soak up crests and rollers (0 = launch off every crest)',0,3,0.05],['foot','Ski footprint: how much of the snow the skis feel (m, lower = sharper lips and bumps)',0.4,3,0.05],['lipPop','Pop off a kicker lip (the ramp already throws you)',0,1.5,0.05],['hopAir','Small hops under this many seconds ride out like the snow (s)',0,0.6,0.02],['drift','End-of-turn drift',0,2,0.05],['angul','Angulation',0,2,0.05],['camLag','Camera lag',0,2,0.05],['slowmo','Slow-time speed',0.3,0.9,0.05],['poleF','Pole push strength',0.5,2.5,0.05],['camFollowY','Camera follows bumps (higher = more connected)',2,20,0.5],['bite','Skis bite into the snow',0,2,0.05],['powSink','How deep you ride in powder',0.1,1.2,0.05],['powSpray','Powder spray to the sides',0,2.5,0.05],['carveFlow','Carve snap (lower = more flowing)',3,25,0.5],['slowLen','Slow time lasts (s)',1,12,0.5],['slowRecharge','Slow time refill (s)',5,90,1],['plant','Turn pole plants',0,1.5,0.05],['plantTime','Pole plant length (s)',0.3,1.2,0.05],['landSquash','Landing knee squash',0,2,0.05],['squashTime','Landing squash hold (s)',0.02,0.6,0.02],['squashRise','Landing: time to stand back up (s)',0.05,0.8,0.01],['squashDepth','Landing squash depth',0.1,1,0.05],['edgeSnap','Edge-to-edge quickness',1,2,0.05],['landSpray','Landing spray burst',0,2.5,0.05],['carveSpray','Carving spray plume',0,2.5,0.05],['legsTerrain','Legs soak up bumps and rollers',0,2,0.05],['flipSpread','Big airs: flips spread over the air',0,1.5,0.05],['straighten','Sketchy landing: time to swing skis straight (s)',0.05,1,0.05],['camAirUp','Camera rises in the air (m)',0,4,0.1],['camAirIn','Camera pulls in on big airs',0,0.7,0.05],['spinBase','Wind-up spin speed',3,10,0.1],['headSteady','Head stays steady on your line',0,1.5,0.05],['sprayAmt','Snow spray amount (all)',0,3,0.05],['camBack','Camera distance behind (m)',2,14,0.1],['camUp','Camera height (m)',0.8,6,0.1],['landBurst','Powder landing explosion',0,3,0.05],['railBal','Rail balance room',0.4,3,0.05],['railFric','Rail and box friction',0,3,0.05],['railCatch','How easily you lock onto rails',0.3,3,0.05]];
const FEEL=Object.assign({},FEEL_DEF); try{Object.assign(FEEL,JSON.parse(localStorage.getItem('baldy.feel')||'{}'));}catch(e){}
if(FEEL.lipPop===0.55)FEEL.lipPop=FEEL_DEF.lipPop; if(FEEL.squashTime===0.28)FEEL.squashTime=FEEL_DEF.squashTime; if(FEEL.assist===0.6)FEEL.assist=FEEL_DEF.assist; if(FEEL.leanEase===7)FEEL.leanEase=FEEL_DEF.leanEase; if(FEEL.spinBase===6.6)FEEL.spinBase=FEEL_DEF.spinBase; if(FEEL.bodyK===55)FEEL.bodyK=FEEL_DEF.bodyK; if(FEEL.bodyD===0.6)FEEL.bodyD=FEEL_DEF.bodyD; // v19: looser, more fluid body if(FEEL.slowmo===0.6)FEEL.slowmo=FEEL_DEF.slowmo; if(FEEL.carveFlow===8)FEEL.carveFlow=FEEL_DEF.carveFlow; if(FEEL.drift===1)FEEL.drift=FEEL_DEF.drift; // v10 defaults: slower slow-time, more drift
const S={slowE:1,slowLock:0,wind:0,leanV:0,foreV:0,poleT:0,poleOn:false,revT:0,revDir:1,sinceLand:9,tLand:0,tLandK:0,assistQ:0,fluid:null,overT:0,wobT:0,airAdd:0,airAddF:0,sink:0,powder:0,crust:0,diveT:0,score:0,combo:0,comboT:99,spinV:0,flipV:0,yawRate:0,grab:null,airGrab:null,grabT:0,grabAmt:0,butterRot:0,surface:'',pos:new THREE.Vector3(),vel:new THREE.Vector3(),psi:0,ground:true,lean:0,fore:0,crouch:0,
  qAir:new THREE.Quaternion(),spin:0,flip:0,airT:0,crashed:0,crashSpin:new THREE.Vector3(),bal:0,
  safe:{pos:new THREE.Vector3(),psi:0},safeT:0,flexV:0,flex:0,load:1,skid:0,topY:0,vert:0,lastY:0,impactFlash:0};
const input={lean:0,fore:0,crouch:false,fp:false};
let starts={}, running=false, paused=true;

function placeAt(x,z){BUS.emit('drop',{x,z});S.popQ=0;S.rail=null;S.topMph=0;S.camRel=null;S.fluid=null;S.revT=0;S.poleT=0;S.leanV=S.foreV=0;if(typeof trackBreak==='function')trackBreak();
  // face down the fall line
  const n=normalAt(x,z,new THREE.Vector3());
  S.pos.set(x,H(x,z),z); S.vel.set(0,0,0);
  S.psi=Math.atan2(n.x,n.z); S.ground=true; S.crashed=0; S.bal=0; S.diveT=0; S.sink=0; S.airT=0; S.lean=0; S.fore=0; S.crouch=0;
  S.safe.pos.copy(S.pos); S.safe.psi=S.psi; S.lastY=S.pos.y;
}
function respawn(){trackBreak();placeAt(S.safe.pos.x,S.safe.pos.z);S.psi=S.safe.psi;S.vel.set(0,0,0);}

function flash(text,sub='',ms=1600,color='var(--sun)'){
  msgEl.innerHTML=text+(sub?`<small>${sub}</small>`:'');msgEl.style.color=color;msgEl.style.opacity=1;
  clearTimeout(flash.t);flash.t=setTimeout(()=>msgEl.style.opacity=0,ms);
}
function crash(why){
  if(S.crashed)return; BUS.emit('crash',{why}); S.crashed=2.4; S.ground=true; S.combo=0; S.grab=null; S.grabAmt=0;
  S.crashSpin.set((Math.random()-0.5)*8,(Math.random()-0.5)*6,(Math.random()-0.5)*10);
  flash('Wipeout',why,2200,'var(--bad)');
}

const Y=new THREE.Vector3(0,1,0), Zv=new THREE.Vector3(0,0,1), Xv=new THREE.Vector3(1,0,0);
const f=new THREE.Vector3(), s=new THREE.Vector3(), n=new THREE.Vector3(), tmp=new THREE.Vector3(), tmp2=new THREE.Vector3();
const qa=new THREE.Quaternion(), qb=new THREE.Quaternion();

function groundQuat(out,leanV){
  normalAt(S.pos.x,S.pos.z,n,rampFoot(S.pos.x,S.pos.z,FEEL.bodyFoot)); // body lies along the snow under the skis (was a 6 m average: flat on kicker ramps)
  out.setFromUnitVectors(Y,n);
  qa.setFromAxisAngle(Y,S.psi); out.multiply(qa);
  qb.setFromAxisAngle(Zv,THREE.MathUtils.clamp(leanV??(S.lean+(S.leanV||0)*0.06),-1.1,1.1)*MAXEDGE*0.75); out.multiply(qb);
  if(Math.abs(S.butterRot)>0.05){qb.setFromAxisAngle(Xv,S.fore>0?0.28:-0.28);out.multiply(qb);}
  return out;
}

