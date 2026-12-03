// carvepose (no browser): Kyle 11-26 carving body + ski edges. node tests/carvepose.mjs [src dir] from a dir with npm/package (three 0.160).
// Env FJ / SJ = JSON overrides for FEEL / SIM (37_sim_pace). Pose/edge math harness: loads 28_skis, 30_rider_model, 31_rider_pose and fluidBody from 40_body_pose of a src dir,
// then rides a steady carve and linked turns with a synthetic physics state and prints joint angles.
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url';
const SRC=process.argv[2]||path.join(path.dirname(new URL(import.meta.url).pathname),'..','src'), OUT=path.join(os.tmpdir(),'carvepose_mod.mjs'), THREEP=path.resolve('npm/package/build/three.module.js');
const rd=f=>fs.readFileSync(path.join(SRC,'js',f),'utf8');
const s36=rd('36_state_feel.js'), feelDef=s36.match(/const FEEL_DEF=\{[^;]*\};/)[0];
const s22=rd('22_trees.js'), vnoiseFn=s22.slice(s22.indexOf('function vnoise('), s22.indexOf('const CH='));
const s37=rd('37_sim_pace.js'), simDef=s37.match(/const SIM_DEF=\{[^}]*\};/)[0], simFn=s37.match(/function simF\([\s\S]*?\n/)[0]; // fluidBody paces the body by simF('body') (v63)
const s40=rd('40_body_pose.js'); const fb=s40.slice(s40.indexOf('const qSk'), s40.indexOf('function updateSkier'));
const edgeFn=(s40.match(/\/\/@harness-begin[\s\S]*?\/\/@harness-end/)||[''])[0];
const mod=`import * as THREE from '${pathToFileURL(THREEP).href}';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{} ,set:()=>true}),width:0,height:0})};
globalThis.localStorage={getItem:()=>null,setItem(){}};
const ntex=()=>null, pipeBody=()=>{}; const MAXEDGE=THREE.MathUtils.degToRad(62); ${feelDef} const FEEL=Object.assign({},FEEL_DEF); const BOOTF={arms:1}; const sysStore=(k,d)=>Object.assign({},d); ${simDef} const SIM=Object.assign({},SIM_DEF,${JSON.stringify(process.env.SJ?JSON.parse(process.env.SJ):{})}); ${simFn} let rider=null, camMode=0; const CAM={arms:0}; /* globals 31 poseRider reads (v64 chest-cam hands) */
const S={pos:new THREE.Vector3(),vel:new THREE.Vector3(),lean:0,leanV:0,fore:0,crouch:0,load:1,flex:0,ground:true,crashed:0,rail:null,squash:0,poleT:0,wobT:0,overT:0,yawRate:0,tLand:1,sinceLand:9,nb:0};
${rd('28_skis.js')}
${rd('30_rider_model.js')}
${rd('31_rider_pose.js')}
${fb}
${vnoiseFn} const GROOM=()=>1; /* 40b glideLife reads the snow: groomed corduroy here */ const normalAt=(x,z,o)=>o.set(0,1,0); /* v93 fallHold reads the slope: flat here */
${rd('40b_glide_life.js')}
${edgeFn}
export {THREE,S,FEEL,FEEL_DEF,MAXEDGE,buildRider,poseRider,fluidBody};
export const edgeStep=typeof harnessEdge==='function'?harnessEdge:null;`;
fs.writeFileSync(OUT,mod);
const G=await import(pathToFileURL(OUT).href+'?'+Date.now());
const {THREE,S,FEEL,MAXEDGE}=G; if(process.env.FJ)Object.assign(FEEL,JSON.parse(process.env.FJ)); const R=G.buildRider(); const D=180/Math.PI;
const v=new THREE.Vector3(),w=new THREE.Vector3(),up=new THREE.Vector3();
function visLeanStep(dt){ if(G.edgeStep)return G.edgeStep(dt);
  const tgt=S.lean+(S.leanV||0)*0.06, kr=420-240*Math.min(1,FEEL.loose||0), dr=2*0.8*Math.sqrt(kr), h=Math.min(dt,1/30);
  if(S.visLean===undefined){S.visLean=tgt;S.visLeanV=0;} S.visLeanV+=(kr*(tgt-S.visLean)-dr*S.visLeanV)*h; S.visLean+=S.visLeanV*h;}
function measure(B){const out={};
  const tilt=(S.visLean||0)*MAXEDGE*(FEEL.bodyTilt??0.75); out.bodyEdge=tilt*D;
  // outside leg = the leg on the high side of the tilt; lean>0 tilts so +x (left) is up -> the outside (high) leg is the left (+x) leg when lean>0
  const oSign=Math.sign(S.visLean||1)||1; const L=R.legs.find(l=>Math.sign(l.sx)===oSign), I=R.legs.find(l=>Math.sign(l.sx)!==oSign);
  for(const [nm,l] of [['o',L],['i',I]]){const A=l.ankle,K=l.knee,Hp=l.hip;
    out[nm+'Shin']=Math.atan2(K.z-A.z,K.y-A.y)*D; // forward lean of the shin from the boot's up axis (ankle flex)
    v.subVectors(Hp,K).normalize(); w.subVectors(A,K).normalize(); out[nm+'Knee']=180-Math.acos(Math.max(-1,Math.min(1,v.dot(w))))*D;
    up.set(0,1,0).applyQuaternion(R.torso.quaternion); w.subVectors(K,Hp).normalize(); out[nm+'HipFlex']=180-Math.acos(Math.max(-1,Math.min(1,up.dot(w))))*D;
    out[nm+'KneeX']=(K.x-A.x)*oSign*-1; // + = knee toward the inside of the turn
  }
  {const tq=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),tilt); const pw=R.pelvis.position.clone().applyQuaternion(tq); out.hipW=pw.x; const sp=new THREE.Vector3(0,0.5,0).applyQuaternion(R.torso.quaternion).add(R.pelvis.position).applyQuaternion(tq); out.chestW=sp.x; out.com=(0.55*R.pelvis.position.z+0.45*(R.pelvis.position.z+0.35*up.set(0,1,0).applyQuaternion(R.torso.quaternion).z));}
  out.hipY=R.pelvis.position.y; out.hipZ=R.pelvis.position.z; out.hipX=R.pelvis.position.x*-oSign;
  up.set(0,1,0).applyQuaternion(R.torso.quaternion); out.torsoPitch=Math.atan2(up.z,up.y)*D;
  const sk=R.skis.find(s=>Math.sign(s.position.x)===oSign); const e=new THREE.Euler().setFromQuaternion(sk.quaternion); out.skiRoll=e.z*D; out.skiEdge=Math.abs(tilt*D+e.z*D*Math.sign(tilt||1)*Math.sign(tilt||1));
  out.skiEdge=(tilt+e.z)*D; // ski edge vs the snow (signed)
  return out;}
function ride(leanFn,T,speed=16,dt=1/120){const rows=[]; S.visLean=undefined; S.fluid=null; let t=0, pl=leanFn(0);
  for(;t<T;t+=dt){const ln=leanFn(t); S.leanV=(ln-pl)/dt; S.lean=ln; pl=ln; S.load=1+1.3*Math.abs(ln)*Math.min(1,speed/14); S.flex=-(S.load-1)*0.5; S.yawRate=-ln*1.1; S.vel.set(0,0,speed); S.carving=Math.abs(ln)>0.2;
    visLeanStep(dt); const B=G.fluidBody(dt); B.vlean=S.visLean; G.poseRider(R,Math.min(1.15,B.c),B.fore,B.lean,t,null,B); rows.push({t,lean:ln,...measure(B)});}
  return rows;}
const f1=x=>x.toFixed(1);
// 1) steady carve apex, lean 0.8 at 16 m/s
const st=ride(()=>0.8,3); const a=st[st.length-1]; const CK={a};
console.log('STEADY carve lean0.8 16m/s: shin(ankle flex) out',f1(a.oShin),'in',f1(a.iShin),'| hip flex out',f1(a.oHipFlex),'in',f1(a.iHipFlex),'| knee out',f1(a.oKnee),'in',f1(a.iKnee),'| torso pitch',f1(a.torsoPitch),'| hipY',a.hipY.toFixed(3),'hipZ',a.hipZ.toFixed(3),'| kneeIn out',(a.oKneeX*100).toFixed(1)+'cm','| CoM fwd',(a.com*100).toFixed(1)+'cm','| body edge',f1(a.bodyEdge),'ski edge',f1(a.skiEdge));
// 2) linked turns: 1.8 s period, edge-to-edge
const per=1.8, rows=ride(t=>0.85*Math.tanh(2.2*Math.sin(2*Math.PI*t/per)),2+per*2).filter(r=>r.t>2);
const rng=k=>{const xs=rows.map(r=>r[k]);return Math.max(...xs)-Math.min(...xs);};
let jmax=0,vmax=0; for(let i=2;i<rows.length;i++){const dt=rows[i].t-rows[i-1].t, v1=(rows[i].skiEdge-rows[i-1].skiEdge)/dt, v0=(rows[i-1].skiEdge-rows[i-2].skiEdge)/dt; vmax=Math.max(vmax,Math.abs(v1)); jmax=Math.max(jmax,Math.abs(v1-v0)/dt);}
CK.hipRange=rng('hipY'); const zc=k=>{for(let i=1;i<rows.length;i++)if(rows[i-1][k]>0&&rows[i][k]<=0)return rows[i].t; return NaN;};
console.log('LINKED turns 1.8 s: hip height range',(rng('hipY')*100).toFixed(1)+'cm','| outside knee travel',(rng('oKnee')).toFixed(1)+'°','| ankle (shin) range',f1(rng('oShin'))+'°','| hip side travel',(rng('hipX')*100).toFixed(1)+'cm','| torso pitch range',f1(rng('torsoPitch'))+'°','| hip world side travel',(rng('hipW')*100).toFixed(0)+'cm','chest',(rng('chestW')*100).toFixed(0)+'cm');
console.log('  ski edge: max roll rate',vmax.toFixed(0)+'°/s','max roll accel',(jmax/1000).toFixed(1)+'k°/s²','| ski crosses flat',(zc('skiEdge')-zc('lean')).toFixed(3)+'s after input, body',(zc('bodyEdge')-zc('lean')).toFixed(3)+'s','| peak ski edge',f1(Math.max(...rows.map(r=>r.skiEdge))),'body',f1(Math.max(...rows.map(r=>r.bodyEdge))));
// 3) one edge change: lean -0.8 -> +0.8 through the physics' own input spring (critically damped, w = leanEase*1.55)
{let x=-0.8,vx=0; const w=FEEL.leanEase*1.55; const lf=(t)=>{return x;}; S.visLean=undefined; S.fluid=null; const rows=[]; const dt=1/120; let pl=-0.8;
 for(let t=0;t<3;t+=dt){const tgt=t<1.5?-0.8:0.8; vx+=(w*w*(tgt-x)-2*w*vx)*dt; x+=vx*dt; S.leanV=vx; S.lean=x; S.load=1+1.3*Math.abs(x); S.flex=-(S.load-1)*0.5; S.yawRate=-x*1.1; S.vel.set(0,0,16);
  visLeanStep(dt); const B=G.fluidBody(dt); B.vlean=S.visLean; G.poseRider(R,Math.min(1.15,B.c),B.fore,B.lean,t,null,B); if(t>1.2)rows.push({t,...measure(B)});}
 const fin=k=>rows[rows.length-1][k], ini=k=>rows[0][k];
 const tcross=(k,fr)=>{const a=ini(k),b=fin(k);for(const r of rows)if((r[k]-a)/(b-a)>=fr)return r.t;return NaN;};
 const ov=k=>{const a=ini(k),b=fin(k);return (Math.max(...rows.map(r=>(r[k]-a)/(b-a)))-1)*100;};
 CK.lead=tcross('bodyEdge',0.5)-tcross('skiEdge',0.5); CK.ov=ov('skiEdge');
 for(const k of ['skiEdge','bodyEdge'])console.log(`EDGE CHANGE ${k}: 10-90% in ${((tcross(k,0.9)-tcross(k,0.1))*1000).toFixed(0)} ms, flat at ${((tcross(k,0.5)-1.5)*1000).toFixed(0)} ms, overshoot ${ov(k).toFixed(1)}%`);}
// 4) contact: after a steady carve, is the ski's binding still on the ski, the ankle on the boot, and how deep is the low edge at the waist?
{ride(()=>0.8,3); const tilt=(S.visLean||0)*MAXEDGE*(FEEL.bodyTilt??0.75), /* v94: the game's drawn body tilt (v91 bodyTilt) */ tq=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),tilt); const B=S.fluid;
 for(const L of R.legs){const sk=R.skis.find(k=>Math.sign(k.position.x)===Math.sign(L.sx)); sk.updateMatrix(); const inv=sk.matrix.clone().invert();
  const toe=R.bind.find(o=>Math.sign(o.position.x)===Math.sign(L.sx)); const rel=toe.position.clone().applyMatrix4(inv), rel0=new THREE.Vector3().subVectors(toe.userData.p0||toe.position,sk.userData.p0||new THREE.Vector3(L.sx,0.005,0.04));
  const ank=L.ankle.clone().applyMatrix4(inv), ank0=new THREE.Vector3().subVectors(L.ank0,new THREE.Vector3(L.sx,0.005,0.04));
  const pa=sk.geometry.attributes.position; let mn=1e9; const v=new THREE.Vector3(); for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i); if(Math.abs(v.z)<0.06){v.applyMatrix4(sk.matrix).applyQuaternion(tq); mn=Math.min(mn,v.y);}}
  const ed=Math.abs(tilt+(B.skiRoll||0)), lift=0.05*Math.sin(ed)-0.01*FEEL.carveDepth*1, bite=0.01*FEEL.bite;
  CK.drift=Math.max(CK.drift||0,rel.distanceTo(rel0)); CK.depth=-(mn+lift-bite);
  console.log(`CONTACT ${L.sx>0?'+x':'-x'} ski: binding drift ${(rel.distanceTo(rel0)*100).toFixed(1)} cm, ankle drift ${(ank.distanceTo(ank0)*100).toFixed(1)} cm, low edge at waist ${((mn+lift-bite)*100).toFixed(1)} cm vs drawn snow (edge ${(ed*57.3).toFixed(0)}°)`);}}
// pass checks (numbers from the v27 carving pass; the old pose: shin 35.5°, hip 95.5°, knees 14 cm OUT, 11.5 cm hip travel, bindings 9.9 cm off the skis)
const chk=[['ankles bend more: outside shin ≥ 38°',CK.a.oShin>=38],['hips bend less: outside hip flex ≤ 92°',CK.a.oHipFlex<=92],['balance: centre of mass ≤ 6 cm ahead of the ankle',CK.a.com-0.03<=0.06],
 ['knees drive inside the turn',CK.a.oKneeX>0.02],['more lower body: hip rises/sinks ≥ 13 cm through linked turns',CK.hipRange>=0.13],['skis roll flat ≥ 25 ms ahead of the body',CK.lead>=0.025],
 ['edge change has no wobble (overshoot < 3%)',CK.ov<3],['bindings stay on the skis (< 0.5 cm)',CK.drift<0.005],['edge cuts 1.5-4 cm into the snow',CK.depth>=0.015&&CK.depth<=0.04]];
for(const [n,ok] of chk)console.log((ok?'PASS ':'FAIL ')+n); if(chk.some(c=>!c[1]))process.exitCode=1;
