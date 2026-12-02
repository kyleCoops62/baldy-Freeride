// v93 steep fall-line hold: on the 38° test lane, with the skis pointed dev° across the fall line, the drawn shoulders should turn back
// toward the fall line (FWT jump/pivot turns). Measures the shoulder axis of the drawn torso.  MAP=test node ... tests/node/fallhold.mjs
export default async G=>{const S=G.S,X=globalThis.__X,T=G.THREE; const i=G.LINES?null:null; X.tmGo(9); for(let k=0;k<60;k++)G.step(1/240);
 const v=()=>new T.Vector3(); let ok=true; const say=(p,m)=>{if(!p)ok=false; console.log((p?'ok   ':'FAIL ')+m);};
 function probe(dev,hold){X.FEEL.fallHold=hold; const x=S.pos.x, z=S.pos.z; const nx=(G.H(x-1,z)-G.H(x+1,z))/2, nz=(G.H(x,z-1)-G.H(x,z+1))/2, fall=Math.atan2(nx,nz);
  S.fluid=null; let tw=0; for(let k=0;k<480;k++){S.psi=fall+dev*Math.PI/180; S.pos.set(x,G.H(x,z),z); S.vel.set(Math.sin(S.psi)*8,0,Math.cos(S.psi)*8); S.ground=true; S.crashed=0; S.yawRate=0; S.lean=0; G.upd(1/240);} 
  G.rider.root.updateMatrixWorld(true); const a=new T.Vector3(1,0,0).applyQuaternion(G.rider.torso.getWorldQuaternion(new T.Quaternion())); /* the drawn torso's shoulder axis */ const fx=Math.sin(fall),fz=Math.cos(fall); /* shoulder line vs the line square to the fall line */
  const ang=Math.abs(90-Math.acos(Math.max(-1,Math.min(1,(a.x*fx+a.z*fz)/Math.hypot(a.x,a.z))))*57.3); return {chF:ang, tw:S.fluid.tw*57.3};}
 for(const dev of [-50,-30,30,50]){const off=probe(dev,0), on=probe(dev,0.75); say(on.chF<off.chF-10&&on.chF<25,`skis ${dev}° off the fall line: chest ${off.chF.toFixed(0)}° off it without the hold (twist ${off.tw.toFixed(0)}°), ${on.chF.toFixed(0)}° with it (twist ${on.tw.toFixed(0)}°)`);}
 console.log(ok?'PASS fall-line hold':'FAIL fall-line hold'); return ok;};
