// ---------- snow spray and powder clouds (v33, audit item 6) ----------
// Kyle: "make the game look crisp and fun to play". Three kinds of snow come off the skis, all lit by the sun and sky like the snow they
// came from: 0 crystals (small, fast, fall quickly, glint in the sun), 1 puffs (soft clumps that grow as they spread), 2 clouds (big, slow,
// hang in the air and drift on the wind, then settle). Snow leaves from where the skis really are (the drawn skis' tails and edges):
// a carve throws a fan off the outside edge, a skid or hockey stop throws a wall the way the skis slide, powder sends a plume off both skis
// and face shots up to the chest, takeoffs kick snow off the tails, landings and crashes burst, and a crash in powder leaves a cloud.
// One GPU point cloud (per-point size, fade and light in the shader); the CPU moves the points.
const SPRAY_DEF={size:1,linger:1,sparkle:1,crash:1,bright:1,wind:1,face:1,glide:1};
const SPRAY=sysStore('baldy.spray',SPRAY_DEF);
const PN=QK==='ultra'?9000:QK==='high'?7000:4500;
const pPos=new Float32Array(PN*3), pVel=new Float32Array(PN*3), pLife=new Float32Array(PN), pMax=new Float32Array(PN), pS0=new Float32Array(PN), pS1=new Float32Array(PN), pFl=new Float32Array(PN), pA=new Float32Array(PN*4); let pI=0;
const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3)); pGeo.setAttribute('a',new THREE.BufferAttribute(pA,4));
pGeo.attributes.position.setUsage(THREE.DynamicDrawUsage); pGeo.attributes.a.setUsage(THREE.DynamicDrawUsage);
const sprayMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
  uniforms:{proj:{value:600},sunC:{value:new THREE.Color(1,1,1)},ambC:{value:new THREE.Color(0.3,0.33,0.4)},sunD:{value:new THREE.Vector3(0,1,0)},fogC:{value:new THREE.Color(1,1,1)},fogN:{value:1e5},fogF:{value:2e5},t:{value:0},sparkle:{value:1}},
  vertexShader:`attribute vec4 a; uniform float proj,fogN,fogF; varying float vA,vK,vSeed,vFog; varying vec3 vView;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; float d=-mv.z, age=a.x, k=a.z;
      float px=a.y*proj/max(d,0.3); gl_PointSize=clamp(px,1.5,320.0);
      float fin=smoothstep(0.0,k<0.5?0.02:0.1,age), fout=k<0.5?1.0-age*age:pow(1.0-age,1.5);
      vA=fin*fout*smoothstep(0.5,2.2,d)*min(1.0,px*px/2.25)*(age>=1.0?0.0:1.0); /* sub-pixel points fade instead of shimmering; puffs at the lens fade so the chest cam never whites out */
      vK=k; vSeed=a.w; vView=normalize(position-cameraPosition); vFog=clamp((d-fogN)/max(1.0,fogF-fogN),0.0,1.0); }`,
  fragmentShader:`uniform vec3 sunC,ambC,sunD,fogC; uniform float t,sparkle; varying float vA,vK,vSeed,vFog; varying vec3 vView;
    void main(){ vec2 c=gl_PointCoord-0.5; float r=length(c)*2.0; if(r>1.0)discard;
      float shape;
      if(vK<0.5) shape=smoothstep(1.0,0.25,r);
      else { float an=atan(c.y,c.x), lump=1.0+0.16*sin(an*3.0+vSeed*40.0)+0.1*sin(an*5.0-vSeed*23.0); float rr=r*lump; shape=exp(-rr*rr*3.2)*(1.0-smoothstep(0.8,1.0,rr));
        shape*=1.0-0.55*smoothstep(0.1,0.5,c.y); } /* soft underside, so a puff sitting on the snow has no hard edge */
      float a=shape*vA*(vK<0.5?0.95:vK<1.5?0.62:0.34); if(a<0.004)discard;
      float back=pow(max(0.0,dot(vView,sunD)),6.0); /* snow lit from behind glows */
      float top=0.5-c.y; /* the sunny top of a puff is brighter than its underside */
      vec3 col=sunC*(0.5+0.35*top+1.3*back)+ambC*(vK>1.5?1.15:1.0);
      if(vK<0.5){ float g=step(1.0-0.1*sparkle,fract(sin(vSeed*91.7+floor(t*14.0+vSeed*9.0))*43758.5453)); col+=sunC*g*(1.6+3.0*back); }
      col=mix(col,fogC,vFog); gl_FragColor=vec4(col,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
const pts=new THREE.Points(pGeo,sprayMat); pts.frustumCulled=false; pts.renderOrder=4; scene.add(pts);
for(let i=0;i<PN;i++){pPos[i*3+1]=-1e5; pA[i*4]=1;}
// one particle. k: 0 crystal, 1 puff, 2 cloud. s0 -> s1: size (m) at birth and at the end. fl: the snow height it settles on
function sprayEmit(k,x,y,z,vx,vy,vz,life,s0,s1,fl){const i=pI++%PN; pPos[i*3]=x; pPos[i*3+1]=y; pPos[i*3+2]=z; pVel[i*3]=vx; pVel[i*3+1]=vy; pVel[i*3+2]=vz;
  const L=k===2?life*SPRAY.linger:life, sz=SPRAY.size; pLife[i]=L; pMax[i]=L; pS0[i]=s0*sz; pS1[i]=s1*sz; pFl[i]=fl; pA[i*4]=0; pA[i*4+1]=s0*sz; pA[i*4+2]=k; pA[i*4+3]=Math.random();}
const SPR={tail:[new THREE.Vector3(),new THREE.Vector3()],tip:[new THREE.Vector3(),new THREE.Vector3()],acc:[0,0,0,0,0,0,0],n:0,bursts:0,crashN:0,emitted:0,wind:new THREE.Vector2(),floorK:0,lastHit:-1};
const _sp1=new THREE.Vector3(), _sp2=new THREE.Vector3();
// where the drawn skis are this frame (tail = the end trailing your motion, so riding switch works too)
function sprayFeet(){const sk=typeof rider!=='undefined'&&rider.skis; if(!sk||sk.length<2||!sk[0].geometry)return false; const vx=S.vel.x, vz=S.vel.z;
  for(let j=0;j<2;j++){const m=sk[j]; m.updateWorldMatrix(true,false); const g=m.geometry; if(!g.boundingBox)g.computeBoundingBox(); const b=g.boundingBox;
    const xc=(b.max.x+b.min.x)/2, zc=(b.max.z+b.min.z)/2, hz=(b.max.z-b.min.z)/2*0.92;
    _sp1.set(xc,b.min.y,zc+hz).applyMatrix4(m.matrixWorld); _sp2.set(xc,b.min.y,zc-hz).applyMatrix4(m.matrixWorld);
    if(!Number.isFinite(_sp1.x+_sp1.y+_sp1.z+_sp2.x+_sp2.y+_sp2.z))return false;
    if((_sp1.x-_sp2.x)*vx+(_sp1.z-_sp2.z)*vz>=0){SPR.tip[j].copy(_sp1); SPR.tail[j].copy(_sp2);} else {SPR.tip[j].copy(_sp2); SPR.tail[j].copy(_sp1);}}
  return true;}
// a burst: a ring of crystals and puffs, plus clouds when the snow is deep. power ~ 0..3
function sprayBurst(x,y,z,power,pw,vx=0,vz=0){if(!(power>0.02))return; SPR.bursts++; const amt=FEEL.sprayAmt;
  const nC=Math.min(260,Math.floor((40+120*power)*amt)), nP=Math.min(160,Math.floor((14+60*power)*(1+1.5*pw)*amt)), nK=Math.min(90,Math.floor((pw>0.1?6+40*power*pw:power>0.6?4*power:0)*amt));
  for(let n=0;n<nC;n++){const an=Math.random()*6.283, sp=(1.5+Math.random()*3.5)*(0.6+0.5*power);
    sprayEmit(0,x+Math.cos(an)*0.3,y+0.05,z+Math.sin(an)*0.3,Math.cos(an)*sp+vx*0.3,(1.5+Math.random()*3)*(0.7+0.4*power),Math.sin(an)*sp+vz*0.3,0.45+Math.random()*0.5,0.03,0.05,y-0.05);}
  for(let n=0;n<nP;n++){const an=Math.random()*6.283, sp=(0.8+Math.random()*2.5)*(0.6+0.5*power);
    sprayEmit(1,x+Math.cos(an)*0.4,y+0.15,z+Math.sin(an)*0.4,Math.cos(an)*sp+vx*0.25,(1+Math.random()*2.5)*(0.8+0.5*pw),Math.sin(an)*sp+vz*0.25,0.8+Math.random()*0.7+0.6*pw,0.15,0.6+0.5*pw,y);}
  for(let n=0;n<nK;n++){const an=Math.random()*6.283, sp=0.5+Math.random()*1.8;
    sprayEmit(2,x+Math.cos(an)*0.6,y+0.4+Math.random()*0.6,z+Math.sin(an)*0.6,Math.cos(an)*sp+vx*0.15,0.8+Math.random()*1.6*pw,Math.sin(an)*sp+vz*0.15,2.2+Math.random()*1.8,0.6,1.8+1.4*pw*Math.min(1.5,power),y);}}
// continuous snow: fractional counts carry over between frames, so the amount per second is the same at any frame rate
function sprayCount(slot,rate,dt,cap=400){if(!(rate>0)){SPR.acc[slot]=0; return 0;} SPR.acc[slot]+=rate*dt; const n=Math.min(cap,Math.floor(SPR.acc[slot])); SPR.acc[slot]-=n; return n;}
const rnd=()=>Math.random()-0.5;
function spray(dt){
  if(!(dt>0))return; dt=Math.min(dt,0.1); const e0=pI;
  const speed=S.vel.length(), pw=Math.min(1,(S.sink||0)/0.25), amt=FEEL.sprayAmt;
  const wk=(typeof WX!=='undefined'?WX.wind:1)*SPRAY.wind*0.5; SPR.wind.set(1.5*wk,0.6*wk);
  const onSnow=S.ground&&!S.crashed&&!S.rail&&!(typeof LR!=='undefined'&&LR.on)&&!(typeof CB!=='undefined'&&CB.on);
  if(onSnow&&speed>1.5&&sprayFeet()){
    const vx=S.vel.x, vz=S.vel.z, ux=vx/speed, uz=vz/speed, T0=SPR.tail[0], T1=SPR.tail[1];
    const vs=vx*s.x+vz*s.z, side=Math.sign(-S.lean||1), ox=s.x*side, oz=s.z*side; // ox,oz: the outside of the turn
    const out=(T0.x-T1.x)*ox+(T0.z-T1.z)*oz>0?0:1; // the outside (downhill) ski
    const carve=(S.carving?1.8:1)*Math.abs(S.lean)*speed*0.25*FEEL.carveSpray, skid=Math.min(8,S.skid||0);
    // 1. carve: a fan of crystals and a few puffs off the outside ski's tail, thrown out of the turn and back
    let n=sprayCount(0,(carve*28+(S.carving?speed*2:0))*amt*(1+1.2*pw),dt);
    for(let q=0;q<n;q++){const j=Math.random()<0.75?out:1-out, T=SPR.tail[j], o=(1.5+Math.random()*3)*(0.5+0.06*speed), k=Math.random()<0.8?0:1;
      sprayEmit(k,T.x,T.y+0.03,T.z,vx*0.45+ox*o+rnd()*1.2,(1+Math.random()*2.2)*(k?0.8:1),vz*0.45+oz*o+rnd()*1.2,k?0.7+Math.random()*0.4:0.35+Math.random()*0.35,k?0.12:0.035,k?0.45:0.05,T.y-0.05);}
    // 2. skid or hockey stop: a wall of snow thrown the way the skis slide, from along the whole edge
    n=sprayCount(1,skid*skid*14*amt*(1+1.5*pw),dt); const sv=Math.sign(vs||1), wx=s.x*sv, wz=s.z*sv;
    for(let q=0;q<n;q++){const j=Math.random()<0.6?out:1-out, f2=Math.random(), T=SPR.tail[j], P=SPR.tip[j], x=T.x+(P.x-T.x)*f2, y=T.y+(P.y-T.y)*f2, z=T.z+(P.z-T.z)*f2, o=(0.6+Math.random()*0.9)*Math.min(9,Math.abs(vs)), k=Math.random()<0.65?0:1;
      sprayEmit(k,x,y+0.03,z,vx*0.25+wx*o+rnd(),0.8+Math.random()*1.8+0.12*Math.abs(vs),vz*0.25+wz*o+rnd(),k?0.8+Math.random()*0.5:0.4+Math.random()*0.35,k?0.15:0.035,k?0.6:0.05,y-0.05);}
    // 3. powder: a plume off both skis, clouds that hang behind you, and face shots up to the chest when it is deep and you are moving
    n=sprayCount(2,pw>0.05?pw*speed*(9+5*FEEL.powSpray)*amt:0,dt);
    for(let q=0;q<n;q++){const j=q&1, T=SPR.tail[j], P=SPR.tip[j], f2=Math.random()*0.7, x=T.x+(P.x-T.x)*f2, z=T.z+(P.z-T.z)*f2, y=Math.max(T.y,P.y)+0.15*pw, sd=(j===out?1:-0.6)*(0.5+Math.random()*2.5)*FEEL.powSpray, k=Math.random()<0.45?0:1;
      sprayEmit(k,x,y,z,vx*0.3+ox*sd+rnd()*1.4,(1.5+Math.random()*2.8)*(0.8+0.5*pw),vz*0.3+oz*sd+rnd()*1.4,k?1+Math.random()*0.8:0.5+Math.random()*0.4,k?0.18:0.04,k?0.7+0.5*pw:0.06,y-0.15);}
    n=sprayCount(3,pw>0.05?pw*pw*speed*1.6*amt:0,dt,12);
    for(let q=0;q<n;q++){const T=SPR.tail[q&1]; sprayEmit(2,T.x-ux*0.5,T.y+0.3+Math.random()*0.5,T.z-uz*0.5,vx*0.18+rnd()*0.8,0.5+Math.random()*1.2,vz*0.18+rnd()*0.8,2+Math.random()*1.5,0.5,1.6+1.2*pw,T.y);}
    n=sprayCount(4,pw>0.6&&speed>7?(pw-0.6)*speed*6*SPRAY.face*amt:0,dt,16);
    for(let q=0;q<n;q++){const x=S.pos.x+ux*(0.6+Math.random()*0.8)+rnd()*0.6, z=S.pos.z+uz*(0.6+Math.random()*0.8)+rnd()*0.6, y=S.pos.y+0.2;
      sprayEmit(1,x,y,z,vx*0.75,2.5+Math.random()*2.5,vz*0.75,0.7+Math.random()*0.5,0.25,0.9,y-0.2);}
    // 4. just gliding fast on firm snow: a light trickle of crystals off the tails
    n=sprayCount(5,speed>9&&pw<0.05?(speed-9)*1.6*SPRAY.glide*amt:0,dt);
    for(let q=0;q<n;q++){const T=SPR.tail[q&1]; sprayEmit(0,T.x,T.y+0.02,T.z,vx*0.6+rnd()*0.8,0.4+Math.random()*0.9,vz*0.6+rnd()*0.8,0.3+Math.random()*0.25,0.03,0.04,T.y-0.05);}
  } else for(let q=0;q<6;q++)SPR.acc[q]=0;
  // 5. landing burst (39_air_landing sets S.puff from how hard you landed and how deep the snow is)
  if(S.puff>0){const p=S.puff; S.puff=0; sprayBurst(S.pos.x,S.pos.y-(S.sink||0)*0.5,S.pos.z,p,pw,S.vel.x,S.vel.z);}
  // 6. a crash: the body ploughs snow as it slides (each hit bursts too, see 'crash-hit' below)
  if(typeof CB!=='undefined'&&CB.on&&SPRAY.crash>0){const v=CB.v.length(), gy=H(CB.p.x,CB.p.z), pc=Math.min(1,POW(CB.p.x,CB.p.z));
    const n=sprayCount(6,v>1.5&&CB.p.y-gy<1?v*(10+30*pc)*SPRAY.crash*amt:0,dt);
    for(let q=0;q<n;q++){const k=Math.random()<0.5?0:Math.random()<0.85?1:2, x=CB.p.x+rnd()*1.2, z=CB.p.z+rnd()*1.2;
      sprayEmit(k,x,gy+0.1,z,CB.v.x*0.4+rnd()*2,1+Math.random()*2.5*(0.5+pc),CB.v.z*0.4+rnd()*2,k===2?1.8+Math.random():k?0.9+Math.random()*0.5:0.45,k===2?0.5:k?0.2:0.04,k===2?1.5+pc:k?0.8+0.5*pc:0.06,gy);}}
  else SPR.acc[6]=0;
  SPR.emitted+=pI-e0;
  // move every particle: crystals fly and fall, puffs slow and sink, clouds hang and drift on the wind
  const W=SPR.wind; let live=0; SPR.floorK=(SPR.floorK+1)&15; sprayMat.uniforms.t.value+=dt;
  for(let i=0;i<PN;i++){let L=pLife[i]; if(L<=0)continue; const j=i*3, k=pA[i*4+2]; L-=dt;
    if(L<=0){pLife[i]=0; pPos[j+1]=-1e5; pA[i*4]=1; continue;} pLife[i]=L; live++;
    const g=k===0?7:k===1?3.2:0.35, drag=k===0?0.9:k===1?2.2:1.6, dk=Math.max(0,1-drag*dt), ww=k===0?0.15:k===1?0.5:1;
    pVel[j]=pVel[j]*dk+W.x*ww*drag*dt; pVel[j+1]=(pVel[j+1]-g*dt)*(k===0?1:dk); pVel[j+2]=pVel[j+2]*dk+W.y*ww*drag*dt;
    pPos[j]+=pVel[j]*dt; pPos[j+1]+=pVel[j+1]*dt; pPos[j+2]+=pVel[j+2]*dt;
    const age=1-L/pMax[i], sz=pS0[i]+(pS1[i]-pS0[i])*(1-(1-age)*(1-age)); pA[i*4]=age; pA[i*4+1]=sz;
    if(k===2&&(i&15)===SPR.floorK)pFl[i]=H(pPos[j],pPos[j+2]); // clouds drift far, so their floor follows the snow under them
    const fl=pFl[i]+(k===0?0:sz*0.3);
    if(pPos[j+1]<fl){pPos[j+1]=fl; if(pVel[j+1]<0)pVel[j+1]*=-0.08; pVel[j]*=0.6; pVel[j+2]*=0.6; if(k===0)pLife[i]=Math.min(pLife[i],0.08);}}
  SPR.n=live;
  pGeo.attributes.position.needsUpdate=true; pGeo.attributes.a.needsUpdate=true;
  sprayLight();
}
// light the snow like the snow it came from: sun colour and strength, sky fill, the scene's fog
const _spSz=new THREE.Vector2(), _spC=new THREE.Color();
function sprayLight(){const u=sprayMat.uniforms, B=SPRAY.bright;
  if(typeof sun!=='undefined'){u.sunC.value.copy(sun.color).multiplyScalar(sun.intensity/2.6*0.8*B); if(typeof SUNDIR!=='undefined')u.sunD.value.copy(SUNDIR);}
  if(typeof hemi!=='undefined')u.ambC.value.copy(hemi.color).multiplyScalar(0.7).add(_spC.copy(hemi.groundColor).multiplyScalar(0.3)).multiplyScalar(hemi.intensity*0.45*B);
  if(scene.fog){u.fogC.value.copy(scene.fog.color); u.fogN.value=scene.fog.near??1e5; u.fogF.value=scene.fog.far??2e5;}
  u.sparkle.value=SPRAY.sparkle;
  if(renderer.getDrawingBufferSize&&camera.fov){renderer.getDrawingBufferSize(_spSz); if(_spSz.y>0)u.proj.value=_spSz.y/(2*Math.tan(camera.fov*Math.PI/360));}}
// the settings and event hookups are in 50b_spray_system.js (system() is defined in 50_systems)
