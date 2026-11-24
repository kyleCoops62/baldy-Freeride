// Tree LOD fix (perf root cause): beyond treeMid the 151-triangle cone trees switch to a 5-triangle silhouette,
// and mid-distance trees only cast shadows where the shadow map can actually see them.
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 80)); s = s.replace(a, b); };
// 1. a mid-distance limit per quality tier (beyond it: silhouette trees)
rep("treeHi:0,  treeFar:900,", "treeHi:0,  treeMid:500, treeFar:900,");
rep("treeHi:160,treeFar:1500,", "treeHi:160,treeMid:700, treeFar:1500,");
rep("treeHi:320,treeFar:2500,", "treeHi:320,treeMid:800, treeFar:2500,");
rep("treeHi:520,treeFar:3800,", "treeHi:520,treeMid:900, treeFar:3800,");
// 2. silhouette geometry: one open 5-sided cone (5 triangles) in the trees' mid colour
rep("  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9,normalMap:TX.bark,",
    "  const tgLo=new THREE.ConeGeometry(2.3,10.5,5,1,true).translate(0,7.4,0).toNonIndexed(); {const n=tgLo.attributes.position.count,cc=new Float32Array(n*3),c2=new THREE.Color(0x2c4a3a); for(let i=0;i<n;i++){cc[i*3]=c2.r;cc[i*3+1]=c2.g;cc[i*3+2]=c2.b;} tgLo.setAttribute('color',new THREE.BufferAttribute(cc,3));}\n  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9,normalMap:TX.bark,");
// 3. each chunk gets a silhouette copy sharing the same instance matrices (no shadows: it's always far away)
rep("    tm.castShadow=true; tm.computeBoundingSphere(); tm.visible=false; scene.add(tm);\n    const [ci,cj]=k.split(',').map(Number); chunks.push({m:tm,list,hi:null,",
    "    tm.castShadow=true; tm.computeBoundingSphere(); tm.visible=false; scene.add(tm);\n    const lo=new THREE.InstancedMesh(tgLo,mat,list.length); lo.instanceMatrix.array.set(tm.instanceMatrix.array); lo.castShadow=false; lo.computeBoundingSphere(); lo.visible=false; scene.add(lo);\n    const [ci,cj]=k.split(',').map(Number); chunks.push({m:tm,lo,list,hi:null,");
// 4. LOD switch: hi (branch cards) → mid (cones) → silhouette → nothing; mid trees cast shadows only near the shadow map
rep("    c.m.visible=!useHi&&d<Q.treeFar;}}",
    "    const mid=Q.treeMid??Q.treeFar; c.m.visible=!useHi&&d<mid; c.m.castShadow=d<Q.shadowR+CH; if(c.lo)c.lo.visible=!useHi&&d>=mid&&d<Q.treeFar;}}");
fs.writeFileSync('baldy.html', s); console.log('patched');
