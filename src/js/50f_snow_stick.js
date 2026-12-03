// ---------- snow sticking on the rider: powder, crashes and snowfall leave snow on the outfit, riding shakes it off ----------
// Eight patches on the body (shins, thighs front, seat + back of thighs, chest, back, arms + gloves, shoulders, head + helmet) each
// hold 0-1 of snow. Deep powder cakes the shins, then the thighs, then (face shots) the chest and helmet; every part of the body
// that slides along the snow in a crash picks it up on the side that touched; falling snow settles on whatever faces up.
// It falls off slowly standing, faster at speed and in the wind, and in clumps on hard landings. The look is a shader on the
// player's own outfit materials: snow grows in clumps (noise in the garment's own space, so it rides with the fabric), whiter
// and rougher than the cloth, on the side it was picked up on.
const SNST_DEF={amount:1,powder:1,crash:1,fall:1,shed:1,clump:1};
const SNST=Object.assign(sysStore('baldy.snowstick',SNST_DEF),{A:new Float32Array(8),fall:0,u:null,mats:[],own:null});
// contact points of the crash body (61_crash_ragdoll CB_PTS order) -> patch; f = 1 if the patch has a front/back pair [front,back]
const SNST_PT=[[7],[3,4],[6],[6],[5],[5],[1,2],[1,2],[2],[1,2],[1,2],[0],[0]];
window.__snst=SNST; /* test hook (tools/mac-test/snow_look.mjs) */
function snowStickClear(){SNST.A.fill(0); SNST.fall=0; snowStickPush();}
function snowStickPush(){const u=SNST.u; if(!u)return; const a=SNST.A, k=Math.max(0,SNST.amount);
  u.uSnA.value.set(a[0]*k,a[1]*k,a[2]*k,a[3]*k); u.uSnB.value.set(a[4]*k,a[5]*k,a[6]*k,a[7]*k); u.uSnF.value=Math.min(1,SNST.fall*k); u.uSnC.value=SNST.clump;}
function snowStickShader(mat,boot){if(mat.userData.snst)return; mat.userData.snst=true; const f0=mat.onBeforeCompile, k0=mat.customProgramCacheKey;
  mat.onBeforeCompile=(sh,r)=>{if(f0)f0.call(mat,sh,r); Object.assign(sh.uniforms,SNST.u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec4 uSnA,uSnB; varying vec3 vSnP; varying float vSnK;')
     .replace('#include <begin_vertex>',`#include <begin_vertex>
      { vec3 p=position, n=normalize(normal); vSnP=p; float ax=abs(p.x);
        float arm=smoothstep(0.2,0.3,ax)*step(1.2,p.y)+smoothstep(0.28,0.34,ax)*step(1.0,p.y)*(1.0-step(1.2,p.y)), body=1.0-arm; /* v70 A-pose bind: forearms and gloves reach below 1.2 m */
        float head=smoothstep(1.54,1.62,p.y)*body, legs=(1.0-smoothstep(0.95,1.05,p.y))*body, shin=legs*(1.0-smoothstep(0.45,0.6,p.y)), thigh=legs-shin;
        float torso=max(0.0,body-head-legs), fr=smoothstep(-0.25,0.3,n.z), top=torso*smoothstep(1.38,1.5,p.y)*smoothstep(0.2,0.7,n.y);
        ${boot?'vSnK=uSnA.x*0.85; vSnP=p*1.6+vec3(3.1,0.0,1.7);':'vSnK=shin*uSnA.x*(0.5+0.5*fr)+thigh*(fr*uSnA.y+(1.0-fr)*uSnA.z)+torso*(fr*uSnA.w+(1.0-fr)*uSnB.x)+arm*uSnB.y+top*uSnB.z+head*uSnB.w; '} }`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform float uSnF,uSnC; varying vec3 vSnP; varying float vSnK;
      float snH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float snN(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(snH(i),snH(i+vec3(1,0,0)),f.x),mix(snH(i+vec3(0,1,0)),snH(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(snH(i+vec3(0,0,1)),snH(i+vec3(1,0,1)),f.x),mix(snH(i+vec3(0,1,1)),snH(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float snMask=0.0, snHt=0.0;`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      { vec3 up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float upF=max(0.0,dot(normal,up));
        float cov=clamp(vSnK,0.0,1.0)+uSnF*smoothstep(0.35,0.85,upF);
        if(cov>0.002){ vec3 q=vSnP*uSnC; float big=snN(q*20.0), mid=snN(q*55.0+7.3), fine=snN(q*170.0+3.1);
          float fld=(0.55*big+0.3*mid+0.15*fine)*0.8+0.2*upF; /* clumps with crumbs round their edges; more holds on what faces up */
          float th=1.0-cov*1.08; snMask=smoothstep(th,th+0.05,fld); snHt=snMask*(0.55+0.3*mid+0.15*fine);
          /* the clumps stand off the fabric: their height tilts the normal (screen-space bump, like three's bump map) */
          vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection;
          vec3 grd=sign(det)*(dFdx(snHt)*r1+dFdy(snHt)*r2)*0.9; normal=normalize(abs(det)*normal-grd); } }`)
     .replace('#include <lights_physical_fragment>',`if(snMask>0.0){ vec3 sc=mix(vec3(0.70,0.76,0.88),vec3(0.90,0.92,0.97),smoothstep(0.1,0.7,snHt)); /* thin edges show bluish, thick clumps bright */
        diffuseColor.rgb=mix(diffuseColor.rgb,sc,snMask); roughnessFactor=mix(roughnessFactor,0.78,snMask); metalnessFactor=mix(metalnessFactor,0.0,snMask); }
      #include <lights_physical_fragment>`);};
  mat.customProgramCacheKey=()=>(k0?k0.call(mat):'')+'+snst'+(boot?'b':''); mat.needsUpdate=true; SNST.mats.push(mat);}
function snowStickInstall(){const M=rider&&rider.mix; if(!M||M.snst)return; M.snst=true;
  SNST.u=SNST.u||{uSnA:{value:new THREE.Vector4()},uSnB:{value:new THREE.Vector4()},uSnF:{value:0},uSnC:{value:1}};
  for(const k of ['jacket','jacketD','puff','pants','gloves','glovesD','mask'])if(M.mat[k])snowStickShader(M.mat[k]);
  // the helmet material is shared with the other riders: the player's gets its own copy (its colour follows the shared one each frame)
  const h=M.drape&&M.drape.BFHelmet; SNST.own=[]; if(h&&h.material){const m=h.material.clone(); SNST.own.push({src:h.material,m}); h.material=m; snowStickShader(m);}
  // boots (built-in parts, not skinned: their snow is one patch, the shins' amount)
  const bm=MAT.boot.clone(); SNST.own.push({src:MAT.boot,m:bm}); snowStickShader(bm,true); rider.root.traverse(o=>{if(o.isMesh&&o.material===MAT.boot)o.material=bm;});
  snowStickPush();}
const _snR=new THREE.Vector3(), _snN=new THREE.Vector3(), _snF=new THREE.Vector3();
function snowStickStep(dt){const A=SNST.A; dt=Math.min(dt,0.1);
  const add=(i,v)=>{A[i]=Math.min(1,A[i]+v);};
  const sp=S.vel.length(), crash=typeof CB!=='undefined'&&CB.on;
  if(crash){ // every body point lying on or sliding through the snow picks it up, on the side that touched
    const C=CB, n=normalAt(C.p.x,C.p.z,_snN), fwd=_snF.set(0,0,1).applyQuaternion(C.q), face=-n.dot(fwd), fr=Math.min(1,Math.max(0,0.5+face)); // 1 = face down
    const pw=Math.min(1,Math.max(0,POW(C.p.x,C.p.z))), slide=C.v.length(), r0=dt*(0.35+0.06*Math.min(20,slide))*(1+2*pw)*SNST.crash;
    for(let i=0;i<SNST_PT.length;i++){const P=CB_PTS[i]; _snR.set(P[0],P[1]+(CB_FOLD[i]?(CB_FOLD[i]-P[1])*(C.fold||0):0),P[2]).applyQuaternion(C.q).add(C.p);
      const w=Math.min(1,(H(_snR.x,_snR.z)-_snR.y+0.13+0.25*pw)/0.06); if(w<=0)continue; const z=SNST_PT[i], r=r0*w; /* the points sit inside the body: the outfit surface is ~10 cm further out */
      if(z.length===2){add(z[0],r*fr); add(z[1],r*(1-fr));} else add(z[0],r*(i>=2&&i<=5?0.55:1)); /* hands and shoulders touch in nearly every crash: they take less each */
      if(i===2||i===3){add(fr>0.5?3:4,r*0.4);} if(i===0)add(6,r*0.3); if(i===8)add(4,r*0.4);}}
  else if(S.ground&&!S.rail){const pd=Math.max(0,S.powder||0), sk=Math.max(0,S.sink||0); if(pd>0.08){const v=Math.min(1,sp/14), k=dt*SNST.powder;
      add(0,k*(0.15+0.4*pd)*(0.3+v)); // boots and shins: right away in any deep snow
      if(pd>0.2)add(1,k*(pd-0.2)*0.6*v*(0.5+2*sk));
      const turn=Math.min(1,Math.abs(S.yawRate||0)/1.2); // face shots: deep and fast, more in a hard turn (the spray comes up over you)
      if(pd>0.33&&sp>7){const fs=k*(pd-0.33)*(sp-7)*0.03*(0.4+1.6*turn); add(3,fs); add(7,fs*0.8); add(5,fs*0.6);}}}
  // falling snow settles on what faces up (helmet, shoulders, the tops of the arms); riding fast blows it off as it lands
  const sn=(typeof SKYS!=='undefined'&&SKYS.cur?SKYS.cur.snow||0:0)*(typeof WX!=='undefined'?WX.snow:0);
  SNST.fall=Math.min(1,SNST.fall+dt*0.006*sn*Math.max(0,1-sp/10));
  // shedding: a slow fall-off standing still, faster at speed (the wind) and when your arms and legs work; the patches that move most shed most
  const sh=SNST.shed*dt*(0.002+0.0004*Math.min(30,sp)+0.000012*sp*sp);
  const mv=[1.3,1.1,0.8,0.9,0.7,1.5,1.2,0.8]; if(!crash)for(let i=0;i<8;i++)if(A[i]>0)A[i]=Math.max(0,A[i]-sh*mv[i]*(0.4+A[i]));
  SNST.fall=Math.max(0,SNST.fall-(crash?0:sh*0.6));
  if(SNST.own)for(const o of SNST.own)o.m.color.copy(o.src.color);
  snowStickPush();}
system('snowstick',{step:9,name:'Snow sticking on the rider',status:'live',live:true,
  init(){BUS.on('drop',()=>{const T=rider&&rider.mix&&rider.mix.tail; if(T)T.init=false;}); /* a teleport or get-up starts the jacket tail from its drape (34_cloth) */
    BUS.on('land',d=>{const im=d&&d.impact||0; if(im<3)return; const k=Math.min(0.35,(im-3)*0.03)*SNST.shed; for(let i=0;i<8;i++)SNST.A[i]*=1-k*(i===0?0.5:1); SNST.fall*=1-k;});},
  update(dt,playing){if(!playing)return; snowStickInstall(); if(!SNST.u)return; snowStickStep(dt);},
  settings:[['amount','Snow sticking on the rider',0,2,0.05],['powder','Powder cakes the legs (and face shots)',0,3,0.05],['crash','Crashes pack snow on',0,3,0.05],['fall','Falling snow settles on you',0,3,0.05],['shed','How fast it falls off',0,4,0.05],['clump','Clump size (bigger = finer)',0.4,2.5,0.05]]
    .map(([k,lab,mn,mx,st])=>({g:'Rider · snow on the outfit',lab,mn,mx,st,get:()=>SNST[k],set:v=>{SNST[k]=v;SNST.save();snowStickPush();},def:SNST_DEF[k]}))});
