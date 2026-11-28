// ---------- three setup ----------
// quality tiers: Ultra is the default (heavy on purpose; lower tiers for weaker machines)
const QUALITY={
  low:   {name:'Low',   pr:1,    shadow:1024,shadowR:35, treeHi:0,  treeMid:500, treeFar:900, post:false,ao:false,fog:5000, patch:1},
  medium:{name:'Medium',pr:1.25, shadow:2048,shadowR:50, treeHi:160,treeMid:700, treeFar:1500,post:true, ao:false,fog:7000, patch:1},
  high:  {name:'High',  pr:1.5,  shadow:4096,shadowR:70, treeHi:320,treeMid:800, treeFar:2500,post:true, ao:true, fog:9000, patch:1},
  ultra: {name:'Ultra', pr:2.5,  shadow:4096,shadowR:90, treeHi:280,treeMid:900, treeFar:3800,post:true, ao:true, fog:11000,patch:1}};
let QK='ultra'; try{const q=localStorage.getItem('baldy.q');if(QUALITY[q])QK=q;}catch(e){}
let Q=QUALITY[QK];
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,Q.pr));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=0.62;
const scene=new THREE.Scene();
const SKY=new THREE.Color(0x9ec9ef);
scene.background=SKY; scene.fog=new THREE.Fog(0xc9daec,600*TER.view,Q.fog*TER.view);
// physically based sky (three.js Sky shader) and image-based light from a CC0 Poly Haven sky HDRI
const sky=new Sky(); sky.scale.setScalar(20000); scene.add(sky);
{const u=sky.material.uniforms; u.turbidity.value=3.2; u.rayleigh.value=1.1; u.mieCoefficient.value=0.004; u.mieDirectionalG.value=0.82;}
function loadEnv(){try{const pm=new THREE.PMREMGenerator(renderer);
  // CC0 Poly Haven sky, stored as RGBE in a PNG (top half: colour mantissa, bottom half: shared exponent)
  fetch('tex/sky_rgbe.png').then(r=>r.blob()).then(b=>createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'})).then(bmp=>{
    const w=bmp.width,h=bmp.height/2,cv=document.createElement('canvas');cv.width=w;cv.height=h*2;const cx=cv.getContext('2d');cx.drawImage(bmp,0,0);
    const d=cx.getImageData(0,0,w,h*2).data,f=new Float32Array(w*h*4);
    for(let i=0;i<w*h;i++){const e=Math.pow(2,d[(i+w*h)*4]-128)/255;f[i*4]=d[i*4]*e;f[i*4+1]=d[i*4+1]*e;f[i*4+2]=d[i*4+2]*e;f[i*4+3]=1;}
    const t=new THREE.DataTexture(f,w,h,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.flipY=false;t.needsUpdate=true;
    scene.environment=pm.fromEquirectangular(t).texture;t.dispose();}).catch(()=>{});}catch(e){}}
loadEnv();
const camera=new THREE.PerspectiveCamera(TER.fov,1,0.1,12000);
const hemi=new THREE.HemisphereLight(0xcfe4ff,0x8394ad,0.55); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1dc,1.9);
sun.castShadow=true; sun.shadow.mapSize.set(Q.shadow,Q.shadow); sun.shadow.radius=3; sun.shadow.normalBias=0.04;
const sc=sun.shadow.camera; sc.left=-Q.shadowR;sc.right=Q.shadowR;sc.top=Q.shadowR;sc.bottom=-Q.shadowR;sc.near=1;sc.far=400; sun.shadow.bias=-0.0008;
scene.add(sun); scene.add(sun.target);
const SUNDIR=new THREE.Vector3(-0.29,0.545,0.79).normalize(); // Sun Valley, 43.7°N, mid-February ~1 pm: 33° high, SSW
sky.material.uniforms.sunPosition.value.copy(SUNDIR); sun.color.set(0xfff0dc); sun.intensity=2.6;

// post: ambient occlusion (GTAO), a soft bloom on bright snow glare, then tone mapping in the output pass
let composer=null, gtao=null, bloom=null, dofPass=null; // v30 anti-aliasing: the composer's render targets have no MSAA, so with post effects on (Medium+) the scene had none (antialias:true only covers the default framebuffer); SMAA runs last, on the tone-mapped image
let smaa=null, AAQ=1; try{const a=localStorage.getItem('baldy.aa'); if(a!==null&&a!=='')AAQ=+a;}catch(e){}
function setAA(v){AAQ=v; try{localStorage.setItem('baldy.aa',String(v));}catch(e){} setupPost(); resize();}
// action-cam lens: rectilinear render -> equidistant fisheye, corners kept, centre magnified
let fishPass=null;
const FISH={uniforms:{tDiffuse:{value:null},k:{value:0.85},aspect:{value:1},tanV:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float k,aspect,tanV;varying vec2 vUv;
    void main(){vec2 sc=vec2(aspect,1.0)/sqrt(1.0+aspect*aspect); vec2 p=(vUv-0.5)*2.0*sc; float rho=length(p);
      float tm=atan(tanV*sqrt(1.0+aspect*aspect)); float rin=mix(rho,tan(rho*tm)/tan(tm),k);
      vec2 q=rho>1e-5?p*(rin/rho):p; vec2 uv=q/sc*0.5+0.5; vec3 c=texture2D(tDiffuse,uv).rgb;
      c*=1.0-0.28*k*smoothstep(0.55,1.05,rho); gl_FragColor=vec4(c,1.0);}`};
// GTAO builds its normals from the depth buffer (no second scene render). three's version differences depth 1 texel apart,
// and at 50-150 m the 24-bit depth only moves every few mm, so smooth groomers got screen-aligned stripes and grey blocks.
// Root fix: difference over a baseline that grows with distance (1 texel close up, up to 8 far away), so the depth
// step is always small next to the real slope; still picks the side without an edge, like the original.
function fixDepthNormals(mat){
  const a=mat.fragmentShader.indexOf('vec3 computeNormalFromDepth('); if(a<0)return;
  const b=mat.fragmentShader.indexOf('return normalize(cross(dpdx, dpdy));',a); if(b<0)return;
  const e=mat.fragmentShader.indexOf('}',b)+1;
  mat.fragmentShader=mat.fragmentShader.slice(0,a)+`vec3 computeNormalFromDepth(const vec2 uv) {
      vec2 size = vec2(textureSize(tDepth, 0));
      ivec2 p = ivec2(uv * size);
      float c0 = fetchDepth(p);
      vec3 ce = getViewPosition(uv, c0).xyz;
      int k = int(clamp(-ce.z / 18.0, 1.0, 8.0));
      ivec2 dx = ivec2(k, 0), dy = ivec2(0, k);
      float l1 = fetchDepth(p - dx), l2 = fetchDepth(p - 2 * dx), r1 = fetchDepth(p + dx), r2 = fetchDepth(p + 2 * dx);
      float b1 = fetchDepth(p - dy), b2 = fetchDepth(p - 2 * dy), t1 = fetchDepth(p + dy), t2 = fetchDepth(p + 2 * dy);
      float dl = abs((2.0 * l1 - l2) - c0), dr = abs((2.0 * r1 - r2) - c0), db = abs((2.0 * b1 - b2) - c0), dt = abs((2.0 * t1 - t2) - c0);
      vec2 ox = vec2(float(k) / size.x, 0.0), oy = vec2(0.0, float(k) / size.y);
      vec3 dpdx = (dl < dr) ? ce - getViewPosition(uv - ox, l1).xyz : getViewPosition(uv + ox, r1).xyz - ce;
      vec3 dpdy = (db < dt) ? ce - getViewPosition(uv - oy, b1).xyz : getViewPosition(uv + oy, t1).xyz - ce;
      return normalize(cross(dpdx, dpdy));
    }`+mat.fragmentShader.slice(e);
  // AO renders at half resolution: each half-res pixel centre falls exactly between two full-res depth texels, so the
  // nearest fetch flips left/right from column to column while the position is rebuilt at the in-between uv. On a grazing
  // groomer that 1-texel mismatch is a big depth error, which made the screen-aligned stripes and grey blocks.
  // Snap every depth lookup's uv to the centre of the texel it actually reads.
  const SN='(floor(UV * vec2(textureSize(tDepth, 0))) + 0.5) / vec2(textureSize(tDepth, 0))';
  let f=mat.fragmentShader;
  f=f.replace('float depth = getDepth(vUv.xy);','vec2 sUv = '+SN.replaceAll('UV','vUv')+';\n      float depth = getDepth(sUv);');
  f=f.replaceAll('getViewPosition(vUv, depth)','getViewPosition(sUv, depth)').replaceAll('getViewNormal(vUv)','getViewNormal(sUv)');
  f=f.replace('float sampleSceneDepth = getDepth(sampleUv);','sampleUv = '+SN.replaceAll('UV','sampleUv')+';\n      float sampleSceneDepth = getDepth(sampleUv);');
  // past ~30 m the 24-bit depth steps are as big as the AO radius and only add grain: fade AO out by 70 m
  f=f.replace('ao = pow(ao, scale);','ao = mix(ao, 1., smoothstep(30., 70., -viewPos.z));\n      ao = pow(ao, scale);');
  mat.fragmentShader=f; mat.needsUpdate=true;}
// AO and its denoise run at half resolution but read the full-resolution depth buffer ~30 times per pixel; on the Mac
// that alone was ~9 ms a frame at Ultra (measured with GPU timers). One cheap pass copies the exact depth texel each
// half-res pixel uses into a small float texture, and both AO passes read that instead. Same depth values, same look.
let aoDepthRT=null;
function halfDepthAO(a,depthTex){
  if(aoDepthRT)aoDepthRT.dispose();
  aoDepthRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.FloatType,format:THREE.RedFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
  const ds=new THREE.ShaderMaterial({uniforms:{tDepth:{value:depthTex}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader:'uniform highp sampler2D tDepth; void main(){ ivec2 s=textureSize(tDepth,0); ivec2 p=min(ivec2(gl_FragCoord.xy)*2,s-1); gl_FragColor=vec4(texelFetch(tDepth,p,0).r,0.0,0.0,1.0);}'});
  const rp=a.renderPass.bind(a), r0=a.render.bind(a), ss=a.setSize.bind(a); a.__r0=r0;
  a.setSize=(w,h)=>{ss(w,h); aoDepthRT.setSize(a.gtaoRenderTarget.width,a.gtaoRenderTarget.height);};
  aoDepthRT.setSize(a.gtaoRenderTarget.width,a.gtaoRenderTarget.height);
  // normals: the denoise rebuilt a normal from 9 depth taps for each of its 16 samples (144 taps a pixel). Build each
  // pixel's normal once (same code as before) into a small float texture; AO and denoise read it.
  aoNormRT=aoNormRT||new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
  aoNormRT.setSize(a.gtaoRenderTarget.width,a.gtaoRenderTarget.height);
  const gf=a.gtaoMaterial.fragmentShader, nm=new THREE.ShaderMaterial({uniforms:a.gtaoMaterial.uniforms,defines:{...a.gtaoMaterial.defines},vertexShader:a.gtaoMaterial.vertexShader,depthTest:false,depthWrite:false,
    fragmentShader:gf.slice(0,gf.indexOf('void main()'))+'void main(){ vec2 sz=vec2(textureSize(tDepth,0)); vec2 sUv=(floor(vUv*sz)+0.5)/sz; float d=getDepth(sUv); gl_FragColor=d>=1.0?vec4(0.0,0.0,1.0,1.0):vec4(computeNormalFromDepth(sUv),1.0);}'});
  for(const m of [a.gtaoMaterial,a.pdMaterial]){m.defines.NORMAL_VECTOR_TYPE=2; m.uniforms.tNormal.value=aoNormRT.texture; m.needsUpdate=true;}
  a.setSize=(w,h)=>{ss(w,h); aoDepthRT.setSize(a.gtaoRenderTarget.width,a.gtaoRenderTarget.height); aoNormRT.setSize(a.gtaoRenderTarget.width,a.gtaoRenderTarget.height);};
  a.render=(renderer,...rest)=>{ rp(renderer,ds,aoDepthRT);
    a.gtaoMaterial.uniforms.tDepth.value=aoDepthRT.texture; a.pdMaterial.uniforms.tDepth.value=aoDepthRT.texture;
    a.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(a.camera.projectionMatrixInverse);
    rp(renderer,nm,aoNormRT); return aoOut(a,renderer,...rest);};
  // v61 forest fps: cap how far the AO taps reach on screen (a trunk a metre away spread the 1.2 m radius over hundreds of pixels,
  // so dense forest thrashed the texture cache: 46 -> 50 fps there), and blend AO into the image in one full-res pass instead of copy + blend
  const g=a.gtaoMaterial; g.uniforms.aoMaxPx={value:AOQ.maxPx};
  g.fragmentShader=g.fragmentShader.replace('uniform float radius;','uniform float radius; uniform float aoMaxPx;').replace('float distanceFalloffToUse = thickness;','float distanceFalloffToUse = thickness; radiusToUse=min(radiusToUse, aoMaxPx*(-viewPos.z)*2.0/(cameraProjectionMatrix[1][1]*resolution.y));'); g.needsUpdate=true;
}
let aoNormRT=null;
const AOQ={maxPx:48,fuse:1}; window.__aoq=AOQ; let aoFuse=null;
function aoOut(a,renderer,writeBuffer,readBuffer){ const u=a.gtaoMaterial.uniforms, c=a.camera; if(!AOQ.fuse){u.aoMaxPx.value=AOQ.maxPx; return a.__r0(renderer,writeBuffer,readBuffer);}
  u.cameraNear.value=c.near; u.cameraFar.value=c.far; u.cameraProjectionMatrix.value.copy(c.projectionMatrix); u.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse); u.cameraWorldMatrix.value.copy(c.matrixWorld); u.aoMaxPx.value=AOQ.maxPx; if(u.sceneBoxMin){const p=c.position,R=80; u.sceneBoxMin.value.set(p.x-R,p.y-R,p.z-R); u.sceneBoxMax.value.set(p.x+R,p.y+R,p.z+R);} /* same 80 m box as the render wrapper in setupPost */
  a.renderPass(renderer,a.gtaoMaterial,a.gtaoRenderTarget,0xffffff,1.0);
  a.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse); a.renderPass(renderer,a.pdMaterial,a.pdRenderTarget,0xffffff,1.0);
  if(a.output!==0)return a.__r0(renderer,writeBuffer,readBuffer); /* debug outputs keep three's path */
  aoFuse=aoFuse||new THREE.ShaderMaterial({uniforms:{tBeauty:{value:null},tAO:{value:null},intensity:{value:1}},depthTest:false,depthWrite:false,blending:THREE.NoBlending,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader:'uniform sampler2D tBeauty, tAO; uniform float intensity; varying vec2 vUv; void main(){ vec4 b=texture2D(tBeauty,vUv); vec3 ao=texture2D(tAO,vUv).rgb; gl_FragColor=vec4(b.rgb*mix(vec3(1.0),ao,intensity),b.a);}'});
  aoFuse.uniforms.tBeauty.value=readBuffer.texture; aoFuse.uniforms.tAO.value=a.pdRenderTarget.texture; aoFuse.uniforms.intensity.value=a.blendIntensity;
  a.renderPass(renderer,aoFuse,a.renderToScreen?null:writeBuffer);}
function setupPost(){
  if(composer){composer.dispose();composer=null;}
  if(!Q.post)return;
  composer=new EffectComposer(renderer); composer.addPass(new RenderPass(scene,camera));
  if(Q.ao){const sceneDepth=new THREE.DepthTexture(innerWidth,innerHeight); composer.renderTarget1.depthTexture=sceneDepth; composer.renderTarget2.depthTexture=sceneDepth;
    gtao=new GTAOPass(scene,camera,innerWidth,innerHeight); gtao.setGBuffer(sceneDepth); gtao.setSceneClipBox(new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1))); {const r0=gtao.render.bind(gtao),R=80; gtao.render=(...a)=>{const p=camera.position,u=gtao.gtaoMaterial.uniforms; u.sceneBoxMin.value.set(p.x-R,p.y-R,p.z-R); u.sceneBoxMax.value.set(p.x+R,p.y+R,p.z+R); return r0(...a);};} gtao.updateGtaoMaterial({radius:1.2,distanceExponent:1.5,thickness:1.5,scale:1.0,samples:16,distanceFallOff:0.6}); gtao.blendIntensity=0.85; {const ss=gtao.setSize.bind(gtao); gtao.setSize=(w,h)=>ss(Math.ceil(w/2),Math.ceil(h/2));} fixDepthNormals(gtao.gtaoMaterial); fixDepthNormals(gtao.pdMaterial); halfDepthAO(gtao,sceneDepth); composer.addPass(gtao);} else gtao=null;
  bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),0.12,0.35,2.6); composer.addPass(bloom);
  fishPass=new ShaderPass(FISH); fishPass.enabled=camMode===1; composer.addPass(fishPass);
  dofPass=new BokehPass(scene,camera,{focus:10,aperture:0.0001,maxblur:0.012}); dofPass.enabled=false; composer.addPass(dofPass); // v78 photo-mode depth of field (84 phFrame turns it on; it renders the scene depth again, so only there)
  composer.addPass(new OutputPass());
  smaa=null; if(AAQ){const pr=renderer.getPixelRatio(); smaa=new SMAAPass(innerWidth*pr,innerHeight*pr); composer.addPass(smaa);}
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth,innerHeight);
}
function setQuality(k){QK=k;Q=QUALITY[k];if(typeof DR!=='undefined')DR.pr=0;try{localStorage.setItem('baldy.q',k);}catch(e){}
  renderer.setPixelRatio(Math.min(devicePixelRatio,Q.pr));
  sun.shadow.mapSize.set(Q.shadow,Q.shadow); if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  sc.left=-Q.shadowR;sc.right=Q.shadowR;sc.top=Q.shadowR;sc.bottom=-Q.shadowR;sc.updateProjectionMatrix();
  scene.fog.far=Q.fog*TER.view; resize(); setupPost(); if(typeof updateChunks==='function')updateChunks(1,camera.position.x,camera.position.z,true); try{farShadowSetup();}catch(e){}}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(composer){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);}}
addEventListener('resize',resize); resize(); setupPost();

