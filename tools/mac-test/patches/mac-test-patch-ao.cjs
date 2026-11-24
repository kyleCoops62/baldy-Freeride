// AO fix (perf root cause #2): the GTAO normal/depth pass re-renders the whole scene, including ~150k far
// silhouette trees that are too far to get any visible occlusion. Silhouette trees go on layer 5; the main camera
// draws layer 5, the AO pass uses a synced camera that skips it.
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 80)); s = s.replace(a, b); };
rep("lo.castShadow=false; lo.computeBoundingSphere(); lo.visible=false; scene.add(lo);",
    "lo.castShadow=false; lo.layers.set(5); lo.computeBoundingSphere(); lo.visible=false; scene.add(lo);");
rep("  if(Q.ao){gtao=new GTAOPass(scene,camera,innerWidth,innerHeight);",
    "  camera.layers.enable(5);\n  if(Q.ao){const aoCam=camera.clone(); gtao=new GTAOPass(scene,aoCam,innerWidth,innerHeight); {const r0=gtao.render.bind(gtao); gtao.render=(...a)=>{aoCam.copy(camera); aoCam.layers.disable(5); aoCam.updateMatrixWorld(); return r0(...a);};}");
fs.writeFileSync('baldy.html', s); console.log('patched');
