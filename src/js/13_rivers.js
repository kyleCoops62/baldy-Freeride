// ---------- RIVERS (Kyle 11-26: "there's no Big Wood River") ----------
// The Big Wood and its creeks from OpenStreetMap centre lines. The bare-earth lidar/3DEP already holds the valley floor, but at
// 10 m the channel is smeared out, so each river gets: a water level that only ever runs downhill (smoothed running minimum of the
// ground along it, RV.sink below), a carved channel (flat bed under the water, banks sloping back up to the snow over RV.bank m),
// and a water ribbon drawn by 25_towns' tiles. H() and the terrain meshes pass through rvCarve, so physics and looks agree.
const RV={on:1, sink:0.9, bank:7, widths:{'Big Wood River':17,'East Fork Big Wood River':8,'Trail Creek':6,'Warm Springs Creek':7}, other:4, segs:[], pieces:[], grid:new Map(), gs:48, w:0, lvl:0};
function rvBuild(){ RV.segs.length=0; RV.pieces.length=0; RV.grid.clear(); if(!WLD.osm)return;
  const byName=new Map(); for(const r of WLD.osm.rivers){const pts=[]; for(let i=0;i<r.p.length;i+=2)pts.push([r.p[i]/10,r.p[i+1]/10]); if(pts.length>1)(byName.get(r.n)||byName.set(r.n,[]).get(r.n)).push(pts);}
  for(const [name,segs] of byName){ const W=RV.widths[name]||RV.other, chains=[], pcs=segs.map(s=>s.slice()), m=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<3;
    while(pcs.length){let c=pcs.shift(), grew=true; while(grew){grew=false; for(let i=0;i<pcs.length;i++){const q=pcs[i];
      if(m(c[c.length-1],q[0]))c=c.concat(q.slice(1)); else if(m(c[c.length-1],q[q.length-1]))c=c.concat(q.slice(0,-1).reverse()); else if(m(c[0],q[q.length-1]))c=q.slice(0,-1).concat(c); else if(m(c[0],q[0]))c=q.slice(1).reverse().concat(c); else continue;
      pcs.splice(i,1); grew=true; break;}} chains.push(c);}
    for(const c of chains){ const P=[]; for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6)); for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);} P.push(c[c.length-1]);
      if(P.length<3)continue; const g=P.map(([x,z])=>Hb(x,z)+RES(x,z)); if(g[0]<g[g.length-1]){P.reverse(); g.reverse();} // upstream first
      // water level: lowest ground across the channel (centre ± W/2), smoothed, then a running minimum so it never flows uphill
      const lo=P.map(([x,z],i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l; let v=g[i]; for(const o of [-0.5,-0.25,0.25,0.5]){const xx=x+nx*o*W,zz=z+nz*o*W; v=Math.min(v,Hb(xx,zz)+RES(xx,zz));} return v;});
      const h=lo.map((_,i)=>{let s=0,w=0; for(let j=Math.max(0,i-5);j<=Math.min(lo.length-1,i+5);j++){s+=lo[j];w++;} return s/w;});
      for(let i=1;i<h.length;i++)h[i]=Math.min(h[i],h[i-1]); for(let i=0;i<h.length;i++)h[i]-=RV.sink;
      RV.pieces.push({name,W,P,h});
      for(let i=1;i<P.length;i++){const S={ax:P[i-1][0],az:P[i-1][1],bx:P[i][0],bz:P[i][1],ha:h[i-1],hb:h[i],hw:W/2,name}; RV.segs.push(S);
        const r=S.hw+RV.bank, x0=Math.min(S.ax,S.bx)-r, x1=Math.max(S.ax,S.bx)+r, z0=Math.min(S.az,S.bz)-r, z1=Math.max(S.az,S.bz)+r;
        for(let gi=Math.floor(x0/RV.gs);gi<=Math.floor(x1/RV.gs);gi++)for(let gj=Math.floor(z0/RV.gs);gj<=Math.floor(z1/RV.gs);gj++){const k=gi*100003+gj;(RV.grid.get(k)||RV.grid.set(k,[]).get(k)).push(S);}}}}}
// nearest river at (x,z): returns how far into the channel (1 = in the water, fading to 0 at the top of the bank), sets RV.lvl, RV.d, RV.hw
function rvAt(x,z){ if(!RV.on||!RV.segs.length)return 0; const l=RV.grid.get(Math.floor(x/RV.gs)*100003+Math.floor(z/RV.gs)); if(!l)return 0;
  let best=1e9,bs=null,bt=0; for(const S of l){const dx=S.bx-S.ax,dz=S.bz-S.az,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-S.ax)*dx+(z-S.az)*dz)/L)),qx=S.ax+dx*t-x,qz=S.az+dz*t-z,dd=qx*qx+qz*qz-S.hw*S.hw*0.0; const e=Math.sqrt(dd)-S.hw; if(e<best){best=e;bs=S;bt=t;}}
  if(!bs||best>=RV.bank)return 0; RV.lvl=bs.ha+(bs.hb-bs.ha)*bt; RV.hw=bs.hw; RV.d=best; return best<=0?1:1-best/RV.bank;}
// within r metres of a river bank (cheap: the 48 m segment grid around the point)
function rvNear(x,z,r){ if(!RV.segs.length)return false; const g=RV.gs, i0=Math.floor((x-r)/g), i1=Math.floor((x+r)/g), j0=Math.floor((z-r)/g), j1=Math.floor((z+r)/g);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const l=RV.grid.get(i*100003+j); if(!l)continue; for(const S of l){const dx=S.bx-S.ax,dz=S.bz-S.az,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-S.ax)*dx+(z-S.az)*dz)/L)); if(Math.hypot(S.ax+dx*t-x,S.az+dz*t-z)-S.hw<r)return true;}} return false;}
// carve a surface height h at (x,z): flat bed 0.6 m under the water, banks easing back up to the ground
function rvCarve(x,z,h){ const w=rvAt(x,z); if(!w||roadMask(x,z))return h; /* under a road the crossing stays solid (bridge/culvert fill) */ const bed=RV.lvl-0.6; if(w>=1)return Math.min(h,bed);
  const t=1-w, s=t*t*(3-2*t), y=RV.lvl+0.2+(h-RV.lvl-0.2)*s; return Math.min(h,Math.max(bed,y));}
