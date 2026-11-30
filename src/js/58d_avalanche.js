// ---------- AVALANCHES (valley life, v90): rare, visual-only slides on steep open backcountry slopes you can see ----------
// Never near you: the start zone is 350 m+ away and its whole fall line is checked to stay well clear of you before it lets go.
// A slab lets go across its crown; a row of heads runs down the fall line (gravity minus bed friction, so it speeds up on the steeps and
// stops in the runout); each head throws powder-cloud puffs that billow up, drift and fade. A low rumble arrives at the speed of sound.
const AVAL_DEF={every:300,minD:380,maxD:950,size:1,cloud:1,sound:1,friction:0.36,maxV:42};
const AVALF=sysStore('baldy.aval',AVAL_DEF);
const AVAL={on:null,next:0,R:rng(8821),N:2400,i:0,n:0,last:null};
{ const N=AVAL.N; AVAL.pos=new Float32Array(N*3); AVAL.vel=new Float32Array(N*3); AVAL.age=new Float32Array(N).fill(1); AVAL.life=new Float32Array(N).fill(1); AVAL.s0=new Float32Array(N); AVAL.s1=new Float32Array(N); AVAL.fl=new Float32Array(N); AVAL.fr=0; AVAL.a=new Float32Array(N*2);
  for(let i=0;i<N;i++)AVAL.pos[i*3+1]=-1e5;
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(AVAL.pos,3)); g.setAttribute('a',new THREE.BufferAttribute(AVAL.a,2));
  g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.a.setUsage(THREE.DynamicDrawUsage);
  AVAL.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
    uniforms:{proj:{value:600},sunC:{value:new THREE.Color(1,1,1)},ambC:{value:new THREE.Color(0.35,0.38,0.45)},sunD:{value:new THREE.Vector3(0,1,0)},sunV:{value:new THREE.Vector3(0,1,0)},fogC:{value:new THREE.Color(1,1,1)},fogN:{value:1e5},fogF:{value:2e5}},
    vertexShader:`attribute vec2 a; uniform float proj,fogN,fogF; varying float vA,vSeed,vFog; varying vec3 vView;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; float d=-mv.z, age=fract(a.x), sz=a.y;
        float px=sz*proj/max(d,1.0); gl_PointSize=clamp(px,1.0,480.0);
        vA=smoothstep(0.0,0.12,age)*pow(1.0-age,1.3)*min(1.0,px/3.0)*(a.x>=1.0?0.0:1.0); vSeed=floor(a.x*0.0)+fract(sz*13.37);
        vView=normalize(position-cameraPosition); vFog=clamp((d-fogN)/max(1.0,fogF-fogN),0.0,1.0); }`,
    fragmentShader:`uniform vec3 sunC,ambC,sunD,sunV,fogC; varying float vA,vSeed,vFog; varying vec3 vView;
      void main(){ vec2 c=gl_PointCoord-0.5; float an=atan(c.y,c.x), lump=1.0+0.18*sin(an*3.0+vSeed*40.0)+0.11*sin(an*5.0-vSeed*23.0), r=length(c)*2.0*lump;
        float shape=exp(-r*r*2.2)*(1.0-smoothstep(0.85,1.0,r)); float a=shape*vA*0.85; if(a<0.004)discard;
        vec3 n=normalize(vec3(c.x*2.0,-c.y*2.0,sqrt(max(0.05,1.0-min(1.0,r*r))))); /* each puff shaded as a soft ball: a sunlit side and a blue shadow side, so a white cloud reads against white snow */
        float lit=max(0.0,dot(n,sunV)), back=pow(max(0.0,dot(vView,sunD)),6.0);
        vec3 sw=vec3(dot(sunC,vec3(0.3,0.59,0.11))); vec3 col=sw*(0.78+0.5*lit+0.7*back)+ambC*(0.55+0.3*n.y); /* white snow dust: sun brightness without its warm tint, blue sky fill in the shadow */ col=mix(col,fogC,vFog); gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  AVAL.pts=new THREE.Points(g,AVAL.mat); AVAL.pts.frustumCulled=false; AVAL.pts.renderOrder=4; scene.add(AVAL.pts); AVAL.geo=g; }
const _avN=new THREE.Vector3();
// downhill unit vector and slope sine at (x,z), from the terrain normal (6 m footprint: the slab, not the bumps)
function avalFall(x,z){normalAt(x,z,_avN,6); const h=Math.hypot(_avN.x,_avN.z); return h<1e-4?[0,0,0,1]:[_avN.x/h,_avN.z/h,h,_avN.y];}
// a start zone: steep (32-50 deg), open, off-piste, in front of the camera, and a fall line that never comes near you
function avalPick(){ const cam=camera.position, fw=new THREE.Vector3(); camera.getWorldDirection(fw); const ya=Math.atan2(fw.x,fw.z), R=AVAL.R;
  let best=null, bs=0;
  for(let k=0;k<120;k++){ const a=ya+(R()-0.5)*1.4, d=AVALF.minD+R()*(AVALF.maxD-AVALF.minD), x=cam.x+Math.sin(a)*d, z=cam.z+Math.cos(a)*d;
    const [dx,dz,s,c]=avalFall(x,z); if(c>0.82||c<0.64)continue;   /* 35-50 deg: where slabs release */
    if(typeof offPiste==='function'&&offPiste(x,z)<0.9)continue; if(typeof FOREST==='function'&&FOREST(x,z)>0.3)continue;
    if(Math.hypot(x-S.pos.x,z-S.pos.z)<AVALF.minD)continue;
    let px=x, pz=z, ok=true, run=0, open=0; for(let i=0;i<60;i++){const f=avalFall(px,pz); if(f[3]>0.96)break; px+=f[0]*12; pz+=f[1]*12; run+=12;
      if(Math.hypot(px-S.pos.x,pz-S.pos.z)<150||(typeof offPiste==='function'&&offPiste(px,pz)<0.3&&i<20)){ok=false;break;} if(typeof FOREST!=='function'||FOREST(px,pz)<0.3)open++;}
    if(!ok||run<150)continue; const drop=H(x,z)-H(px,pz), sc=drop*(0.4+open/Math.max(1,run/12))*(1.4-d/AVALF.maxD);   /* a big open face with a long fall line */
    if(sc>bs){bs=sc; best={x,z,dx,dz};}}
  return best;}
function avalStart(at){ const p=at||avalPick(); if(!p)return false; const R=AVAL.R, w=(70+R()*110)*AVALF.size, heads=[];
  const sx=-p.dz, sz=p.dx, n=Math.max(4,Math.round(w/9));
  for(let i=0;i<n;i++){const u=(i/(n-1)-0.5)*w, x=p.x+sx*u+(R()-0.5)*6, z=p.z+sz*u+(R()-0.5)*6; heads.push({x,z,y:H(x,z),v:0.5+R(),vx:0,vz:0,dead:false,delay:Math.abs(u)/w*1.6*R(),acc:0});}
  AVAL.on={heads,t:0,x:p.x,z:p.z,w,rumble:false}; AVAL.busy=true; AVAL.last={x:p.x,z:p.z,w,t:performance.now()};
  if(typeof BUS!=='undefined')BUS.emit&&BUS.emit('avalanche',{x:p.x,z:p.z}); return true;}
function avalEmit(x,y,z,vx,vy,vz,life,s0,s1){const i=AVAL.i++%AVAL.N; AVAL.pos[i*3]=x; AVAL.pos[i*3+1]=y; AVAL.pos[i*3+2]=z; AVAL.vel[i*3]=vx; AVAL.vel[i*3+1]=vy; AVAL.vel[i*3+2]=vz;
  AVAL.age[i]=0; AVAL.life[i]=life; AVAL.s0[i]=s0; AVAL.s1[i]=s1; AVAL.fl[i]=y-3;}
// a rumble at the speed of sound: brown noise through a low pass, as loud as the slide is fast and as near as it is
function avalRumble(d){ if(!(AVALF.sound>0)||typeof AC==='undefined'||!AC||!AC.world||typeof sfxBurst!=='function')return; const g=Math.min(0.5,0.35*AVALF.sound*Math.min(1,500/d))*(typeof SFX!=='undefined'&&SFX.world!==undefined?SFX.world:1);
  setTimeout(()=>{for(let k=0;k<3;k++)setTimeout(()=>sfxBurst(g*(1-k*0.2),'lowpass',90+k*40,0.7,1.2,7+k*2,true,AC.world),k*900);},Math.min(6000,d/343*1000));}
function avalStep(dt){ const A=AVAL.on; if(!A)return; A.t+=dt; let live=0, sp=0;
  for(const h of A.heads){ if(h.dead)continue; if(A.t<h.delay){live++; continue;}
    const [dx,dz,s,c]=avalFall(h.x,h.z), a=9.81*(s-AVALF.friction*c); h.v=Math.max(0,Math.min(AVALF.maxV,h.v+a*dt-h.v*h.v*0.0006*dt));
    h.vx+=(dx*h.v-h.vx)*Math.min(1,dt*2); h.vz+=(dz*h.v-h.vz)*Math.min(1,dt*2); h.x+=h.vx*dt; h.z+=h.vz*dt; h.y=H(h.x,h.z);
    if(Math.hypot(h.x-S.pos.x,h.z-S.pos.z)<120)h.v*=Math.max(0,1-dt*3); /* never reaches you */
    if(h.v<0.6&&A.t>h.delay+3){h.dead=true; continue;} live++; sp=Math.max(sp,h.v);
    h.acc+=dt*(5+h.v*1.0)*AVALF.cloud; const R=AVAL.R;
    while(h.acc>=1){h.acc-=1; const big=0.6+h.v/AVALF.maxV, up=2+R()*5*big;
      avalEmit(h.x+(R()-0.5)*8,h.y+2+R()*3,h.z+(R()-0.5)*8,h.vx*(0.55+R()*0.3)+(R()-0.5)*3,up,h.vz*(0.55+R()*0.3)+(R()-0.5)*3,8+R()*8*big,(10+R()*9)*big,(40+R()*50)*big);}}
  if(!A.rumble&&sp>8){A.rumble=true; avalRumble(Math.hypot(A.x-camera.position.x,A.z-camera.position.z));}
  if(!live)AVAL.on=null;}
function avalParticles(dt){ const N=AVAL.N, P=AVAL.pos, V=AVAL.vel; let any=false; const fr=(AVAL.fr=(AVAL.fr+1)%8); const wx=(typeof SPR!=='undefined'?SPR.wind.x:0), wz=(typeof SPR!=='undefined'?SPR.wind.y:0);
  for(let i=0;i<N;i++){ if(AVAL.age[i]>=1){AVAL.a[i*2]=1; continue;} any=true; const L=AVAL.life[i]; AVAL.age[i]=Math.min(1,AVAL.age[i]+dt/L); const t=AVAL.age[i];
    const dr=Math.exp(-dt*0.55); V[i*3]=V[i*3]*dr+wx*dt*0.3; V[i*3+2]=V[i*3+2]*dr+wz*dt*0.3; V[i*3+1]=V[i*3+1]*dr+dt*0.6; /* the cloud is lighter than air at first: it billows up */
    P[i*3]+=V[i*3]*dt; P[i*3+1]+=V[i*3+1]*dt; P[i*3+2]+=V[i*3+2]*dt;
    const sz=AVAL.s0[i]+(AVAL.s1[i]-AVAL.s0[i])*Math.sqrt(t), gy=((i&7)===fr?(AVAL.fl[i]=H(P[i*3],P[i*3+2])):AVAL.fl[i])+sz*0.25; /* the ground under each puff, refreshed every 8th frame (H is not cheap) */ if(P[i*3+1]<gy){P[i*3+1]=gy; V[i*3+1]=Math.max(0,V[i*3+1]);}
    AVAL.a[i*2]=t>=1?1:t; AVAL.a[i*2+1]=sz;}
  AVAL.geo.attributes.position.needsUpdate=true; AVAL.geo.attributes.a.needsUpdate=true; return any;}
function avalUpdate(dt,playing){ if(TESTMAP)return; const h=playing||!running?Math.min(dt,1/20):0;
  if(h>0&&AVALF.every>0&&!AVAL.on){ if(!AVAL.next)AVAL.next=AVALF.every*(0.5+AVAL.R()); AVAL.next-=h; if(AVAL.next<=0){AVAL.next=AVALF.every*(0.4+1.2*AVAL.R()); avalStart();}}
  if(h>0)avalStep(h);
  if(!AVAL.busy)return; const M=AVAL.mat.uniforms; if(typeof sprayMat!=='undefined'){const U=sprayMat.uniforms; M.proj.value=U.proj.value; M.sunC.value.copy(U.sunC.value); M.ambC.value.copy(U.ambC.value); M.sunD.value.copy(U.sunD.value); M.sunV.value.copy(U.sunD.value).transformDirection(camera.matrixWorldInverse); M.fogC.value.copy(U.fogC.value); M.fogN.value=Math.max(U.fogN.value,300); M.fogF.value=Math.max(U.fogF.value,M.fogN.value+2000);}
  if(!avalParticles(h)&&!AVAL.on)AVAL.busy=false;}
system('avalanche',{step:11,name:'Avalanches (backcountry, visual only)',status:'live: rare slides on steep open slopes you can see; never near you',live:true,update:(dt,playing)=>avalUpdate(dt,playing),
  settings:[['every','Average seconds between slides (0 off)',0,1800,10],['minD','Nearest a slide starts (m)',250,1200,10],['maxD','Farthest a slide starts (m)',600,3000,50],['size','Slide width',0.3,2.5,0.05],
    ['cloud','Powder cloud amount',0,3,0.05],['sound','Rumble (0 off)',0,2,0.05],['friction','Bed friction (higher stops sooner)',0.2,0.6,0.01],['maxV','Top speed (m/s)',15,70,1]]
    .map(([k,lab,mn,mx,st])=>({g:'Avalanches',lab,mn,mx,st,get:()=>AVALF[k],set:v=>{AVALF[k]=v; AVALF.save(); if(k==='every')AVAL.next=0;},def:AVAL_DEF[k]}))});
window.__aval={A:AVAL,F:AVALF,start:avalStart,pick:avalPick};
