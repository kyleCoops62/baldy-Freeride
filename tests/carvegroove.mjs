// carvegroove (no browser): Kyle 11-26 "the carve groove is drawn on the snow, not dented into it" + "replays and NPC skiers don't show the extra
// ski roll". node tests/carvegroove.mjs [src dir] [pics [out dir] [before src dir]] from a dir with npm/package (three 0.160).
// Loads 20_tracks of a src dir on a 25° plane, rides a steady carve and checks the trench geometry, its normals and winding, the vertex shader's
// parallax shift (JS twin trkShift; the GLSL is checked to use the same constants), the replay record/sample round trip (50_systems + 84) and the
// NPC edge roll (58_npc block + edgeRoll in 40_body_pose + poseRider). 'pics' also renders the trench with a small CPU rasterizer three ways:
// game (shifted verts, depth test vs the snow), truth (the real dent, no snow over it), naive (true verts, depth test vs the snow), and the
// 'before' src dir's painted strip if given (git show <rev>:src/js/20_tracks.js > dir/js/20_tracks.js).
import fs from 'fs'; import path from 'path'; import os from 'os'; import {pathToFileURL} from 'url'; import {execFileSync} from 'child_process';
const HERE=path.dirname(new URL(import.meta.url).pathname), SRC=process.argv[2]&&process.argv[2]!=='pics'?process.argv[2]:path.join(HERE,'..','src');
const PICS=process.argv.includes('pics'), PI=process.argv.indexOf('pics'), OUTD=PICS?(process.argv[PI+1]||path.join(os.tmpdir(),'groove')):null, BEFORE=PICS?process.argv[PI+2]:null;
const THREEP=path.resolve('npm/package/build/three.module.js');
const rd=(dir,f)=>fs.readFileSync(path.join(dir,'js',f),'utf8');
const SLOPE=25*Math.PI/180;
async function load(dir,tag){
  const s36=rd(SRC,'36_state_feel.js'), feelDef=s36.match(/const FEEL_DEF=\{[^;]*\};/)[0];
  const mod=`import * as THREE from '${pathToFileURL(THREEP).href}';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const scene={add(){}}; const SUNDIR=new THREE.Vector3(-0.29,0.545,0.79).normalize(); const MAXEDGE=THREE.MathUtils.degToRad(62); ${feelDef} const FEEL=Object.assign({},FEEL_DEF); function bodyTiltNow(){return FEEL.bodyTilt??0.75;} /* v94 20 trackPoint reads the drawn body tilt (40) */
const S={pos:new THREE.Vector3(),psi:0,visLean:0.8,carveEng:1,carveEdge:0.85,carving:true,sink:0,skid:0,ground:true,crashed:0};
const TA=Math.tan(${SLOPE}); function fineSnow(){return 0;} function H(x,z){return -TA*z;} function Hdisp(x,z){return H(x,z)+fineSnow(x,z)+0.02;}
const _pn=new THREE.Vector3(0,Math.cos(${SLOPE}),Math.sin(${SLOPE})); function normalAt(x,z,out=new THREE.Vector3()){return out.copy(_pn);}
function terrainColor(x,z,n,out){return out.setRGB(0.94,0.955,0.985);}
${rd(dir,'28_skis.js').match(/const SKIS=\{[\s\S]*?\n\};/)[0]} let SK=SKIS.freeride;
${rd(dir,'20_tracks.js')}
export {THREE,S,FEEL,SK,MAXEDGE,track,trackGeo,trackMesh,updateTracks,trackBreak,Hdisp,normalAt,TN};
export const twin=typeof trkShift==='function'?trkShift:null, mat=trackMesh.material, C={LIFT:typeof TRK_LIFT!=='undefined'?TRK_LIFT:0,CLEAR:typeof TRK_CLEAR!=='undefined'?TRK_CLEAR:0,MAXS:typeof TRK_MAXS!=='undefined'?TRK_MAXS:0};`;
  const OUT=path.join(os.tmpdir(),'carvegroove_'+tag+'.mjs'); fs.writeFileSync(OUT,mod); return import(pathToFileURL(OUT).href+'?'+Date.now());}
// ride a steady right-hand carve (turn centre on +r) of radius R for T seconds
function ride(G,{R=15,T=3,lean=0.8,speed=15,carving=true,eng=1,sw=false}={}){const {S}=G; G.trackBreak(); G.track.slot=0; for(let q=0;q<=G.TN;q++)G.trackGeo.attributes.color.array.fill(0,q*G.trackGeo.attributes.color.array.length/(G.TN+1),(q+1)*G.trackGeo.attributes.color.array.length/(G.TN+1));
  S.visLean=lean; S.carving=carving; S.carveEng=eng; S.carveEdge=Math.abs(lean)*G.MAXEDGE*0.75*1.27; S.skid=carving?0:2; let a=0; const dir=Math.sign(lean)||1;
  for(let t=0;t<T;t+=1/60){a+=speed/60/R; const psi=-dir*a, cx=-dir*R; // heading = travel; the turn centre lies on +r=(-cos psi,0,sin psi) for lean>0 (sw: riding switch, heading reversed)
    S.psi=psi+(sw?Math.PI:0); S.pos.set(cx+dir*R*Math.cos(a),0,R*Math.sin(a)); S.pos.y=G.Hdisp(S.pos.x,S.pos.z); G.updateTracks();}}
const TQ=12, TV=48;
function slotVerts(G,q){const A=G.trackGeo.attributes, out=[]; for(let v=q*TV;v<(q+1)*TV;v++)out.push({x:A.position.array[v*3],y:A.position.array[v*3+1],z:A.position.array[v*3+2],
  nx:A.normal?A.normal.array[v*3]:0,ny:A.normal?A.normal.array[v*3+1]:1,nz:A.normal?A.normal.array[v*3+2]:0,a:A.color.array[v*4+3],r:A.color.array[v*4],g:A.color.array[v*4+1],b:A.color.array[v*4+2],
  sd:A.sdep?A.sdep.array[v]:0,sn:A.snrm?[A.snrm.array[v*3],A.snrm.array[v*3+1],A.snrm.array[v*3+2]]:[0,1,0]}); return out;}
const N=[0,Math.cos(SLOPE),Math.sin(SLOPE)];
const above=(G,p)=>(p.y-G.Hdisp(p.x,p.z))*N[1]; // signed distance from the drawn snow plane (m)
const pass=[], P=(ok,txt)=>{pass.push(ok); console.log((ok?'PASS ':'FAIL ')+txt);};
const G=await load(SRC,'new'); const {THREE,FEEL,MAXEDGE}=G;
ride(G); const q=(G.track.slot-3+G.TN)%G.TN, V=slotVerts(G,q);
// per ski: verts 0-3 soft trail, then 5 strips x 4 (a-u, a-w, b-u, b-w)
const skis=[0,24].map(o=>V.slice(o,o+24));
const d=0.01*(FEEL.carveDepth+FEEL.bite)*FEEL.carveGroove;
const dep=Math.max(...V.filter(v=>v.a>0.01).map(v=>-above(G,v)));
P(Math.abs(dep-d)<0.002,`trench bottom ${(dep*100).toFixed(2)} cm under the drawn snow = the ski's low edge (carveDepth + bite = ${(d*100).toFixed(1)} cm)`);
const lip=Math.max(...V.filter(v=>v.a>0.5).map(v=>above(G,v)))-G.C.LIFT*N[1];
P(lip>0.25*d&&lip<0.6*d,`ridge of pushed-up snow ${(lip*100).toFixed(2)} cm above the snow (25-60% of the depth)`);
// V shape: floor slope vs edge angle, wall steeper; read strip 2 (floor: P2->P3) and 3 (wall: P3->P4) on ski 0, point a
const ed=G.S.carveEdge; const sl=(s,k)=>{const u=s[4+k*4], w=s[4+k*4+1]; const dx=w.x-u.x, dz=w.z-u.z, dh=above(G,w)-above(G,u)+((w.y-G.Hdisp(w.x,w.z)>0.008?-G.C.LIFT:0)-(u.y-G.Hdisp(u.x,u.z)>0.008?-G.C.LIFT:0))*N[1], dw=Math.hypot(dx,dz*Math.cos(SLOPE)); return Math.atan2(Math.abs(dh),dw)*180/Math.PI;};
const fl=sl(skis[0],2), wa=sl(skis[0],3), ED=ed*180/Math.PI;
P(Math.abs(fl-ED)<6&&Math.abs(wa-(90-ED))<8,`V-notch: floor ${fl.toFixed(0)}° (edge ${ED.toFixed(0)}°), inside wall ${wa.toFixed(0)}° (90-edge ${(90-ED).toFixed(0)}°)`);
// the cut is on the inside (turn-centre) edge: deepest vertex lies on the +r side of its ski centre for this right turn
{let okS=true; for(const s of skis){const cut=s.slice(4).filter(v=>v.a>0.01); const deep=cut.reduce((m,v)=>above(G,v)<above(G,m)?v:m,cut[0]); const cs=[(s[0].x+s[1].x)/2,(s[2].x+s[3].x)/2], ctr=cs.reduce((m,c)=>Math.abs(c-deep.x)<Math.abs(m-deep.x)?c:m); /* v94: the slot holds two track points; compare the deepest vertex with its own point's centre (equal depths on both points picked either) */ const rx=-Math.cos(G.S.psi); if(Math.sign((deep.x-ctr)*rx+0)!==1&&Math.abs(deep.x-ctr)>0.005)okS=false;} P(okS,'each ski cuts on its inside edge (toward the turn centre)');}
// winding + normals: every visible triangle faces up out of the snow, and its normal attribute agrees with the triangle
{let bad=0, worst=1, n=0; const fx=[[0,1,2],[1,3,2]]; for(let k=0;k<12;k++){const Q=V.slice(k*4,k*4+4); if(Q.every(v=>v.a<0.01))continue;
   for(const t of fx){const [A,B,Cc]=t.map(i=>Q[i]); const e1=[B.x-A.x,B.y-A.y,B.z-A.z], e2=[Cc.x-A.x,Cc.y-A.y,Cc.z-A.z]; const g=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]], gl=Math.hypot(...g); if(gl<1e-9)continue;
     const gn=g.map(x=>x/gl); if(gn[0]*N[0]+gn[1]*N[1]+gn[2]*N[2]<=0)bad++; const dn=gn[0]*A.nx+gn[1]*A.ny+gn[2]*A.nz; worst=Math.min(worst,dn); n++;}}
 P(bad===0&&worst>0.9,`all ${n} cut/trail triangles face up (front faces), normals match the triangles (worst dot ${worst.toFixed(3)})`);}
// winding over every drawn slot, riding forward and switch (switch reverses the travel vs the right axis: quads must still face up)
for(const sw of [false,true]){ride(G,{sw}); const A=G.trackGeo.attributes, ix=G.trackGeo.index.array; let up=0,down=0; for(let t=0;t<ix.length;t+=3){const ii=[ix[t],ix[t+1],ix[t+2]]; if(ii.every(i=>A.color.array[i*4+3]<0.003))continue;
  const Pp=ii.map(i=>[0,1,2].map(k=>A.position.array[i*3+k])), e1=Pp[1].map((x,k)=>x-Pp[0][k]), e2=Pp[2].map((x,k)=>x-Pp[0][k]); const g=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
  if(Math.hypot(...g)<1e-10)continue; if(g[0]*N[0]+g[1]*N[1]+g[2]*N[2]>0)up++; else down++;}
 P(down===0&&up>100,`${sw?'switch':'forward'}: all ${up} drawn track triangles face up out of the snow (${down} face down)`);}
ride(G);
// live head: the slot after the ring buffer runs from the last stored point to under the ski while carving (a stray // once swallowed this call)
{const C=G.trackGeo.attributes.color.array, per=C.length/(G.TN+1); let mx=0; for(let i=G.TN*per+3;i<C.length;i+=4)mx=Math.max(mx,C[i]);
 P(mx>0.5,`live head segment under the skis is drawn while carving (alpha ${mx.toFixed(2)})`);}
// shading reads as a dent: under a sun from the inside of the turn the inside wall faces it and the floor faces away (or the reverse): they differ
{const s=skis[0]; const nF=[s[12].nx,s[12].ny,s[12].nz], nW=[s[16].nx,s[16].ny,s[16].nz]; const ang=Math.acos(nF[0]*nW[0]+nF[1]*nW[1]+nF[2]*nW[2])*180/Math.PI;
 P(ang>70,`floor and wall normals ${ang.toFixed(0)}° apart (sun and sky shade the two faces of the notch differently)`);}
// parallax shift (vertex shader): sunk points move along their view ray (same pixel) to just above the drawn snow
{const pts=V.filter(v=>v.sd>0&&v.a>0.01); const ctr=pts.reduce((m,v)=>({x:m.x+v.x/pts.length,y:m.y+v.y/pts.length,z:m.z+v.z/pts.length}),{x:0,y:0,z:0});
 const cams={chase:{x:ctr.x+0.4,y:ctr.y+1.8,z:ctr.z+4.2},helmet:{x:ctr.x,y:ctr.y+1.55,z:ctr.z+1.2},side:{x:ctr.x+3,y:ctr.y+0.9,z:ctr.z},drone:{x:ctr.x-6,y:ctr.y+9,z:ctr.z-5},low:{x:ctr.x+0.2,y:ctr.y+0.35,z:ctr.z+5}};
 for(const [nm,cam] of Object.entries(cams)){let ray=0, low=1, clamped=0; for(const p of pts){const s=G.twin(p,cam,{x:p.sn[0],y:p.sn[1],z:p.sn[2]},p.sd); const a=[p.x-cam.x,p.y-cam.y,p.z-cam.z], b=[s.x-cam.x,s.y-cam.y,s.z-cam.z], la=Math.hypot(...a), lb=Math.hypot(...b);
    ray=Math.max(ray,Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])/(la*lb)); const h=above(G,s); if(Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z)>=G.C.MAXS-1e-6)clamped++; else low=Math.min(low,h);}
   P(ray<1e-6&&(low>=G.C.CLEAR*0.9||low===1)&&(nm==='low'||clamped===0),`${nm} cam: sunk points stay on their view ray (err ${ray.toExponential(1)}), land ≥ ${(low*1000).toFixed(1)} mm above the snow, ${clamped}/${pts.length} clamped`);}}
// GLSL uses the same constants and formula as the JS twin
{const sh={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}}; G.mat.onBeforeCompile(sh);
 const okV=sh.vertexShader.includes('attribute float sdep')&&sh.vertexShader.includes(`(sdep+${G.C.CLEAR.toFixed(4)})/c`)&&sh.vertexShader.includes(`${G.C.MAXS.toFixed(3)})`)&&sh.vertexShader.includes('max(dot(vd,snrm),0.12)');
 const okF=sh.fragmentShader.includes('totalEmissiveRadiance*=vColor.rgb');
 P(okV&&okF&&G.mat.side===THREE.FrontSide&&G.mat.isMeshStandardMaterial,'vertex shader shift matches trkShift; snow material, front faces only, emissive tinted per vertex');}
// carveGroove 0 and skids: no cut, the old soft trail
{FEEL.carveGroove=0; ride(G); let V0=slotVerts(G,(G.track.slot-3+G.TN)%G.TN); const cut0=Math.max(...V0.filter((v,i)=>i%24>=4).map(v=>v.a)), soft0=Math.max(...V0.filter((v,i)=>i%24<4).map(v=>v.a)); FEEL.carveGroove=1;
 ride(G,{carving:false,eng:0}); V0=slotVerts(G,(G.track.slot-3+G.TN)%G.TN); const cutS=Math.max(...V0.filter((v,i)=>i%24>=4).map(v=>v.a));
 P(cut0===0&&Math.abs(soft0-0.32)<1e-6&&cutS===0,'carveGroove 0 and skidding: no trench, the old soft trail (alpha 0.32)');}
// replay: record -> sample round trip of the ski roll, the visual lean and the visual height offset
{const s50=rd(SRC,'50_systems.js'), s84=rd(SRC,'84_replay_photo.js'); const rs=s50.slice(s50.indexOf('const REPLAY_DEF'),s50.indexOf("settings:[{g:'Replay'")).replace(/,\s*$/,'');
 const rp=s84.slice(s84.indexOf('function rpSample'),s84.indexOf('const _rps='));
 const body=`const defs={}; function system(id,d){defs[id]=d;} function sysStore(k,d){return Object.assign({save(){}},d);} const GRABT={Safety:1}; ${rs}}); const RPF=REPLAY.stride;
   const _rpq=new THREE.Quaternion(), _rpq1=new THREE.Quaternion(); ${rp} return {REPLAY,defs,rpSample};`;
 const R=new Function('THREE','S','skier','input',body);
 const S={pos:new THREE.Vector3(1,2,3),vel:new THREE.Vector3(10,0,0),ground:true,crashed:0,visLean:0.7,fluid:{lean:0.6,fore:0.1,c:0.4,skiRoll:0.21},grabAmt:0}, skier={position:new THREE.Vector3(1,2.035,3),quaternion:new THREE.Quaternion()};
 const M=R(THREE,S,skier,{crouch:false}); M.defs.replay.init(); for(let i=0;i<40;i++){S.fluid.skiRoll=0.21+0.001*i; M.defs.replay.update(1/30+1e-4,true);}
 const o=M.rpSample(0,{pos:new THREE.Vector3(),q:new THREE.Quaternion()});
 P(M.REPLAY.stride>=18&&Math.abs(o.skiRoll-0.249)<0.002&&Math.abs(o.vlean-0.7)<1e-5&&Math.abs(o.dy-0.035)<1e-4,`replay keeps the ski roll (${o.skiRoll?.toFixed(3)} rad), visual lean (${o.vlean?.toFixed(2)}) and snow height offset (${((o.dy||0)*100).toFixed(1)} cm)`);
 {S.fluid.pst=0.8; S.fluid.hdr=0.9; S.fluid.hdS=-1; S.fluid.hdP=new THREE.Vector3(-0.5,0.2,0.1); for(let i=0;i<3;i++)M.defs.replay.update(1/30+1e-4,true); const h=M.rpSample(0,{pos:new THREE.Vector3(),q:new THREE.Quaternion()});
  P(Math.abs(h.pst-0.8)<1e-5&&Math.abs(h.hdr-0.9)<1e-5&&h.hdS===-1&&h.hdP&&h.hdP.distanceTo(S.fluid.hdP)<1e-5&&/pst:s\.pst,hdr:s\.hdr,hdS:s\.hdS,hdP:s\.hdP/.test(s84),`replay keeps the superpipe stance (${h.pst?.toFixed(2)}) and hand drag (${h.hdr?.toFixed(2)}, hand ${h.hdS}, glove point ${h.hdP?.toArray().map(v=>v.toFixed(2))}) and poses with them`);}
 P(/skiRoll:s\.skiRoll/.test(s84)&&/vlean:s\.vlean/.test(s84)&&/skier\.position\.y\+=s\.dy/.test(s84),'replay viewer poses the rider with them');}
// NPC skiers: run the 58_npc edge block through edgeRoll + poseRider, measure ski edge vs body tilt through linked turns
{const s40=rd(SRC,'40_body_pose.js'), s58=rd(SRC,'58_npc.js'); const er=s40.slice(s40.indexOf('function edgeRoll'),s40.indexOf('// tipped on edge'));
 const blk=(s58.match(/\{const u=0\.9\/\(MAXEDGE\*0\.75\)[^\n]*?\}(?= \/\/|$)/m)||[''])[0];
 const s36=rd(SRC,'36_state_feel.js'), feelDef=s36.match(/const FEEL_DEF=\{[^;]*\};/)[0];
 const mod=`import * as THREE from '${pathToFileURL(THREEP).href}';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{} ,set:()=>true}),width:0,height:0})};
globalThis.localStorage={getItem:()=>null,setItem(){}}; const ntex=()=>null; const MAXEDGE=THREE.MathUtils.degToRad(62); ${feelDef} const FEEL=Object.assign({},FEEL_DEF); const BOOTF={arms:1}; let rider=null, camMode=0; const CAM={arms:0}; /* globals 31 poseRider reads (v64 chest-cam hands) */
${rd(SRC,'28_skis.js')}
${rd(SRC,'30_rider_model.js')}
${rd(SRC,'31_rider_pose.js')}
${er}
export function npcEdge(n,B,dt){ ${blk} }
export {THREE,MAXEDGE,FEEL,buildRider,poseRider};`;
 const OUT=path.join(os.tmpdir(),'carvegroove_npc.mjs'); fs.writeFileSync(OUT,mod); const M=await import(pathToFileURL(OUT).href+'?'+Date.now());
 P(blk.length>0,'58_npc gives its full-detail riders an edge roll block');
 const Rr=M.buildRider(), n={lean:0,ph:0}, B={ang:1,ar:0,pole:-1,sw:0,tp:-1,tpS:1,tw:0,wob:0}; const D=180/Math.PI, dt=1/60; const rows=[];
 for(let t=0,s=0;t<8;t+=dt){s+=11*dt; const ph=s/22*Math.PI; n.tl=-Math.sin(ph)*0.5; n.lean+=(n.tl-n.lean)*Math.min(1,dt*6); if(blk)M.npcEdge(n,B,dt); else B.skiRoll=0;
   M.poseRider(Rr,0.35,0.1,n.lean*1.5,t,null,B); const sk=Rr.skis[0]; const e=new M.THREE.Euler().setFromQuaternion(sk.quaternion); rows.push({t,body:n.lean*0.9*D,ski:(n.lean*0.9+e.z)*D,lev:B.vlean});}
 const r=rows.filter(x=>x.t>3), apex=r.reduce((m,x)=>Math.abs(x.body)>Math.abs(m.body)?x:m,r[0]); const ratio=apex.ski/apex.body, want=(0.75+0.25*M.FEEL.skiAngul)/0.75;
 const zs=k=>{const o=[]; for(let i=1;i<r.length;i++)if(Math.sign(r[i-1][k])!==Math.sign(r[i][k]))o.push(r[i-1].t+(r[i].t-r[i-1].t)*Math.abs(r[i-1][k])/(Math.abs(r[i-1][k])+Math.abs(r[i][k]))); return o;};
 const lead=Math.min(...zs('body').map(tb=>{const ts=zs('ski'); const near=ts.reduce((m,x)=>Math.abs(x-tb)<Math.abs(m-tb)?x:m,ts[0]); return tb-near;})); const zc=k=>k==='body'?lead:0;
 P(Math.abs(ratio-want)<0.08,`NPC skis roll ${ratio.toFixed(2)}x the body tilt at the apex (yours: ${want.toFixed(2)}x; ski ${apex.ski.toFixed(1)}° body ${apex.body.toFixed(1)}°)`);
 P(zc('body')-zc('ski')>0.01,`NPC skis cross flat ${((zc('body')-zc('ski'))*1000).toFixed(0)} ms before the body (edge lead like yours)`);
 P(Math.abs(apex.lev*M.MAXEDGE*0.75-apex.body/D)<1e-6,'NPC feet level for their real body tilt (vlean)');}
// skis in their trench (40_body_pose skiDent): shader lifts only points under the snow and no deeper than the trench; NPC riders stand on the snow
{const s40=rd(SRC,'40_body_pose.js'), s58=rd(SRC,'58_npc.js'), s84=rd(SRC,'84_replay_photo.js');
 const okS=/dd<0\.0&&dd>-uDent/.test(s40)&&/wq\.xyz\+=vd\*min\(\(0\.01-dd\)\/c,0\.15\)/.test(s40)&&/TRK_CLEAR=0\.004/.test(rd(SRC,'20_tracks.js'))&&/customProgramCacheKey=\(\)=>'skident'/.test(s40)&&/skiDent\(S\.pos\.x,S\.pos\.z,/.test(s40)&&/skiDent\(s\.pos\.x,s\.pos\.z,/.test(s84);
 const okH=/R\.root\.position\.y=(Hdisp|snowSurfY)\(n\.m\.position\.x,n\.m\.position\.z\)-0\.01\*FEEL\.bite\+SK\.waist\*0\.5\*Math\.sin\(ed\)/.test(s58);
 P(okS,'your skis draw their buried strip inside the open trench (live and in replays), only down to the trench depth, 1 cm up so they sit in front of the trench walls (4 mm up)');
 P(okH,'NPC riders stand on the drawn snow, low edge FEEL.bite cm in (were 4 cm under it)');}
console.log(pass.every(Boolean)?`ALL ${pass.length} PASS`:`${pass.filter(x=>!x).length} of ${pass.length} FAIL`); if(!pass.every(Boolean))process.exitCode=1;
if(PICS)await pics();
// ---------- CPU rasterizer pictures ----------
async function pics(){fs.mkdirSync(OUTD,{recursive:true});
  const W=960,Hh=540; const sun=norm([-0.29,0.545,0.79]); const hemiSky=[0.81,0.89,1.0], hemiG=[0.51,0.55,0.68];
  function norm(v){const l=Math.hypot(...v);return v.map(x=>x/l);}
  const shade=(alb,n,em)=>{const ndl=Math.max(0,n[0]*sun[0]+n[1]*sun[1]+n[2]*sun[2]), hm=0.5+0.5*n[1]; return alb.map((a,i)=>a*((hemiG[i]+(hemiSky[i]-hemiG[i])*hm)*0.55+[1,0.94,0.86][i]*2.6*ndl)/Math.PI+a*em);};
  const tone=c=>c.map(x=>{x*=2.4; return Math.round(255*Math.pow(Math.max(0,Math.min(1,x/(1+x)*1.35)),1/2.2));});
  async function view(Gx,cam,look,nm,mode,lit){const fwd=norm([look[0]-cam[0],look[1]-cam[1],look[2]-cam[2]]), rt=norm([-fwd[2],0,fwd[0]]), up=[rt[1]*fwd[2]-rt[2]*fwd[1],rt[2]*fwd[0]-rt[0]*fwd[2],rt[0]*fwd[1]-rt[1]*fwd[0]]; const f=1/Math.tan(22*Math.PI/180);
    const img=new Float32Array(W*Hh*3), zb=new Float32Array(W*Hh).fill(1e9), gz=new Float32Array(W*Hh).fill(1e9), gc=new Float32Array(W*Hh*4);
    // snow plane per pixel
    for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const sx=(i+0.5)/W*2-1, sy=1-(j+0.5)/Hh*2; const d=norm([fwd[0]+rt[0]*sx/f*W/Hh+up[0]*sy/f,fwd[1]+rt[1]*sx/f*W/Hh+up[1]*sy/f,fwd[2]+rt[2]*sx/f*W/Hh+up[2]*sy/f]);
      // plane: (P - (0,0.02,0))·N = 0
      const den=d[0]*N[0]+d[1]*N[1]+d[2]*N[2]; const t=-((cam[0])*N[0]+(cam[1]-0.02)*N[1]+cam[2]*N[2])/den; const k=(j*W+i);
      if(t>0){zb[k]=t*(d[0]*fwd[0]+d[1]*fwd[1]+d[2]*fwd[2]); const c=shade([0.94,0.955,0.985],N,0.22*0.7); img.set(c,k*3);} else img.set([0.5,0.65,0.9],k*3);}
    const A=Gx.trackGeo.attributes, nv=A.position.count, hasN=!!A.normal;
    const proj=p=>{const r=[p[0]-cam[0],p[1]-cam[1],p[2]-cam[2]]; const z=r[0]*fwd[0]+r[1]*fwd[1]+r[2]*fwd[2]; return [(r[0]*rt[0]+r[1]*rt[1]+r[2]*rt[2])/z*f*Hh/W, (r[0]*up[0]+r[1]*up[1]+r[2]*up[2])/z*f, z];};
    const camO={x:cam[0],y:cam[1],z:cam[2]};
    const vp=i=>{let p=[A.position.array[i*3],A.position.array[i*3+1],A.position.array[i*3+2]]; const sd=A.sdep?A.sdep.array[i]:0;
      if(mode==='game'&&sd>0&&Gx.twin){const s=Gx.twin({x:p[0],y:p[1],z:p[2]},camO,{x:A.snrm.array[i*3],y:A.snrm.array[i*3+1],z:A.snrm.array[i*3+2]},sd); p=[s.x,s.y,s.z];} return p;};
    const idx=Gx.trackGeo.index.array;
    for(let t=0;t<idx.length;t+=3){const ii=[idx[t],idx[t+1],idx[t+2]]; if(ii.every(i=>A.color.array[i*4+3]<0.003))continue;
      const P3=ii.map(vp), S2=P3.map(proj); if(S2.some(s=>s[2]<0.05))continue;
      const X=S2.map(s=>(s[0]*0.5+0.5)*W), Y=S2.map(s=>(0.5-s[1]*0.5)*Hh);
      const area=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]); if(Math.abs(area)<1e-9)continue; if(hasN&&area>0)continue; // front faces = CCW in GL = negative here (y down)
      const x0=Math.max(0,Math.floor(Math.min(...X))), x1=Math.min(W-1,Math.ceil(Math.max(...X))), y0=Math.max(0,Math.floor(Math.min(...Y))), y1=Math.min(Hh-1,Math.ceil(Math.max(...Y)));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+0.5, py=y+0.5; const w0=((X[1]-px)*(Y[2]-py)-(X[2]-px)*(Y[1]-py))/area, w1=((X[2]-px)*(Y[0]-py)-(X[0]-px)*(Y[2]-py))/area, w2=1-w0-w1; if(w0<0||w1<0||w2<0)continue;
        const iz=w0/S2[0][2]+w1/S2[1][2]+w2/S2[2][2], z=1/iz; const k=y*W+x; const pw=[w0/S2[0][2]*z,w1/S2[1][2]*z,w2/S2[2][2]*z];
        if(mode!=='truth'&&z>zb[k]*(1+2e-4)+1e-4)continue; if(z>=gz[k])continue; gz[k]=z;
        const g=(arr,c,n)=>pw[0]*arr[ii[0]*n+c]+pw[1]*arr[ii[1]*n+c]+pw[2]*arr[ii[2]*n+c]; const al=g(A.color.array,3,4);
        let col=[g(A.color.array,0,4),g(A.color.array,1,4),g(A.color.array,2,4)];
        if(lit&&hasN){const nn=norm([g(A.normal.array,0,3),g(A.normal.array,1,3),g(A.normal.array,2,3)]); col=shade(col,nn,0.2*0.7);} gc.set([...col,al],k*4);}}
    for(let k=0;k<W*Hh;k++)if(gz[k]<1e9){const a=gc[k*4+3]; for(let c=0;c<3;c++)img[k*3+c]=img[k*3+c]*(1-a)+gc[k*4+c]*a;}
    const buf=Buffer.alloc(W*Hh*3); for(let k=0;k<W*Hh;k++){const c=tone([img[k*3],img[k*3+1],img[k*3+2]]); buf[k*3]=c[0]; buf[k*3+1]=c[1]; buf[k*3+2]=c[2];}
    const raw=path.join(OUTD,nm+'.rgb'); fs.writeFileSync(raw,buf); return raw;}
  const Gb=BEFORE?await load(BEFORE,'before'):null; for(const g of [G,Gb].filter(Boolean)){g.FEEL.carveGroove=1; ride(g,{T:2.2});}
  // frame on the track a few metres behind the skier, cameras placed relative to the local travel direction
  const ctrOf=q=>{const v=slotVerts(G,q).slice(0,4); return [0,1,2].map(i=>v.reduce((m,p)=>m+[p.x,p.y,p.z][i]/4,0));}, k0=(G.track.slot-9+G.TN)%G.TN, c=ctrOf(k0), c1=ctrOf((k0+1)%G.TN);
  const fw=norm([c1[0]-c[0],0,c1[2]-c[2]]), rr=[-fw[2],0,fw[0]], at=(b,a,r,u)=>[c[0]+fw[0]*b+rr[0]*r,c[1]+u+fw[1]*b-Math.tan(SLOPE)*(fw[2]*b+rr[2]*r),c[2]+fw[2]*b+rr[2]*r];
  const views={chase:{cam:at(-3.5,0,0.3,1.7),look:at(1.2,0,0,0)},close:{cam:at(-0.9,0,0.55,0.62),look:at(0.4,0,0.05,0)},low:{cam:at(-1.3,0,1.0,0.22),look:at(0.5,0,0,0)}};
  const made=[];
  for(const [vn,v] of Object.entries(views)){for(const [mode,g,lit] of [['game',G,true],['truth',G,true],['naive',G,true],...(Gb?[['before',Gb,false]]:[])]){
    made.push([vn+'_'+mode,await view(g,v.cam,v.look,vn+'_'+mode,mode==='before'?'game':mode,lit)]);}}
  const py=`import sys,numpy as np\nfrom PIL import Image,ImageDraw\nW,H=${W},${Hh}\nrows=[]\nfor vn in ${JSON.stringify(Object.keys(views))}:\n  ims=[]\n  for m in ${JSON.stringify(['before','naive','game','truth'].filter(m=>m!=='before'||Gb))}:\n    a=np.fromfile(r'${OUTD}/'+vn+'_'+m+'.rgb',dtype=np.uint8).reshape(H,W,3); im=Image.fromarray(a); ImageDraw.Draw(im).text((8,8),vn+' / '+m,fill=(20,20,30)); ims.append(im)\n  row=Image.new('RGB',(W*len(ims)//2,H//2)); [row.paste(im.resize((W//2,H//2)),(i*W//2,0)) for i,im in enumerate(ims)]; rows.append(row)\n  g=np.fromfile(r'${OUTD}/'+vn+'_game.rgb',dtype=np.uint8).reshape(H,W,3).astype(float); t=np.fromfile(r'${OUTD}/'+vn+'_truth.rgb',dtype=np.uint8).reshape(H,W,3).astype(float)\n  print('%s game vs truth: mean abs diff %.2f / 255, pixels off by >12: %.3f%%'%(vn,np.abs(g-t).mean(),100*(np.abs(g-t).max(axis=2)>12).mean()))\nsheet=Image.new('RGB',(rows[0].width,sum(r.height for r in rows)))\ny=0\nfor r in rows: sheet.paste(r,(0,y)); y+=r.height\nsheet.save(r'${OUTD}/groove_sheet.png')\nfor vn in ['close']:\n  for m in ['game','truth']:\n    a=np.fromfile(r'${OUTD}/'+vn+'_'+m+'.rgb',dtype=np.uint8).reshape(H,W,3); Image.fromarray(a).save(r'${OUTD}/'+vn+'_'+m+'.png')\nprint('sheet',r'${OUTD}/groove_sheet.png')`;
  fs.writeFileSync(path.join(OUTD,'sheet.py'),py); console.log(execFileSync('python3',[path.join(OUTD,'sheet.py')]).toString());}
