// v28: drawn-ski penetration while carving / riding straight on test lanes (green, blue, deep powder, black), FEEL.skiContact off then on.
// With it on, groomer carves should stay within ~6 cm peak; powder is meant to sink (visSink), so it should match off. Speeds vary run to run.
export default async G=>{const X=globalThis.__X, S=G.S, I=G.input; G.start('park'); globalThis.__hold=true; const V=new G.THREE.Vector3();
 const pen=()=>{let w=-9; G.skier.updateMatrixWorld(true); for(const m of X.skis){const a=m.geometry.attributes.position; for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/120))){V.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld); const d=G.H(V.x,V.z)+0.02-V.y; if(d>w)w=d;}} return w;};
 for(const lane of [0,3,6,7]){for(const on of [0,1]){X.FEEL.skiContact=on; X.tmGo(lane); S.vel.set(0,0,0); S.spin=0; S.lean=0; S.crashed=0; for(const k of Object.keys(I))if(typeof I[k]==='boolean')I[k]=false; I.lean=0;I.fore=0;
   const dt=1/120; let t=0,n=0,pk=0,sum=0,lifted=0,y0=0,dy=0; const mode=lane===6?'straight':'carve';
   for(let i=0;i<120*14;i++){t+=dt; I.lean=mode==='carve'?(Math.sin(t*2.2)>0?1:-1):0; G.step(dt); const yb=G.skier.position.y; G.upd(dt); if(t>3&&S.ground){const p=pen(); n++; sum+=p; if(p>pk)pk=p;}}
   console.log(`lane ${lane} ${mode} skiContact ${on}: ski pen peak ${(pk*100).toFixed(1)} cm mean ${(sum/n*100).toFixed(1)} cm, v ${S.vel.length().toFixed(1)}, crashed ${S.crashed>0}`);}}};
