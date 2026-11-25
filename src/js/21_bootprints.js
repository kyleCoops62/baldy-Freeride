// ---------- boot prints: alternating left/right prints pressed into the snow while you walk with skis off (deeper and darker in powder) ----------
const BPN=400, bootPrints={n:0,last:null,side:1};
const bpGeo=new THREE.BufferGeometry(); bpGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(BPN*4*3),3)); bpGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(BPN*4*3),3));
{const idx=[];for(let q=0;q<BPN;q++){const b=q*4;idx.push(b,b+2,b+1,b+1,b+2,b+3);}bpGeo.setIndex(idx);}
const bpMesh=new THREE.Mesh(bpGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:0.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
bpMesh.frustumCulled=false; scene.add(bpMesh);
function updateBootPrints(){
  const p=S.pos, step=0.36*(typeof BOOTF!=='undefined'?BOOTF.stride:1);
  if(bootPrints.last&&Math.hypot(p.x-bootPrints.last.x,p.z-bootPrints.last.z)<step)return;
  bootPrints.last={x:p.x,z:p.z}; bootPrints.side=-bootPrints.side;
  const fx=Math.sin(S.psi), fz=Math.cos(S.psi), rx=-fz, rz=fx, s=bootPrints.side*0.13, cx=p.x+rx*s, cz=p.z+rz*s;
  const pd=Math.min(1,POW(cx,cz)/0.4), L=0.16, Wd=0.06+0.02*pd, k=bootPrints.n%BPN; bootPrints.n++;
  const A=bpGeo.attributes.position.array, C=bpGeo.attributes.color.array, o=k*12;
  [[-L,-Wd],[-L,Wd],[L,-Wd*1.1],[L,Wd*1.1]].forEach(([u,v],m)=>{const x=cx+fx*u+rx*v, z=cz+fz*u+rz*v; A[o+m*3]=x; A[o+m*3+1]=Hdisp(x,z)+0.012; A[o+m*3+2]=z;
    const c=0.62-0.14*pd; C[o+m*3]=c*0.86; C[o+m*3+1]=c*0.92; C[o+m*3+2]=c*1.08;});
  bpGeo.attributes.position.needsUpdate=true; bpGeo.attributes.color.needsUpdate=true;
}
