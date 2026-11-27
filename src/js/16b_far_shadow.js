// ---------- far shadows (v34, audit item 7) ----------
// The sun's own shadow map covers only the ground near you (Q.shadowR, 90 m on Ultra), so past that the mountain was lit flat: no ridge
// shadows across a valley at the end of the day, no trees standing out on the far slopes. A second, wide shadow map (FARSH, about ±1.1 km on
// Ultra) fills in everything past the near one: it is drawn from a small scene of its own (a coarse cast of the terrain plus one cheap cone
// per tree, sharing the forest's own tree positions), only when you have moved a good way, the sun has moved, or every few seconds, so on
// most frames it costs one extra shadow lookup on far pixels. The near shadow keeps all its detail; the two blend at the near map's edge.
// How: a second directional light (sunFar) with no light of its own casts the far map, and three's light loop is patched (below, before
// anything compiles) so the sun reads the near map up close and the far map further out. Only a scene with exactly two shadow-casting sun
// lights takes the far path, so every other scene (the heli map, the menu preview) is untouched.
const FARSH_DEF={on:1,dist:1,every:20,terrain:1,trees:1,move:0.2};
const FARSH=sysStore('baldy.farshadow',FARSH_DEF);
const FARQ={low:{map:0,R:0},medium:{map:2048,R:700},high:{map:4096,R:900},ultra:{map:4096,R:1100}};
{const L=THREE.ShaderChunk.lights_fragment_begin;
  const OLD="\t\tdirectionalLightShadow = directionalLightShadows[ i ];\n\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n";
  const NEW=`		#if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 1
		/* far sun (16b_far_shadow): no light of its own; its map is read in the sun's own pass */
		#elif NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 0
		directionalLightShadow = directionalLightShadows[ i ];
		if ( directLight.visible && receiveShadow ) {
			vec3 fsN = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
			float fsE = min( min( fsN.x, 1.0 - fsN.x ), min( fsN.y, 1.0 - fsN.y ) );
			float fsW = ( fsN.z > 1.0 || fsN.z < 0.0 ) ? 1.0 : 1.0 - smoothstep( 0.03, 0.14, fsE );
			float fsA = fsW < 1.0 ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
			float fsB = fsW > 0.0 ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
			directLight.color *= mix( fsA, fsB, fsW );
		}
		#else
${OLD}		#endif
`;
  FARSH.patched=L.includes(OLD); if(FARSH.patched)THREE.ShaderChunk.lights_fragment_begin=L.replace(OLD,NEW); else console.warn('far shadows: three light loop changed, far shadows off');}
const sunFar=new THREE.DirectionalLight(0xffffff,0); sunFar.name='sunFar';
const FS={scene:new THREE.Scene(),c:new THREE.Vector3(1e9,0,1e9),dir:new THREE.Vector3(),R:0,map:0,t:0,updates:0,job:null,terr:null,trees:new Map(),treeN:0,cones:0,ms:0,want:false,chunkN:-1};
FS.mat=new THREE.MeshBasicMaterial({color:0}); FS.mat.shadowSide=THREE.DoubleSide; /* the terrain cast is a single sheet seen from above */ FS.scene.matrixWorldAutoUpdate=true;
// the size and resolution follow the quality setting; low quality has none
function farShadowSetup(){const q=FARQ[QK]||FARQ.high, on=FARSH.on>0&&FARSH.patched&&q.map>0;
  if(!sunFar.parent){scene.add(sunFar); scene.add(sunFar.target);} sunFar.visible=on; sunFar.castShadow=on; if(!on){FS.R=0; return;}
  const R=Math.round(q.R*FARSH.dist), sh=sunFar.shadow; if(FS.map!==q.map){sh.mapSize.set(q.map,q.map); if(sh.map){sh.map.dispose(); sh.map=null;} FS.map=q.map;}
  sh.autoUpdate=false; sh.radius=2; sh.bias=-0.0001; sh.normalBias=0.6*R/1100*4096/q.map; const c=sh.camera; c.left=-R; c.right=R; c.top=R; c.bottom=-R; c.near=10; c.far=8000; c.updateProjectionMatrix();
  if(FS.R!==R){FS.R=R; FS.c.set(1e9,0,1e9);} FS.want=true;
  /* until the first real draw, give the shader an empty (all lit) far map rather than none */
  if(!sh.map){sunFar.updateMatrixWorld(); sunFar.target.updateMatrixWorld(); sh.needsUpdate=true; fsRender(); sh.needsUpdate=false;}}
// draw sunFar's map from FS.scene. three can only draw a shadow map inside renderer.render (shadowMap.render on its own reads the
// renderer's current render state, which is null between frames: v34-v45 the far map never drew on a real GPU, headless stubs hid it).
// So: sunFar visits FS.scene for one render into a 1x1 target, with an override material that writes nothing, then goes back.
function fsRender(){ if(!FS.rt){FS.rt=new THREE.WebGLRenderTarget(1,1); FS.noDraw=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});}
  const par=sunFar.parent, rt=renderer.getRenderTarget(), sm=renderer.shadowMap.needsUpdate, ar=renderer.info.autoReset, i=par?par.children.indexOf(sunFar):-1;
  FS.scene.overrideMaterial=FS.noDraw; FS.scene.add(sunFar); renderer.info.autoReset=false; renderer.shadowMap.needsUpdate=true;
  try{renderer.setRenderTarget(FS.rt); renderer.render(FS.scene,camera); return true;}
  catch(e){if(!FS.warned){console.warn('far shadow',e); FS.warned=1;} return false;}
  finally{renderer.setRenderTarget(rt); renderer.shadowMap.needsUpdate=sm; renderer.info.autoReset=ar; FS.scene.overrideMaterial=null;
    if(par){par.add(sunFar); if(i>=0){par.children.splice(par.children.indexOf(sunFar),1); par.children.splice(i,0,sunFar);}}}}
// the terrain's cast: a coarse height grid (built over a few frames so it never stutters), dropped 1 m so it never shades the snow it copies
const FS_N=160;
function fsTerrainStart(cx,cz){const R=FS.R, n=FS_N, P=new Float32Array((n+1)*(n+1)); FS.job={cx,cz,R,n,P,row:0};}
function fsTerrainStep(budget){const J=FS.job; if(!J)return true; const t0=performance.now(), n=J.n, st=2*J.R/n;
  /* a row that reaches ground still streaming in (a grid not loaded yet after a teleport makes H throw) waits for a later frame */
  try{while(J.row<=n&&performance.now()-t0<budget){const z=J.cz-J.R+J.row*st; for(let i=0;i<=n;i++){const x=J.cx-J.R+i*st, h=H(x,z); J.P[J.row*(n+1)+i]=Number.isFinite(h)?h-1:-1e4;} J.row++;}}catch(e){J.wait=1; return false;} J.wait=0;
  if(J.row<=n)return false;
  if(!FS.terr){const g=new THREE.PlaneGeometry(2,2,n,n); g.rotateX(-Math.PI/2); FS.terr=new THREE.Mesh(g,FS.mat); FS.terr.castShadow=true; FS.terr.frustumCulled=false; FS.scene.add(FS.terr);}
  const g=FS.terr.geometry, A=g.attributes.position; for(let k=0;k<A.count;k++){const i=k%(n+1), j=Math.floor(k/(n+1)); A.setXYZ(k,-J.R+i*st,J.P[j*(n+1)+i],-J.R+j*st);} A.needsUpdate=true;
  FS.terr.position.set(J.cx,0,J.cz); FS.terr.updateMatrixWorld(true); FS.jobC=[J.cx,J.cz]; FS.job=null; return true;}
// trees: one cheap cone per tree, using each forest chunk's own instance matrices (no copies), only the chunks inside the far map
function fsTrees(cx,cz){if(typeof chunks==='undefined')return; const R=FS.R+CH, seen=new Set(); let n=0;
  for(const c of chunks){const src=c.vlo||c.lo; for(const [m,key] of [[src,'m'],[c.cw,'cw']]){if(!m||!m.instanceMatrix)continue; const id=m.uuid; seen.add(id);
      let p=FS.trees.get(id); if(!p){p=new THREE.InstancedMesh(src?src.geometry:m.geometry,FS.mat,m.count); p.instanceMatrix=m.instanceMatrix; p.castShadow=true; p.frustumCulled=false; p.matrixAutoUpdate=false; FS.scene.add(p); FS.trees.set(id,p);}
      p.count=m.count; p.visible=FARSH.trees>0&&Math.abs(c.x-cx)<R&&Math.abs(c.z-cz)<R; if(p.visible)n+=p.count;}}
  for(const [id,p] of FS.trees)if(!seen.has(id)){FS.scene.remove(p); FS.trees.delete(id);} FS.cones=n;}
// draw the far map now, from its own scene, centred on (cx,cz)
const _fsV=new THREE.Vector3();
function fsDraw(cx,cz){const t0=performance.now(); const y=H(cx,cz); sunFar.target.position.set(cx,Number.isFinite(y)?y:0,cz); sunFar.position.copy(sunFar.target.position).addScaledVector(SUNDIR,4000);
  sunFar.updateMatrixWorld(); sunFar.target.updateMatrixWorld(); FS.dir.copy(SUNDIR); FS.c.set(cx,0,cz);
  if(FS.terr)FS.terr.visible=FARSH.terrain>0; fsTrees(cx,cz); FS.scene.updateMatrixWorld();
  sunFar.shadow.needsUpdate=true; FS.redraw=fsRender()?0:1; /* failed: draw again next frame */ sunFar.shadow.needsUpdate=false;
  FS.updates++; FS.t=0; FS.ms=performance.now()-t0; FS.chunkN=typeof chunks!=='undefined'?chunks.length:0;}
// each frame: is the far map still right for where you are and where the sun is? (centre = the near shadow's centre)
function farShadowFrame(dt){if(!(FS.R>0)||!sunFar.castShadow)return; FS.t+=dt; const T=sun.target.position, R=FS.R;
  const moved=Math.hypot(T.x-FS.c.x,T.z-FS.c.z)>R*FARSH.move, sunMoved=FS.dir.dot(SUNDIR)<0.99998, old=FARSH.every>0&&FS.t>FARSH.every;
  if(FS.job){if(fsTerrainStep(2))fsDraw(FS.jobC[0],FS.jobC[1]); return;}
  if(FS.redraw){fsDraw(FS.c.x,FS.c.z); return;}
  if(moved||FS.want){FS.want=false; if(FARSH.terrain>0){fsTerrainStart(T.x,T.z); if(moved&&FS.c.x>1e8)while(!fsTerrainStep(50)&&!FS.job.wait){} if(!FS.job)fsDraw(T.x,T.z);} else fsDraw(T.x,T.z); return;}
  if(sunMoved||old)fsDraw(FS.c.x,FS.c.z);}
farShadowSetup();
// settings live in 50c_far_shadow_system.js (system() is defined in 50_systems)
