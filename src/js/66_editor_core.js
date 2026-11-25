// an object's height change reaches its neighbours' meshes too, so rebuild everything it overlaps
function edRefresh(o){edRegrid(); const hit=new Set([o]); for(const q of ED.objs)if(q!==o&&Math.hypot(q.x-o.x,q.z-o.z)<q.R+o.R)hit.add(q); for(const q of hit)if(ED.objs.includes(q))edBuildMesh(q); edPatchSoon(); edSave(); edSelBox();}
function edRebuildAll(){edRegrid(); for(const o of ED.objs)edBuildMesh(o); edPatchSoon(); edSelBox();}
function edPatchSoon(){ED.patchT=0.12;}

// ---- save, undo, export ----
function edState(){return JSON.stringify({v:2,park:ED.parkSeeded?1:0,rails:ED.railSeeded?1:0,objs:ED.objs.map(o=>({id:o.id,t:o.t,x:+o.x.toFixed(2),z:+o.z.toFixed(2),rot:+o.rot.toFixed(4),name:o.name,p:o.p})),sculpt:[...ED.sculpt].filter(e=>Math.abs(e[1])>0.005).map(([k,v])=>[k,+v.toFixed(3)])});}
function edApply(str){let d; try{d=JSON.parse(str);}catch(e){return false;} if(!d||!Array.isArray(d.objs))return false;
  for(const o of ED.objs)edDisposeMesh(o); ED.objs=d.objs.filter(o=>ED_TYPES[o.t]).map(o=>({id:o.id,t:o.t,x:+o.x,z:+o.z,rot:+o.rot||0,name:o.name,p:Object.assign(edDefaults(o.t),o.p||{})})); if(d.park!==undefined)ED.parkSeeded=!!d.park; if(d.rails!==undefined)ED.railSeeded=!!d.rails;
  ED.nextId=Math.max(1,...ED.objs.map(o=>o.id+1)); ED.sculpt=new Map(d.sculpt||[]); ED.sel=null; edRebuildAll(); edPanel(); return true;}
function edDefaults(t){const r={}; for(const [k,a] of Object.entries(ED_TYPES[t].p))r[k]=a[0]; return r;}
let edSaveT=0; function edSave(){clearTimeout(edSaveT); edSaveT=setTimeout(()=>{try{localStorage.setItem(TESTMAP?'baldy.edits.test'+TM.ver:'baldy.edits',edState());}catch(e){}},400);}
function edPush(){ED.undo.push(edState()); if(ED.undo.length>80)ED.undo.shift(); ED.redo.length=0;}
function edUndo(){if(!ED.undo.length)return; ED.redo.push(edState()); edApply(ED.undo.pop()); edSave();}
function edRedo(){if(!ED.redo.length)return; ED.undo.push(edState()); edApply(ED.redo.pop()); edSave();}
async function edExport(){const name='baldy-edits-'+new Date().toISOString().slice(0,10)+'.json', data=JSON.stringify(JSON.parse(edState()),null,1);
  let dl=null; try{dl=window.claude&&await window.claude.use('downloads');}catch(e){}
  if(dl){try{await dl.save({filename:name,data}); edToast('Exported. Upload the file in the chat to bake it in.');}catch(e){edToast(e&&e.code==='declined'?'Export cancelled':'Export failed: '+(e&&e.code||''));} return;}
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:'application/json'})); a.download=name; a.click(); edToast('Exported');}

// ---- enter / exit ----
function edEnter(){ if(!hgt)return; ED.on=true; ED.wasRunning=running; menu.hidden=true; paused=true; document.body.classList.add('editing'); document.getElementById('edui').hidden=false;
  const sp0=starts.park||starts.summit, p=running?S.pos:new THREE.Vector3(sp0[0],H(sp0[0],sp0[1]),sp0[1]); const nn=normalAt(p.x,p.z,new THREE.Vector3()), fx=running?Math.sin(S.psi):nn.x/Math.hypot(nn.x,nn.z||1e-6), fz=running?Math.cos(S.psi):nn.z/Math.hypot(nn.x,nn.z||1e-6);
  ED.cam.x=p.x-fx*30; ED.cam.z=p.z-fz*30; ED.cam.y=Math.max(p.y,H(ED.cam.x,ED.cam.z))+22; ED.cam.yaw=Math.atan2(fx,fz); ED.cam.pitch=-0.42;
  camera.fov=TER.fov; camera.near=0.1; camera.layers.enable(3); camera.updateProjectionMatrix(); if(fishPass)fishPass.enabled=false; head.visible=goggles.visible=true;
  edPanel(); edToast('Editor: WASD fly · Q/E down/up · right-drag look · click to place or select');}
function edExit(play){ED.on=false; if(edGhostM)edGhostM.visible=false; if(fishPass)fishPass.enabled=camMode===1; hcInit=false; for(const k in ED.keys)ED.keys[k]=false; keys.clear(); document.body.classList.remove('editing'); document.getElementById('edui').hidden=true; edSelBox(true); if(edBrushM)edBrushM.visible=false;
  if(play){const t=edPick(innerWidth/2,innerHeight/2)||{x:ED.cam.x,z:ED.cam.z}; placeAt(t.x,t.z); S.psi=ED.cam.yaw; S.vert=0; camInit=false; running=true; setPaused(false);}
  else if(ED.wasRunning){setPaused(false);} else {setPaused(true);}
  updatePatch(running?S.pos.x:camera.position.x,running?S.pos.z:camera.position.z,true);}
// ---- picking: march the ray against the real height field (edits included) ----
const edRay=new THREE.Raycaster(), edV=new THREE.Vector2();
function edPick(mx,my){edV.set(mx/innerWidth*2-1,-(my/innerHeight)*2+1); edRay.setFromCamera(edV,camera); const o=edRay.ray.origin, d=edRay.ray.direction;
  let t=0, prev=0; for(let i=0;i<900;i++){t+=2+t*0.01; const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t; if(y<H(x,z)){let a=prev,b=t; for(let k=0;k<14;k++){const m=(a+b)/2;(o.y+d.y*m<H(o.x+d.x*m,o.z+d.z*m))?b=m:a=m;} return {x:o.x+d.x*b,y:o.y+d.y*b,z:o.z+d.z*b};} prev=t;} return null;}
function edPickObj(mx,my){edV.set(mx/innerWidth*2-1,-(my/innerHeight)*2+1); edRay.setFromCamera(edV,camera); const list=[...ED.meshes.values()]; const h=edRay.intersectObjects(list,true)[0];
  if(h){let n=h.object; while(n&&n.userData.edId===undefined)n=n.parent; if(n)return ED.objs.find(o=>o.id===n.userData.edId)||null;}
  const p=edPick(mx,my); if(!p)return null; let best=null,bd=1e9; for(const o of ED.objs){if(!ED_TYPES[o.t].crisp&&o.t!=='hill')continue; const [u,v]=edLocal(o,p.x,p.z); const b=o.box; const inside=b?(u>b[0]&&u<b[1]&&v>b[2]&&v<b[3]):Math.hypot(u,v)<o.p.r; if(inside){const d=Math.hypot(o.x-p.x,o.z-p.z); if(d<bd){bd=d;best=o;}}} return best;}
// ---- selection outline + brush ring ----
let edSelM=null, edBrushM=null;
function edSelBox(hide){if(edSelM){scene.remove(edSelM);edSelM.geometry.dispose();edSelM=null;} const o=ED.sel; if(hide||!o||!ED.on)return;
  const pts=[], r=o.box?null:(o.R-1); const s=Math.sin(o.rot),c=Math.cos(o.rot), P=(u,v)=>{const x=o.x+u*s+v*c,z=o.z+u*c-v*s;pts.push(new THREE.Vector3(x,H(x,z)+0.3,z));};
  if(o.box){const b=o.box, N=24; for(let i=0;i<=N;i++)P(b[0]+(b[1]-b[0])*i/N,b[2]); for(let i=0;i<=N;i++)P(b[1],b[2]+(b[3]-b[2])*i/N); for(let i=0;i<=N;i++)P(b[1]-(b[1]-b[0])*i/N,b[3]); for(let i=0;i<=N;i++)P(b[0],b[3]-(b[3]-b[2])*i/N);}
  else for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;P(Math.cos(a)*r,Math.sin(a)*r);}
  P(0,0); P((o.box?Math.min(6,o.box[1]):r),0); // arrow: which way it faces
  edSelM=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xeea93a,depthTest:false,transparent:true})); edSelM.renderOrder=9; scene.add(edSelM);}
function edBrushRing(p){ if(!edBrushM){edBrushM=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:65},()=>new THREE.Vector3())),new THREE.LineBasicMaterial({color:0x245d96,depthTest:false,transparent:true,opacity:0.9})); edBrushM.renderOrder=9; scene.add(edBrushM);}
  edBrushM.visible=!!p&&ED.tool==='sculpt'; if(!edBrushM.visible)return; const a=edBrushM.geometry.attributes.position;
  for(let i=0;i<65;i++){const t=i/64*Math.PI*2,x=p.x+Math.cos(t)*ED.brushR,z=p.z+Math.sin(t)*ED.brushR;a.setXYZ(i,x,H(x,z)+0.25,z);} a.needsUpdate=true;}
// ---- sculpt ----
function edSculpt(p,dt,start){const r=ED.brushR, s=ED.brushS, i0=Math.floor((p.x-r)/2), i1=Math.ceil((p.x+r)/2), j0=Math.floor((p.z-r)/2), j1=Math.ceil((p.z+r)/2);
  if(start)ED.flatY=H(p.x,p.z);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const x=i*2,z=j*2,d=Math.hypot(x-p.x,z-p.z)/r; if(d>=1)continue; const w=(1-d*d)**2, k=EDK(i,j), cur=ED.sculpt.get(k)||0; let nv=cur;
    if(ED.mode==='raise')nv=cur+s*w*dt*6; else if(ED.mode==='lower')nv=cur-s*w*dt*6;
    else {const hz=H(x,z), tgt=ED.mode==='flatten'?ED.flatY:(H(x+2,z)+H(x-2,z)+H(x,z+2)+H(x,z-2))/4; nv=cur+(tgt-hz)*Math.min(1,w*s*dt*6);}
    ED.sculpt.set(k,Math.max(-60,Math.min(60,nv)));}
  edPatchSoon();}
// ---- per-frame ----
function edFrame(dt){ edGhostUpdate();const C=ED.cam, k=ED.keys, sp=(k.ShiftLeft||k.ShiftRight?90:28)*dt, f=[Math.sin(C.yaw),Math.cos(C.yaw)], r=[f[1],-f[0]];
  if(!document.activeElement||!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){
    if(k.KeyW){C.x+=f[0]*sp;C.z+=f[1]*sp;} if(k.KeyS){C.x-=f[0]*sp;C.z-=f[1]*sp;} if(k.KeyD){C.x-=r[0]*sp;C.z-=r[1]*sp;} if(k.KeyA){C.x+=r[0]*sp;C.z+=r[1]*sp;}
    if(k.KeyE||k.Space)C.y+=sp; if(k.KeyQ)C.y-=sp;}
  C.x=Math.max(-W/2+40,Math.min(W/2-40,C.x)); C.z=Math.max(-Hd/2+40,Math.min(Hd/2-40,C.z)); C.y=Math.max(C.y,H(C.x,C.z)+1.5);
  camera.position.set(C.x,C.y,C.z); camera.quaternion.setFromEuler(new THREE.Euler(C.pitch,C.yaw+Math.PI,0,'YXZ'));
  if(ED.drag&&ED.drag.kind==='sculpt'&&ED.mouse){const p=edPick(ED.mouse[0],ED.mouse[1]); if(p)edSculpt(p,dt,false);}
  const look=edPick(innerWidth/2,innerHeight/2)||{x:C.x,z:C.z};
  if(ED.patchT>0){ED.patchT-=dt; if(ED.patchT<=0){updatePatch(look.x,look.z,true); if(ED.drag&&ED.drag.kind==='sculpt')ED.patchT=0.15;}} else updatePatch(look.x,look.z);
  updateChunks(dt,C.x,C.z); updateLifts(dt);
  sun.position.set(look.x,H(look.x,look.z),look.z).addScaledVector(SUNDIR,200); sun.target.position.set(look.x,H(look.x,look.z),look.z);
  if(ED.mouse&&ED.tool==='sculpt')edBrushRing(edPick(ED.mouse[0],ED.mouse[1])); else if(edBrushM)edBrushM.visible=false;}
// ---- UI ----
let edToastT=0; function edToast(t){const el=document.getElementById('edtoast'); el.textContent=t; el.classList.add('on'); clearTimeout(edToastT); edToastT=setTimeout(()=>el.classList.remove('on'),2600);}
function edPanel(){const tb=document.getElementById('edtools'); if(!tb.childElementCount){
    const tools=[['select','Select / move'],...Object.entries(ED_TYPES).map(([k,v])=>[k,v.n]),['sculpt','Sculpt snow']];
    for(const [k,n] of tools){const b=document.createElement('button');b.className='ghost';b.dataset.tool=k;b.textContent=n;b.onclick=()=>{ED.tool=k;edPanel();};tb.appendChild(b);}}
  for(const b of tb.children)b.setAttribute('aria-pressed',b.dataset.tool===ED.tool);
  const sc=document.getElementById('edsculpt'); sc.hidden=ED.tool!=='sculpt'; for(const b of sc.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===ED.mode);
  document.getElementById('edbr').value=ED.brushR; document.getElementById('edbs').value=ED.brushS;
  const pr=document.getElementById('edprops'), o=ED.sel; pr.innerHTML=''; pr.hidden=!o; if(!o)return;
  const h=document.createElement('header'); h.innerHTML=`<h3></h3><span class="eyebrow">#${o.id}</span>`; h.querySelector('h3').textContent=o.name||ED_TYPES[o.t].n; pr.appendChild(h);
  const row=(lab,val,mn,mx,st,set)=>{const r=document.createElement('div');r.className='srow';r.innerHTML=`<label><span></span><input type="range" min="${mn}" max="${mx}" step="${st}" value="${val}"></label><input type="number" min="${mn}" max="${mx}" step="${st}" value="${+(+val).toFixed(3)}"><span></span>`;
    r.querySelector('label span').textContent=lab; const [rg,nb]=r.querySelectorAll('input'); let pushed=false;
    const up=v=>{v=Math.min(mx,Math.max(mn,+v)); if(!isFinite(v))return; if(!pushed){edPush();pushed=true;} rg.value=v; nb.value=+v.toFixed(3); set(v); edRefresh(o);};
    rg.oninput=()=>up(rg.value); rg.onchange=()=>{pushed=false;}; nb.onchange=()=>{up(nb.value);pushed=false;}; pr.appendChild(r);};
  for(const [k,a] of Object.entries(ED_TYPES[o.t].p))row(a[4],o.p[k],a[1],a[2],a[3],v=>{o.p[k]=v;});
  row('Facing (°)',Math.round(((o.rot*180/Math.PI)%360+360)%360),0,359,1,v=>{o.rot=v*Math.PI/180;});
  const f=document.createElement('div');f.className='edrow'; f.innerHTML='<button class="ghost" data-a="dup">Duplicate</button><button class="ghost" data-a="def">Reset shape</button><button class="ghost go" data-a="del">Delete</button>'; pr.appendChild(f);
  f.querySelector('[data-a=dup]').onclick=()=>{edPush(); const n={id:ED.nextId++,t:o.t,x:o.x+(o.R||6)*0.8,z:o.z,rot:o.rot,p:{...o.p},name:o.name?o.name+' copy':undefined}; ED.objs.push(n); ED.sel=n; edRefresh(n); edPanel();};
  f.querySelector('[data-a=def]').onclick=()=>{edPush(); o.p=edDefaults(o.t); edRefresh(o); edPanel();};
  f.querySelector('[data-a=del]').onclick=()=>edDelete(o);}
function edDelete(o){edPush(); edDisposeMesh(o); ED.objs=ED.objs.filter(q=>q!==o); ED.sel=null; edRegrid(); for(const q of ED.objs)if(Math.hypot(q.x-o.x,q.z-o.z)<q.R+o.R)edBuildMesh(q); edPatchSoon(); edSave(); edSelBox(); edPanel();}
(function edWire(){const cv=renderer.domElement;
  addEventListener('keydown',e=>{ if(e.code==='F4'){e.preventDefault(); if(ED.on)edExit(false); else edEnter(); return;}
    if(!ED.on)return; if(/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||''))return; e.stopImmediatePropagation(); if(e.code==='Space')e.preventDefault(); ED.keys[e.code]=true;
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault(); e.shiftKey?edRedo():edUndo(); return;}
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyY'){e.preventDefault(); edRedo(); return;}
    if((e.code==='Delete'||e.code==='Backspace')&&ED.sel){e.preventDefault(); edDelete(ED.sel); return;}
    if(e.code==='KeyR'&&!ED.sel&&ED_TYPES[ED.tool]){ED.ghostRot+=(e.shiftKey?-1:1)*Math.PI/12; return;}
    if(e.code==='KeyR'&&ED.sel){edPush(); ED.sel.rot+=(e.shiftKey?-1:1)*Math.PI/12; edRefresh(ED.sel); edPanel(); return;}
    if(e.code==='Escape'){e.preventDefault(); if(ED.sel){ED.sel=null;edSelBox();edPanel();} else edExit(false);} },true);
  addEventListener('keyup',e=>{ED.keys[e.code]=false;});
  addEventListener('blur',()=>{ED.keys={};});
  cv.addEventListener('contextmenu',e=>{if(ED.on)e.preventDefault();});
  cv.addEventListener('pointerdown',e=>{ if(!ED.on)return; ED.mouse=[e.clientX,e.clientY];
    if(e.button===2||e.button===1){ED.drag={kind:'look',x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); return;}
    if(e.button!==0)return; cv.setPointerCapture(e.pointerId);
    if(ED.tool==='sculpt'){const p=edPick(e.clientX,e.clientY); if(p){edPush(); ED.drag={kind:'sculpt'}; edSculpt(p,1/60,true);} return;}
    if(ED.tool==='select'){const o=edPickObj(e.clientX,e.clientY); ED.sel=o; edSelBox(); edPanel(); if(o){const p=edPick(e.clientX,e.clientY); ED.drag={kind:'move',o,ox:p?o.x-p.x:0,oz:p?o.z-p.z:0,pushed:false};} return;}
    const p=edPick(e.clientX,e.clientY); if(!p)return; edPush(); const n={id:ED.nextId++,t:ED.tool,x:p.x,z:p.z,rot:ED.cam.yaw+ED.ghostRot,p:edDefaults(ED.tool)};
    if(n.t==='tree'||n.t==='rock')n.rot=Math.random()*Math.PI*2; ED.objs.push(n); ED.sel=n; edRefresh(n); edPanel();
    if(!e.shiftKey&&n.t!=='tree'&&n.t!=='rock'){ED.tool='select'; edPanel();} });
  cv.addEventListener('pointermove',e=>{ if(!ED.on)return; const d=ED.drag; ED.mouse=[e.clientX,e.clientY]; if(!d)return;
    if(d.kind==='look'){ED.cam.yaw-=(e.clientX-d.x)*0.004; ED.cam.pitch=Math.max(-1.5,Math.min(1.2,ED.cam.pitch-(e.clientY-d.y)*0.004)); d.x=e.clientX; d.y=e.clientY;}
    else if(d.kind==='move'){const p=edPick(e.clientX,e.clientY); if(!p)return; if(!d.pushed){edPush();d.pushed=true;} d.o.x=p.x+d.ox; d.o.z=p.z+d.oz; edRegrid(); edBuildMesh(d.o); edSelBox(); edPatchSoon();} });
  cv.addEventListener('pointerup',e=>{ if(!ED.on)return; const d=ED.drag; ED.drag=null; if(d&&d.kind==='move'&&d.pushed)edRefresh(d.o); if(d&&d.kind==='sculpt')edSave(); });
  cv.addEventListener('wheel',e=>{ if(!ED.on)return; e.preventDefault(); if(ED.tool==='sculpt'&&e.altKey){ED.brushR=Math.max(2,Math.min(80,ED.brushR*(e.deltaY>0?0.9:1.1)));edPanel();return;}
    const C=ED.cam, s=-e.deltaY*0.05*Math.max(1,(C.y-H(C.x,C.z))/30), q=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion); C.x+=q.x*s; C.y+=q.y*s; C.z+=q.z*s;},{passive:false});
  for(const b of document.querySelectorAll('#edsculpt [data-mode]'))b.onclick=()=>{ED.mode=b.dataset.mode;edPanel();};
  document.getElementById('edbr').oninput=e=>{ED.brushR=+e.target.value;}; document.getElementById('edbs').oninput=e=>{ED.brushS=+e.target.value;};
  document.getElementById('edundo').onclick=edUndo; document.getElementById('edredo').onclick=edRedo; document.getElementById('edexport').onclick=edExport;
  document.getElementById('edimport').onclick=()=>document.getElementById('edfile').click();
  document.getElementById('edfile').onchange=async e=>{const f=e.target.files[0]; if(!f)return; const t=await f.text(); edPush(); if(edApply(t)){edSave();edToast('Imported '+ED.objs.length+' objects');}else{ED.undo.pop();edToast('That file is not a Baldy edits file');} e.target.value='';};
  document.getElementById('edclear').onclick=()=>{if(!ED.objs.length&&!ED.sculpt.size)return; edPush(); edApply('{"objs":[],"sculpt":[]}'); edSave(); edToast('Cleared. Undo brings it back.');};
  document.getElementById('edplay').onclick=()=>edExit(true); document.getElementById('edexit').onclick=()=>edExit(false);
  document.getElementById('b-edit').onclick=()=>edEnter();
})();
// ---- placement preview: a see-through copy of the object follows the cursor before you click ----
const edGhostMat=new THREE.MeshStandardMaterial({color:0xf2d39a,emissive:0x6a4a10,emissiveIntensity:0.35,roughness:0.85}); // solid preview: you see the jump's real shape before you drop it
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
  else if(o.t==='rail'){const P=o.rail.pts, parts=[]; for(let i=1;i<P.length;i++){const L=P[i-1].distanceTo(P[i]); const c=new THREE.CylinderGeometry(Math.max(0.08,o.rail.hw),Math.max(0.08,o.rail.hw),L,8); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y,_rv.subVectors(P[i],P[i-1]).normalize())); c.translate((P[i].x+P[i-1].x)/2,(P[i].y+P[i-1].y)/2,(P[i].z+P[i-1].z)/2); parts.push(c.toNonIndexed());}
    const n=parts.reduce((a,g)=>a+g.attributes.position.count,0), pos=new Float32Array(n*3); let q=0; for(const g of parts){pos.set(g.attributes.position.array,q*3); q+=g.attributes.position.count;} geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));}
  else{ // sample the object's own shape on top of the snow, so you see the real kicker, cliff or hill before it exists
    const b=o.box||[-o.R,o.R,-o.R,o.R], du=0.6, nu=Math.ceil((b[1]-b[0])/du)+1, nv=Math.ceil((b[3]-b[2])/du)+1, s=Math.sin(o.rot), c=Math.cos(o.rot);
    const pos=new Float32Array(nu*nv*3); for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,u=b[0]+i*du,v=b[2]+j*du,x=o.x+u*s+v*c,z=o.z+u*c-v*s,oh=edObjH(o,x,z);
      pos[k*3]=x; pos[k*3+1]=H(x,z)+oh+(Math.abs(oh)>0.04?0.06:-0.3); pos[k*3+2]=z;}
    const idx=[]; for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i; idx.push(a,a+nu,a+1,a+1,a+nu,a+nu+1);}
    geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setIndex(idx);}
  geo.computeVertexNormals(); edGhostM=new THREE.Mesh(geo,edGhostMat); edGhostM.renderOrder=8; edGhostM.castShadow=true; scene.add(edGhostM);}

function edLoad(){let s=null; try{s=localStorage.getItem(TESTMAP?'baldy.edits.test'+TM.ver:'baldy.edits');}catch(e){} if(s)edApply(s);
  if(TESTMAP&&!ED.parkSeeded){tmSeed(); edRebuildAll(); edSave();}
  if(!ED.parkSeeded&&parkDir){const rot=Math.atan2(parkDir[0],parkDir[1]);
    for(const K of KICK){const o={id:ED.nextId++,t:'kicker',x:PARK.a[0]+parkDir[0]*K.u0,z:PARK.a[1]+parkDir[1]*K.u0,rot,name:'Park '+K.n,p:Object.assign(edDefaults('kicker'),{lip:K.lip,ang:K.ang,gap:K.gap,width:+(2*(4+K.lip*0.9)).toFixed(1),landAng:13,vIn:K.vIn})}; ED.objs.push(o);}
    ED.parkSeeded=true; edRebuildAll(); edSave();}
  seedRails(); loadRailModels();}
// run-in speed check and lip dye for every editor kicker that has them
function edSpeedCheck(x,z){ if(!ED.grid.size)return 0; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return 0; let vc=0;
  for(const o of l){if(o.t!=='kicker'||!(o.p.vIn>0))continue; const [u,v]=edLocal(o,x,z); if(u>-26&&u<-2&&Math.abs(v)<o.K.hw+3){const t=o.p.auto?kickSweet(o):o.p.vIn; vc=vc?Math.min(vc,t):t;}} return vc;}
// sweet-spot run-in speed: flies a rider off this lip (same gravity and air drag as the game) and finds the speed that lands a bit past the knuckle without popping, so a pop still lands in the landing
function kickSweet(o){const K=o.K; if(K.vs)return K.vs; const ax=Math.sin(o.rot), az=Math.cos(o.rot), P=u=>[o.x+ax*u,o.z+az*u], hb=u=>{const [x,z]=P(u); return H(x,z)-editH(x,z)-parkH(x,z);}, hf=u=>{const [x,z]=P(u); return H(x,z);};
  const sl=(hb(K.Lt+0.5)-hb(K.Lt-1.5))/2, m=sl+2*K.lip/K.Lt, c=1/Math.hypot(1,m), y0=hb(K.Lt)+K.lip, kn=K.Lt+K.Lw+K.gap, want=kn+Math.min(K.land*0.35,1.5+K.land*0.2);
  const fly=v=>{let u=K.Lt,y=y0,vu=v*c,vy=v*m*c; const h=1/120; for(let t=0;t<6;t+=h){const sp=Math.hypot(vu,vy), d=dragK()*sp*h; vu-=vu*d; vy-=vy*d+g*h; u+=vu*h; y+=vy*h; if(u>K.Lt+K.Lw&&y<=hf(u))return u;} return u;};
  let lo=2,hi=35; for(let i=0;i<30;i++){const mid=(lo+hi)/2; if(fly(mid)<want)lo=mid; else hi=mid;}
  const vLip=(lo+hi)/2, drop=hb(-2)-hb(K.Lt); K.vs=Math.sqrt(Math.max(1,vLip*vLip+2*g*(K.lip-drop)))*1.04; return K.vs;}
function edLip(x,z){ if(!ED.grid.size)return false; const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(!l)return false;
  for(const o of l){if(o.t!=='kicker')continue; const K=o.K, [u,v]=edLocal(o,x,z); if(Math.abs(v)<K.hw&&((u>K.Lt-0.7&&u<K.Lt)||Math.abs(u-(K.Lt+K.Lw+K.gap))<0.5))return true;} return false;}

