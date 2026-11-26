// powtracks: the v36 lasting tracks in powder (20b_powder_tracks). Rides the test map's deep powder lane and checks that a trench is laid
// behind you (a point every ~0.5 m, as deep as you sank, drawn as a sunken U with berms), that the groomer gets none, that the same run lays
// the same line at 30 and 240 fps, that a crash in powder leaves a gouge and a crater, that the tracks save and load back, that snowfall fills
// them in, that a full ring keeps working, and that the old soft trail steps aside in powder.
// MAP=test node tests/node/run.mjs tests/node/powtracks.mjs
export default async G=>{const S=G.S,I=G.input,PT=G.PT,THREE=G.THREE; let ok=true; globalThis.__hold=true;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const prim=v=>v==null||typeof v!=='object'; let S0=null;
  const go=(where,sp)=>{G.start(where); if(!S0){S0={}; for(const k of Object.keys(S))if(prim(S[k]))S0[k]=S[k];} else {for(const k of Object.keys(S))if(prim(S[k])&&!(k in S0))delete S[k]; Object.assign(S,S0);}
    const p=G.starts[where], x=p[0], z=p[1], n=G.normalAt(x,z,new THREE.Vector3()), psi=Math.atan2(n.x,n.z); S.pos.set(x,G.H(x,z),z); S.psi=psi; S.vel.set(Math.sin(psi)*sp,0,Math.cos(psi)*sp);
    S.ground=true; S.crashed=0; S.airT=0; S.fluid=null; G.CB.on=false; G.PHYS.acc=0; G.PHYS.on=false; G.PHYS.has=false; Object.assign(I,{lean:0,fore:0,crouch:false,grab:false,pole:false,analog:true});
    G.ptClear(true);};
  const ride=(fps,secs,each)=>{const dt=1/fps; for(let t=0;t<secs-1e-9;t+=dt){each&&each(t); G.loopStep(dt);}};
  const pts=()=>{const out=[], s0=(PT.head-PT.n+PT.cap)%PT.cap; for(let j=0;j<PT.n;j++){const o=((s0+j)%PT.cap)*8; out.push([...PT.d.subarray(o,o+8)]);} return out;};
  // 1. ride the deep lane for 6 s, carving a little
  go('powder',8); const turn=t=>{I.lean=[0.4,0.4,-0.4,-0.4,0.5,0,-0.5,0.3,0.3,-0.3,-0.3,0][Math.floor(t*2+1e-6)]??0;}; /* inputs change on the half second, which every frame rate lands on */ ride(60,6,turn); const P=pts(); const gaps=P.map((p,j)=>j&&!p[5]?Math.hypot(p[0]-P[j-1][0],p[1]-P[j-1][1]):-1).filter(g=>g>=0);
  const dep=P.map(p=>p[4]), lines=P.filter(p=>p[5]).length; const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
  say(P.length>40&&lines<=2&&Math.max(...gaps)<0.75&&mean(gaps)>0.45&&P.every(p=>p.slice(0,5).every(Number.isFinite)),`deep powder, 6 s: ${P.length} points in ${lines} line(s), ${mean(gaps).toFixed(2)} m apart (max ${Math.max(...gaps).toFixed(2)})`);
  say(Math.min(...dep)>0.04&&Math.max(...dep)<=0.5,`trench depth ${(Math.min(...dep)*100).toFixed(0)} to ${(Math.max(...dep)*100).toFixed(0)} cm (you sank ${(S.sink*100).toFixed(0)} cm at the end)`);
  // the drawn trench: the floor vertex of a laid segment sits its depth under the snow (sdep), the berms above it, and nothing is NaN
  const A=G.ptGeo.attributes, i=(PT.head-5+PT.cap)%PT.cap, v0=i*32; let floor=0, berm=-1, nan=false;
  for(let v=v0;v<v0+32;v++){floor=Math.max(floor,A.sdep.array[v]); if(!Number.isFinite(A.position.array[v*3+1]))nan=true;}
  { const d=Math.max(PT.d[i*8+4],PT.d[((i-1+PT.cap)%PT.cap)*8+4]); berm=0; for(let v=v0;v<v0+32;v++)if(A.sdep.array[v]===0&&A.color.array[v*4+3]>0)berm++;
    say(!nan&&Math.abs(floor-d)<1e-4&&berm>0,`a drawn segment: floor ${(floor*100).toFixed(1)} cm down (deeper end ${(d*100).toFixed(1)} cm), ${berm} raised or level vertices showing`);}
  let shown=0; for(let q=0;q<PT.cap;q++)if(A.color.array[(q*32+8)*4+3]>0)shown++; say(Math.abs(shown-(P.length-lines))<=1,`${shown} segments drawn for ${P.length} points`);
  // the old soft trail steps aside in powder
  const tp=globalThis.__EV('trackPoint(S.pos.x,S.pos.z)'); console.log('  end state',S.ground,S.crashed,(S.powder||0).toFixed(2),!!S.rail); say(tp.pt===1,`soft trail hidden in powder (pt=${tp.pt})`);
  // 2. the same run at 30 and 240 fps lays the same line
  const lay=fps=>{go('powder',8); ride(fps,6,turn); return pts();}; const a=lay(240), b=lay(30); const m=Math.min(a.length,b.length); let dmax=0; for(let j=0;j<m;j++)dmax=Math.max(dmax,Math.hypot(a[j][0]-b[j][0],a[j][1]-b[j][1]));
  say(Math.abs(a.length-b.length)<=1&&dmax<0.1,`240 vs 30 fps: ${a.length} vs ${b.length} points, at most ${(dmax*100).toFixed(1)} cm apart`);
  // 3. a groomer gets no trench
  go('summit',8); ride(60,4); say(PT.n===0,`black groomer, 4 s: ${PT.n} points`);
  // 4. a crash in powder: the body gouges the snow as it slides, and leaves a crater where it lay
  go('powder',12); ride(60,1); const n1=PT.n, c1=PT.craters; G.crash('Tips dove in the deep snow.'); let up=false; G.BUS.on('getup',()=>up=true); ride(60,G.CRASH.maxT+2,()=>{}); 
  for(let t=0;t<2&&S.crashed;t+=1/60)G.loopStep(1/60);
  say(PT.craters===c1+1&&PT.n>n1+3,`crash in powder: ${PT.n-n1} new points (body slide and crater), craters ${PT.craters-c1}, got up ${up}`);
  // 5. save and load back
  const before=pts(); globalThis.localStorage&&localStorage.removeItem(G.PT.key||'x'); const saved=G.ptSave(); G.ptClear(true); const n=G.ptLoad(); G.ptRebuild(); const after=pts();
  const same=n===before.length&&after.every((p,j)=>Math.abs(p[0]-before[j][0])<1e-3&&Math.abs(p[1]-before[j][1])<1e-3&&Math.abs(p[4]-before[j][4])<1e-6);
  say(saved&&same,`saved ${before.length} points and loaded back ${n}, all the same`);
  // 6. snowfall fills them in: a storm (2.4) for 10 minutes takes them to under a quarter of their depth; no snow changes nothing
  const d0=mean(pts().map(p=>p[4])); G.ptFill(1,0); PT.t+=3600; /* an hour of clear sky first: it must not count once snow starts */ for(let t=0;t<60;t++){PT.t+=1; G.ptFill(1,0);} const dNo=mean(pts().map(p=>p[4]));
  for(let t=0;t<600;t++){PT.t+=1; G.ptFill(1,2.4);} /* 1 s frames: the whole ring every 20 s */ const d1=mean(pts().map(p=>p[4]));
  say(dNo===d0&&d1<d0*0.25,`storm for 10 min fills the tracks from ${(d0*100).toFixed(1)} cm to ${(d1*100).toFixed(1)} cm deep on average (no snow: ${(dNo*100).toFixed(1)})`);
  // 7. a full ring keeps the newest tracks
  G.ptClear(true); const x0=G.starts.powder[0], z0=G.starts.powder[1]; 
  globalThis.__EV(`for(let j=0;j<PT.cap+250;j++)ptAdd(${x0}+Math.sin(j*0.01)*20,${z0}+j*0.5%300,0,0.3,0.1,j%400===0)`);
  const R=pts(); say(PT.n===PT.cap&&R[0][5]===1&&R.every(p=>Number.isFinite(p[0])),`full ring: ${PT.n} of ${PT.cap} points, oldest line starts clean`);
  G.ptClear(true);
  console.log(ok?'PASS powder tracks':'FAIL powder tracks'); return ok;};
