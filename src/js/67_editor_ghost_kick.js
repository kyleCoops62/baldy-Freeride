// ---------- editor placement ghost, edLoad (Baldy or test-map save), kicker speed checks (kickSweet auto sweet spot) and lip dye ----------
// ---- placement preview: a see-through copy of the object follows the cursor before you click ----
const edGhostMat=new THREE.MeshStandardMaterial({color:0xf2d39a,emissive:0x6a4a10,emissiveIntensity:0.35,roughness:0.85}); // solid preview: you see the jump's real shape before you drop it
let edGhostM=null, edGhostKey='';
ED.ghostRot=0;
function edGhostUpdate(){const placing=ED.on&&ED_TYPES[ED.tool]&&!ED_TYPES[ED.tool].grab&&ED.mouse&&!ED.drag;
  if(!placing){if(edGhostM)edGhostM.visible=false; return;}
  const p=edPick(ED.mouse[0],ED.mouse[1]); if(!p){if(edGhostM)edGhostM.visible=false; return;}
  const rnd=ED.tool==='tree'||ED.tool==='rock';
  const o={id:0,t:ED.tool,x:p.x,z:p.z,rot:(rnd?0:ED.cam.yaw)+ED.ghostRot,p:edDefaults(ED.tool)}; edDims(o);
  const key=o.t+'|'+o.x.toFixed(1)+'|'+o.z.toFixed(1)+'|'+o.rot.toFixed(3); if(key===edGhostKey&&edGhostM){edGhostM.visible=true;return;} edGhostKey=key;
  if(edGhostM){scene.remove(edGhostM); edGhostM.geometry.dispose();}
  let geo;
  if(o.t==='rock'||o.t==='tree'){const r=o.t==='rock'?o.p.size:2.2, h=o.t==='rock'?o.p.size*o.p.tall:9*o.p.size; geo=o.t==='rock'?new THREE.IcosahedronGeometry(1,1):new THREE.ConeGeometry(1,1,10);
    geo.scale(r,h*(o.t==='rock'?0.55:1),r); geo.translate(p.x,H(p.x,p.z)+(o.t==='tree'?h/2+1:0),p.z);}
  else if(o.t==='rail'){const P=o.rail.pts, parts=[]; for(let i=1;i<P.length;i++){const L=P[i-1].distanceTo(P[i]); const c=new THREE.CylinderGeometry(Math.max(0.08,o.rail.hw),Math.max(0.08,o.rail.hw),L,8); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y,_rv.subVectors(P[i],P[i-1]).normalize())); c.translate((P[i].x+P[i-1].x)/2,(P[i].y+P[i-1].y)/2,(P[i].z+P[i-1].z)/2); parts.push(c.toNonIndexed());}
    const n=parts.reduce((a,g)=>a+g.attributes.position.count,0), pos=new Float32Array(n*3); let q=0; for(const g of parts){pos.set(g.attributes.position.array,q*3); q+=g.attributes.position.count;} geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));}
  else{ // sample the object's own shape on top of the snow, so you see the real kicker, cliff or hill before it exists
    const b=o.box||[-o.R,o.R,-o.R,o.R], du=0.6, nu=Math.ceil((b[1]-b[0])/du)+1, nv=Math.ceil((b[3]-b[2])/du)+1, s=Math.sin(o.rot), c=Math.cos(o.rot);
    const pos=new Float32Array(nu*nv*3); for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,u=b[0]+i*du,v=b[2]+j*du,x=o.x+u*s+v*c,z=o.z+u*c-v*s,oh=edObjH(o,x,z);
      pos[k*3]=x; pos[k*3+1]=o.t==='pipe'?pipeSurf(o,u,v,H(x,z))+0.06:H(x,z)+oh+(Math.abs(oh)>0.04?0.06:-0.3); pos[k*3+2]=z;}
    const idx=[]; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i; idx.push(a,a+nu,a+1,a+1,a+nu,a+nu+1);}
    geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setIndex(idx);}
  geo.computeVertexNormals(); edGhostM=new THREE.Mesh(geo,edGhostMat); edGhostM.renderOrder=8; edGhostM.castShadow=true; scene.add(edGhostM);}

function edLoad(){let s=null; try{s=localStorage.getItem((TESTMAP?'baldy.edits.test'+TM.ver:'baldy.edits'));}catch(e){} if(s){edApply(s); let mig=0; for(const o of ED.objs)if(o.t==='kicker'&&o.p&&(o.p.landAng===13||o.p.landAng===kLandAng24(o.p.lip))&&o.p.landAng!==kLandAng(o.p.lip)){o.p.landAng=kLandAng(o.p.lip); mig=1;} for(const o of ED.objs)if(o.t==='kicker'&&o.p&&o.p.cutRun===12){o.p.cutRun=-1; mig=1;} for(const o of ED.objs)if(o.t==='pipe'&&o.p&&o.p.lip==null){o.p.lip=0.15; if(o.p.vert===84)o.p.vert=90; mig=1;} /* v27g: true vert + coping lip */ if(mig){edRebuildAll(); edSave();}} // v24: landings were 13° (thudding); 20° matches the flight. v28: cutRun 12 was the old fixed default, now -1 = auto from the slope
  if(TESTMAP&&!ED.parkSeeded){tmSeed(); edRebuildAll(); edSave();}
  if(!ED.parkSeeded&&parkDir){const rot=Math.atan2(parkDir[0],parkDir[1]);
    for(const K of KICK){const o={id:ED.nextId++,t:'kicker',x:PARK.a[0]+parkDir[0]*K.u0,z:PARK.a[1]+parkDir[1]*K.u0,rot,name:'Park '+K.n,p:Object.assign(edDefaults('kicker'),{lip:K.lip,ang:K.ang,gap:K.gap,width:+(2*(4+K.lip*0.9)).toFixed(1),landAng:kLandAng(K.lip),vIn:K.vIn})}; ED.objs.push(o);}
    ED.parkSeeded=true; edRebuildAll(); edSave();}
  // v80 park line (roadmap "park rework"): a jib pair after each landing (box on one side, rail on the other, 9 m off the jump line), so the
  // park rides jump, jib, jump like a real line; reseeded by its own version (ED.parkJib), your own objects stay
  if(!TESTMAP&&parkDir&&(ED.parkJib||0)<PARKJIB.v){ for(const o of ED.objs.filter(o=>/^Park jib/.test(o.name||''))){edDisposeMesh(o); ED.objs.splice(ED.objs.indexOf(o),1);}
    const rot=Math.atan2(parkDir[0],parkDir[1]), sx=parkDir[1], sz=-parkDir[0], ks=ED.objs.filter(o=>/^Park (Small|Medium|Large)$/.test(o.name||''));
    for(const k of ks){ edDims(k); const pair=PARKJIB.pairs[k.name.split(' ')[1]]; if(!pair||!k.K)continue; const u=(k.K.end||30)+PARKJIB.after;
      pair.forEach(([kind,label],j)=>{const side=j?1:-1, x=k.x+parkDir[0]*u+sx*side*PARKJIB.off, z=k.z+parkDir[1]*u+sz*side*PARKJIB.off;
        ED.objs.push({id:ED.nextId++,t:'rail',x,z,rot,name:'Park jib '+label,p:Object.assign(edDefaults('rail'),{kind,follow:1})});});}
    ED.parkJib=PARKJIB.v; edRebuildAll(); edSave();}
  if(WLD.on&&(ED.dollarSeeded||0)<DL.ver){ // (re)seed Dollar's park when its layout version moves on; your own objects stay
    for(const o of ED.objs.filter(o=>/^(Dollar big|Prospector|Dollar superpipe|Half Dollar)/.test(o.name||''))){edDisposeMesh(o); ED.objs.splice(ED.objs.indexOf(o),1);} dollarSeed(); edRebuildAll(); edSave();}
  seedRails(); loadRailModels();}
const KCH={loss:0.14}; // m of height lost per m ridden at run-in speeds (snow + air drag), measured on Dollar's big line
// run-in speed check and lip dye for every editor kicker that has them
function edSpeedCheck(x,z){ if(!ED.grid.size)return 0; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return 0; let vc=0;
  for(const o of l){if(o.t!=='kicker'||!(o.p.vIn>0))continue; const [u,v]=edLocal(o,x,z); if(u>-26&&u<-2&&Math.abs(v)<o.K.hw+3){let t=o.p.auto?kickSweet(o):o.p.vIn;
    if(o.K.chain)t=Math.sqrt(Math.max(1,t*t+2*g*(o.K.hm2-H(x,z)+KCH.loss*(-2-u)))); // a run-in in the runout of the table above (Dollar's big line) dips and climbs: cap the energy instead (height + what snow and air take per m), so the rider still reaches the zone's end at the check speed (v29)
    vc=vc?Math.min(vc,t):t;}} return vc;}
// sweet-spot run-in speed: flies a rider off this lip (same gravity and air drag as the game) and finds the speed that lands a bit past the knuckle without popping, so a pop still lands in the landing
// landing steepness that suits a jump's size: bigger jumps fly steeper, so their landings are steeper (relative to the slope they sit on)
function kLandAng(lip){return Math.round(Math.min(32,Math.max(18,13+4.2*lip))*2)/2;} // v25: big jumps need big-jump landings (M 24°, L 28°, XL 32°): popped 2 s airs come down at ~30°, so the landing matches the flight
// v28b: the preset is tuned on 12-20° slopes. The landing angle is measured from the slope, so on gentle ground (Dollar's bottom table sits
// on ~7°) the landing came out ~18° flatter than the flight and popped airs landed like a 1.2-1.4 m drop: add back what the slope lacks under 12° (kickCut also runs the straight longer there)
function kLandAngAt(o){const K=o.K, s=Math.sin(o.rot), c=Math.cos(o.rot), u=K.Lt+K.Lw+K.gap; let t=NaN; try{t=(Hb(o.x+s*u,o.z+c*u)-Hb(o.x+s*(u+15),o.z+c*(u+15)))/15;}catch(e){}
  const a=isFinite(t)?Math.atan(t)*57.3:12; return Math.round(Math.min(34,kLandAng(K.lip)+Math.max(0,12-a))*2)/2;}
function kLandAng24(lip){return Math.round(Math.min(23,Math.max(14,10+2.8*lip))*2)/2;}
function kickSweet(o){const K=o.K; if(K.vs)return K.vs; const ax=Math.sin(o.rot), az=Math.cos(o.rot), P=u=>[o.x+ax*u,o.z+az*u], hb=u=>{const [x,z]=P(u); return H(x,z)-editH(x,z)-parkH(x,z);}, hf=u=>{const [x,z]=P(u); return H(x,z);};
  const sl=(hb(K.Lt+0.5)-hb(K.Lt-1.5))/2, m=sl+2*K.lip/K.Lt, c=1/Math.hypot(1,m), y0=hb(K.Lt)+K.lip, kn=K.Lt+K.Lw+K.gap, want=kn+0.3+Math.min(2.5,0.28*K.land)+1.1*Math.max(0,K.lip-1.6)+Math.max(0,0.8*(K.r||2.5)-2.2); // bigger jumps lose more on the long ramp than the simple flight below models (fitted on both maps) // a straight air with no pop lands just past the rounded knuckle (v28b: big knuckles (radius over 2.75 m) push it further, to where the big knuckles are steep enough that an XL straight air lands like a 0.7 m drop, not 1.1-1.4), so a popped one still lands on the steep part
  const pv=0;
  const fly=v=>{let u=K.Lt,y=y0,vu=v*c-pv*m*c,vy=v*m*c+pv*c; const h=1/120; for(let t=0;t<6;t+=h){const sp=Math.hypot(vu,vy), d=dragK()*sp*h; vu-=vu*d; vy-=vy*d+g*h; u+=vu*h; y+=vy*h; if(u>K.Lt+K.Lw&&y<=hf(u))return u;} return u;};
  let lo=2,hi=35; for(let i=0;i<30;i++){const mid=(lo+hi)/2; if(fly(mid)<want)lo=mid; else hi=mid;}
  const vLip=(lo+hi)/2, drop=hb(-2)-hb(K.Lt); {const w0=want-1.1*Math.max(0,K.lip-1.6); let a=2,b=35; for(let i=0;i<30;i++){const mid=(a+b)/2; if(fly(mid)<w0)a=mid; else b=mid;} K.vLip=(a+b)/2;} K.hm2=hf(-2); K.chain=[-26,-20,-14,-8,-2].some(u=>hb(u)-hf(u)>0.3); K.vs=Math.sqrt(Math.max(1,vLip*vLip+2*g*(K.lip-drop+Math.max(0,hb(-2)-hf(-2)))))*1.07; return K.vs;} // v29: plus any depth the zone's end still sits below the slope (it is in the runout of the table above), which the rider climbs out of before the lip // ×1.07 for ramp friction and drag the simple flight leaves out // K.vLip: the simple-flight lip speed that lands where the game's straight air really lands (the jump customizer flies from it)
function edLip(x,z){ if(!ED.grid.size)return false; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return false;
  for(const o of l){if(o.t!=='kicker')continue; const K=o.K, [u,v]=edLocal(o,x,z); if(Math.abs(v)<K.hw&&((u>K.Lt-0.7&&u<K.Lt)||Math.abs(u-(K.Lt+K.Lw+K.gap))<0.5))return true;} return false;}

