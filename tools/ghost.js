// ---- placement preview: a see-through copy of the object follows the cursor before you click ----
const edGhostMat=new THREE.MeshBasicMaterial({color:0xeea93a,transparent:true,opacity:0.42,depthWrite:false,side:THREE.DoubleSide});
let edGhostM=null, edGhostKey='';
ED.ghostRot=0;
function edGhostUpdate(){const placing=ED.on&&ED_TYPES[ED.tool]&&ED.mouse&&!ED.drag;
  if(!placing){if(edGhostM)edGhostM.visible=false; return;}
  const p=edPick(ED.mouse[0],ED.mouse[1]); if(!p){if(edGhostM)edGhostM.visible=false; return;}
  const rnd=ED.tool==='tree'||ED.tool==='rock';
  const o={id:0,t:ED.tool,x:p.x,z:p.z,rot:(rnd?0:ED.cam.yaw)+ED.ghostRot,p:edDefaults(ED.tool)}; edDims(o);
  const key=o.t+'|'+o.x.toFixed(1)+'|'+o.z.toFixed(1)+'|'+o.rot.toFixed(3); if(key===edGhostKey&&edGhostM){edGhostM.visible=true;return;} edGhostKey=key;
  if(edGhostM){scene.remove(edGhostM); edGhostM.geometry.dispose();}
  let geo;
  if(o.t==='rock'||o.t==='tree'){const r=o.t==='rock'?o.p.size:2.2, h=o.t==='rock'?o.p.size*o.p.tall:9*o.p.size; geo=o.t==='rock'?new THREE.IcosahedronGeometry(1,1):new THREE.ConeGeometry(1,1,10);
    geo.scale(r,h*(o.t==='rock'?0.55:1),r); geo.translate(p.x,H(p.x,p.z)+(o.t==='tree'?h/2+1:0),p.z);}
  else{ // sample the object's own shape on top of the snow, so you see the real kicker, cliff or hill before it exists
    const b=o.box||[-o.R,o.R,-o.R,o.R], du=0.6, nu=Math.ceil((b[1]-b[0])/du)+1, nv=Math.ceil((b[3]-b[2])/du)+1, s=Math.sin(o.rot), c=Math.cos(o.rot);
    const pos=new Float32Array(nu*nv*3); for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,u=b[0]+i*du,v=b[2]+j*du,x=o.x+u*s+v*c,z=o.z+u*c-v*s,oh=edObjH(o,x,z);
      pos[k*3]=x; pos[k*3+1]=H(x,z)+oh+(Math.abs(oh)>0.04?0.06:-0.3); pos[k*3+2]=z;}
    const idx=[]; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i; idx.push(a,a+nu,a+1,a+1,a+nu,a+nu+1);}
    geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setIndex(idx);}
  edGhostM=new THREE.Mesh(geo,edGhostMat); edGhostM.renderOrder=8; scene.add(edGhostM);}
