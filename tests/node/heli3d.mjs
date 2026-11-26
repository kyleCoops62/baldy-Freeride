// 3D map close-up (73_heli_map_detail + 72 labels), no browser: builds the heli map scene headless, flies the map camera to a few spots,
// streams every close-up tile it asks for and checks them; writes PNG mosaics of the baked tiles (top-down) so the map can be looked at.
// usage (repo root, after tools/build.py): node --max-old-space-size=8000 tests/node/run.mjs tests/node/heli3d.mjs   (OUT=dir for pictures, SPOTS=a,b)
import fs from 'fs'; import zlib from 'zlib'; import path from 'path';
const OUT=process.env.OUT||'/tmp/heli3d'; fs.mkdirSync(OUT,{recursive:true});
function crc(b){let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;} let x=0xffffffff; for(const v of b)x=t[(x^v)&255]^(x>>>8); return (x^0xffffffff)>>>0;}
function png(file,w,h,rgba){const raw=Buffer.alloc((w*4+1)*h); for(let y=0;y<h;y++){raw[y*(w*4+1)]=0; Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1);}
  const ch=(t,d)=>{const l=Buffer.alloc(4); l.writeUInt32BE(d.length); const td=Buffer.concat([Buffer.from(t),d]); const c=Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l,td,c]);};
  const ih=Buffer.alloc(13); ih.writeUInt32BE(w,0); ih.writeUInt32BE(h,4); ih[8]=8; ih[9]=6; fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))]));}
export default async function(G){
  const X=globalThis.__X, ev=X.ev; let fails=0; const check=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fails++;};
  for(let i=0;i<150&&!G.WLD.on;i++)await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<150&&!ev('typeof mapImg!=="undefined"&&mapImg');i++)await new Promise(r=>setTimeout(r,200));
  ev('MD.keepImg=true; MAPD.ms=60000; MAPD.cache=400; MAPD.prefetch=0; MAPD.fade=0;'); // streaming order, prefetch and the dissolve: tests/node/mapstream.mjs
  let t0=Date.now(); ev('buildHeli3D()'); console.log('buildHeli3D',Date.now()-t0,'ms; lifts',JSON.stringify(ev('MD.liftStat')),'tree cells',ev('MD.cells.length'),'building cells',ev('MD.bcells.length'));
  if(!ev('TESTMAP'))check(ev('MD.liftStat.towers')>100&&ev('MD.liftStat.chairs')>300,'lifts have towers + chairs'); // the test map has no lifts
  // runs all have a difficulty
  const runs=ev('LINES.runs.map(r=>[r.n,mdDiff(r),r.area||"baldy"])'); const by={}; for(const [n,d] of runs)by[d]=(by[d]||0)+1; console.log('difficulties',JSON.stringify(by));
  check(runs.every(r=>['easy','intermediate','advanced','expert','freeride'].includes(r[1])),'every run has a trail-map difficulty');
  const spots={summit:'starts.summit',riverrun:'[2650,-60]',warm:'[60,-1380]',dollar:'starts.dollarPark',ketchum:'(()=>{const T=Object.values(TOWNS).find(t=>/Ketchum/.test(t.n)); return lonlat(T.ll[0],T.ll[1]);})()'};
  const want=(process.env.SPOTS||'summit,riverrun,warm,dollar,ketchum').split(',');
  for(const sp of want){ const c=ev(spots[sp]); if(!c){console.log('skip',sp); continue;}
    for(const d of (process.env.DS||'2400,700,180').split(',').map(Number)){
      ev(`H3.tx=${c[0]};H3.tz=${c[1]};H3.d=${d};H3.el=0.72;H3.az=0.75;h3Cam.aspect=1400/900;h3Cam.near=Math.max(2,Math.min(20,H3.d*0.05));h3Cam.updateProjectionMatrix();h3CamPos();h3Cam.updateMatrixWorld();`);
      t0=Date.now(); const b0=ev('MD.baked'); let n=0; for(;n<400;n++){ev('mdFrame()'); if(!ev('MD.want.length')&&!ev('MD.job'))break;} ev('mdFrame()');
      const st=ev('MD.stat'), dt=Date.now()-t0, nb=ev('MD.baked')-b0;
      const lv=ev('[...MD.drawn].map(t=>t.L)'); const hist={}; for(const l of lv)hist[l]=(hist[l]||0)+1;
      console.log(`${sp} d=${d}: drawn ${st.drawn} levels ${JSON.stringify(hist)} baked ${nb} in ${dt} ms (${nb?Math.round(dt/nb):0} ms/tile), tiles kept ${st.tiles}`);
      // drawn tiles never overlap, mask covers exactly them
      const D=ev('[...MD.drawn].map(t=>[t.x0,t.z0,t.s])'); let ov=0; for(let i=0;i<D.length;i++)for(let j=i+1;j<D.length;j++){const a=D[i],b=D[j]; if(a[0]<b[0]+b[2]-0.01&&b[0]<a[0]+a[2]-0.01&&a[1]<b[1]+b[2]-0.01&&b[1]<a[1]+a[2]-0.01)ov++;}
      check(ov===0&&D.length>0,`${sp} d=${d}: ${D.length} drawn tiles, none overlap`);
      const maskN=ev('MD.mask.reduce((a,v,i)=>a+(i%4===0&&v>0?1:0),0)'), want2=ev('(()=>{const b=mapBox(),[nx,nz]=MD.mn; let n=0; for(const t of MD.drawn){const i0=Math.round((t.x0-b[0])/MD.TX),j0=Math.round((t.z0-b[1])/MD.TX),k=Math.round(t.s/MD.TX); n+=Math.max(0,Math.min(nx,i0+k)-Math.max(0,i0))*Math.max(0,Math.min(nz,j0+k)-Math.max(0,j0));} return n;})()'); // cells inside the mask grid check(Math.abs(maskN-want2)<0.5,`${sp} d=${d}: far relief cut under exactly the drawn tiles (${maskN}/${want2} cells)`);
      // ground under the target is covered by a tile of a sensible level
      const under=ev(`(()=>{for(const t of MD.drawn)if(${c[0]}>=t.x0&&${c[0]}<t.x0+t.s&&${c[1]}>=t.z0&&${c[1]}<t.z0+t.s)return t.L; return 0;})()`); check(under>=(d<300?4:d<1000?3:2),`${sp} d=${d}: target under a level ${under} tile`);
      // tile heights follow H
      const herr=ev(`(()=>{let e=0; for(const t of MD.drawn){const G=MAPD.grid,G3=G+3,dx=t.s/G; for(const [i,j] of [[0,0],[G,G],[G>>1,G>>2],[7,G-3]])e=Math.max(e,Math.abs(t.hg[(j+1)*G3+i+1]-H(t.x0+i*dx,t.z0+j*dx)));} return e;})()`); check(herr<0.01,`${sp} d=${d}: tile heights = H (max err ${herr.toFixed(4)} m)`);
      // labels: none overlap, all upright-ish
      const L=ev(`h3LayoutLabels(1400,900).map(o=>({t:o.I.L.t,u:o.u,v:o.v,ang:o.ang,hw:(o.I.L.t.length*7+26)/2+3,hh:12}))`); let lo=0; for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)if(ev(`h3Hit(${JSON.stringify(L[i])},${JSON.stringify(L[j])})`))lo++;
      check(lo===0&&L.every(o=>Math.abs(o.ang)<=Math.PI/2+1e-6),`${sp} d=${d}: ${L.length} labels, ${lo} overlaps, all readable (${L.slice(0,6).map(o=>o.t+'@'+Math.round(o.ang*57.3)+'°').join(', ')})`);
      // mosaic of the drawn tiles around the target (top-down, 2048 px)
      const span=Math.min(3000,d*2.2), M=Math.min(2048,Math.round(span/Math.max(0.25,span/2048))), img=new Uint8Array(M*M*4), x0=c[0]-span/2, z0=c[1]-span/2, mpp=span/M;
      const T=ev(`[...MD.drawn].filter(t=>t.x0<${x0+span}&&t.x0+t.s>${x0}&&t.z0<${z0+span}&&t.z0+t.s>${z0}).map(t=>({x0:t.x0,z0:t.z0,s:t.s,img:t.img}))`);
      const PX=ev('MAPD.px'); for(const t of T){ const i0=Math.max(0,Math.floor((t.x0-x0)/mpp)), i1=Math.min(M-1,Math.ceil((t.x0+t.s-x0)/mpp)), j0=Math.max(0,Math.floor((t.z0-z0)/mpp)), j1=Math.min(M-1,Math.ceil((t.z0+t.s-z0)/mpp));
        for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+(i+0.5)*mpp, z=z0+(j+0.5)*mpp; if(x<t.x0||z<t.z0||x>=t.x0+t.s||z>=t.z0+t.s)continue; const pi=Math.min(PX-1,Math.floor((x-t.x0)/t.s*PX)), pj=Math.min(PX-1,Math.floor((z-t.z0)/t.s*PX)), o=(pj*PX+pi)*4, q=(j*M+i)*4; for(let k=0;k<4;k++)img[q+k]=t.img[o+k];}}
      png(path.join(OUT,`${sp}_${d}.png`),M,M,img);
      if(d<=700){const t=ev(`(()=>{let b=null; for(const t of MD.drawn)if(${c[0]}>=t.x0&&${c[0]}<t.x0+t.s&&${c[1]}>=t.z0&&${c[1]}<t.z0+t.s)b=t; return b&&{img:b.img,k:b.k};})()`); if(t)png(path.join(OUT,`${sp}_${d}_tile.png`),PX,PX,t.img);}
    }
  }
  // near 3D cells switch on close to the camera
  ev(`H3.tx=starts.summit[0];H3.tz=starts.summit[1];H3.d=400;h3CamPos();h3Cam.updateMatrixWorld();`); for(let i=0;i<20;i++)ev('mdNear()');
  check(ev('MD.cells.filter(c=>c.near&&c.near.visible).length')>0,'detailed trees switch on near the camera ('+ev('MD.cells.filter(c=>c.near&&c.near.visible).length')+' cells)');
  check(ev('MD.cells.every(c=>!(c.near&&c.near.visible&&c.far.visible))'),'a tree cell never draws both its far cones and detailed trees');
  console.log(fails?fails+' FAILED':'ALL PASS', '-> pictures in',OUT); return fails===0;
}
