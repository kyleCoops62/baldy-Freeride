// ---------- terrain data ----------
// ONE open world: the whole Wood River Valley (Bellevue, Hailey, Ketchum, Sun Valley, Baldy, Dollar) on USGS 3DEP elevation.
// Baldy keeps its own 15 m grid + 4 m lidar layers (the DEM box below); Dollar has a 2 m lidar region (REG); everything else
// samples the 10 m valley grid (WLD). Heights blend across the region edges, so it is one seamless surface.
// ?map=test is the physics test map (no world). Old ?map=dollar links now drop you on Dollar in the open world.
const MAPID=(()=>{try{return new URLSearchParams(location.search).get('map')||localStorage.getItem('baldy.map')||'baldy';}catch(e){return 'baldy';}})(), DOLLAR=false;
const DEM={n:512,w:7650.63,h:7795.76,lat0:43.635,lat1:43.705,lon0:-114.45,lon1:-114.355};
const N=DEM.n, W=DEM.w, Hd=DEM.h, DX=W/(N-1), DZ=Hd/(N-1), BASE=1700;
let hgt=null, cov=null;
const LIFTS=[{"n":"Broadway","c":"chair_lift","p":[[-114.372594,43.652233],[-114.373389,43.652749],[-114.374119,43.653224],[-114.374689,43.653595],[-114.375376,43.654042],[-114.376439,43.654733],[-114.377334,43.655315],[-114.377464,43.6554],[-114.37826,43.655918],[-114.379766,43.656897],[-114.380595,43.657436],[-114.381702,43.658156],[-114.382689,43.658798],[-114.383327,43.659213],[-114.383713,43.659464],[-114.38484,43.660196],[-114.385526,43.660643],[-114.386655,43.661377],[-114.387471,43.661908]]},{"n":"Lookout","c":"chair_lift","p":[[-114.405651,43.659653],[-114.406031,43.659162],[-114.406348,43.658755],[-114.406408,43.658677],[-114.406655,43.65836],[-114.406705,43.658295],[-114.407154,43.657717],[-114.407203,43.657654],[-114.407626,43.65711],[-114.407882,43.65678],[-114.407995,43.656634],[-114.408183,43.656392],[-114.408257,43.656297],[-114.409186,43.655101],[-114.409374,43.65486]]},{"n":"Christmas","c":"chair_lift","p":[[-114.388937,43.662165],[-114.389477,43.662109],[-114.390585,43.661994],[-114.391639,43.661885],[-114.392291,43.661817],[-114.393451,43.661697],[-114.394745,43.661563],[-114.395385,43.661496],[-114.395911,43.661442],[-114.396805,43.661349],[-114.398094,43.661215],[-114.399327,43.661087],[-114.399505,43.661069],[-114.400758,43.660939],[-114.401735,43.660837],[-114.40224,43.660785],[-114.402691,43.660738],[-114.403114,43.660694],[-114.40378,43.660625]]},{"n":"Lookout Express","c":"chair_lift","p":[[-114.37981,43.669398],[-114.379981,43.669337],[-114.380653,43.669096],[-114.381362,43.668842],[-114.381788,43.668689],[-114.382183,43.668548],[-114.383179,43.668191],[-114.384393,43.667756],[-114.385175,43.667476],[-114.385947,43.667199],[-114.386218,43.667102],[-114.386448,43.667019],[-114.387394,43.66668],[-114.388663,43.666225],[-114.389916,43.665776],[-114.390905,43.665421],[-114.391184,43.665321],[-114.39204,43.665015],[-114.393422,43.664519],[-114.394125,43.664267],[-114.395312,43.663842],[-114.396584,43.663386],[-114.398103,43.662841],[-114.399428,43.662366],[-114.400291,43.662057],[-114.401985,43.661449],[-114.402609,43.661226],[-114.402828,43.661147],[-114.403197,43.661015],[-114.4038,43.660799]]},{"n":"Roundhouse Gondola","c":"gondola","p":[[-114.367954,43.670333],[-114.368768,43.670024],[-114.369404,43.669782],[-114.371764,43.668885],[-114.372767,43.668503],[-114.373762,43.668125],[-114.376415,43.667116],[-114.377206,43.666815],[-114.378753,43.666227],[-114.379534,43.66593],[-114.380919,43.665404],[-114.382506,43.6648],[-114.384418,43.664073],[-114.386803,43.663166],[-114.387412,43.662934],[-114.387823,43.662778],[-114.388091,43.662676],[-114.388599,43.662487]]},{"n":"Challenger","c":"chair_lift","p":[[-114.402168,43.68309],[-114.402241,43.682477],[-114.402399,43.681159],[-114.402484,43.68045],[-114.402596,43.679513],[-114.402697,43.678674],[-114.402765,43.678103],[-114.402879,43.677149],[-114.40299,43.676227],[-114.403106,43.675254],[-114.403235,43.67418],[-114.403358,43.673154],[-114.403437,43.672494],[-114.403524,43.671691],[-114.403673,43.670323],[-114.403805,43.669105],[-114.403917,43.668073],[-114.404023,43.667095],[-114.404132,43.666092],[-114.404251,43.664996],[-114.404361,43.663983],[-114.404466,43.663015],[-114.404555,43.662191],[-114.404632,43.661488],[-114.404724,43.660635]]},{"n":"Frenchman's","c":"chair_lift","p":[[-114.386616,43.676451],[-114.387072,43.67606],[-114.387835,43.675407],[-114.388617,43.674738],[-114.389372,43.674092],[-114.390108,43.67345],[-114.390699,43.672943],[-114.391384,43.672354],[-114.392229,43.671628],[-114.393038,43.670933],[-114.393846,43.670239],[-114.394688,43.669515],[-114.395442,43.668867],[-114.395543,43.668781],[-114.395731,43.668619]]},{"n":"River Run","c":"chair_lift","p":[[-114.368461,43.670723],[-114.369489,43.670607],[-114.370491,43.670494],[-114.371449,43.670383],[-114.371971,43.670322],[-114.372311,43.670282],[-114.373328,43.670164],[-114.37457,43.670024],[-114.375631,43.669903],[-114.376722,43.669778],[-114.377078,43.669734],[-114.377497,43.669687],[-114.377766,43.669652],[-114.379167,43.669483]]},{"n":"Flying Squirrel","c":"chair_lift","p":[[-114.401718,43.683154],[-114.401641,43.682746],[-114.401521,43.682107],[-114.401371,43.681306],[-114.401203,43.680415],[-114.401013,43.679401],[-114.400819,43.678372],[-114.400696,43.677718],[-114.400594,43.677177],[-114.400503,43.676687],[-114.400211,43.675137],[-114.400122,43.674663],[-114.399801,43.672955],[-114.399332,43.670459],[-114.399157,43.669527],[-114.398974,43.668553],[-114.398734,43.667274]]},{"n":"Seattle Ridge","c":"chair_lift","p":[[-114.395313,43.654188],[-114.395476,43.653848],[-114.395846,43.653083],[-114.396526,43.651676],[-114.396931,43.650838],[-114.397366,43.649938],[-114.397787,43.649068],[-114.398226,43.64816],[-114.398651,43.64728],[-114.398973,43.646616],[-114.399303,43.645932],[-114.399582,43.645355],[-114.399735,43.645038],[-114.399872,43.644755],[-114.400034,43.644422]]},{"n":"Mayday","c":"chair_lift","p":[[-114.397416,43.653658],[-114.398205,43.653717],[-114.398993,43.653776],[-114.399796,43.653836],[-114.401189,43.653941],[-114.401509,43.653965],[-114.402488,43.654038],[-114.403294,43.654099],[-114.404166,43.654164],[-114.404921,43.654221],[-114.405856,43.654291],[-114.406893,43.654369],[-114.407561,43.654419],[-114.40839,43.654481],[-114.409139,43.654537],[-114.409247,43.654545],[-114.409427,43.654559]]}];
// Six-seat detachables (liftblog): Seattle Ridge since 2024, the new Lookout Express (Doppelmayr, 2026-27). Their chairs are lift/lift_chair6,
// on a wider rope gauge (3.0 m each side of the centre line vs 2.4 for the quads; 2 x 1.79 m six-seat chairs pass with 1.2 m between them).
// The new Christmas detachable quad uses the quad chair. Lines and towers are still OSM's (the new alignments aren't in the 2025 aerials).
const LIFT_SIX=new Set(['Lookout Express','Seattle Ridge']);
function liftGapOf(n,gond){return gond?2.8:LIFT_SIX.has(n)?3.0:2.4;}
function liftSeatsOf(n){return LIFT_SIX.has(n)?6:4;}
const msgEl=document.getElementById('msg');

async function loadDEM(){
  if(TESTMAP){buildTestWorld();return;} // physics test map: synthetic lanes instead of Baldy
  const fDem='baldy.png', fDet='detail.png'; const worldP=loadWorld();
  const r=await fetch(fDem); if(!r.ok) throw new Error(fDem+' '+r.status);
  const blob=await r.blob();
  const bmp=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const cv=document.createElement('canvas'); cv.width=N; cv.height=N;
  const cx=cv.getContext('2d',{willReadFrequently:true}); cx.drawImage(bmp,0,0);
  const d=cx.getImageData(0,0,N,N).data;
  hgt=new Float32Array(N*N);
  cov=new Float32Array(N*N);
  for(let i=0;i<N*N;i++){hgt[i]=(d[i*4]*256+d[i*4+1])/10-BASE;cov[i]=d[i*4+2]/255;}
  // 4 m lidar detail (USGS 3DEP 1 m survey, snow-smoothed): offset from the 15 m base, 4 cm steps
  const r2=await fetch(fDet); if(!r2.ok) throw new Error(fDet+' '+r2.status);
  const b2=await createImageBitmap(await r2.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const c2=document.createElement('canvas'); c2.width=RW; c2.height=RH; const x2=c2.getContext('2d',{willReadFrequently:true}); x2.drawImage(b2,0,0);
  const d2=x2.getImageData(0,0,RW,RH).data; res=new Float32Array(RW*RH);
  rockA=new Uint8Array(RW*RH); groomA=new Uint8Array(RW*RH);
  for(let i=0;i<RW*RH;i++){res[i]=(d2[i*4]-128)*0.04; rockA[i]=d2[i*4+1]; groomA[i]=d2[i*4+2];}
  // terrain features built offline from lidar + Sentinel-2 winter imagery: rock that stays bare all winter,
  // cornices and wind lips on lee ridges, spines on steep faces, pillow fields, clean aprons below cliffs, snow types
  const img=async(u)=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);return x.getImageData(0,0,b.width,b.height).data;};
  const [d3,d4,lj,d5]=await Promise.all([img('features.png'),img('sat.jpg'),fetch('lines.json').then(r=>r.json()),img('forest.png').catch(()=>null)]);
  featA=new Float32Array(RW*RH); stA=new Uint8Array(RW*RH); srA=new Uint8Array(RW*RH); satA=new Uint8Array(RW*RH*3);
  for(let i=0;i<RW*RH;i++){srA[i]=d3[i*4]; featA[i]=(d3[i*4+1]-128)*0.05; stA[i]=Math.round(d3[i*4+2]/80); satA[i*3]=d4[i*4]; satA[i*3+1]=d4[i*4+1]; satA[i*3+2]=d4[i*4+2];}
  // conifer canopy traced from the USDA NAIP aerial photo (tools/forest/make_forest.mjs), groomed runs forced open
  if(d5){forA=new Uint8Array(RW*RH); for(let i=0;i<RW*RH;i++)forA[i]=d5[i*4];}
  LINES=lj;
  buildPowder();
  await worldP; if(WLD.on){buildWorldPowder(); dollarRegionLines(); WLD.runsAdded=worldRegionLines();}
}
let featA=null, stA=null, srA=null, satA=null, forA=null, LINES={runs:[],lines:[]};
function FEAT(x,z){ if(!featA||(WLD.on&&!inB(x,z)))return 0;
  let gx=(x+W/2)/W*RW-0.5, gz=(z+Hd/2)/Hd*RH-0.5; gx=Math.min(Math.max(gx,0),RW-1.001); gz=Math.min(Math.max(gz,0),RH-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*RW+i;
  return TER.features*((featA[k]*(1-fx)+featA[k+1]*fx)*(1-fz)+(featA[k+RW]*(1-fx)+featA[k+RW+1]*fx)*fz);}
// snow type: 0 normal, 1 wind-scoured (firm, fast), 2 sastrugi (ridged, chattery), 3 wind-loaded (deep)
function STYPE(x,z){ if(!stA||(WLD.on&&!inB(x,z)))return 0; const i=Math.min(RW-1,Math.max(0,Math.round((x+W/2)/W*RW-0.5))), j=Math.min(RH-1,Math.max(0,Math.round((z+Hd/2)/Hd*RH-0.5))); return stA[j*RW+i];}
const _sat=new THREE.Color();
function SAT(x,z,out){ if(!satA||(WLD.on&&!inB(x,z)))return null; const i=Math.min(RW-1,Math.max(0,Math.round((x+W/2)/W*RW-0.5))), j=Math.min(RH-1,Math.max(0,Math.round((z+Hd/2)/Hd*RH-0.5))), k=(j*RW+i)*3;
  return out.setRGB(Math.min(1,satA[k]/255*1.06),Math.min(1,satA[k+1]/255*1.06),Math.min(1,satA[k+2]/255*1.04),THREE.SRGBColorSpace);}
const RW=1912, RH=1949; let res=null, mog=null, rockA=null, groomA=null;
function samp4(A,x,z){ if(!A||(WLD.on&&!inB(x,z)))return 0;
  let gx=(x+W/2)/W*RW-0.5, gz=(z+Hd/2)/Hd*RH-0.5;
  gx=Math.min(Math.max(gx,0),RW-1.001); gz=Math.min(Math.max(gz,0),RH-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*RW+i;
  return ((A[k]*(1-fx)+A[k+1]*fx)*(1-fz)+(A[k+RW]*(1-fx)+A[k+RW+1]*fx)*fz)/255;}
// groomed runs from OpenStreetMap pistes: 1 = groomed, ~0.5 = steep marked bump run, 0 = off-piste
function GROOM(x,z){const g=WLD.on&&!inB(x,z)?regGroom(x,z):samp4(groomA,x,z), p=kickPack(x,z); return p>0?Math.max(g,0.75+0.25*p):g;} // kickers are groomed (kickPack, 14), so offPiste, POW and CRUST are 0 there; never 0.28-0.72 (H reads that as a bump run)
// forest canopy 0..1 from the aerial photo; falls back to ESA WorldCover cover if forest.png is missing
function FOREST(x,z){return WLD.on&&!inB(x,z)?worldForest(x,z):forA?samp4(forA,x,z):COV(x,z);}
// rock: steep lidar faces plus bare ground from ESA WorldCover
function ROCKM(x,z){const r=ROCKM0(x,z); return RLF.n?reliefRock(x,z,r):r;} // a lidar cliff moved in the F4 editor takes its rock with it
function ROCKM0(x,z){return WLD.on&&!inB(x,z)?regRock(x,z):Math.max(samp4(rockA,x,z),samp4(srA,x,z));}
// powder depth (m). Built on the 15 m grid from real terrain: snow piles up on north and east faces, in gullies,
// in lee hollows and among sparse trees, gets scoured off convex ridges, sun-baked into crust on south faces,
// and sluffs off anything steeper than ~40°. Groomers and bump runs are packed, so they get none.
let powA=null, crustA=null;
function buildPowder(){const P=powderGrid(hgt,cov,N,N,DX,DZ); powA=P.pow; crustA=P.crust;}
// powder/crust model on any height grid (Baldy 15 m, valley 30 m)
function powderGrid(hgt,cov,N,M,DX,DZ){
  const powA=new Float32Array(N*M), crustA=new Float32Array(N*M); let hmin=1e9,hmax=-1e9;
  for(let i=0;i<N*M;i++){hmin=Math.min(hmin,hgt[i]);hmax=Math.max(hmax,hgt[i]);}
  for(let j=1;j<M-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;
    const gx=(hgt[k+1]-hgt[k-1])/(2*DX), gz=(hgt[k+N]-hgt[k-N])/(2*DZ), sl=Math.hypot(gx,gz), ang=Math.atan(sl);
    // downhill direction is -grad; north is -z. aspectN=+1 on a north face, -1 on a south face
    const aN=sl>0.02?gz/sl:0, aE=sl>0.02?-gx/sl:0;
    let lap=0,c=0; for(const r of [1,2,4]){if(i<r||j<r||i>=N-r||j>=M-r)continue;lap+=(hgt[k+r]+hgt[k-r]+hgt[k+r*N]+hgt[k-r*N]-4*hgt[k])/(r*r*DX*DX);c++;}
    lap=c?lap/c:0; // >0 hollow (collects), <0 ridge (scoured)
    const cv=cov[k], elev=(hgt[k]-hmin)/(hmax-hmin);
    let d=0.28+0.18*elev;
    d*=1+0.32*aN+0.08*aE;                       // north/east faces stay cold and deep
    d+=THREE.MathUtils.clamp(lap*90,-0.22,0.3);  // gullies fill, ridges blow off
    d+=cv>0.08?0.16*Math.min(1,cv*2.2)*(cv>0.75?0.6:1):0; // glades shelter snow from wind and sun
    d*=1-THREE.MathUtils.smoothstep(ang,0.62,0.82);  // sluffs off past ~40°
    powA[k]=THREE.MathUtils.clamp(d,0,0.75);
    crustA[k]=Math.max(0,-aN)*(1-Math.min(1,cv*3))*THREE.MathUtils.smoothstep(ang,0.18,0.45);
  }
  return {pow:powA,crust:crustA};
}
function sampN(A,x,z){ if(!A)return 0;
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ; gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  return (A[k]*(1-fx)+A[k+1]*fx)*(1-fz)+(A[k+N]*(1-fx)+A[k+N+1]*fx)*fz;}
function offPiste(x,z){const gr=GROOM(x,z);return Math.min(1,Math.max(0,(0.35-gr)/0.25))*(1-ROCKM(x,z));}
function POW(x,z){const o=offPiste(x,z)*WORLD.powDepth; if(o<=0)return 0; const st=STYPE(x,z); return o*((WLD.on&&!inB(x,z)?worldPow(x,z,0):sampN(powA,x,z))*[1,0.35,0.15,1.45][st]+(st===3?0.12:0))*(0.85+0.3*vnoise(x/23+1.7,z/23-4.2));}
function CRUST(x,z){return Math.min(1.5,offPiste(x,z)*(WLD.on&&!inB(x,z)?worldPow(x,z,1):sampN(crustA,x,z))*WORLD.crust);}
function RES(x,z){
  if(WLD.on){const wb=inB(x,z)?edgeW(x,z,-W/2,-Hd/2,W/2,Hd/2):0, r=wb<1?regRes(x,z)*(1-wb):0; return wb>0?r+resB(x,z)*wb:r;}
  return resB(x,z);}
function resB(x,z){
  let gx=(x+W/2)/W*RW-0.5, gz=(z+Hd/2)/Hd*RH-0.5;
  gx=Math.min(Math.max(gx,0),RW-1.001); gz=Math.min(Math.max(gz,0),RH-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*RW+i;
  return TER.relief*((res[k]*(1-fx)+res[k+1]*fx)*(1-fz)+(res[k+RW]*(1-fx)+res[k+RW+1]*fx)*fz);
}
function MOG(x,z){ // mogul weight from a 512 grid: steep, open slopes grow bumps
  if(!mog||(WLD.on&&!inB(x,z)))return 0;
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ;
  gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  return (mog[k]*(1-fx)+mog[k+1]*fx)*(1-fz)+(mog[k+N]*(1-fx)+mog[k+N+1]*fx)*fz;
}
function buildMoguls(){
  mog=new Float32Array(N*N); const nv=new THREE.Vector3();
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*DX-W/2,z=j*DZ-Hd/2; normalAt(x,z,nv,DX);
    const deg=Math.acos(nv.y)*57.3; const t=Math.min(1,Math.max(0,(deg-24)/8)); mog[j*N+i]=t*Math.max(0,1-cov[j*N+i]*2.5);}
}
