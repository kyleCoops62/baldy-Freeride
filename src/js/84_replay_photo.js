// ---------- REPLAY (Y) + PHOTO MODE (O) + crash slow-mo ----------
// Replay plays back the last REPLAY.seconds from the recorder in 50_systems (body pose included) with three cameras:
// 1 drone (follows and slowly circles), 2 trackside (a fixed camera beside your line, moved on like a TV crew), 3 chase.
// Space pause · ←/→ scrub · ↑/↓ speed · 1-3 camera · Y or Esc back to riding (the run carries on where you left it).
// Photo mode freezes the world: WASD fly, drag to look, Q/E down/up, wheel = zoom, H hides the hints, Enter saves a PNG.
const RP={on:false,t:0,speed:0.5,paused:false,cam:0,side:null,orbit:0,len:0,camPos:new THREE.Vector3(),camLook:new THREE.Vector3(),init:false};
const PH={on:false,yaw:0,pitch:0,pos:new THREE.Vector3(),fov:60,drag:null,keys:new Set(),hide:false};
const RPF=REPLAY.stride||10;
let rpEl=null;
function rpHud(txt){if(!rpEl){rpEl=document.createElement('div'); rpEl.id='rphud'; rpEl.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:40;padding:8px 14px;background:rgba(15,27,42,.82);color:#f3efe6;font:600 13px/1.4 var(--mono,monospace);border:2px solid #f3efe6;letter-spacing:.02em;pointer-events:none;text-align:center;white-space:pre'; document.body.appendChild(rpEl);}
  rpEl.textContent=txt; rpEl.hidden=!txt;}
// one recorded frame, interpolated: i = seconds back from the newest frame
const _rpq=new THREE.Quaternion(), _rpq1=new THREE.Quaternion(), _rpv=new THREE.Vector3(), _rpv1=new THREE.Vector3();
function rpSample(back,out){const n=REPLAY.count||0; const f=Math.min(n-1.001,Math.max(0,back*REPLAY.hz)), i=Math.floor(f), a=f-i, A=REPLAY.frame(i), Bf=REPLAY.frame(Math.min(n-1,i+1));
  out.pos.set(A[0]+(Bf[0]-A[0])*a,A[1]+(Bf[1]-A[1])*a,A[2]+(Bf[2]-A[2])*a); _rpq.set(A[3],A[4],A[5],A[6]); _rpq1.set(Bf[3],Bf[4],Bf[5],Bf[6]); out.q.copy(_rpq).slerp(_rpq1,a);
  const L=(k)=>RPF>k?A[k]+(Bf[k]-A[k])*a:0; out.speed=L(7); out.air=L(9)>0.5; out.lean=L(10); out.fore=L(11); out.c=RPF>12?L(12):(A[8]?0.8:0.3); out.grab=L(13); out.grabT=RPF>14?Math.round(A[14]):0; out.skiRoll=L(15); out.vlean=L(16); out.dy=RPF>17?L(17):0; out.pst=L(18); const hd=RPF>19?A[19]+(Bf[19]-A[19])*a:0; out.hdr=Math.abs(hd); out.hdS=Math.sign(A[19]||Bf[19]||1); if(!out.hdP)out.hdP=new THREE.Vector3(); out.hdP.set(L(20),L(21),L(22));
  out.seat=RPF>23?A[23]:0; if(out.seat){const C=Bf[23]===A[23]||(A[23]>0&&Bf[23]>0)?a:0; out.seatX=A[31]; (out.cpos||(out.cpos=new THREE.Vector3())).set(A[24]+(Bf[24]-A[24])*C,A[25]+(Bf[25]-A[25])*C,A[26]+(Bf[26]-A[26])*C);
    _rpq.set(A[27],A[28],A[29],A[30]); _rpq1.set(Bf[27],Bf[28],Bf[29],Bf[30]); (out.cq||(out.cq=new THREE.Quaternion())).copy(_rpq).slerp(_rpq1,C);} if(typeof airPlay==='function')out.trk=airPlay(A,Bf,a,out.trk||{}); return out;}
// the chair or gondola cabin you rode, drawn at its recorded place (the live one has moved on since)
const RPG={chair:null,chair6:null,cab:null};
function rpGhost(s){ const want=s&&s.seat?(s.seat<0?'cab':s.seatX>=10?'chair6':'chair'):null; /* seatX >= 10: you rode a six-pack (59 liftMySeat) */
  if(want&&!RPG[want]){const g=new THREE.Group(), CM=_chairModel&&(_chairModel[want==='chair6'?6:4]||_chairModel[4]), parts=want==='cab'?[_cabs]:(CM?CM.A.hi:[_chairs]); for(const m of parts){const o=new THREE.Mesh(m.geometry,m.material); o.castShadow=true; g.add(o);} scene.add(g); RPG[want]=g;}
  for(const k of ['chair','chair6','cab'])if(RPG[k])RPG[k].visible=k===want;
  if(want){RPG[want].position.copy(s.cpos); RPG[want].quaternion.copy(s.cq);}}
const _rps={pos:new THREE.Vector3(),q:new THREE.Quaternion()}, _rps2={pos:new THREE.Vector3(),q:new THREE.Quaternion()};
function rpOpen(){if(!running||(REPLAY.count||0)<REPLAY.hz)return flash('Nothing to replay yet','Ride for a few seconds first',1500); RP.on=true; RP.len=(REPLAY.count-1)/REPLAY.hz; RP.t=Math.min(RP.len,FEEL.rpBack); RP.paused=false; RP.side=null; RP.init=false;
  RP.saved={pos:skier.position.clone(),q:skier.quaternion.clone()}; head.visible=goggles.visible=true; camera.layers.enable(3); if(typeof fishPass!=='undefined'&&fishPass)fishPass.enabled=false; document.body.classList.add('replaying');}
function rpClose(){if(RP.auto){RP.cam=RP.camPrev??RP.cam; RP.speed=RP.speedPrev??RP.speed;} RP.auto=false; if(RP.rec&&recM){RP.rec=false; toggleRec();} RP.on=false; PH.keys.clear(); rpHud(''); document.body.classList.remove('replaying'); camInit=false; hcInit=false; if(RP.saved){skier.position.copy(RP.saved.pos); skier.quaternion.copy(RP.saved.q);} rpGhost(null); skier.visible=!(LR.on&&!LR.wait&&LR.r&&LR.r.gond); if(!LR.on||LR.wait)liftUnseat(); if(typeof fishPass!=='undefined'&&fishPass)fishPass.enabled=camMode===1&&CAM.fisheye>0.01; last=performance.now();}
const GRABN=Object.keys(GRABT);
const _rpRB=new THREE.Vector3();
function rpFrame(dt){
  if(!RP.paused){RP.t-=dt*RP.speed; if(RP.t<0){RP.t=0; RP.paused=true; if(RP.rec&&recM){RP.rec=false; toggleRec();}}}
  if(PH.keys.has('ArrowLeft'))RP.t=Math.min(RP.len,RP.t+dt*1.5); if(PH.keys.has('ArrowRight'))RP.t=Math.max(0,RP.t-dt*1.5);
  const s=rpSample(RP.t,_rps); skier.position.copy(s.pos); skier.position.y+=s.dy; if(s.trk&&s.trk.pvx!=null){skier.position.x+=s.trk.pvx; skier.position.z+=s.trk.pvz;} /* the air pivot (53_air_tricks) */ skier.quaternion.copy(s.q); rpGhost(s); skier.visible=s.seat>=0; // dy: the snow offset + edge lift the live frame added (was riding 2+ cm into the snow)
  if(s.seat>0)liftSeatPose(rider,s.seat,performance.now()/1000,dt,s.seatX); // on a chair: the seated ride, as you sat it
  else if(!s.seat){ liftUnseat();
  const B={c:s.c,fore:s.fore,lean:s.lean,ang:FEEL.angul,tw:-s.lean*0.25,sw:0,ar:s.air?0.6:0,pole:-1,wob:0,Lz:0,hx:s.lean,ch:s.lean,hd:0,skiRoll:s.skiRoll,vlean:s.vlean,pst:s.pst,hdr:s.hdr,hdS:s.hdS,hdP:s.hdP}; if(s.trk&&s.trk.tw!=null)Object.assign(B,s.trk); // the trick body as you rode it (53_air_tricks) // skiRoll: the extra ski roll you had (knees and ankles), vlean: foot leveling
  poseRider(rider,Math.min(1.15,Math.max(s.c,s.grab)),s.fore,s.lean,performance.now()/1000,s.grab>0.05?{type:GRABN[s.grabT]||'Mute',amt:s.grab}:null,B); ragReplay(RP.t,_rpRB.set(s.pos.x,s.pos.y+s.dy,s.pos.z)); /* v95: a ragdoll crash plays back as it fell (61c) */ driveMix(rider); clothStep(rider,dt);
  {const e=Math.min(1,Math.max(0,(Math.abs(s.vlean)-0.25)/0.4))*Math.min(1,Math.max(0,(s.speed-3)/6)); skiDent(s.pos.x,s.pos.z,s.air?0:0.01*(FEEL.carveDepth+Math.max(0,FEEL.bite||0))*Math.min(2,FEEL.carveGroove)*e);} } // skis ride in the trench they cut
  // travel direction from the path a little later
  const s2=rpSample(Math.max(0,RP.t-0.25),_rps2); _rpv.subVectors(s2.pos,s.pos); _rpv.y=0; if(_rpv.lengthSq()<1e-4)_rpv.set(Math.sin(S.psi),0,Math.cos(S.psi)); _rpv.normalize();
  const tgt=_rpv1.copy(s.pos).add(new THREE.Vector3(0,0.9,0)); let want=null, k=Math.min(1,dt*3.5);
  if(RP.cam===0){RP.orbit+=dt*0.22*RP.speed; const a=Math.atan2(_rpv.x,_rpv.z)+Math.PI*0.85+Math.sin(RP.orbit)*0.9, r=7+Math.max(0,s.speed-8)*0.18;
    want=new THREE.Vector3(s.pos.x+Math.sin(a)*r,s.pos.y+3.2+(s.air?1.5:0),s.pos.z+Math.cos(a)*r);}
  else if(RP.cam===1){if(!RP.side||RP.side.distanceTo(s.pos)>45||!RP.init){const ahead=rpSample(Math.max(0,RP.t-1.4),{pos:new THREE.Vector3(),q:new THREE.Quaternion()}).pos, sx=-_rpv.z, sz=_rpv.x, side=(Math.random()<0.5?1:-1)*14;
      RP.side=new THREE.Vector3(ahead.x+sx*side,0,ahead.z+sz*side); RP.side.y=H(RP.side.x,RP.side.z)+1.6; RP.init=false;} want=RP.side; k=1;}
  else {want=new THREE.Vector3(s.pos.x-_rpv.x*6,s.pos.y+2.4,s.pos.z-_rpv.z*6); k=Math.min(1,dt*6);}
  const gy=H(want.x,want.z)+0.8; if(want.y<gy)want.y=gy;
  if(!RP.init){RP.camPos.copy(want); RP.camLook.copy(tgt); RP.init=true;} else {RP.camPos.lerp(want,k); RP.camLook.lerp(tgt,Math.min(1,dt*8));}
  camera.position.copy(RP.camPos); camera.lookAt(RP.camLook); {const fv=RP.cam===1?Math.max(24,Math.min(60,900/RP.camPos.distanceTo(tgt))):55; if(camera.fov!==fv){camera.fov=fv; camera.updateProjectionMatrix();}}
  sun.position.copy(s.pos).addScaledVector(SUNDIR,200); sun.target.position.copy(s.pos); updateChunks(dt,camera.position.x,camera.position.z); if(patch.mesh)updatePatch(s.pos.x,s.pos.z);
  if(RP.rec){rpHud(''); return;} // recording the replay: a clean picture
  if(RP.auto){ if(RP.paused||RP.t<=(RP.autoEnd||0)){rpClose(); return;} rpHud(`CRASH REPLAY  ${RP.speed}x\nany key to skip`); return;}
  rpHud(`REPLAY  ${['drone','trackside','chase'][RP.cam]}  ${RP.speed}x  -${RP.t.toFixed(1)} s${RP.paused?'  paused':''}\n1-3 camera · Space pause · ←/→ scrub · ↑/↓ speed · V save as clip · Y back to riding`);
}
// ---- photo mode ----
function phOpen(){if(!running)return; PH.on=true; PH.pos.copy(camera.position); const e=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ'); PH.yaw=e.y; PH.pitch=e.x; PH.fov=camera.fov; PH.hide=false;
  head.visible=goggles.visible=true; camera.layers.enable(3); if(typeof fishPass!=='undefined'&&fishPass)fishPass.enabled=false; document.body.classList.add('photo');}
function phClose(){PH.on=false; if(typeof dofPass!=='undefined'&&dofPass)dofPass.enabled=false; rpHud(''); document.body.classList.remove('photo','photo-clean'); camInit=false; hcInit=false; if(typeof fishPass!=='undefined'&&fishPass)fishPass.enabled=camMode===1&&CAM.fisheye>0.01; last=performance.now();}
function phFrame(dt){const k=PH.keys, sp=(k.has('ShiftLeft')||k.has('ShiftRight')?14:4)*dt, f=new THREE.Vector3(-Math.sin(PH.yaw)*Math.cos(PH.pitch),Math.sin(PH.pitch),-Math.cos(PH.yaw)*Math.cos(PH.pitch)), r=new THREE.Vector3(Math.cos(PH.yaw),0,-Math.sin(PH.yaw));
  if(k.has('KeyW'))PH.pos.addScaledVector(f,sp); if(k.has('KeyS'))PH.pos.addScaledVector(f,-sp); if(k.has('KeyD'))PH.pos.addScaledVector(r,sp); if(k.has('KeyA'))PH.pos.addScaledVector(r,-sp); if(k.has('KeyE'))PH.pos.y+=sp; if(k.has('KeyQ'))PH.pos.y-=sp;
  const gy=H(PH.pos.x,PH.pos.z)+0.15; if(PH.pos.y<gy)PH.pos.y=gy;
  camera.position.copy(PH.pos); camera.quaternion.setFromEuler(new THREE.Euler(PH.pitch,PH.yaw,0,'YXZ')); if(camera.fov!==PH.fov){camera.fov=PH.fov; camera.updateProjectionMatrix();}
  // v78 depth of field (roadmap 'DOF'): focus stays on your rider; F toggles, [ and ] open or close the aperture
  if(dofPass){const on=(PH.dof??0)>0; dofPass.enabled=on; if(on){const u=dofPass.uniforms||dofPass.materialBokeh.uniforms, d=camera.position.distanceTo(skier.position); u.focus.value=d; u.aperture.value=PH.dof*0.00006; u.maxblur.value=0.006+0.004*PH.dof;}}
  updateChunks(dt,camera.position.x,camera.position.z);
  rpHud(PH.hide?'':`PHOTO  zoom ${Math.round(PH.fov)}°\nWASD fly · drag look · Q/E down/up · wheel zoom · H hide · F depth of field${(PH.dof??0)>0?' '+PH.dof.toFixed(1)+' ([ ])':''} · Enter save · O back`);}
function phSave(){rpHud(''); if(composer)composer.render(); else renderer.render(scene,camera);
  renderer.domElement.toBlob(b=>{if(!b)return; const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='baldy-photo-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); flash('Photo saved','',1200);},'image/png');}
addEventListener('keydown',e=>{
  if(ED.on||e.repeat&&!['ArrowUp','ArrowDown'].includes(e.code))return;
  if(PH.on){PH.keys.add(e.code); if(e.code==='KeyO'||e.code==='Escape'){phClose(); e.preventDefault(); e.stopImmediatePropagation();} else if(e.code==='KeyH'){PH.hide=!PH.hide; document.body.classList.toggle('photo-clean',PH.hide); e.stopImmediatePropagation();} else if(e.code==='Enter'){phSave(); e.stopImmediatePropagation();} else if(e.code==='KeyF'){PH.dof=(PH.dof??0)>0?0:2; e.stopImmediatePropagation();} else if(e.code==='BracketRight'){PH.dof=Math.min(6,(PH.dof||0)+0.5); e.stopImmediatePropagation();} else if(e.code==='BracketLeft'){PH.dof=Math.max(0,(PH.dof||0)-0.5); e.stopImmediatePropagation();} else e.stopImmediatePropagation(); return;}
  if(RP.on&&RP.auto){rpClose(); e.preventDefault(); e.stopImmediatePropagation(); return;} // v73 crash replay: any key skips it
  if(RP.on){PH.keys.add(e.code); if(e.code==='KeyY'||e.code==='Escape'){rpClose(); e.preventDefault();} else if(e.code==='Space'){RP.paused=!RP.paused; if(!RP.paused&&RP.t<=0)RP.t=Math.min(RP.len,FEEL.rpBack);} else if(e.code==='ArrowUp')RP.speed=Math.min(2,[0.1,0.25,0.5,1,2].find(v=>v>RP.speed)||2); else if(e.code==='ArrowDown')RP.speed=[2,1,0.5,0.25,0.1].find(v=>v<RP.speed)||0.1; else if(e.code==='KeyV'){if(recM){RP.rec=false; toggleRec();} else {RP.rec=true; RP.paused=false; if(RP.t<=0.05)RP.t=Math.min(RP.len,FEEL.rpBack); toggleRec();}} else if(/^Digit[123]$/.test(e.code)){RP.cam=+e.code[5]-1; RP.init=false; RP.side=null;}
    e.preventDefault(); e.stopImmediatePropagation(); return;}
  if(!running||paused)return;
  if(e.code==='KeyY'){rpOpen(); e.stopImmediatePropagation();} else if(e.code==='KeyO'){phOpen(); e.stopImmediatePropagation();}
},true);
addEventListener('keyup',e=>PH.keys.delete(e.code),true);
addEventListener('pointerdown',e=>{if(PH.on&&e.target===renderer.domElement)PH.drag=[e.clientX,e.clientY];});
addEventListener('pointermove',e=>{if(PH.on&&PH.drag){PH.yaw-=(e.clientX-PH.drag[0])*0.004; PH.pitch=Math.max(-1.5,Math.min(1.5,PH.pitch-(e.clientY-PH.drag[1])*0.004)); PH.drag=[e.clientX,e.clientY];}});
addEventListener('pointerup',()=>{PH.drag=null;});
addEventListener('wheel',e=>{if(PH.on){PH.fov=Math.max(12,Math.min(100,PH.fov+e.deltaY*0.03));}},{passive:true});
// crash slow-mo: the world drops to FEEL.crashSlow for a moment so you see the wipeout
BUS.on('crash',()=>{if(FEEL.crashSlow<0.99)S.crashSlowT=FEEL.crashSlowLen;});

// v73 crash replay (roadmap "skippable slow-mo replay"): after a big wipeout (fast, tumbling, or a yard sale), once you're up the replay
// opens on its own at FEEL.crashReplaySpeed from a trackside camera, starting just before the crash, and ends by itself when it reaches
// the moment you got up. Any key skips it. FEEL.crashReplay 0 = never; 1 = big crashes only; 2 = every crash.
const CRR={t0:0,big:false,pending:false};
BUS.on('crash',()=>{CRR.t0=performance.now(); CRR.big=S.vel.length()>11||Math.abs(S.spinV||0)>3; CRR.pending=FEEL.crashReplay>0;});
BUS.on('yardsale',()=>{CRR.big=true;});
BUS.on('getup',()=>{ if(!CRR.pending)return; CRR.pending=false; if(!(FEEL.crashReplay>=2||CRR.big)||RP.on||PH.on||!running)return;
  const back=(performance.now()-CRR.t0)/1000+0.8; setTimeout(()=>{ if(RP.on||PH.on||!running||paused)return; rpOpen(); if(!RP.on)return;
    RP.auto=true; RP.t=Math.min(RP.len,back); RP.camPrev=RP.cam; RP.speedPrev=RP.speed; RP.speed=FEEL.crashReplaySpeed; RP.autoEnd=Math.max(0,RP.t-2.8); /* the hit and the first tumble: 2.8 s of the crash */ RP.cam=1; RP.init=false; RP.side=null;},250);});
