// spray particles (soft round snow puffs)
function puffTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.45,'rgba(255,255,255,0.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const PN=5000, pPos=new Float32Array(PN*3), pVel=new Float32Array(PN*3), pLife=new Float32Array(PN); let pI=0;
const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
const pts=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xffffff,size:0.3,map:puffTex(),alphaTest:0.02,transparent:true,opacity:0.75,depthWrite:false})); pts.frustumCulled=false; scene.add(pts);
// puffs right at the lens fade out, so spray never whites out the chest cam
pts.material.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vNearF;').replace('#include <project_vertex>','#include <project_vertex>\nvNearF=smoothstep(0.5,2.2,-mvPosition.z);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vNearF;').replace('#include <alphatest_fragment>','diffuseColor.a*=vNearF;\n#include <alphatest_fragment>');};
for(let i=0;i<PN;i++)pPos[i*3+1]=-1e5;
function spray(dt){
  const speed=S.vel.length();
  const pw=Math.min(1,S.sink/0.25);
  let amt=S.ground&&!S.crashed?(S.skid*1.5+Math.abs(S.lean)*speed*0.25*FEEL.carveSpray*(S.carving?1.8:1))*(1+2.5*pw)+pw*speed*0.9*FEEL.powSpray:0;
  if(S.puff>0){amt+=S.puff*900;S.puff=0;}
  let k=Math.min(220,Math.floor(amt*dt*40*FEEL.sprayAmt+Math.random())); // a real plume: lots of soft puffs off the downhill ski
  while(k-->0){const i=pI++%PN;
    pPos[i*3]=S.pos.x+(Math.random()-0.5)*0.4;pPos[i*3+1]=S.pos.y+0.05;pPos[i*3+2]=S.pos.z+(Math.random()-0.5)*0.4;
    const side=pw>0.15&&Math.random()<0.5*pw?-Math.sign(-S.lean||1):Math.sign(-S.lean||1), wide=3+pw*4*FEEL.powSpray; pVel[i*3]=S.vel.x*(0.4-0.15*pw)+s.x*side*wide+(Math.random()-0.5)*2;pVel[i*3+1]=(1.5+Math.random()*2.5)*(1+0.5*pw);pVel[i*3+2]=S.vel.z*(0.4-0.15*pw)+s.z*side*wide+(Math.random()-0.5)*2;pLife[i]=(0.6+Math.random()*0.4)*(1+0.8*pw);}
  for(let i=0;i<PN;i++){if(pLife[i]<=0)continue;pLife[i]-=dt;pVel[i*3+1]-=6*dt;if(pw>0){pVel[i*3]*=1-1.5*dt;pVel[i*3+2]*=1-1.5*dt;}pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;if(pLife[i]<=0)pPos[i*3+1]=-1e5;}
  pGeo.attributes.position.needsUpdate=true;
}

