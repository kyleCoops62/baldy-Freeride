// ---------- CAT TRACKS (Kyle 11-25: "make them flatter but still let you gain momentum") ----------
// Baldy's cat tracks (I-80, the Lanes, Machine Road) are graded roads cut across the slope: a flat cross-section and a steady
// downhill grade. The 4 m lidar keeps the real bench, but its side tilt and bumps made them slow and twitchy. Here each track's
// centre line (OSM, via lines.json) gets a smoothed height profile that never climbs and keeps at least CT.minGrade, and H()
// blends the snow to that flat level across CT.hw metres (full) + CT.edge metres (fade into the slope).
const CT={on:1, hw:4.5, edge:5, minGrade:0.07, smooth:24, maxFill:2, maxCut:2.5, glide:0.8, names:/^(I-80|.* Lane|Machine Road|Marlane.*|Lilly Marlane)$/, segs:[], pieces:[], grid:new Map(), gs:32};
let ctSys=false;
function ctBuild(){ if(!ctSys){ctSys=true; const rb=()=>{ctBuild(); if(patch.mesh)updatePatch(S.pos.x,S.pos.z,true);};
    system('catTracks',{step:6,name:'Cat tracks: graded flat, always downhill (I-80, the Lanes)',status:'live',live:true,settings:[
    {g:'Cat tracks',lab:'Grade the cat tracks (0 off · 1 on)',mn:0,mx:1,st:1,get:()=>CT.on,set:v=>{CT.on=v;rb();},def:1},
    {g:'Cat tracks',lab:'Flat width each side of the centre line (m)',mn:2,mx:8,st:0.5,get:()=>CT.hw,set:v=>{CT.hw=v;rb();},def:4.5},
    {g:'Cat tracks',lab:'Fade into the slope (m)',mn:1,mx:12,st:0.5,get:()=>CT.edge,set:v=>{CT.edge=v;rb();},def:5},
    {g:'Cat tracks',lab:'Minimum downhill grade (fraction, 0.07 = 4°)',mn:0,mx:0.15,st:0.005,get:()=>CT.minGrade,set:v=>{CT.minGrade=v;rb();},def:0.07},
    {g:'Cat tracks',lab:'Most snow added to keep the grade (m)',mn:0,mx:5,st:0.1,get:()=>CT.maxFill,set:v=>{CT.maxFill=v;rb();},def:2},
    {g:'Cat tracks',lab:'Deepest cut through a rise (m)',mn:0,mx:6,st:0.1,get:()=>CT.maxCut,set:v=>{CT.maxCut=v;rb();},def:2.5},
    {g:'Cat tracks',lab:'Snow friction on the track (× groomer)',mn:0.4,mx:1.2,st:0.05,get:()=>CT.glide,set:v=>{CT.glide=v;},def:0.8}]});}
  CT.segs.length=0; CT.pieces.length=0; CT.grid.clear(); if(!LINES||!LINES.runs)return;
  for(const r of LINES.runs){ if(r.area||!CT.names.test(r.n))continue;
    // join this track's OSM pieces end to end (they share end points), so one profile runs through the junctions without a step
    const pcs=r.segs.filter(q=>q.length>1).map(q=>q.slice()), chains=[];
    while(pcs.length){let c=pcs.shift(), grew=true; while(grew){grew=false; for(let i=0;i<pcs.length;i++){const q=pcs[i], m=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<6;
      if(m(c[c.length-1],q[0]))c=c.concat(q.slice(1)); else if(m(c[c.length-1],q[q.length-1]))c=c.concat(q.slice(0,-1).reverse()); else if(m(c[0],q[q.length-1]))c=q.slice(0,-1).concat(c); else if(m(c[0],q[0]))c=q.slice(1).reverse().concat(c); else continue;
      pcs.splice(i,1); grew=true; break;}} chains.push(c);}
    // a track that crests in the middle (I-80 climbs ~40 m from one end) is two downhill tracks from the crest
    const parts=[]; for(const c of chains){ let mi=0, mv=-1e9; c.forEach((q,i)=>{const v=Hb(q[0],q[1]); if(v>mv){mv=v; mi=i;}});
      const e0=Hb(...c[0]), e1=Hb(...c[c.length-1]); if(mi>2&&mi<c.length-3&&mv-Math.max(e0,e1)>2){parts.push(c.slice(0,mi+1).reverse(), c.slice(mi));} else parts.push(c);}
    for(const sg of parts){
      // resample every 4 m, then the bare-ground profile along it
      const P=[]; for(let i=1;i<sg.length;i++){const a=sg[i-1],b=sg[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4)); for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);} P.push(sg[sg.length-1]);
      if(Hb(...P[0])<Hb(...P[P.length-1]))P.reverse(); // top first
      const n=P.length, raw=P.map(([x,z])=>Hb(x,z)+RES(x,z)), d=[0]; for(let i=1;i<n;i++)d.push(d[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
      // smooth along the track (±CT.smooth m), then make it run downhill all the way: never up, at least minGrade where the fill stays small
      let h=raw.map((_,i)=>{let s=0,w=0; for(let j=i;j>=0&&d[i]-d[j]<=CT.smooth;j--){s+=raw[j];w++;} for(let j=i+1;j<n&&d[j]-d[i]<=CT.smooth;j++){s+=raw[j];w++;} return s/w;});
      for(let i=n-2;i>=0;i--){const need=h[i+1]+CT.minGrade*(d[i+1]-d[i]); if(h[i]<need)h[i]=Math.min(need,raw[i]+CT.maxFill);}
      for(let i=1;i<n;i++)if(h[i]>h[i-1])h[i]=Math.max(h[i-1],raw[i]-CT.maxCut); // never climbs, unless that would cut deeper than maxCut into a real rise
      CT.pieces.push({run:r.n,P,h,raw});
      for(let i=1;i<n;i++){const S={ax:P[i-1][0],az:P[i-1][1],bx:P[i][0],bz:P[i][1],ha:h[i-1],hb:h[i],run:r.n}; CT.segs.push(S);
        const x0=Math.min(S.ax,S.bx)-CT.hw-CT.edge, x1=Math.max(S.ax,S.bx)+CT.hw+CT.edge, z0=Math.min(S.az,S.bz)-CT.hw-CT.edge, z1=Math.max(S.az,S.bz)+CT.hw+CT.edge;
        for(let gi=Math.floor(x0/CT.gs);gi<=Math.floor(x1/CT.gs);gi++)for(let gj=Math.floor(z0/CT.gs);gj<=Math.floor(z1/CT.gs);gj++){const k=gi*100003+gj;(CT.grid.get(k)||CT.grid.set(k,[]).get(k)).push(S);}}}}}
// flattened track height + blend weight at (x,z): returns weight (0 = not on a track) and writes the height into CT.h
function ctAt(x,z){ if(!CT.on||!CT.segs.length)return 0; const l=CT.grid.get(Math.floor(x/CT.gs)*100003+Math.floor(z/CT.gs)); if(!l)return 0;
  let best=1e9, bh=0; for(const S of l){const dx=S.bx-S.ax,dz=S.bz-S.az,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-S.ax)*dx+(z-S.az)*dz)/L)),qx=S.ax+dx*t-x,qz=S.az+dz*t-z,dd=qx*qx+qz*qz; if(dd<best){best=dd; bh=S.ha+(S.hb-S.ha)*t;}}
  const d=Math.sqrt(best); if(d>=CT.hw+CT.edge)return 0; CT.h=bh; if(d<=CT.hw)return 1; const u=1-(d-CT.hw)/CT.edge; return u*u*(3-2*u);}
