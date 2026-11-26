// ---------- SKY + WEATHER: the real sun path over Sun Valley from the game clock, sky/fog/light colours, weather, snowfall, night ----------
// Sun: NOAA-style solar position for 43.7°N 114.35°W on WX.doy (day of year), clock hours in local standard time.
// Weather presets set how much direct sun gets through, flat light, visibility and snowfall; every number is a setting.
// Night (sun below -6°): moonlight, stars, a headlamp on the rider and lamps on the lift towers.
const WX_DEF={auto:0, autoMin:6, runLamps:1, lampGap:70, preset:0, doy:46, snow:1, vis:1, wind:1, headlamp:1, towerLamps:1, exposure:1, stars:1};
const WX=sysStore('baldy.weather',WX_DEF);
const WXP=[{n:'Clear',sun:1,flat:0,snow:0,vis:1},{n:'High cloud',sun:0.55,flat:0.35,snow:0,vis:0.8},{n:'Overcast, flat light',sun:0.12,flat:1,snow:0,vis:0.5},{n:'Snowing',sun:0.08,flat:1,snow:1,vis:0.28},{n:'Storm',sun:0.03,flat:1,snow:2.4,vis:0.1}];
const SKYS={alt:33, az:200, day:1, night:0, env:null, envOff:false, sunCol:new THREE.Color(), fogCol:new THREE.Color(), tmpC:new THREE.Color(), snow:null, stars:null, lamp:null, towerL:[], towerSpr:null, cur:{sun:1,flat:0,snow:0,vis:1}};
const SKYDEG=Math.PI/180;
// solar altitude/azimuth (degrees, azimuth from north clockwise) for a clock hour and day of year at Sun Valley
function solarPos(hour,doy){const lat=43.7*SKYDEG, g=2*Math.PI/365*(doy-1+(hour-12)/24);
  const eot=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g)); // minutes
  const decl=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const tst=hour*60+eot+4*(-114.35)-60*(-7); const ha=(tst/4-180)*SKYDEG; // true solar time (min) -> hour angle
  const ce=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha), alt=Math.asin(Math.max(-1,Math.min(1,ce)));
  let az=Math.acos(Math.max(-1,Math.min(1,(Math.sin(decl)-Math.sin(alt)*Math.sin(lat))/(Math.cos(alt)*Math.cos(lat))))); if(ha>0)az=2*Math.PI-az;
  return [alt/SKYDEG,az/SKYDEG];}
// game axes: +x east, +z south
function dirFromAltAz(alt,az,out){const a=alt*SKYDEG, z=az*SKYDEG; return out.set(Math.sin(z)*Math.cos(a),Math.sin(a),-Math.cos(z)*Math.cos(a)).normalize();}
const sstep01=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t);};
function skyBuild(){
  // snowfall: one GPU point cloud in a box that travels with the camera (flakes fall and drift in the vertex shader)
  const n=QK==="ultra"?16000:QK==="high"?10000:5000, P=new Float32Array(n*3), R=new Float32Array(n);
  for(let i=0;i<n;i++){P[i*3]=Math.random(); P[i*3+1]=Math.random(); P[i*3+2]=Math.random(); R[i]=Math.random();}
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('r',new THREE.BufferAttribute(R,1));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{t:{value:0},cam:{value:new THREE.Vector3()},box:{value:new THREE.Vector3(70,40,70)},wind:{value:new THREE.Vector2(2,0.5)},fall:{value:1.1},size:{value:0.12},alpha:{value:0.85},light:{value:new THREE.Color(1,1,1)}},
    vertexShader:`attribute float r; uniform float t,fall,size; uniform vec3 cam,box; uniform vec2 wind; varying float vA;
      void main(){ vec3 p=position*box; p.y-=t*fall*(0.7+0.6*r); p.xz+=t*wind*(0.8+0.4*r); p.x+=sin(t*1.3+r*40.0)*0.4; p.z+=cos(t*1.1+r*31.0)*0.4;
        vec3 w=mod(p-cam+box*0.5,box)-box*0.5+cam; vec4 mv=modelViewMatrix*vec4(w,1.0); gl_Position=projectionMatrix*mv;
        float d=-mv.z; gl_PointSize=min(14.0,size*(0.6+0.8*r)*300.0/max(d,0.5)); vA=smoothstep(0.8,2.5,d)*(1.0-smoothstep(box.x*0.35,box.x*0.5,d)); }`,
    fragmentShader:`uniform float alpha; uniform vec3 light; varying float vA; void main(){ vec2 c=gl_PointCoord-0.5; float a=smoothstep(0.5,0.15,length(c))*vA*alpha; if(a<0.01)discard; gl_FragColor=vec4(light,a); }`});
  SKYS.snow=new THREE.Points(g,m); SKYS.snow.frustumCulled=false; SKYS.snow.renderOrder=5; SKYS.snow.visible=false; scene.add(SKYS.snow);
  // stars on a far dome, faded in after dusk
  const ns=2400, SP=new Float32Array(ns*3), SB=new Float32Array(ns); for(let i=0;i<ns;i++){const u=Math.random(), v=Math.random()*0.92+0.08, th=u*Math.PI*2, ph=Math.acos(v); SP[i*3]=Math.sin(ph)*Math.cos(th)*9000; SP[i*3+1]=Math.cos(ph)*9000; SP[i*3+2]=Math.sin(ph)*Math.sin(th)*9000; SB[i]=Math.pow(Math.random(),3);}
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(SP,3)); sg.setAttribute('b',new THREE.BufferAttribute(SB,1));
  SKYS.stars=new THREE.Points(sg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{k:{value:0}},
    vertexShader:`attribute float b; varying float vB; void main(){vB=b; vec4 mv=modelViewMatrix*vec4(position+cameraPosition,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=1.0+2.2*b;}`,
    fragmentShader:`uniform float k; varying float vB; void main(){ vec2 c=gl_PointCoord-0.5; float a=smoothstep(0.5,0.0,length(c))*k*(0.35+0.65*vB); if(a<0.01)discard; gl_FragColor=vec4(0.85,0.9,1.0,a);}`}));
  SKYS.stars.frustumCulled=false; SKYS.stars.visible=false; scene.add(SKYS.stars);
  // twilight + night sky: a dome drawn over the physical sky once the sun is down (that shader turns brown-black below the horizon)
  SKYS.dome=new THREE.Mesh(new THREE.SphereGeometry(15000,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,
    uniforms:{k:{value:0},glow:{value:0},sunDir:{value:new THREE.Vector3()},zen:{value:new THREE.Color(0.012,0.025,0.075)},hor:{value:new THREE.Color(0.09,0.13,0.26)},warm:{value:new THREE.Color(0.95,0.45,0.25)}},
    vertexShader:`varying vec3 vD; void main(){vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position+cameraPosition,1.0); gl_Position=p.xyww;}`,
    fragmentShader:`uniform float k,glow; uniform vec3 sunDir,zen,hor,warm; varying vec3 vD;
      void main(){ float h=max(vD.y,0.0); vec3 c=mix(hor,zen,smoothstep(0.0,0.45,h));
        vec2 s=normalize(sunDir.xz+1e-4), d=normalize(vD.xz+1e-4); float toward=max(0.0,dot(s,d)); c+=warm*glow*pow(toward,3.0)*exp(-h*7.0);
        c+=hor*0.35*glow*exp(-h*4.0); gl_FragColor=vec4(c,k); }`}));
  SKYS.dome.frustumCulled=false; SKYS.dome.renderOrder=-1; scene.add(SKYS.dome);
  // headlamp: a soft spot from the helmet, pointed down the line you are riding (no shadows: cheap)
  SKYS.lamp=new THREE.SpotLight(0xfff4e0,0,70,0.55,0.55,1.4); SKYS.lamp.castShadow=false; scene.add(SKYS.lamp); scene.add(SKYS.lamp.target);
  for(let i=0;i<4;i++){const l=new THREE.PointLight(0xffd3a0,0,55,1.6); l.castShadow=false; scene.add(l); SKYS.towerL.push(l);}
}
// lamps on the lift towers + night-skiing posts along the groomers; built once towers and runs exist (the sky runs from the first menu frame)
function skyLamps(){SKYS.lampsBuilt=true;
  const tp=[]; for(const t of towers)if(t[4]==='tower')tp.push(t[0],t[1]+11.5,t[2]);
  // night-skiing lamps along the groomers: a post every WX.lampGap m on the edge of each groomed run
  SKYS.runLamps=[]; if(LINES&&LINES.runs)for(const r of LINES.runs){const sg=r.segs&&r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); if(!sg||sg.length<2)continue; let acc=0;
    for(let i=1;i<sg.length;i++){const a=sg[i-1],b=sg[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]); acc+=d; if(acc<WX.lampGap)continue; acc=0; const nx=-(b[1]-a[1])/(d||1), nz=(b[0]-a[0])/(d||1), side=(i%2?1:-1)*14, x=b[0]+nx*side, z=b[1]+nz*side;
      if(GROOM(b[0],b[1])<0.5)continue; SKYS.runLamps.push([x,H(x,z),z]);}}
  for(const l of SKYS.runLamps)tp.push(l[0],l[1]+7,l[2]);
  if(SKYS.runLamps.length){const pg=new THREE.CylinderGeometry(0.06,0.09,7,6).translate(0,3.5,0), pm=new THREE.MeshStandardMaterial({color:0x2a2e33,roughness:0.6,metalness:0.5}), im=new THREE.InstancedMesh(pg,pm,SKYS.runLamps.length), M4=new THREE.Matrix4();
    SKYS.runLamps.forEach((l,i)=>{M4.makeTranslation(l[0],l[1]-0.2,l[2]); im.setMatrixAt(i,M4);}); im.castShadow=true; im.computeBoundingSphere(); im.visible=!!WX.runLamps; scene.add(im); SKYS.posts=im;}
  const tg=new THREE.BufferGeometry(); tg.setAttribute('position',new THREE.Float32BufferAttribute(tp,3));
  SKYS.towerSpr=new THREE.Points(tg,new THREE.PointsMaterial({color:0xffd9a0,size:2.4,sizeAttenuation:true,transparent:true,opacity:0,depthWrite:false,fog:true,map:skyGlowTex(),blending:THREE.AdditiveBlending})); SKYS.towerSpr.visible=false; scene.add(SKYS.towerSpr);
}
// soft round glow for the lamps (plain points draw as squares)
function skyGlowTex(){const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.18,'rgba(255,240,210,0.9)'); g.addColorStop(0.45,'rgba(255,200,140,0.25)'); g.addColorStop(1,'rgba(255,180,120,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;}
let _skyT=0; const _sd=new THREE.Vector3(), _md=new THREE.Vector3();
function skyUpdate(dt){
  if(!SKYS.snow)skyBuild(); if(!SKYS.lampsBuilt&&hgt&&typeof running!=='undefined'&&(running||document.getElementById('b-start')&&!document.getElementById('b-start').disabled))skyLamps();
  if(WX.auto&&(SKYS.autoT=(SKYS.autoT??WX.autoMin*60)-dt)<=0){SKYS.autoT=WX.autoMin*60*(0.6+0.8*Math.random()); WX.preset=Math.max(0,Math.min(4,Math.round(WX.preset)+(Math.random()<0.5?-1:1)));}
  const P=WXP[Math.round(WX.preset)]||WXP[0], C=SKYS.cur, k=Math.min(1,dt*0.6); // weather eases over a few seconds
  for(const f of ['sun','flat','snow','vis'])C[f]+=(P[f]-C[f])*k;
  const [alt,az]=solarPos(CLOCK.now(),WX.doy); SKYS.alt=alt; SKYS.az=az;
  const day=sstep01(-6,6,alt), night=1-sstep01(-12,-3,alt), low=1-sstep01(2,30,alt); SKYS.day=day; SKYS.night=night;
  dirFromAltAz(Math.max(alt,-10),az,_sd);
  // moon for the night: high in the south-east sky
  dirFromAltAz(42,150,_md);
  // the light the shadows come from: the sun by day, the moon by night
  if(alt>-3)SUNDIR.copy(_sd); else SUNDIR.copy(_md);
  if(SUNDIR.y<0.06){SUNDIR.y=0.06; SUNDIR.normalize();}
  sky.material.uniforms.sunPosition.value.copy(_sd);
  {const u=sky.material.uniforms; u.turbidity.value=3.2+C.flat*8; u.rayleigh.value=1.1+C.flat*1.5;}
  // sun colour: deep orange at the horizon, warm white high up; dimmed by cloud
  SKYS.sunCol.setRGB(1,0.55+0.42*sstep01(-2,25,alt),0.25+0.62*sstep01(0,35,alt));
  const sunI=2.6*sstep01(-3,4,alt)*(0.35+0.65*sstep01(0,20,alt))*C.sun, moonI=0.32*night*(1-C.flat*0.8);
  if(alt>-3){sun.color.copy(SKYS.sunCol); sun.intensity=sunI;} else {sun.color.setRGB(0.62,0.72,1); sun.intensity=moonI;}
  // sky fill: blue sky light by day, bright flat grey under cloud, faint blue at night
  hemi.color.setRGB(0.81,0.89,1).lerp(SKYS.tmpC.setRGB(0.92,0.93,0.95),C.flat).multiplyScalar(1).lerp(SKYS.tmpC.setRGB(0.25,0.3,0.5),night);
  hemi.groundColor.setRGB(0.51,0.58,0.68).lerp(SKYS.tmpC.setRGB(0.72,0.74,0.78),C.flat);
  hemi.intensity=(0.55+0.85*C.flat*day)*(0.1+0.9*day)+0.06*night;
  // fog + background: horizon colour of the sky, warm at sunset, grey under cloud, deep blue at night
  SKYS.fogCol.setRGB(0.79,0.855,0.925).lerp(SKYS.tmpC.setRGB(0.95,0.72,0.55),low*day*(1-C.flat)*0.7).lerp(SKYS.tmpC.setRGB(0.78,0.8,0.83),C.flat*0.9)
    .lerp(SKYS.tmpC.setRGB(0.07,0.1,0.2),1-day);
  scene.fog.color.copy(SKYS.fogCol);
  const base=Q.fog*TER.view; scene.fog.far=base*C.vis*WX.vis; scene.fog.near=Math.min(600*TER.view,scene.fog.far*0.25)*(C.vis<0.5?0.4:1);
  sky.visible=C.flat<0.85; if(!sky.visible)scene.background=SKYS.fogCol; else scene.background=SKY;
  // image light from the daylight sky only while there is daylight (it would light the night like noon)
  // the daylight sky image lights everything as if it were noon, so its strength follows the sun (each material's own setting, rescaled when it moves 4%)
  {const envK=sstep01(-5,10,alt)*(1-0.25*C.flat); if(Math.abs(envK-(SKYS.envK??-1))>0.04||(envK===0)!==(SKYS.envK===0)){SKYS.envK=envK;
    scene.traverse(o=>{const ms=o.material; if(!ms)return; for(const m of Array.isArray(ms)?ms:[ms]){if(m.envMapIntensity===undefined)continue; if(m.userData.env0===undefined)m.userData.env0=m.envMapIntensity; m.envMapIntensity=m.userData.env0*envK;}});}}
  // exposure: daylight as before; a little lift for moonlight so the night reads blue, not black (twilight is left dim on purpose)
  renderer.toneMappingExposure=0.62*WX.exposure*(1+0.25*C.flat*day)*(1+1.1*night);
  // snow spray from your skis takes the light of the scene (it glowed white at night)
  if(typeof pts!=='undefined'&&pts.material)pts.material.color.setRGB(1,1,1).lerp(SKYS.fogCol,0.4*(1-day)).multiplyScalar(0.12+0.88*sstep01(-6,10,alt)).lerp(SKYS.tmpC.setRGB(0.16,0.2,0.32),night*0.8);
  // snowfall
  const sn=C.snow*WX.snow, s=SKYS.snow; s.visible=sn>0.02; if(s.visible){const u=s.material.uniforms; _skyT+=dt; u.t.value=_skyT; u.cam.value.copy(camera.position);
    s.geometry.setDrawRange(0,Math.floor(s.geometry.attributes.position.count*Math.min(1,sn/2.4)));
    u.wind.value.set(1.5+4*WX.wind*Math.max(0,sn-1),0.6*WX.wind); u.fall.value=1.0+0.5*Math.max(0,sn-1); u.light.value.setRGB(1,1,1).multiplyScalar(0.2+0.8*sstep01(-6,10,alt)).lerp(SKYS.tmpC.setRGB(0.32,0.38,0.6),night*0.7); u.alpha.value=0.85*(1-0.55*night);}
  // twilight dome: fades in as the sun drops below the horizon; a warm band where it set, deep blue above
  {const tw=1-sstep01(-4,1,alt); SKYS.dome.visible=tw>0.01&&C.flat<0.85; const u=SKYS.dome.material.uniforms; u.k.value=tw; u.glow.value=Math.max(0,1-Math.abs(alt+3)/7)*(1-C.flat); u.sunDir.value.copy(_sd);
   u.hor.value.setRGB(0.09,0.13,0.26).lerp(SKYS.tmpC.setRGB(0.32,0.38,0.55),sstep01(-12,-2,alt)*0.6);}
  // stars
  SKYS.stars.visible=WX.stars&&night>0.05&&C.flat<0.6; if(SKYS.stars.visible)SKYS.stars.material.uniforms.k.value=night*(1-C.flat*1.6)*0.9;
  // headlamp
  const dark=1-sstep01(-8,0,alt), L=SKYS.lamp; L.intensity=WX.headlamp?dark*14*(1-0.3*C.flat):0;
  if(L.intensity>0.01){const v=S.vel, sp=Math.hypot(v.x,v.z), fx=sp>1?v.x/sp:Math.sin(S.psi), fz=sp>1?v.z/sp:Math.cos(S.psi);
    L.position.set(S.pos.x,S.pos.y+1.75,S.pos.z); L.target.position.set(S.pos.x+fx*14,H(S.pos.x+fx*14,S.pos.z+fz*14),S.pos.z+fz*14);}
  // tower lamps: glow when dark, real light from the four nearest
  const tl=WX.towerLamps?dark:0; if(SKYS.towerSpr){SKYS.towerSpr.visible=tl>0.02; SKYS.towerSpr.material.opacity=tl;}
  if(SKYS.posts)SKYS.posts.visible=!!WX.runLamps; if(!SKYS.towerSpr)return;
  if(tl>0.02&&(SKYS.lampT=(SKYS.lampT||0)-dt)<=0){SKYS.lampT=0.25; const cx=camera.position.x, cz=camera.position.z, L=[];
    for(const t of towers)if(t[4]==='tower')L.push([t[0],t[1]+11,t[2],(t[0]-cx)**2+(t[2]-cz)**2,60]);
    if(WX.runLamps)for(const t of SKYS.runLamps)L.push([t[0],t[1]+6.8,t[2],(t[0]-cx)**2+(t[2]-cz)**2,35]);
    L.sort((a,b)=>a[3]-b[3]); SKYS.towerL.forEach((l,i)=>{const t=L[i]; if(t){l.position.set(t[0],t[1],t[2]); l.intensity=tl*t[4];} else l.intensity=0;});}
  else SKYS.towerL.forEach(l=>l.intensity=0);
}
system('sky',{step:6,name:'Time of day + weather',status:'live',live:true,
  update(dt){skyUpdate(dt);},
  settings:[{g:'Time of day',lab:'Day of the year (46 = mid February)',mn:1,mx:365,st:1,get:()=>WX.doy,set:v=>{WX.doy=v;WX.save();},def:WX_DEF.doy},
    {g:'Weather',lab:'Weather (0 clear · 1 high cloud · 2 overcast · 3 snowing · 4 storm)',mn:0,mx:4,st:1,get:()=>WX.preset,set:v=>{WX.preset=v;WX.save();},def:WX_DEF.preset},
    {g:'Weather',lab:'Weather changes by itself (1 on)',mn:0,mx:1,st:1,get:()=>WX.auto,set:v=>{WX.auto=v;WX.save();},def:WX_DEF.auto},
    {g:'Weather',lab:'Minutes between weather changes',mn:1,mx:30,st:1,get:()=>WX.autoMin,set:v=>{WX.autoMin=v;WX.save();},def:WX_DEF.autoMin},
    {g:'Weather',lab:'Snowfall amount',mn:0,mx:2,st:0.05,get:()=>WX.snow,set:v=>{WX.snow=v;WX.save();},def:WX_DEF.snow},
    {g:'Weather',lab:'Visibility',mn:0.2,mx:1.5,st:0.05,get:()=>WX.vis,set:v=>{WX.vis=v;WX.save();},def:WX_DEF.vis},
    {g:'Weather',lab:'Wind on the snowfall',mn:0,mx:3,st:0.05,get:()=>WX.wind,set:v=>{WX.wind=v;WX.save();},def:WX_DEF.wind},
    {g:'Weather',lab:'Brightness',mn:0.5,mx:1.8,st:0.05,get:()=>WX.exposure,set:v=>{WX.exposure=v;WX.save();},def:WX_DEF.exposure},
    {g:'Night',lab:'Headlamp at night (1 on)',mn:0,mx:1,st:1,get:()=>WX.headlamp,set:v=>{WX.headlamp=v;WX.save();},def:WX_DEF.headlamp},
    {g:'Night',lab:'Lamps on the lift towers (1 on)',mn:0,mx:1,st:1,get:()=>WX.towerLamps,set:v=>{WX.towerLamps=v;WX.save();},def:WX_DEF.towerLamps},
    {g:'Night',lab:'Night-skiing lamps along the groomers (1 on)',mn:0,mx:1,st:1,get:()=>WX.runLamps,set:v=>{WX.runLamps=v;WX.save();},def:WX_DEF.runLamps},
    {g:'Night',lab:'Stars (1 on)',mn:0,mx:1,st:1,get:()=>WX.stars,set:v=>{WX.stars=v;WX.save();},def:WX_DEF.stars}]});
