// v29 air trick sweep (MAP=test): every trick type off Test M/L/XL at the kicker's sweet speed, through the game's own physics + drawn pose.
// MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/airtricks.mjs   env: KICK=L TRICKS=cork,rodeo DUMP=outdir (posed .ply frames
// for tools/blender/render_trick.py) FRAMES=8 VERBOSE=1
// Per trick: awarded name, crash, peak body tilt off vertical, where the head went at the peak (lateral vs back/forward, rider's takeoff frame),
// how far the hips stray from their own smooth arc (rotation about the centre of mass, not the feet), head lead into the spin, spotting
// (head facing the landing in the last 0.3 s), opening up (tuck, arms, grab, tilt to the snow in the last 0.12 s), and ski penetration after touchdown.
export default async G=>{G.FEEL.holdRot=0; /* v66: these check the old freeride-staples assist; tests/node/holdrot.mjs checks hold to rotate */const S=G.S,I=G.input,T=G.THREE;
 const fs=await import('fs'), path=await import('path'), DUMP=process.env.DUMP;
 if(DUMP&&G.loadMixamo){ // the Blender rider, as in the game (data: URIs and relative URLs need a little help in Node)
  globalThis.ProgressEvent=globalThis.ProgressEvent||class extends Event{constructor(t,o){super(t);Object.assign(this,o);}};
  const R0=globalThis.Request; globalThis.Request=class extends R0{constructor(u,o){super(typeof u==='string'?new URL(u,'http://localhost/'):u,o);}};
  const f0=globalThis.fetch; globalThis.fetch=(u,o)=>{u=u&&u.url?u.url:String(u); if(u.startsWith('data:')){const i=u.indexOf(','); return Promise.resolve(new Response(Buffer.from(u.slice(i+1),'base64')));} return f0(u,o);};
  await Promise.race([G.loadMixamo(),new Promise(r=>setTimeout(r,60000))]);}
 const W=new T.Vector3();
 const skinned=(m,i,o)=>{o.fromBufferAttribute(m.geometry.attributes.position,i); m.applyBoneTransform(i,o); return o.applyMatrix4(m.matrixWorld);};
 // .ply of everything visible on the rider and skis (world space, centred on the hips), colours = material x vertex colour, for tools/blender/render_pose.py
 const dumpPly=(dir,ctr)=>{fs.mkdirSync(dir,{recursive:true}); let k=0; G.skier.updateMatrixWorld(true);
  G.skier.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return; for(let p=o;p;p=p.parent)if(!p.visible)return;
   const g=o.geometry, P=g.attributes.position, C=g.attributes.color, mat=Array.isArray(o.material)?o.material[0]:o.material; if(!mat||!mat.color||mat.transparent&&mat.opacity<0.3)return;
   const col=mat.color, n=P.count, idx=g.index?g.index.array:null, nt=Math.floor((idx?(g.drawRange&&g.drawRange.count<idx.length?g.drawRange.count:idx.length):n)/3); if(n>200000)return;
   const vs=[]; for(let i=0;i<n;i++){if(o.isSkinnedMesh)skinned(o,i,W);else W.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld); W.sub(ctr);
    vs.push(`${W.x.toFixed(4)} ${W.y.toFixed(4)} ${W.z.toFixed(4)} ${Math.round(255*Math.min(1,col.r*(C?C.getX(i):1)))} ${Math.round(255*Math.min(1,col.g*(C?C.getY(i):1)))} ${Math.round(255*Math.min(1,col.b*(C?C.getZ(i):1)))}`);}
   const f_=[]; for(let t=0;t<nt;t++){const a=idx?idx[3*t]:3*t,b=idx?idx[3*t+1]:3*t+1,c=idx?idx[3*t+2]:3*t+2; f_.push(`3 ${a} ${b} ${c}`);}
   fs.writeFileSync(path.join(dir,`${String(k++).padStart(3,'0')}_${(o.name||'part').replace(/\W/g,'')}_r${Math.round((mat.roughness??0.6)*100)}.ply`),
    `ply\nformat ascii 1.0\nelement vertex ${n}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${nt}\nproperty list uchar int vertex_indices\nend_header\n${vs.join('\n')}\n${f_.join('\n')}\n`);});}; G.start('park'); globalThis.__hold=true; let why='',last=''; G.BUS.on('crash',e=>why=e.why); G.BUS.on('trick',e=>last=e.name);
 const V=new T.Vector3(), V2=new T.Vector3(), Q=new T.Quaternion(), R=G.rider;
 // trick inputs, by distance r to the lip (m, <0 = run-in) and airborne: wind = crouch+lean on the run-in, lip = what you hold as you leave, air = in the air
 const TR={
  straight:{},
  safety:{grab:1},
  '360':{wind:-0.3},
  '720':{wind:-0.6},
  '1080':{wind:-1,lipL:-1,tuck:1},
  backflip:{lipF:-1},
  frontflip:{lipF:1},
  cork:{wind:-0.5,lipL:-0.5,lipF:-1},
  bio:{wind:-0.5,lipL:-0.5,lipF:1},
  rodeo:{wind:-0.4,lipF:-1},
  misty:{wind:-0.4,lipF:1},
  'cork-grab':{wind:-0.5,lipL:-0.5,lipF:-1,grab:1},
  'cork-right':{wind:0.5,lipL:0.5,lipF:-1},
  dub:{wind:-1,lipL:-1,lipF:-1,hold:0.25,tuck:1},
  'dub-grab':{wind:-1,lipL:-1,lipF:-1,hold:0.25,tuck:1,grab:1}};
 const only=(process.env.TRICKS||'').split(',').filter(Boolean), kick=(process.env.KICK||'M,L,XL').split(',');
 const prim=v=>v==null||typeof v!=='object'; const S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];
 const bone=n=>R.mix&&R.mix.b[n]?R.mix.b[n].getWorldPosition(new T.Vector3()):null;
 const headW=()=>bone('Head')||R.headG.getWorldPosition(new T.Vector3()), hipW=()=>bone('Hips')||R.pelvis.getWorldPosition(new T.Vector3());
 const out=[], res=[];
 for(const kn of kick)for(const [tn,tr] of Object.entries(TR)){if(only.length&&!only.includes(tn))continue;
  const k=G.ED.objs.find(o=>o.name==='Test '+kn); if(!k)continue; const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot), rx=cz, rz=-sx; // rider's +x (left) at takeoff
  for(const k2 of Object.keys(S))if(prim(S[k2])&&!(k2 in S0))delete S[k2]; Object.assign(S,S0); S.fluid=null;
  const v0=K.vSweet||K.vIn||14, u0=-40; S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*v0,0,cz*v0); S.ground=true; S.crashed=0;
  Object.assign(S,{spin:0,flip:0,spinV:0,flipV:0,yawRate:0,wind:0,popQ:0,crouch:0,crouchHeld:false,holdT:0,lipTO:false,airT:0,sink:0,squash:0,flexV:0,flex:0,overT:0,wobT:0,sinceLand:5,revT:0,grab:null,airGrab:null,grabAmt:0,cork:0,lean:0,fore:0});
  why=''; last=''; Object.assign(I,{lean:0,fore:0,crouch:false,grab:false});
  let tdTilt=null, lastRot=0, to=null, air=0, ld=null, peak=0, peakHead=null, hips=[], frames=[], leadS=0, leadN=0, spotE=[], openC=null, after=-1, pen=-9, tl0=null, minC=9, maxC=0; const dt=1/240;
  for(let i=0;i<240*9;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz, r=u-K.Lt;
   if(to==null){const run=r>-7&&r<-0.4; I.crouch=!!(tr.wind||tr.lipL||tr.lipF||true)&&run&&S.ground; I.lean=tr.wind&&r>-7&&r<-1.2?tr.wind:r>=-1.2&&r<1?(tr.lipL||0):0; I.fore=r>-1.2&&r<1?(tr.lipF||0):0;}
   else if(ld==null){const tl=S.tLand||1, hold=air<(tr.hold||0); I.crouch=!!tr.tuck&&air>0.15&&tl>0.35; I.lean=hold?tr.lipL:tl>0.3?(tr.airL||0):0; I.fore=hold?tr.lipF:tl>0.3&&air<0.6?(tr.airF||0):0; I.grab=!!tr.grab&&air>0.2&&tl>0.25;}
   else Object.assign(I,{lean:0,fore:0,crouch:false,grab:false});
   const g0=S.ground; G.step(dt); G.upd(dt); G.skier.updateMatrixWorld(true);
   if(g0&&!S.ground&&to==null&&r>-3){to={u,v:S.vel.length()};}
   if(!S.ground&&to!=null&&ld==null){air+=dt; const up=V.set(0,1,0).applyQuaternion(G.skier.quaternion), tilt=Math.acos(Math.max(-1,Math.min(1,up.y)))*57.3;
     const h=hipW(), hd=headW(); hips.push([air,h.x,h.y,h.z]); minC=Math.min(minC,(S.fluid||{}).c??9); maxC=Math.max(maxC,(S.fluid||{}).c??0);
     if(tilt>peak){peak=tilt; const d=V2.subVectors(hd,h); peakHead=[(d.x*rx+d.z*rz)*Math.sign(S.spin||1),d.y,d.x*sx+d.z*cz];}
     // head lead: the head's facing vs the chest's, about the body's long axis, signed by the spin
     if(Math.abs(S.spinR||0)>2&&(S.tLand||1)>0.4){const hq=(R.mix?R.mix.b.Head:R.headG).getWorldQuaternion(new T.Quaternion()), cq=(R.mix?R.mix.b.Spine2:R.torso).getWorldQuaternion(Q); const hf=new T.Vector3(0,0,1).applyQuaternion(hq), cf=new T.Vector3(0,0,1).applyQuaternion(cq), ax=new T.Vector3(0,1,0).applyQuaternion(cq);
       hf.addScaledVector(ax,-hf.dot(ax)); cf.addScaledVector(ax,-cf.dot(ax)); const a=Math.atan2(V.crossVectors(cf,hf).dot(ax),cf.dot(hf)); leadS+=a*Math.sign(S.spinR); leadN++;}
     // spotting: in the last 0.3 s the face points toward the landing (horizontal angle between the face and the line of travel)
     const tl=S.tLand||1; if(tl<0.3&&tl>0.05){const hf=new T.Vector3(0,0,1).applyQuaternion((R.mix?R.mix.b.Head:R.headG).getWorldQuaternion(new T.Quaternion())); const vh=Math.hypot(S.vel.x,S.vel.z); const a=Math.acos(Math.max(-1,Math.min(1,(hf.x*S.vel.x+hf.z*S.vel.z)/(Math.hypot(hf.x,hf.z)*vh+1e-6))))*57.3; spotE.push(a);}
     if(tl<0.12&&openC==null){const B=S.fluid||{}; const e=1.2,lx=S.landX,lz=S.landZ, nn=new T.Vector3(-(G.H(lx+e,lz)-G.H(lx-e,lz))/(2*e),1,-(G.H(lx,lz+e)-G.H(lx,lz-e))/(2*e)).normalize(); openC={c:B.c,ar:B.ar,grab:S.grabVis??S.grabAmt,tilt:Math.acos(Math.max(-1,Math.min(1,up.dot(nn))))*57.3, rem:Math.max(Math.abs(S.flip-2*Math.PI*Math.round(S.flip/(2*Math.PI))),Math.abs(S.spin-Math.PI*Math.round(S.spin/Math.PI)))*57.3};}
     {const e=1.2,lx=S.landX,lz=S.landZ, nn=new T.Vector3(-(G.H(lx+e,lz)-G.H(lx-e,lz))/(2*e),1,-(G.H(lx,lz+e)-G.H(lx,lz-e))/(2*e)).normalize(); tdTilt=Math.acos(Math.max(-1,Math.min(1,up.dot(nn))))*57.3; const fr=Math.abs(S.flipR||0)+Math.abs(S.spinR||0); if(fr>0.6)lastRot=air;}
     if(process.env.VERBOSE&&i%24===0)console.log(`  t ${air.toFixed(2)} tl ${(S.tLand||0).toFixed(2)} grab ${(S.grabAmt||0).toFixed(2)} vis ${(S.grabVis||0).toFixed(2)} ${S.grab?S.grab.type||S.grab:''}/${S.airGrab||''} c ${((S.fluid||{}).c||0).toFixed(2)} tk ${((S.fluid||{}).tk||0).toFixed(2)} shT ${((S.fluid||{}).shT||0).toFixed(2)} shO ${((S.fluid||{}).shO||0).toFixed(2)} spinR ${(S.spinR||0).toFixed(1)} spin ${(S.spin*57.3).toFixed(0)} shS ${(S.shS||1).toFixed(2)} cr ${(S.crouch||0).toFixed(2)} tuck ${S.airTuck?1:0}`);
     if(DUMP){const nf=+process.env.FRAMES||8, tot=air+Math.max(0,S.tLand||0), want=frames.length/(nf-1)*tot; if(frames.length<nf&&air>=want-1e-9){frames.push(air);
       dumpPly(path.join(DUMP,`${kn}_${tn}`,String(frames.length).padStart(2,'0')),hipW());}}}
   if(!g0&&S.ground&&to!=null&&air>0.2&&ld==null){ld={u,spin:S.spin*57.3,flip:S.flip*57.3}; after=0;}
   if(after>=0){after+=dt; if(after<0.6&&!S.crashed){for(const m of G.rider.skis){const a=m.geometry.attributes.position; for(let j=0;j<a.count;j+=Math.max(1,Math.floor(a.count/80))){V.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld); pen=Math.max(pen,G.H(V.x,V.z)+0.02-V.y);}}} if(after>1.2)break;}
  }
  // hips vs their own smooth arc: fit a parabola to the hip path (x,z linear, y quadratic in t) and take the worst miss
  let arc=0; if(hips.length>8){const n=hips.length, fit=(col,deg)=>{const A=[],b=[]; for(const h of hips){const t=h[0]; A.push(deg===2?[1,t,t*t]:[1,t]); b.push(h[col]);} const m=A[0].length, M=Array.from({length:m},()=>new Array(m).fill(0)), y=new Array(m).fill(0);
     for(let r=0;r<A.length;r++)for(let a=0;a<m;a++){y[a]+=A[r][a]*b[r]; for(let c=0;c<m;c++)M[a][c]+=A[r][a]*A[r][c];}
     for(let a=0;a<m;a++){let p=a; for(let r=a+1;r<m;r++)if(Math.abs(M[r][a])>Math.abs(M[p][a]))p=r; [M[a],M[p]]=[M[p],M[a]]; [y[a],y[p]]=[y[p],y[a]]; for(let r=0;r<m;r++)if(r!==a){const f=M[r][a]/M[a][a]; for(let c=a;c<m;c++)M[r][c]-=f*M[a][c]; y[r]-=f*y[a];}}
     return y.map((v,a)=>v/M[a][a]);};
   const cx=fit(1,1), cy=fit(2,2), cz2=fit(3,1); const cut=Math.floor(n*0.12); for(let j=cut;j<n-cut;j++){const [t,x,y,z]=hips[j]; arc=Math.max(arc,Math.hypot(x-cx[0]-cx[1]*t,y-cy[0]-cy[1]*t-cy[2]*t*t,z-cz2[0]-cz2[1]*t));}}
  const spot=spotE.length?spotE.reduce((a,b)=>a+b,0)/spotE.length:null;
  const r={tdTilt,doneAt:lastRot/Math.max(0.01,air),kick:kn,trick:tn,name:last,crash:S.crashed>0?why||'crash':'',air,peak,peakHead,arc,lead:leadN?leadS/leadN*57.3:null,spot,open:openC,pen,minC,maxC};
  res.push(r);
  out.push(`${('Test '+kn).padEnd(8)} ${tn.padEnd(10)} ${(last||'-').padEnd(24)} ${r.crash?'CRASH '+r.crash.padEnd(22):'landed'.padEnd(28)} air ${air.toFixed(2)} tilt ${peak.toFixed(0).padStart(3)}° head@peak ${peakHead?peakHead.map(v=>v.toFixed(2)).join('/'):'-'} hipArc ${(arc*100).toFixed(0).padStart(3)} cm lead ${r.lead==null?'  -':r.lead.toFixed(0).padStart(3)}° spot ${spot==null?' -':spot.toFixed(0).padStart(3)}° open c ${openC?openC.c.toFixed(2):'-'} ar ${openC?openC.ar.toFixed(2):'-'} grab ${openC?(+openC.grab).toFixed(2):'-'} tilt ${openC?openC.tilt.toFixed(0):'-'}° rem ${openC&&openC.rem!=null?openC.rem.toFixed(0):'-'}° touch ${tdTilt==null?'-':tdTilt.toFixed(0)}° done@${r.doneAt.toFixed(2)} rot ${ld?ld.spin.toFixed(0)+'/'+ld.flip.toFixed(0):'-'} pen ${(pen*100).toFixed(0)} cm`);
 }
 console.log(out.join('\n'));
 if(process.env.JSON)(await import('fs')).writeFileSync(process.env.JSON,JSON.stringify(res,null,1));
 return true;};
