// ---------- JUMP CUSTOMIZER: every kicker number grouped, presets, and a live flight preview (F4 editor, select a kicker; J while riding opens the jump ahead) ----------
// The preview flies a rider off the lip with the game's own gravity, drag and pop: straight at the sweet-spot speed (green), fully popped (blue),
// and fully popped at the speed check's speed + JC.over (orange, too fast). Each arc reports air time, peak height and how hard it lands
// (equivalent fall height: the drop you would feel landing on flat ground; under 1.5 m reads as smooth).
const JC={over:2, popCrouch:1, spring:1.25, lines:[], groups:[['Takeoff',['lip','ang']],['Deck + knuckle',['gap','width','knuckle']],['Landing',['landAng','straight','bottom','cut','cutRun']],['Run-in speed check',['vIn','auto']],['Side walls',['wallAng']]],
  presets:{'Small':{lip:1.6,ang:24,gap:5,width:9},'Medium':{lip:2.6,ang:27,gap:9,width:12},'Large':{lip:3.6,ang:30,gap:13,width:14},'XL':{lip:4.6,ang:32,gap:17,width:16},'Pro 20 m':{lip:5.2,ang:33,gap:20,width:18},'Step-down (flat lip)':{lip:1.2,ang:18,gap:3,width:10}}};
// flight off kicker o at lip speed v (m/s along the lip) with a pop of `pop` m/s square to the flight; returns {pts,air,peak,land,efh}
function jcFly(o,v,pop){const K=o.K, ax=Math.sin(o.rot), az=Math.cos(o.rot), P=u=>[o.x+ax*u,o.z+az*u], hb=u=>{const [x,z]=P(u); return H(x,z)-editH(x,z)-parkH(x,z);};
  const sl=(hb(K.Lt+0.5)-hb(K.Lt-1.5))/2, m=sl+2*K.lip/K.Lt, c=1/Math.hypot(1,m);
  let u=K.Lt, y=hb(K.Lt)+K.lip, vu=v*c-pop*m*c, vy=v*m*c+pop*c, t=0, peak=-1e9; const pts=[], h=1/120, y0=y;
  for(;t<7;t+=h){const sp=Math.hypot(vu,vy), d=dragK()*sp*h; vu-=vu*d; vy-=vy*d+g*h; u+=vu*h; y+=vy*h; peak=Math.max(peak,y-y0);
    if(pts.length===0||t%0.05<h){const [x,z]=P(u); pts.push(new THREE.Vector3(x,y,z));}
    const [x,z]=P(u); if(u>K.Lt+K.Lw&&y<=H(x,z)){const n=normalAt(x,z,new THREE.Vector3(),1.2), vv=new THREE.Vector3(vu*ax,vy,vu*az), imp=Math.max(0,-vv.dot(n));
      pts.push(new THREE.Vector3(x,y,z)); return {pts,air:t,peak,land:u,efh:imp*imp/(2*g)};}}
  return {pts,air:t,peak,land:u,efh:99};}
// lip speed from run-in speed (same energy balance as kickSweet)
// lip speed for a run-in speed: the speed check's own tuned lip speed (K.vLip, so the straight arc matches the game), plus the extra energy of coming in faster
function jcLipV(o,vIn){const K=o.K, vs=kickSweet(o); return Math.sqrt(Math.max(1,K.vLip*K.vLip+(vIn*vIn-vs*vs)/(1.07*1.07)));}
function jcPop(){return (1.4+2.8*JC.popCrouch)*SK.pop*FEEL.pop*FEEL.lipPop*JC.spring;} // JC.spring: the ramp loads the skis, so a pop off a lip springs ~25% harder (fitted on 18 real jumps)
function jcClear(){for(const l of JC.lines){scene.remove(l); l.geometry.dispose();} JC.lines.length=0;}
function jcUpdate(o){jcClear(); const box=document.getElementById('jcread'); if(!o||o.t!=='kicker'||!ED.on){if(box)box.innerHTML=''; return;}
  o.K.vs=0; const vs=kickSweet(o), vLip=jcLipV(o,vs), K=o.K, kn=K.Lt+K.Lw+K.gap, le=kn+K.le;
  const runs=[['Straight, sweet speed',jcFly(o,vLip,0),0x2fae4a],['Full pop',jcFly(o,vLip,jcPop()),0x2b6fd6],['Full pop, '+JC.over+' m/s too fast',jcFly(o,jcLipV(o,vs+JC.over),jcPop()),0xff7a1a]];
  for(const [,r,col] of runs){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(r.pts),new THREE.LineBasicMaterial({color:col,depthTest:false,transparent:true,opacity:0.95})); l.renderOrder=999; scene.add(l); JC.lines.push(l);}
  const grade=e=>e<1.5?'smooth':e<2.5?'firm':'hard', where=u=>u<kn?'on the deck':u<kn+K.r?'on the knuckle':u<=le?'on the landing':'past the landing';
  if(box)box.innerHTML=`<p class="jcsum">Speed check ${vs.toFixed(1)} m/s (${Math.round(vs*2.237)} mph) · leaves the lip at ${vLip.toFixed(1)} m/s · landing ${(le-kn).toFixed(1)} m long</p>`+
    runs.map(([n,r,col])=>`<p><i style="background:#${col.toString(16).padStart(6,'0')}"></i><b>${n}</b> ${r.air.toFixed(2)} s air · ${r.peak.toFixed(1)} m up · lands ${(r.land-kn).toFixed(1)} m past the knuckle, ${where(r.land)} · ${r.efh.toFixed(1)} m drop (${grade(r.efh)})</p>`).join('');}
// customizer section of the editor panel for a selected kicker: presets + readout box (the rows themselves come from ED_TYPES, grouped)
function jcPanel(o,pr){const box=document.createElement('div'); box.className='jcbox';
  const ps=document.createElement('div'); ps.className='edrow jcpre'; ps.innerHTML='<span class="eyebrow">Presets</span>';
  for(const [n,v] of Object.entries(JC.presets)){const b=document.createElement('button'); b.className='ghost'; b.textContent=n; b.onclick=()=>{edPush(); Object.assign(o.p,v,{landAng:kLandAng(v.lip),cut:-1,knuckle:-1,straight:-1,bottom:-1}); edRefresh(o); edPanel();}; ps.appendChild(b);}
  const rd=document.createElement('div'); rd.id='jcread'; box.appendChild(ps); box.appendChild(rd); pr.appendChild(box); jcUpdate(o);}
// J while riding: open the editor on the nearest kicker ahead of you (within 120 m), seen from the side
function jcOpenAhead(){if(!hgt||!ED.objs)return; let best=null,bd=1e9; const fx=Math.sin(S.psi), fz=Math.cos(S.psi);
  for(const o of ED.objs){if(o.t!=='kicker')continue; const dx=o.x-S.pos.x, dz=o.z-S.pos.z, ahead=dx*fx+dz*fz, d=Math.hypot(dx,dz); if(d<120&&ahead>-20&&d<bd){bd=d;best=o;}}
  if(!best){flash('No jump ahead','Ride toward a kicker and press J, or open the editor (F4)',1800); return;}
  edEnter(); ED.sel=best; ED.tool='select'; const K=best.K, mid=K.Lt+K.Lw+K.gap*0.5, s=Math.sin(best.rot), c=Math.cos(best.rot), px=best.x+s*mid+c*(K.hw+26), pz=best.z+c*mid-s*(K.hw+26);
  ED.cam.x=px; ED.cam.z=pz; ED.cam.y=H(px,pz)+9; ED.cam.yaw=Math.atan2(best.x+s*mid-px,best.z+c*mid-pz); ED.cam.pitch=-0.18; edSelBox(); edPanel();}
