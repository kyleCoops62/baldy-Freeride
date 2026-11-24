// ski tracks: two thin grooves laid behind the skis
const TN=900, track={pts:[],last:null};
const trackGeo=new THREE.BufferGeometry(); trackGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*2*4*3),3));
{const idx=[];for(let q=0;q<TN*2;q++){const b=q*4;idx.push(b,b+1,b+2,b+1,b+3,b+2);}trackGeo.setIndex(idx);}
const trackMesh=new THREE.Mesh(trackGeo,new THREE.MeshBasicMaterial({color:0x93a9c4,transparent:true,opacity:0.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
trackMesh.frustumCulled=false; scene.add(trackMesh);
function trackBreak(){track.last=null;track.pts.push(null);}
function updateTracks(){
  if(!S.ground||S.crashed){if(track.last)trackBreak();return;}
  const p=S.pos; if(track.last&&Math.hypot(p.x-track.last.x,p.z-track.last.z)<0.45)return;
  const fx=Math.sin(S.psi), fz=Math.cos(S.psi), rx=-fz, rz=fx;
  track.pts.push({x:p.x,z:p.z,rx,rz,w:S.sink>0.08?0.06+S.sink*0.12:S.carving?0.018:0.03+Math.min(0.14,S.skid*0.035)}); track.last={x:p.x,z:p.z};
  if(track.pts.length>TN)track.pts.splice(0,track.pts.length-TN);
  const A=trackGeo.attributes.position.array; A.fill(0); let q=0;
  for(let i=1;i<track.pts.length;i++){const a=track.pts[i-1],b=track.pts[i]; if(!a||!b)continue;
    for(const off of [-0.13,0.13]){const o=q*12;
      const ax=a.x+a.rx*off, az=a.z+a.rz*off, bx=b.x+b.rx*off, bz=b.z+b.rz*off;
      const pts=[[ax-a.rx*a.w,az-a.rz*a.w],[ax+a.rx*a.w,az+a.rz*a.w],[bx-b.rx*b.w,bz-b.rz*b.w],[bx+b.rx*b.w,bz+b.rz*b.w]];
      pts.forEach(([x,z],m)=>{A[o+m*3]=x;A[o+m*3+1]=Hdisp(x,z)+0.015;A[o+m*3+2]=z;}); q++;}}
  trackGeo.attributes.position.needsUpdate=true;
}

