// Hitch fixes #2:
// - near patch normals: write the analytic normal already computed per vertex (normalAt) instead of a 20 ms
//   computeVertexNormals() over 90k vertices in the swap frame
// - shader precompile: compile every material once after the world is built (incl. hidden LOD meshes),
//   instead of compiling mid-ride the first time something shows up (≈230 ms "(program)" stall seen in the profile)
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 90)); s = s.replace(a, b); };
rep("  g.setAttribute('surf',new THREE.BufferAttribute(new Float32Array(n*n*3),3)); g.setAttribute('cuv',new THREE.BufferAttribute(new Float32Array(n*n*2),2));\n  const idx=new Uint32Array(PS*PS*6);",
    "  g.setAttribute('surf',new THREE.BufferAttribute(new Float32Array(n*n*3),3)); g.setAttribute('cuv',new THREE.BufferAttribute(new Float32Array(n*n*2),2));\n  g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*n*3),3));\n  const idx=new Uint32Array(PS*PS*6);");
rep("  const x0=cx-PS*PSTEP/2, z0=cz-PS*PSTEP/2, SF=g.attributes.surf.array, CU=g.attributes.cuv.array;\n  for(let j=j0;j<j1;j++)",
    "  const x0=cx-PS*PSTEP/2, z0=cz-PS*PSTEP/2, SF=g.attributes.surf.array, CU=g.attributes.cuv.array, NN=g.attributes.normal.array;\n  for(let j=j0;j<j1;j++)");
rep("    normalAt(px,pz,nv); terrainColor(px,pz,nv,tmp,TER.satBlend*(1-f));",
    "    normalAt(px,pz,nv); NN[k*3]=nv.x; NN[k*3+1]=nv.y; NN[k*3+2]=nv.z; terrainColor(px,pz,nv,tmp,TER.satBlend*(1-f));");
rep("function patchDone(g){g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.uv.needsUpdate=g.attributes.surf.needsUpdate=g.attributes.cuv.needsUpdate=true; g.computeVertexNormals();}",
    "function patchDone(g){g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.uv.needsUpdate=g.attributes.surf.needsUpdate=g.attributes.cuv.needsUpdate=g.attributes.normal.needsUpdate=true;}");
// precompile right after the world build line
const anchor = "  buildMoguls(); buildTerrain(); buildRocks(); buildLifts(); liftModels(); buildTrees(";
const i = s.indexOf(anchor); if (i < 0) throw new Error('world build');
const eol = s.indexOf('\n', i);
s = s.slice(0, eol + 1) + "  {const hidden=[]; scene.traverse(o=>{if((o.isMesh||o.isInstancedMesh)&&!o.visible){hidden.push(o);o.visible=true;}}); try{renderer.compile(scene,camera);}catch(e){} for(const o of hidden)o.visible=false;} // compile every shader now, not mid-ride\n" + s.slice(eol + 1);
fs.writeFileSync('baldy.html', s); console.log('patched');
