// The heli map's close-up run drawing: two runs of the same kind that overlap read as one shape. The overlap is tinted
// once (not twice as dark) and neither run's edge line shows inside the other.
// usage (repo root, after tools/build.py): node --max-old-space-size=8000 tests/node/run.mjs tests/node/maprunpaint.mjs
export default async function(G){
  const ev=globalThis.__X.ev; let fails=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  const r=ev(`(()=>{ const F0=mdFeatures(), ez=F0.runs.find(f=>f.st.d==='intermediate'&&!f.st.glade&&!f.st.bowl&&!f.st.lane&&!f.st.free);
    const st=Object.assign({},ez.st,{w:40}), mk=pts=>({r:ez.r,st,pts,bb:[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))]});
    /* run A goes left to right across the tile, run B crosses it at a shallow angle */
    const A=mk([[-20,100],[220,100]]), B=mk([[-20,60],[220,150]]);
    MD.feat={runs:[A,B],lifts:[],roads:[],rivers:[],water:[],bld:[],objs:[]};
    const PX=512, t={x0:0,z0:0,s:200,L:4}, img=new Float32Array(PX*PX*4).fill(128), sv=MAPD.runLine, sa=MAPD.arrows; MAPD.runLine=0; MAPD.arrows=0;
    try{ for(const _ of mdVectors(t,img,PX)); } finally { MD.feat=F0; MAPD.runLine=sv; MAPD.arrows=sa; }
    const at=(x,z)=>{const k=(Math.floor(z/200*PX)*PX+Math.floor(x/200*PX))*4; return [img[k],img[k+1],img[k+2]];};
    /* single-run interior: on A, far from B; overlap: where both centres are close; B's edge line crosses A's interior */
    const one=at(190,100), both=at(105,103); let worst=0;
    for(let x=20;x<=200;x+=0.4){ const c=at(x,100); worst=Math.max(worst,Math.abs(c[0]-one[0])+Math.abs(c[1]-one[1])+Math.abs(c[2]-one[2])); }
    return {one,both,worst,bg:128}; })()`);
  const d=Math.abs(r.both[0]-r.one[0])+Math.abs(r.both[1]-r.one[1])+Math.abs(r.both[2]-r.one[2]);
  check(Math.abs(r.one[0]-r.bg)>5,`a run's corridor is tinted (${r.one.map(v=>v.toFixed(0))} on grey 128)`);
  check(d<1,`overlapping runs tint once: overlap ${r.both.map(v=>v.toFixed(0))} vs one run ${r.one.map(v=>v.toFixed(0))}`);
  check(r.worst<1,`no edge line of one run shows inside the other (largest change along run A's middle: ${r.worst.toFixed(1)})`);
  return fails;
}
