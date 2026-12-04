// riderfit (no browser): the Blender rider (rider/bf_rider.json) loads, rigs and dresses in the game's own code.
// Run from a dir holding node_modules/three (three@0.160.0):  node <repo>/tests/riderfit.mjs [repo dir] [out dir for posed .ply]
// Loads 28_skis, 30_rider_model, 31_rider_pose, 32_rider_mixamo, 34_cloth and fluidBody from 40_body_pose, loads the glTF,
// attaches it to a rider, rides poses (stand, carve, crouch, air, spin) and checks bones, garments and the jacket tail.
// With an out dir it writes each pose as coloured .ply files + pose.json for tools/blender/render_pose.py.
import fs from 'fs'; import path from 'path'; import {pathToFileURL} from 'url';
const REPO=path.resolve(process.argv[2]||path.join(path.dirname(new URL(import.meta.url).pathname),'..')), OUTD=process.argv[3]||'';
const rd=f=>fs.readFileSync(path.join(REPO,'src','js',f),'utf8');
const s36=rd('36_state_feel.js'), feelDef=s36.match(/const FEEL_DEF=\{[^;]*\};/)[0];
const s40=rd('40_body_pose.js'); const fb=s40.slice(s40.indexOf('const qSk'), s40.indexOf('function updateSkier'));
const edgeFn=(s40.match(/\/\/@harness-begin[\s\S]*?\/\/@harness-end/)||[''])[0];
const s34=rd('34_cloth.js'); const cloth=s34.slice(0,s34.indexOf('const rider=buildRider()'));
const s50=rd('50_systems.js'); const store=s50.match(/function sysStore[\s\S]*?return o;\}/)[0];
const s32=rd('32_rider_mixamo.js').replace('await new GLTFLoader().loadAsync(','await __load(');
const mod=`import * as THREE from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{} ,set:()=>true}),width:0,height:0})};
globalThis.localStorage={getItem:()=>null,setItem(){}}; globalThis.window=globalThis; globalThis.ProgressEvent=globalThis.ProgressEvent||class extends Event{constructor(t,o){super(t);Object.assign(this,o);}};
const ntex=()=>null, pipeBody=()=>{}; const MAXEDGE=THREE.MathUtils.degToRad(62); ${feelDef} const FEEL=Object.assign({},FEEL_DEF); const BOOTF={arms:1};
const S={vel:new THREE.Vector3(),pos:new THREE.Vector3(),lean:0,leanV:0,fore:0,crouch:0,load:1,flex:0,ground:true,crashed:0,rail:null,squash:0,poleT:0,wobT:0,overT:0,yawRate:0,tLand:1,sinceLand:9,nb:0,spinR:0};
let g=9.81; const Y=new THREE.Vector3(0,1,0), Zv=new THREE.Vector3(0,0,1), Xv=new THREE.Vector3(1,0,0); const tmp3=new THREE.Vector3();
let rider=null, skier=null, pvRider=null; const NPC={};
const __load=async u=>{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'), {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js'); /* the rider is meshopt-compressed (Fix list 1.6.4), as the game's gltfMod loader reads it */ return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(globalThis.__fs.readFileSync(globalThis.__repo+'/'+u,'utf8'),'');};
${store}
${rd('37_sim_pace.js')}
function vnoise(){return 0.5;} function GROOM(){return 1;} /* v82: 40b glide life reads the snow */
function normalAt(x,z,o){return (o||new THREE.Vector3()).set(0,1,0);} /* v93: 40 fallHoldTw reads the slope (flat here) */
${rd('40b_glide_life.js')}
async function gltfMod(){const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'); return {GLTFLoader};} /* v83: 24_lifts' shared loader (the rider isn't compressed) */
let camMode=0; const CAM={arms:1};
${rd('28_skis.js')}
${rd('30_rider_model.js')}
${rd('31_rider_pose.js')}
${s32}
${cloth}
${fb}
${edgeFn}
const setRider=R=>{rider=R;skier=R.root;};
export {THREE,S,FEEL,MAT,prefs,CLOTH,GRABT,buildRider,poseRider,fluidBody,loadMixamo,driveMix,clothStep,dressMix,mixOutfit,setRider};
export const getMix=()=>MIX; export const edgeStep=typeof harnessEdge==='function'?harnessEdge:null;`;
const OUT=path.resolve('.riderfit_mod.mjs'); fs.writeFileSync(OUT,mod);
let clock=0; Object.defineProperty(globalThis,'performance',{value:{now:()=>clock*1000},configurable:true});
globalThis.__fs=fs; globalThis.__repo=REPO;
const G=await import(pathToFileURL(OUT).href+'?'+Date.now()); fs.unlinkSync(OUT);
const {THREE,S}=G; const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m); console.log((c?'ok   ':'FAIL ')+m);};
const R=G.buildRider(); G.setRider(R); R.root.updateMatrixWorld(true);
await G.loadMixamo(); const MIX=G.getMix();
ok(MIX&&MIX.bf,'Blender rider loaded (Body + BFJacket + BFPants)');
const need=['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End'].concat(...['Left','Right'].map(s=>['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase','HandMiddle1','HandThumb1','HandIndex1','HandRing1','HandPinky1'].map(b=>s+b)));
const M=R.mix; ok(M&&need.every(b=>M.b[b]),'all the bones the game drives are there'); ok(M&&['F','FL','L','BL','B','BR','R','FR'].every(d=>M.b['Hem'+d+'1']&&M.b['Hem'+d+'3']),'jacket tail chains are there');
ok(!!(M.b.LeftHandMiddle1&&M.b.RightHandMiddle1),'middle-finger knuckles there for the pole grip');
const hb=MIX.headBox; console.log('     hipsY',MIX.hipsY.toFixed(3),'headY',MIX.headY.toFixed(3),'eye',MIX.eye.toArray().map(x=>x.toFixed(3)).join(','),'head width',(hb.max.x-hb.min.x).toFixed(3),'hipDY',M.hipDY.toFixed(3));
ok(Math.abs(MIX.eye.y-1.73)<0.04&&Math.abs(MIX.eye.x)<0.01,'eye centre found for the goggles');
ok(Math.abs((hb.max.x-hb.min.x)-0.172)<0.03,'head width close to the helmet\'s 0.172 m');
ok(M.drape.jacket.visible&&(M.drape.PantsBaggy||M.drape.pants).visible,'default outfit (long jacket, baggy) uses the draped garments');
{const n=['JacketShell','JacketAnorak','JacketPuffer','PantsSlim','PantsBaggy','hoodUp'].filter(k=>!M.drape[k]); ok(!n.length,'v91 rider has a draped variant for every jacket style and fit, and the hood up'+(n.length?' (missing '+n.join(',')+')':''));}
const sw=M.drape.jacket.geometry.attributes.skinWeight; let bad=0; for(let i=0;i<sw.count;i++){const t=sw.getX(i)+sw.getY(i)+sw.getZ(i)+sw.getW(i); if(Math.abs(t-1)>0.02)bad++;} ok(bad===0,'jacket skin weights sum to 1 ('+bad+' off)');
ok(!!M.drape.jacket.geometry.attributes.color,'jacket carries vertex colours (zip, cuffs, seams)');
ok(!!M.drape.pack&&R.st.pack.on.length===1&&R.st.pack.on[0]===M.drape.pack,'the Blender pack replaces the built-in pack and flat straps');
ok(M.drape.pack&&M.drape.pack.layers.mask===8,'pack stays out of the chest cam (layer 3)');
ok(M.body.material.vertexColors&&!!M.body.geometry.attributes.color,'body has painted hair, brows and lips');
{const E=G.getMix().scene.getObjectByName('Eyes'); ok(E&&E.geometry.attributes.color,'eyes have whites, irises and pupils');}
if(M.drape.pack){const b=new THREE.Box3().setFromBufferAttribute(M.drape.pack.geometry.attributes.position); ok(b.max.y<G.getMix().neckY+0.12&&b.min.y>G.getMix().hipsY&&Math.max(-b.min.x,b.max.x)<0.3,'every pack part (buckles too) sits on the back and chest, nothing floats ('+b.max.y.toFixed(2)+' m top)');}
{const D=M.drape; ok(!!(M.gear&&D.BFHelmet&&D.BFGoggles&&D.BFLensCyl&&D.BFLensSph)&&R.st.hat.helmet[0]===D.BFHelmet&&(R.gogParts||[]).every(m=>!m.parent),'the Blender helmet, goggles and lenses replace the built-in dome, band and strap');
  ok(D.BFLensCyl&&D.BFLensSph&&D.BFLensCyl.visible!==D.BFLensSph.visible,'one lens style shows at a time');
  // the shell's inner surface clears the scalp; the lens clears the brow and nose
  const bp=M.body.geometry.attributes.position; let poke=0, worst=9;
  for(let i=0;i<bp.count;i++){const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i); if(y<1.775)continue; const q=Math.hypot(x/0.085,(y-1.740)/0.102,(z+0.010)/0.108); if(q>1)poke++;}
  ok(poke===0,'the helmet clears the scalp ('+poke+' head points outside its liner)');
  const lp=D.BFLensCyl.geometry.attributes.position; const near=[]; for(let i=0;i<bp.count;i++){const y=bp.getY(i);if(y>1.69&&y<1.77&&bp.getZ(i)>0.05)near.push(i);}
  for(let j=0;j<lp.count;j++){const x=lp.getX(j),y=lp.getY(j),z=lp.getZ(j); for(const i of near)if(Math.abs(bp.getX(i)-x)<0.006&&Math.abs(bp.getY(i)-y)<0.006)worst=Math.min(worst,z-bp.getZ(i));}
  ok(worst>0.01,'the goggle lens sits clear of the face ('+(worst*1000).toFixed(0)+' mm at the closest)');}
// --- poses ---
const V=new THREE.Vector3();
function skinned(m,i,out){out.fromBufferAttribute(m.geometry.attributes.position,i); m.applyBoneTransform(i,out); return out.applyMatrix4(m.matrixWorld);}
function step(dt,setup){clock+=dt; setup(); if(G.edgeStep)G.edgeStep(dt); const B=G.fluidBody(dt); B.vlean=S.ground?(S.visLean||0):0; G.poseRider(R,Math.min(1.15,Math.max(B.c,S.grabAmt||0)),B.fore,B.lean,clock,null,B); G.driveMix(R); G.clothStep(R,dt);}
function run(T,setup){for(let t=0;t<T;t+=1/120)step(1/120,setup); R.root.updateMatrixWorld(true);}
function tailTip(d){const P=new THREE.Vector3(); M.b['Hem'+d+'3'].getWorldPosition(P); return P;}
function hipsW(){const P=new THREE.Vector3(); M.b.Hips.getWorldPosition(P); return P;}
// the pants poking out through the jacket tail: a jacket tail vertex counts as "through" when the nearest pants point sits
// further out from that thigh's bone than the jacket does (so you'd see pants where the jacket should be)
function thighClear(){thighClear.h={};const J=M.drape.jacket, P=J.geometry.attributes.position, PP=M.drape.pants.geometry.attributes.position;
  const seg=[['LeftUpLeg','LeftLeg'],['RightUpLeg','RightLeg']].map(([a,b])=>[M.b[a].getWorldPosition(new THREE.Vector3()),M.b[b].getWorldPosition(new THREE.Vector3())]);
  const pts=[]; for(let i=0;i<PP.count;i+=2){if(PP.getY(i)<0.6)continue; pts.push(skinned(M.drape.pants,i,new THREE.Vector3()));}
  const ab=new THREE.Vector3(),ap=new THREE.Vector3(),q=new THREE.Vector3(); const rad=(X,[A,B])=>{ab.subVectors(B,A); const t=Math.max(0,Math.min(1,ap.subVectors(X,A).dot(ab)/ab.lengthSq())); return [X.distanceTo(q.copy(A).addScaledVector(ab,t)),t];};
  let through=0,n=0;
  for(let i=0;i<P.count;i+=2){if(P.getY(i)>0.98)continue; skinned(J,i,V); n++;
    let best=null,bd=0.05; for(const p of pts){const d=p.distanceToSquared(V); if(d<bd*bd){bd=Math.sqrt(d);best=p;}} if(!best)continue;
    const s=seg.map(S=>rad(V,S)).map((r,k)=>[r[0],k,r[1]]).sort((a,b)=>a[0]-b[0])[0]; if(s[2]<0.08)continue; // at the hip joint itself everything folds
    if(rad(best,seg[s[1]])[0]>s[0]+0.006){through++; if(process.env.TAILDBG){const k=Math.round(Math.atan2(P.getX(i),P.getZ(i)+0.02)*180/Math.PI/22.5)*22.5; thighClear.h[k+'@'+(P.getY(i)>0.9?'hi':'lo')]=(thighClear.h[k+'@'+(P.getY(i)>0.9?'hi':'lo')]||0)+1;}}}
  return through/Math.max(1,n);}
// the pants poking out through the jacket anywhere under the tail (the seat too, which thighClear can't see): a pants vertex in the
// band the jacket covers counts as out when it sits more than 3 mm outside the nearest jacket point, along that point's normal
function pantsOut(){pantsOut.h={};const J=M.drape.jacket, JP=J.geometry.attributes.position, ix=J.geometry.index, PP=M.drape.pants.geometry.attributes.position;
  const jp=[]; for(let i=0;i<JP.count;i++)jp.push(skinned(J,i,new THREE.Vector3()));
  const jn=jp.map(()=>new THREE.Vector3()), e1=new THREE.Vector3(), e2=new THREE.Vector3(), fn=new THREE.Vector3();
  for(let f=0;f<ix.count;f+=3){const a=ix.getX(f),b=ix.getX(f+1),c=ix.getX(f+2); fn.crossVectors(e1.subVectors(jp[b],jp[a]),e2.subVectors(jp[c],jp[a])); jn[a].add(fn); jn[b].add(fn); jn[c].add(fn);}
  const tail=[]; for(let i=0;i<JP.count;i++)if(JP.getY(i)<1.08&&JP.getY(i)>0.79){jn[i].normalize(); tail.push(i);}
  let out=0,n=0; const p=new THREE.Vector3(), d=new THREE.Vector3();
  for(let i=0;i<PP.count;i++){const y=PP.getY(i); if(y<0.84||y>1.0)continue; skinned(M.drape.pants,i,p); n++;
    let best=-1,bd=1e9; for(const j of tail){const q=jp[j].distanceToSquared(p); if(q<bd){bd=q;best=j;}}
    if(best>=0&&bd<0.0036&&d.subVectors(p,jp[best]).dot(jn[best])>0.003){out++; if(process.env.OUTDBG){const k=Math.round(Math.atan2(PP.getX(i),PP.getZ(i)+0.02)*180/Math.PI/45)*45+'@'+(y>0.92?'hi':'lo'); pantsOut.h[k]=(pantsOut.h[k]||0)+1;}}}
  return out/Math.max(1,n);}
const poses={};
const tdbg=()=>{if(process.env.TAILDBG){const T=M.tail, hp=M.P.Hips, f=v=>v.clone().sub(hp).toArray().map(x=>+x.toFixed(3)); for(const c of T.ch)console.log('     ',c.n[0],'s0',c.s0.map(x=>x.toFixed(3)),'r',c.r.map(x=>x.toFixed(3)),'root',f(c.root),'rp',f(c.rp[1]),'ax',c.ax.toArray().map(x=>+x.toFixed(2)),'x',f(c.x[0]),f(c.x[1])); console.log('      lift',T.lift.map(x=>x.toFixed(2)),'kneeR',f(M.P.RightUpLeg),'plane n',T.n.toArray().map(x=>x.toFixed(3)),'kneeL',f(M.P.LeftUpLeg),'hipsWQ',M.WQ.Hips.toArray().map(x=>x.toFixed(3)));}};
function snap(name){if(process.env.TAILDBG)console.log('   --',name); tdbg();R.root.updateMatrixWorld(true); const h=hipsW(); poses[name]={hips:h.toArray(),tips:Object.fromEntries(['F','L','B','R'].map(d=>[d,tailTip(d).sub(h).toArray().map(x=>+x.toFixed(3))])),thigh:thighClear(),out:pantsOut(),oh:process.env.OUTDBG?pantsOut.h:null};
  if(OUTD)dump(name); return poses[name];}
const base={}; const reset=()=>{Object.assign(S,{lean:0,leanV:0,fore:0,ground:true,yawRate:0,spinR:0,load:1,flex:0,carving:false,grabAmt:0}); S.vel.set(0,0,0);};
reset(); run(1.5,()=>{}); const st=snap('stand');
console.log('     stand: back tip',st.tips.B,'front tip',st.tips.F,'pants through jacket',(st.thigh*100).toFixed(1)+'%');
const frontCmp=()=>{if(!process.env.TAILDBG)return; for(const m of [M.drape.jacket,M.drape.pants]){const P=m.geometry.attributes.position; const a=new THREE.Vector3(),b=new THREE.Vector3(); let n=0;
  for(let i=0;i<P.count;i++){if(P.getY(i)>0.85||P.getZ(i)<0.05||Math.abs(P.getX(i))>0.15)continue; a.add(V.fromBufferAttribute(P,i)); b.add(skinned(m,i,V)); n++;}
  console.log('      front verts',m.name,n,'bind',a.divideScalar(n).toArray().map(x=>x.toFixed(3)),'posed',b.divideScalar(n).toArray().map(x=>x.toFixed(3)));
  const SW=m.geometry.attributes.skinWeight,SI=m.geometry.attributes.skinIndex; for(let i=0;i<P.count;i++)if(P.getY(i)<0.82&&P.getZ(i)>0.05&&Math.abs(P.getX(i)-0.08)<0.02){console.log('       sample',[0,1,2,3].map(k=>m.skeleton.bones[SI.getComponent(i,k)].name+':'+SW.getComponent(i,k).toFixed(2)).join(' ')); break;}}};
reset(); run(2.5,()=>{S.lean=0.8;S.leanV=0;S.vel.set(0,0,16);S.load=2.2;S.flex=-0.6;S.yawRate=-0.9;S.carving=true;}); const cv=snap('carve'); frontCmp(); if(process.env.TAILDBG)console.log('      through by angle',JSON.stringify(thighClear.h));
console.log('     carve: back tip',cv.tips.B,'front tip',cv.tips.F,'pants through jacket',(cv.thigh*100).toFixed(1)+'%');
reset(); run(2,()=>{S.vel.set(0,0,22);S.crouch=1;S.load=1.6;S.flex=-1;}); const cr=snap('tuck');
console.log('     tuck at 22 m/s: back tip',cr.tips.B,'front tip',cr.tips.F,'pants through jacket',(cr.thigh*100).toFixed(1)+'%');
reset(); run(0.6,()=>{S.ground=false;S.vel.set(0,-4,14);}); const air=snap('air');
console.log('     air: back tip',air.tips.B,'front tip',air.tips.F);
reset(); run(0.8,()=>{S.ground=false;S.spinR=9;S.vel.set(0,0,12);}); const sp=snap('spin');
console.log('     spin: left tip',sp.tips.L,'right tip',sp.tips.R);
S.crouch=0;
// the back panel hangs below the hips in a carve crouch and doesn't stick out sideways; wind at speed blows it back
ok(cv.tips.B[1]<-0.12,'carve: back of the jacket hangs below the hips ('+cv.tips.B[1]+')');
for(const [n,p] of [['stand',st],['carve',cv],['tuck',cr]])console.log('     ',n,'pants outside the jacket tail',(p.out*100).toFixed(1)+'%',p.oh?JSON.stringify(p.oh):'');
ok(st.out<0.08,'stand: the pants seat stays under the jacket tail (pants outside it '+(st.out*100).toFixed(1)+'%, was 14% before the back of the pants followed the jacket)');
{const w=n=>M.b[n].getWorldPosition(new THREE.Vector3()); const g=['Left','Right'].map(S=>M.b[S+'HandThumb4']&&M.b[S+'HandIndex3']?w(S+'HandThumb4').distanceTo(w(S+'HandIndex3')):1);
 ok(g.every(d=>d<0.045),'the thumbs close round the pole grip, tips by the index fingers ('+g.map(d=>(d*100).toFixed(1)).join(' / ')+' cm)');}
ok(cv.thigh<0.03,'carve: pants show through the jacket tail under 3% ('+(cv.thigh*100).toFixed(1)+'%)');
ok(cr.thigh<0.05,'tuck: pants show through the jacket tail under 5% ('+(cr.thigh*100).toFixed(1)+'%)');
ok(cr.tips.L[1]<-0.12&&cr.tips.R[1]<-0.12&&cr.tips.B[1]<-0.12&&cr.tips.B[2]>-0.27,'tuck: the tail drapes over the seat and the sides hang, nothing bunched up at the hips (L '+cr.tips.L[1]+', R '+cr.tips.R[1]+', back '+cr.tips.B+')');
for(const [n,p] of [['tuck',cr],['air',air],['spin',sp]])ok(Math.abs(p.tips.L[0]+p.tips.R[0])<0.03&&Math.abs(p.tips.L[1]-p.tips.R[1])<0.03,n+': the tail hangs the same on both sides');
ok(air.tips.B[1]>st.tips.B[1]+0.02,'air: the tail floats up compared with standing ('+st.tips.B[1]+' -> '+air.tips.B[1]+')');
const rad=t=>Math.hypot(t[0],t[2]); ok(rad(sp.tips.L)>rad(st.tips.L)+0.01,'spin: the tail flares out ('+rad(st.tips.L).toFixed(3)+' -> '+rad(sp.tips.L).toFixed(3)+')');
let nan=false; for(const m of [M.drape.jacket,M.drape.pants,M.body])for(let i=0;i<m.geometry.attributes.position.count;i+=97){skinned(m,i,V); if(!isFinite(V.x+V.y+V.z))nan=true;} ok(!nan,'no NaN in skinned meshes');
// v91: every other outfit wears its own Blender drape (no body shells): exactly one jacket and one pair of pants show
for(const [js,fit] of [['shell','regular'],['puffer','slim'],['anorak','baggy']]){G.prefs.jstyle=js;G.prefs.fit=fit; M.key=''; G.dressMix(R); const up=k=>k[0].toUpperCase()+k.slice(1), J=M.drape['Jacket'+up(js)], P=fit==='regular'?M.drape.pants:M.drape['Pants'+up(fit)]; const nj=Object.entries(M.drape).filter(([k,m])=>/^(jacket|Jacket)/.test(k)&&m.visible).length, np=Object.entries(M.drape).filter(([k,m])=>/^(pants|Pants)/.test(k)&&m.visible).length;
  ok(J&&J.visible&&P&&P.visible&&nj===1&&np===1&&!M.shellMeshes.some(m=>/Jacket|Pants/.test(m.name)),js+'/'+fit+' wears its own draped jacket and pants ('+nj+' jacket, '+np+' pants, '+M.shellMeshes.length+' shell pieces)');}
G.prefs.jstyle='tall';G.prefs.fit='baggy';M.key='';G.dressMix(R);
if(OUTD)fs.writeFileSync(path.join(OUTD,'pose.json'),JSON.stringify(poses,null,1));
// grabs: the grabbing glove's knuckles close on the ski (they stopped 15 to 40 cm short before the grab fold and absolute hand target)
{const P=new THREE.Vector3(), Q=new THREE.Vector3(); const worst=[];
 for(const type of Object.keys(G.GRABT)){reset(); Object.assign(S,{ground:false,airT:0.6,tLand:1,crouch:1,airTuck:true,grabAmt:1}); S.vel.set(0,0,8);
  for(let t=0;t<0.8;t+=1/120){clock+=1/120; const B=G.fluidBody(1/120); G.poseRider(R,1.15,B.fore,B.lean,clock,{type,amt:1},B); G.driveMix(R);}
  R.root.updateMatrixWorld(true); let best=9;
  for(const nm of ['LeftHandMiddle1','RightHandMiddle1']){M.b[nm].getWorldPosition(P); for(const k of R.skis){const pos=k.geometry.attributes.position; for(let i=0;i<pos.count;i++){Q.fromBufferAttribute(pos,i).applyMatrix4(k.matrixWorld); best=Math.min(best,P.distanceTo(Q));}}}
  worst.push(type+' '+(best*100).toFixed(0)+' cm'); ok(best<0.12,`${type} grab: the knuckles reach the ski (${(best*100).toFixed(0)} cm)`);
  // the poles stay out of the skis (the grabbing hand's pole used to aim at hip height behind and ran straight through them)
  let hits=0; const L=new THREE.Vector3(), inv=new THREE.Matrix4();
  for(const k of R.skis){k.geometry.computeBoundingBox(); const bb=k.geometry.boundingBox.clone().expandByScalar(0.012); inv.copy(k.matrixWorld).invert();
   for(const a of R.arms)for(let d=0.12;d<=1.08;d+=0.02){L.set(0,-d,0).applyMatrix4(a.pole.matrixWorld).applyMatrix4(inv); if(bb.containsPoint(L))hits++;}}
  // v65 (Kyle "when you go for grabs your arm goes through your leg"): forearm and upper arm stay clear of both thighs and shins
  {const seg=(a0,a1,b0,b1)=>{let best=9; const A=new THREE.Vector3(),B=new THREE.Vector3(); for(let i=0;i<=20;i++){A.lerpVectors(a0,a1,i/20); for(let j=0;j<=20;j++){B.lerpVectors(b0,b1,j/20); best=Math.min(best,A.distanceTo(B));}} return best;};
   const wp=n=>{const v=new THREE.Vector3(); M.b[n].getWorldPosition(v); return v;}; let worstC=9, where='';
   for(const s of ['Left','Right'])for(const [a0,a1] of [[s+'Arm',s+'ForeArm'],[s+'ForeArm',s+'Hand']])for(const l of ['Left','Right'])for(const [b0,b1] of [[l+'UpLeg',l+'Leg'],[l+'Leg',l+'Foot']]){
     const d=seg(wp(a0),wp(a1),wp(b0),wp(b1)); if(d<worstC){worstC=d; where=a0+'-'+a1+' vs '+b0+'-'+b1;}}
   ok(worstC>0.13,`${type} grab: arms stay out of the legs (closest bone-to-bone ${(worstC*100).toFixed(0)} cm, ${where})`);
   if(OUTD)dump('grab_'+type);}
  if(process.env.VERBOSE)console.log('  pole-in-ski samples',type,hits); ok(hits===0,`${type} grab: the poles stay out of the skis (${hits} samples inside)`);}
 reset();}
console.log(fails.length?'\n'+fails.length+' FAILED':'\nall rider checks passed'); process.exitCode=fails.length?1:0;
// ---- .ply dump of everything visible on the rider, colours = material colour x vertex colour ----
function dump(name){const dir=path.join(OUTD,name); fs.mkdirSync(dir,{recursive:true}); let k=0;
  R.root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return; let vis=true; for(let p=o;p;p=p.parent)if(!p.visible){vis=false;break;} if(!vis)return;
    const g=o.geometry, P=g.attributes.position, C=g.attributes.color, mat=Array.isArray(o.material)?o.material[0]:o.material; if(!mat||!mat.color||mat.transparent&&mat.opacity<0.3)return;
    const col=mat.color, n=P.count, idx=g.index?g.index.array:null, nt=idx?(g.drawRange&&g.drawRange.count<idx.length?g.drawRange.count:idx.length)/3:n/3;
    const vs=[]; for(let i=0;i<n;i++){if(o.isSkinnedMesh)skinned(o,i,V);else V.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld); const cr=C?C.getX(i):1, cg=C?C.getY(i):1, cb=C?C.getZ(i):1;
      vs.push(`${V.x.toFixed(5)} ${V.y.toFixed(5)} ${V.z.toFixed(5)} ${Math.round(255*Math.min(1,col.r*cr))} ${Math.round(255*Math.min(1,col.g*cg))} ${Math.round(255*Math.min(1,col.b*cb))}`);}
    const fs_=[]; for(let t=0;t<nt;t++){const a=idx?idx[3*t]:3*t,b=idx?idx[3*t+1]:3*t+1,c=idx?idx[3*t+2]:3*t+2; fs_.push(`3 ${a} ${b} ${c}`);}
    const rough=mat.roughness??0.6;
    fs.writeFileSync(path.join(dir,`${String(k++).padStart(3,'0')}_${(o.name||'part').replace(/\W/g,'')}_r${Math.round(rough*100)}.ply`),
      `ply\nformat ascii 1.0\nelement vertex ${n}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${nt}\nproperty list uchar int vertex_indices\nend_header\n${vs.join('\n')}\n${fs_.join('\n')}\n`);});}
