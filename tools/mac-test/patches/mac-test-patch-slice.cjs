// Hitch fix: re-centering the near-terrain patch rebuilt 90,601 vertices (H(), normals, colours) in one frame
// (~73 ms spike every 32 m). Now it builds the next patch into a hidden second mesh a few rows per frame
// (≈3 ms budget) and swaps when done. Forced rebuilds (editor, settings) stay immediate.
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 90)); s = s.replace(a, b); };

// 1. two identical patch meshes (front drawn, back filled in the background)
rep("  patch.mesh=new THREE.Mesh(g,snowMat); patch.mesh.receiveShadow=true; patch.mesh.frustumCulled=false; scene.add(patch.mesh);\n}",
    "  patch.mesh=new THREE.Mesh(g,snowMat); patch.mesh.receiveShadow=true; patch.mesh.frustumCulled=false; scene.add(patch.mesh);\n" +
    "  patch.back=new THREE.Mesh(g.clone(),snowMat); patch.back.receiveShadow=true; patch.back.frustumCulled=false; patch.back.visible=false; scene.add(patch.back); patch.job=null;\n}");

// 2. split the old one-shot update into: rows filler + immediate path + time-sliced path
const a = s.indexOf("function updatePatch(x,z,force){");
const b = s.indexOf("// ski tracks: two thin grooves laid behind the skis");
if (a < 0 || b < 0) throw new Error('updatePatch block');
const old = s.slice(a, b);
const loopStart = old.indexOf("  for(let j=0;j<n;j++)for(let i=0;i<n;i++){");
const loopEnd = old.indexOf("  g.attributes.position.needsUpdate=");
if (loopStart < 0 || loopEnd < 0) throw new Error('loop');
let body = old.slice(loopStart, loopEnd).replace("  for(let j=0;j<n;j++)for(let i=0;i<n;i++){", "  for(let j=j0;j<j1;j++)for(let i=0;i<n;i++){");
const neu =
`// fill rows j0..j1 of a patch geometry centred on (cx,cz)
function patchRows(g,cx,cz,ca,sa,j0,j1){
  const n=PS+1, P=g.attributes.position.array, C=g.attributes.color.array, U=g.attributes.uv.array, nv=new THREE.Vector3(), tmp=new THREE.Color();
  const x0=cx-PS*PSTEP/2, z0=cz-PS*PSTEP/2, SF=g.attributes.surf.array, CU=g.attributes.cuv.array;
${body}}
function patchDone(g){g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.uv.needsUpdate=g.attributes.surf.needsUpdate=g.attributes.cuv.needsUpdate=true; g.computeVertexNormals();}
function patchDir(cx,cz){const nv=new THREE.Vector3(); normalAt(cx,cz,nv,30); const fl=Math.atan2(nv.x,nv.z); return [Math.cos(fl),Math.sin(fl)];}
function updatePatch(x,z,force){
  const snap=32, cx=Math.round(x/snap)*snap, cz=Math.round(z/snap)*snap;
  if(force){ // immediate (editor, settings, teleports): rebuild the visible patch now and drop any background job
    patch.job=null; patch.cx=cx; patch.cz=cz; const [ca,sa]=patchDir(cx,cz); const g=patch.mesh.geometry; patchRows(g,cx,cz,ca,sa,0,PS+1); patchDone(g); return;}
  if(!patch.job){ if(cx===patch.cx&&cz===patch.cz)return;
    if(patch.cx>1e8){updatePatch(x,z,true);return;} // first build: do it now
    const [ca,sa]=patchDir(cx,cz); patch.job={cx,cz,ca,sa,j:0,normals:false}; }
  // background: a few rows per frame into the hidden mesh, ~3 ms budget, then normals, then swap
  const J=patch.job, g=patch.back.geometry, t0=performance.now();
  while(J.j<PS+1&&performance.now()-t0<3){const j1=Math.min(PS+1,J.j+8); patchRows(g,J.cx,J.cz,J.ca,J.sa,J.j,j1); J.j=j1;}
  if(J.j<PS+1)return;
  if(!J.normals){J.normals=true; return;} // normals on the next frame so the two costs don't stack
  patchDone(g); const f=patch.mesh; patch.mesh=patch.back; patch.back=f; patch.mesh.visible=true; patch.back.visible=false;
  patch.cx=J.cx; patch.cz=J.cz; patch.job=null;
}

`;
s = s.slice(0, a) + neu + s.slice(b);
fs.writeFileSync('baldy.html', s); console.log('patched');
