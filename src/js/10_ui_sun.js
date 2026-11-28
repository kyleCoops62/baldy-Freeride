// ---------- the sun: original drawn mark; player can swap in their own image (kept only in this browser) ----------
(function(){const g=document.getElementById('sunrays'); if(!g)return; let d='';
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2, L=i%2?46:56, w=i%2?6:8, c=Math.cos(a), sn=Math.sin(a), px=-sn, py=c, k=i%2?-5:6;
    const P=(r,o)=>[(60+c*r+px*o).toFixed(1),(60+sn*r+py*o).toFixed(1)];
    const [x1,y1]=P(24,-w),[x2,y2]=P(24,w),[mx,my]=P(L*0.62,k),[tx,ty]=P(L,k*0.4);
    d+=`M${x1} ${y1}Q${mx} ${my} ${tx} ${ty}Q${mx} ${my} ${x2} ${y2}Z`;}
  g.innerHTML=`<path d="${d}" fill="#eea93a" stroke="#1c1915" stroke-width="2" stroke-linejoin="round"/>`;
  const slot=document.getElementById('sunslot'), svg=document.getElementById('sunsvg'), fi=document.getElementById('sunfile'), rs=document.getElementById('sunreset');
  const apply=()=>{let u=null;try{u=localStorage.getItem('baldy.sun');}catch(e){} const old=slot.querySelector('img'); if(old)old.remove();
    if(u){const im=new Image();im.className='sunimg';im.alt='';im.src=u;slot.appendChild(im);svg.style.display='none';rs.hidden=false;}else{svg.style.display='';rs.hidden=true;}};
  document.getElementById('sunpick').onclick=()=>fi.click();
  fi.onchange=()=>{const f=fi.files[0]; if(!f)return; const im=new Image(); im.onload=()=>{const cv=document.createElement('canvas'),z=256;cv.width=cv.height=z;const sc=Math.min(z/im.width,z/im.height);
    cv.getContext('2d').drawImage(im,(z-im.width*sc)/2,(z-im.height*sc)/2,im.width*sc,im.height*sc); try{localStorage.setItem('baldy.sun',cv.toDataURL('image/png'));}catch(e){} apply();}; im.src=URL.createObjectURL(f);};
  rs.onclick=()=>{try{localStorage.removeItem('baldy.sun');}catch(e){} apply();};
  apply();})();

import {Sky} from 'three/addons/objects/Sky.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

