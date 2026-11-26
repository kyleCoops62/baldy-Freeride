// farshadow: the v34 far shadow (16b_far_shadow). Checks three's light loop was patched, the far sun sits after the sun (so the sun reads
// shadow map 0 and the far one map 1), the far map is drawn on the first frame, its terrain cast follows the real snow (1 m under it), the
// trees inside its reach cast through the forest's own instance matrices, it redraws after you move a good way or the sun moves and not
// otherwise, it turns off and back on, and an idle frame costs next to nothing. MAP=test node tests/node/run.mjs tests/node/farshadow.mjs
export default async G=>{const S=G.S,FS=G.FS,THREE=G.THREE; G.start('park'); globalThis.__hold=true; let ok=true; const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  if(G.QK()==='low'||G.QK()==='medium')G.setQuality('high');
  const sc=THREE.ShaderChunk.lights_fragment_begin; say(G.FARSH.patched&&sc.includes('NUM_DIR_LIGHT_SHADOWS == 2')&&sc.includes('directionalShadowMap[ 1 ]'),'three light loop patched for the far map');
  const sun=G.sky.sun, kids=sun.parent.children, iS=kids.indexOf(sun), iF=kids.indexOf(G.sunFar);
  say(iS>=0&&iF>iS&&G.sunFar.castShadow&&G.sunFar.intensity===0,`sun is light ${iS}, far sun ${iF} after it, casting, with no light of its own`);
  /* loopStep is the physics only; the game loop moves the near shadow onto you and then runs the systems */
  const fr=dt=>{G.loopStep(dt); sun.target.position.copy(S.pos); G.farShadowFrame(dt);};
  const n0=FS.updates; for(let i=0;i<3;i++)fr(1/60); say(FS.updates>n0&&FS.terr&&!FS.job,`far map drawn on the first frames (${FS.updates-n0} draws, ±${FS.R} m, ${FS.map}px)`);
  // terrain cast vs the snow
  const A=FS.terr.geometry.attributes.position, P=FS.terr.position; let worst=0, n=0, bad=0;
  for(let k=0;k<A.count;k+=97){const x=A.getX(k)+P.x, z=A.getZ(k)+P.z, h=G.H(x,z); if(!Number.isFinite(h))continue; const y=A.getY(k); if(!Number.isFinite(y))bad++; worst=Math.max(worst,Math.abs(y-(h-1))); n++;}
  say(bad===0&&worst<0.01&&n>100,`terrain cast follows the snow 1 m under it at ${n} points (worst ${worst.toFixed(3)} m off)`);
  const cen=Math.hypot(P.x-sun.target.position.x,P.z-sun.target.position.z); say(cen<1,`far map centred on the near shadow (${cen.toFixed(2)} m)`);
  // trees
  let shared=0, vis=0, tot=0; for(const p of FS.scene.children)if(p.isInstancedMesh){tot++; if(p.visible)vis++;}
  for(const c of G.chunks||[])for(const m of [c.vlo||c.lo,c.cw])if(m&&m.instanceMatrix){for(const p of FS.scene.children)if(p.isInstancedMesh&&p.instanceMatrix===m.instanceMatrix)shared++;}
  say(tot>0&&shared>=tot&&FS.cones>0,`${FS.cones.toLocaleString()} trees cast far shadows from ${vis} of ${tot} forest pieces, all sharing the forest's own matrices`);
  // only redraws when it should
  let u=FS.updates; for(let i=0;i<120;i++)fr(1/60); say(FS.updates===u,`standing still for 2 s: ${FS.updates-u} redraws`);
  const t0=performance.now(); for(let i=0;i<2000;i++)G.farShadowFrame(1/60); const idle=(performance.now()-t0)/2000; say(idle<0.02,`idle check costs ${(idle*1000).toFixed(1)} µs a frame`);
  u=FS.updates; const step=FS.R*G.FARSH.move*1.3; S.pos.x+=step; S.pos.y=G.H(S.pos.x,S.pos.z); let f=0; while(FS.updates===u&&f<200){fr(1/60); f++;}
  say(FS.updates===u+1,`moved ${step.toFixed(0)} m: redrawn after ${f} frames (terrain rebuilt over frames so it never stutters)`);
  u=FS.updates; const D=G.SUNDIR||null; if(D){const d0=D.clone(); D.applyAxisAngle(new THREE.Vector3(0,1,0),0.02); G.farShadowFrame(1/60); say(FS.updates===u+1,'sun moved 1°: redrawn'); D.copy(d0); G.farShadowFrame(1/60);} else console.log('skip sun test: no SUNDIR handle');
  // off and on
  G.FARSH.on=0; G.farShadowSetup(); const offOk=!G.sunFar.castShadow&&FS.R===0; u=FS.updates; G.farShadowFrame(1); G.FARSH.on=1; G.farShadowSetup(); for(let i=0;i<3;i++)fr(1/60);
  say(offOk&&G.sunFar.castShadow&&FS.updates>u,'turns off and back on'); G.setQuality('low'); const lowOff=!G.sunFar.castShadow; G.setQuality('high'); say(lowOff&&G.sunFar.castShadow,'low quality has none, high has it');
  console.log(`a full draw took ${FS.ms.toFixed(1)} ms here (CPU side)`);
  console.log(ok?'PASS far shadows':'FAIL far shadows'); return ok;};
