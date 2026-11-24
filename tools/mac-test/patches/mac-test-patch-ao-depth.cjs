// Perf root cause (measured): GTAO costs ~8 fps at Ultra because it re-renders the whole scene (every tree,
// rock and chair) a second time just to get depth + normals. The main render already has that depth.
// Fix: give the composer's targets one shared DepthTexture and hand it to GTAO (setGBuffer path):
// no second scene render; normals are reconstructed from depth (same GTAO shader, NORMAL_VECTOR_TYPE 0).
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const old = "  if(Q.ao){gtao=new GTAOPass(scene,camera,innerWidth,innerHeight);";
if (!s.includes(old)) throw new Error('gtao line');
s = s.replace(old,
  "  if(Q.ao){const sceneDepth=new THREE.DepthTexture(innerWidth,innerHeight); composer.renderTarget1.depthTexture=sceneDepth; composer.renderTarget2.depthTexture=sceneDepth;\n" +
  "    gtao=new GTAOPass(scene,camera,innerWidth,innerHeight); gtao.setGBuffer(sceneDepth);");
fs.writeFileSync('baldy.html', s); console.log('patched');
