// ---------- world, terrain-build and helmet-cam settings (saved in this browser; every value is in the Settings menu) ----------
// player-tweakable world + park settings (saved in this browser)
const WORLD_DEF={powDepth:1,crust:1,friction:1,gravity:1};
// terrain build settings: read when the world is built, so changes apply on Rebuild
const TER_DEF={relief:1,features:1,moguls:1,sastrugi:1,ripples:1,rockSlope:0.32,rockAmt:0.92,satBlend:0.55,treeDensity:1,treeSize:1,treeClear:35,view:1,fov:76};
const TER=Object.assign({},TER_DEF); try{Object.assign(TER,JSON.parse(localStorage.getItem('baldy.terrain')||'{}'));}catch(e){}
// helmet cam (body-mounted action-cam view): every value is a setting
const CAM_DEF={arms:1,switchLook:1,steepUp:18,crouchUp:24,fov:105,fisheye:0.5,pitch:38,roll:1,shake:1,up:0,fwd:0,stiff:40,near:0.03,airSteady:0.3,airPitch:42,airUp:2.3,airBack:1.1,mount:3,chestOut:0.1};
const CAM=Object.assign({},CAM_DEF); try{Object.assign(CAM,JSON.parse(localStorage.getItem('baldy.cam')||'{}'));}catch(e){}
if(CAM.mount!==3){for(const k of ['pitch','up','fwd','near','chestOut','airSteady'])CAM[k]=CAM_DEF[k]; CAM.mount=3;} // v19: back on the chest like the reference video, but strapped OUTSIDE the jacket with a tiny near clip, so your arms, gloves, knees and skis show whole
if((CAM.v||0)<20){CAM.airSteady=CAM_DEF.airSteady;CAM.v=20;} // v20: the chest cam stays on your chest through flips, like a real chest mount
let camMode=0; // 0 third person, 1 helmet cam, 2 eye-level first person
const WORLD=Object.assign({},WORLD_DEF); try{Object.assign(WORLD,JSON.parse(localStorage.getItem('baldy.world')||'{}'));}catch(e){}
