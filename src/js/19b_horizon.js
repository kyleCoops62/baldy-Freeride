// 19b_horizon: the ranges beyond the world box (v55, from Kyle's reference kit: from Baldy you see the Boulders, Pioneers and Smokies far past
// our terrain; the game showed empty haze there). world/horizon.png + .json (tools/world/make_horizon.mjs: 3DEP via AWS terrarium, 300 m grid,
// ~100 x 106 km round Baldy) becomes one mesh whose vertices are pulled in along the view
// ray to HORIZ.r so the camera's far plane never clips them (same direction, same size on screen). Inside the world box it sinks out of sight.
// Coloured by height, slope and facing (snow, rock bands, dark timber on shaded slopes, sage flats), hazed with distance toward the fog colour.
const HORIZ_DEF={on:1,haze:90000,hazeMax:0.6,snowLine:2150,timber:0.45}; const HORIZ=Object.assign({},HORIZ_DEF); try{Object.assign(HORIZ,JSON.parse(localStorage.getItem('baldy.horizon')||'{}'));}catch(e){}
const HZ={mesh:null,u:null};
async function horizonBuild(){ if(HZ.mesh||!HORIZ.on||!WLD.on)return; try{
  const J=await (await fetch('world/horizon.json')).json(), P=await loadPx('world/horizon.png'); if(P.w!==J.nx||P.h!==J.nz)throw new Error('horizon size');
  const nx=J.nx, nz=J.nz, st=J.step, n=nx*nz, pos=new Float32Array(n*3), col=new Float32Array(n*3), e=new Float32Array(n);
  for(let k=0;k<n;k++)e[k]=(P.d[k*4]*256+P.d[k*4+1])/10;
  const m=150, inBox=(x,z)=>x>WLD.x0+m&&x<WLD.x1-m&&z>WLD.z0+m&&z<WLD.z1-m;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i, x=J.x0+i*st, z=J.z0+j*st; let y=e[k]-BASE; if(inBox(x,z))y-=400; /* under the real terrain */
    pos[k*3]=x; pos[k*3+1]=y; pos[k*3+2]=z;
    const ex=e[j*nx+Math.min(nx-1,i+1)]-e[j*nx+Math.max(0,i-1)], ez=e[Math.min(nz-1,j+1)*nx+i]-e[Math.max(0,j-1)*nx+i], sl=Math.hypot(ex,ez)/(2*st), north=-ez/(Math.hypot(ex,ez)+1e-3); // z south: a slope facing north rises toward -z
    const h=e[k], snow=THREE.MathUtils.smoothstep(h,HORIZ.snowLine-250,HORIZ.snowLine+250), rock=THREE.MathUtils.smoothstep(sl,0.65,1.05)*(0.6+0.4*snow), timber=(1-snow*0.85)*THREE.MathUtils.smoothstep(h,1900,2150)*(1-THREE.MathUtils.smoothstep(h,2700,2950))*THREE.MathUtils.smoothstep(north,-0.2,0.5)*HORIZ.timber;
    let r=1.0,g=1.0,b=1.04; r+=(0.17-r)*timber; g+=(0.2-g)*timber; b+=(0.2-b)*timber; r+=(0.42-r)*rock; g+=(0.42-g)*rock; b+=(0.44-b)*rock; col[k*3]=r; col[k*3+1]=g; col[k*3+2]=b;}
  const idx=new Uint32Array((nx-1)*(nz-1)*6); let q=0; for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i, b=a+1, c=a+nx, d=c+1; idx.set([a,c,b,b,c,d],q); q+=6;}
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3)); g.setIndex(new THREE.BufferAttribute(idx,1)); g.computeVertexNormals();
  const U=HZ.u={uHaze:{value:HORIZ.haze},uHazeMax:{value:HORIZ.hazeMax},uFogC:{value:scene.fog.color},uR:{value:camera.far*0.9},uSun:{value:SUNDIR}};
  // own light: far snowfields are bright, the shaded sides only a little darker (Lambert under a low sun turned whole ranges grey)
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,fog:false}); /* writes depth at its pulled-in distance, so the sky (drawn at the far plane) stays behind it */
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uR; varying float vHd; varying vec3 vHn;')
      .replace('#include <project_vertex>',`vec4 hw=modelMatrix*vec4(transformed,1.0); vec3 hv=hw.xyz-cameraPosition; vHd=length(hv); if(vHd>uR)hw.xyz=cameraPosition+hv*(uR/vHd); vHn=normalize(mat3(modelMatrix)*normal);
        vec4 mvPosition=viewMatrix*hw; gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHaze, uHazeMax; uniform vec3 uFogC, uSun; varying float vHd; varying vec3 vHn;')
      .replace('#include <fog_fragment>','{ float l=0.72+0.33*max(0.0,dot(normalize(vHn),normalize(uSun))); gl_FragColor.rgb*=l; gl_FragColor.rgb=mix(gl_FragColor.rgb,uFogC,min(uHazeMax,1.0-exp(-vHd/uHaze))); } /* sun + aerial haze */');};
  mat.customProgramCacheKey=()=>'horizon2';
  const M=new THREE.Mesh(g,mat); M.frustumCulled=false; M.renderOrder=1; M.matrixAutoUpdate=false; M.receiveShadow=false; M.castShadow=false; scene.add(M); HZ.mesh=M;
  }catch(e){console.warn('horizon not loaded',e);}}
// built once the world is in (WLD.on), a few seconds after load
(function hzWait(t){setTimeout(()=>{if(typeof WLD!=='undefined'&&WLD.on&&typeof scene!=='undefined')horizonBuild(); else if(t<60)hzWait(t+1);},2000);})(0);
