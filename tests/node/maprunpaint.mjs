// The heli map's close-up run drawing: two runs of the same kind that overlap read as one shape. The overlap is tinted
// once (not twice as dark) and neither run's edge line shows inside the other. Run lines bend smoothly through their own points.
// Groomed snow fades in instead of switching on at one pixel (a hard cut stair-stepped along the groom raster).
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
  // smooth run lines: every original point is kept, the ends don't move, and the sharpest bend between drawn points is small
  const s=ev(`(()=>{ let worst=0, kept=true, ends=true, turnRaw=0, turnNew=0, maxStep=0;
    const turn=p=>{let m=0; for(let i=1;i<p.length-1;i++){const a=Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]), b=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]); let d=Math.abs(b-a); if(d>Math.PI)d=2*Math.PI-d; m=Math.max(m,d);} return m*180/Math.PI;};
    for(const r of LINES.runs)for(const sg of r.segs){ if(sg.length<3)continue; const q=mdSmooth(sg);
      ends=ends&&q[0][0]===sg[0][0]&&q[0][1]===sg[0][1]&&q[q.length-1][0]===sg[sg.length-1][0]&&q[q.length-1][1]===sg[sg.length-1][1];
      for(const p of sg)if(!q.some(u=>Math.abs(u[0]-p[0])<1e-6&&Math.abs(u[1]-p[1])<1e-6))kept=false;
      for(let i=1;i<q.length;i++){const l=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]); if(l<200)maxStep=Math.max(maxStep,l);}
      /* bends at points that are not a kept corner of the original line */
      const corner=new Set(); for(let i=1;i<sg.length-1;i++)if(mdTurn(sg[i-1],sg[i],sg[i+1])>MD_CORNER)corner.add(sg[i][0]+','+sg[i][1]);
      for(let i=1;i<sg.length-1;i++){const d=mdTurn(sg[i-1],sg[i],sg[i+1]); if(d<=MD_CORNER&&Math.hypot(sg[i][0]-sg[i-1][0],sg[i][1]-sg[i-1][1])>1&&Math.hypot(sg[i+1][0]-sg[i][0],sg[i+1][1]-sg[i][1])>1)turnRaw=Math.max(turnRaw,d);}
      for(let i=1;i<q.length-1;i++){ if(corner.has(q[i][0]+','+q[i][1]))continue; if(Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1])<0.5||Math.hypot(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1])<0.5)continue; turnNew=Math.max(turnNew,mdTurn(q[i-1],q[i],q[i+1]));}
      /* how far the curve strays from the straight segments it replaces */
      for(let i=0,j=0;i<sg.length-1;i++){ const a=sg[i],b=sg[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<1e-6)continue; while(j<q.length&&!(Math.abs(q[j][0]-a[0])<1e-6&&Math.abs(q[j][1]-a[1])<1e-6))j++;
        for(let k=j+1;k<q.length;k++){ const p=q[k]; if(Math.abs(p[0]-b[0])<1e-6&&Math.abs(p[1]-b[1])<1e-6)break; const dd=Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/L; worst=Math.max(worst,dd/L);}}}
    return {kept,ends,turnRaw,turnNew,maxStep,worst}; })()`);
  check(s.kept&&s.ends,`smoothed run lines go through every original point and keep their ends (${s.kept}, ${s.ends})`);
  check(s.turnNew<s.turnRaw*0.4,`sharpest bend between drawn points (real corners over ${ev('MD_CORNER')}° kept): ${s.turnRaw.toFixed(0)}° before, ${s.turnNew.toFixed(0)}° after smoothing`);
  check(s.worst<0.2,`the smooth line stays near its straight segments (strays at most ${(s.worst*100).toFixed(0)}% of a segment's length)`);
  // groomed snow tint across one grid cell where the groom layer goes 0 -> 1: no single pixel takes the whole step
  const gj=ev(`(()=>{ const G=8, G1=G+1, PX=64, lay=new Float32Array(G1*G1*6); for(let j=0;j<G1;j++)for(let i=0;i<G1;i++){const k=(j*G1+i)*6; lay[k]=0.6; lay[k+1]=7000; lay[k+4]=i>=4?1:0;}
    const img=new Uint8Array(PX*PX*4), sc=MAPD.contour; MAPD.contour=0; try{ for(const _ of mdPixels({s:64,x0:0,z0:0,L:4},lay,img,G,PX,null,new Float32Array(G1*6),new Float32Array(G1))); } finally { MAPD.contour=sc; }
    const row=32*PX*4; let jump=0, full=0; for(let x=1;x<PX;x++){const o=row+x*4, p=o-4; jump=Math.max(jump,Math.abs(img[o]-img[p])+Math.abs(img[o+1]-img[p+1])+Math.abs(img[o+2]-img[p+2]));}
    full=Math.abs(img[row+(PX-1)*4]-img[row])+Math.abs(img[row+(PX-1)*4+1]-img[row+1])+Math.abs(img[row+(PX-1)*4+2]-img[row+2]); return {jump,full}; })()`);
  check(gj.full>20&&gj.jump<=gj.full*0.5,`groomed snow fades in: biggest pixel-to-pixel step ${gj.jump} of the full ${gj.full} tint`);
  return fails;
}
