// ---------- PHYSICS TEST MAP: a compact course built from the game's own pieces, for tuning feel fast (menu: Test map) ----------
// Ten lanes side by side in pitch order (10° to 38°), each one surface or feature, 340 m long, then a gentle shared runout.
// Same height field, snow, editor objects (kickers, rails, cliffs) and physics as Baldy, so whatever is tuned here carries over.
const TESTMAP=(()=>{try{return new URLSearchParams(location.search).get('map')==='test'||localStorage.getItem('baldy.map')==='test';}catch(e){return false;}})();
// Lanes sit in pitch order and every lane is the same length, with heights matched at the lane's middle, so neighbours differ by at most ~18 m and meet in a natural ridge.
const TM={ver:2, top:-500, len:340, mid:300, w:70, x0:-350, blend:30,
  lanes:[
    {n:'Green groomer 10°',p:10,groom:1},
    {n:'Park 12°: kickers S to XL, rails',p:12,groom:1,park:1},
    {n:'Rollers 18°',p:18,groom:1,roll:1},
    {n:'Blue groomer 20°',p:20,groom:1},
    {n:'Tree glade 22°',p:22,groom:0,st:3,trees:0.55},
    {n:'Mogul run 24°',p:24,groom:0.5},
    {n:'Deep powder 26°',p:26,groom:0,st:3},
    {n:'Black groomer 30°',p:30,groom:1},
    {n:'Cliffs 34°: 3, 6, 10 m',p:34,groom:0,st:3,cliffs:1},
    {n:'Steep 38°',p:38,groom:0,st:0}]};
if(TESTMAP)LIFTS.length=0; // no lifts on the test map
function tmLane(x){return Math.max(0,Math.min(TM.lanes.length-1,Math.floor((x-TM.x0)/TM.w)));}
function tmIdx(name){return TM.lanes.findIndex(L=>L.n.startsWith(name));}
// above the start: gentle 9° rise; the lane at its pitch for TM.len m; then a 2° runout
function tmLaneH(L,z){const t=Math.tan(L.p*Math.PI/180), d=z-TM.top, h0=TM.mid+t*TM.len/2;
  return d<0?h0-d*0.16:d<TM.len?h0-d*t:h0-TM.len*t-(d-TM.len)*0.035;}
// lanes blend over TM.blend m at their edges so neighbours meet in a smooth ridge or gully
function tmH(x,z){const f=(x-TM.x0)/TM.w-0.5, i=Math.floor(f), a=Math.max(0,Math.min(1,(f-i-0.5)/(TM.blend/TM.w)+0.5)), s=a*a*(3-2*a);
  const L0=TM.lanes[Math.max(0,Math.min(TM.lanes.length-1,i))], L1=TM.lanes[Math.max(0,Math.min(TM.lanes.length-1,i+1))];
  return tmLaneH(L0,z)*(1-s)+tmLaneH(L1,z)*s;}
function buildTestWorld(){
  hgt=new Float32Array(N*N); cov=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*DX-W/2,z=j*DZ-Hd/2,k=j*N+i; hgt[k]=tmH(x,z); const L=TM.lanes[tmLane(x)]; cov[k]=(L.trees&&z>TM.top+30&&Math.abs(x-(TM.x0+(tmLane(x)+0.5)*TM.w))<TM.w*0.42)?L.trees:0;}
  res=new Float32Array(RW*RH); rockA=new Uint8Array(RW*RH); groomA=new Uint8Array(RW*RH); featA=new Float32Array(RW*RH); stA=new Uint8Array(RW*RH); srA=new Uint8Array(RW*RH); satA=new Uint8Array(RW*RH*3);
  for(let j=0;j<RH;j++)for(let i=0;i<RW;i++){const k=j*RW+i, x=(i+0.5)/RW*W-W/2, z=(j+0.5)/RH*Hd-Hd/2, li=tmLane(x), L=TM.lanes[li];
    const inLane=Math.abs(x-(TM.x0+(li+0.5)*TM.w))<TM.w*0.45&&z>TM.top-10&&z<TM.top+TM.len+260;
    groomA[k]=Math.round((inLane?L.groom:0.2)*255); stA[k]=inLane&&L.st!=null?L.st:0;
    // rollers: 1.3 m swells every 34 m down the lane (added to the coarse height as fine detail)
    if(inLane&&L.roll&&z>TM.top+40&&z<TM.top+TM.len)res[k]=1.3*Math.sin((z-TM.top)/34*2*Math.PI);
    const tr=cov[Math.min(N-1,Math.round((z+Hd/2)/DZ))*N+Math.min(N-1,Math.round((x+W/2)/DX))]>0.3;
    satA[k*3]=tr?70:236; satA[k*3+1]=tr?86:240; satA[k*3+2]=tr?72:246;}
  LINES={runs:TM.lanes.map((L,i)=>{const x=TM.x0+(i+0.5)*TM.w, bz=TM.top+TM.len; return {n:L.n,k:'run',top:[x,TM.top+12],bot:[x,bz],drop:Math.round(TM.len*Math.tan(L.p*Math.PI/180)),segs:[[[x,TM.top+12],[x,bz]]]};}),lines:[]};
  LINES.lines=TM.lanes.map((L,i)=>({t:L.n,k:L.trees?'glade':L.p>=30?'chute':'run',drop:LINES.runs[i].drop,runs:[L.n],tm:i,top:LINES.runs[i].top,bot:LINES.runs[i].bot}));
  buildPowder();}
// drop in at the top of lane i, facing straight down it (menu line list, keys 1-0)
function tmGo(i){const L=TM.lanes[i]; placeAt(TM.x0+(i+0.5)*TM.w,TM.top+12); S.psi=0; S.safe.psi=0; S.vert=0; camInit=false; running=true; setPaused(false); flash(L.n,'Test lane '+(i+1)+' · keys 1-0 switch lanes',2200);}
function tmStarts(){const s=i=>[TM.x0+(i+0.5)*TM.w,TM.top+12]; starts.summit=s(tmIdx('Black')); starts.round=s(tmIdx('Blue')); starts.powder=s(tmIdx('Deep')); starts.park=s(tmIdx('Park'));}
// the test lanes' features are ordinary editor objects (F4 to move or tweak any of them)
function tmSeed(){ED.objs.length=0; const add=(t,x,z,p,name)=>{const o={id:ED.nextId++,t,x,z,rot:0,name,p:Object.assign(edDefaults(t),p)}; ED.objs.push(o); return o;};
  const lx=i=>TM.x0+(i+0.5)*TM.w, pz=d=>TM.top+d, pk=tmIdx('Park'), cl=tmIdx('Cliffs');
  [[1.6,24,5,10.5,'S'],[2.6,27,9,12,'M'],[3.6,30,13,14,'L'],[4.6,32,17,16,'XL']].forEach(([lip,ang,gap,vIn,n],k)=>add('kicker',lx(pk),pz(60+k*68),{lip,ang,gap,width:+(2*(4+lip*0.9)).toFixed(1),landAng:13,vIn},'Test '+n));
  [0,1,2,3,4,5,6].forEach((kind,k)=>add('rail',lx(pk)+(k%2?7:-7),pz(TM.len+30+k*22),{kind,follow:1},'Test rail '+kind));
  [[3,70],[6,170],[10,270]].forEach(([h,d])=>add('cliff',lx(cl),pz(d),{h,w:30,face:80,top:20},'Test cliff '+h+' m'));
  ED.parkSeeded=true; ED.railSeeded=true;}
