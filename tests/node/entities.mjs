// Editor entities (69_editor_entities): a tree and a boulder the map placed can be moved, turned, resized and deleted and the change
// saves/loads with the edits; a real lidar cliff can be picked up and dropped elsewhere (the old spot goes smooth, the new one gets the cliff).
//   MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/entities.mjs
export default async G=>{const E=globalThis.__EV; let ok=true; const check=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg); if(!c)ok=false;};
  const M=new G.THREE.Matrix4(), P=new G.THREE.Vector3(), Q=new G.THREE.Quaternion(), Sv=new G.THREE.Vector3();
  // ---- a scatter tree ----
  const t=E("trees.find(t=>t.ti!==undefined&&t.ch&&t.ch.m&&t[5]!==CWV)"); check(!!t,'map has scatter trees ('+E('trees.length')+')');
  if(t){const ox=t[0], oz=t[2], o=E('scatProxy')(t,0); check(o.name&&o.t==='scat','proxy for '+o.name);
    E('edPush')(); o.x=ox+11; o.z=oz-7; o.rot=1.2; o.s=1.5; E('edRefresh')(o);
    t.ch.m.getMatrixAt(t.ci,M); M.decompose(P,Q,Sv); check(Math.abs(P.x-(ox+11))<0.01&&Math.abs(P.z-(oz-7))<0.01,'mid-LOD instance moved');
    check(Math.abs(Sv.x-t.b3*1.5)<1e-3,'mid-LOD instance resized x1.5');
    check(E('nearTree')(ox+11,oz-7)===t,'collision follows the tree');
    const st=JSON.parse(E('edState')()); check(st.scat&&st.scat.length===1&&st.scat[0][1]===11,'override saved: '+JSON.stringify(st.scat));
    E('edApply')(JSON.stringify(Object.assign({},st,{scat:[]}))); check(Math.abs(t[0]-ox)<1e-6&&Math.abs(t[2]-oz)<1e-6,'load without it: tree back where the map had it');
    E('edApply')(JSON.stringify(st)); check(Math.abs(t[0]-(ox+11))<1e-6,'load with it: tree moved again');
    const o2=E('scatProxy')(t,0); E('edDelete')(o2); t.ch.m.getMatrixAt(t.ci,M); M.decompose(P,Q,Sv); check(Sv.x===0&&!E('nearTree')(ox+11,oz-7),'deleted: hidden and no longer hit');
    E('edUndo')(); check(!t.del&&E('nearTree')(ox+11,oz-7)===t,'undo brings it back');}
  // ---- a boulder ----
  const r=E("ROCKCH.length?[...ROCKG.values()].flat()[0]:null"); if(!r)console.log('skip boulders: none on this map (the test map has no rock mask)');
  if(r){const ox=r[0], oz=r[1], o=E('scatProxy')(r,0); o.x+=5; E('edRefresh')(o); r.mh.getMatrixAt(r.ix,M); M.decompose(P,Q,Sv); check(Math.abs(P.x-(ox+5))<0.01,'boulder moved');
    const o2=E('scatProxy')(r,0); o2.x=ox; o2.rot=0; o2.s=1; E('edRefresh')(o2); check(!E('SCAT').live.has(E('scatKey')(r)),'put back: no override left');}
  // ---- a lidar cliff ----
  const sl=(x,z)=>Math.hypot(G.H(x+1,z)-G.H(x-1,z),G.H(x,z+1)-G.H(x,z-1))/2;
  let best=null; const W=E('W'), Hd=E('Hd');
  for(let z=-Hd/2+300;z<Hd/2-300;z+=12)for(let x=-W/2+300;x<W/2-300;x+=12){const s=sl(x,z); if(s>0.9&&(!best||s>best[2]))best=[x,z,s];}
  check(!!best,'found a steep face to grab'+(best?' (slope '+best[2].toFixed(2)+')':''));
  if(best){const n={id:E('ED').nextId++,t:'relief',x:best[0],z:best[1],rot:0,p:E('edDefaults')('relief')}; const t0=Date.now();
    check(E('reliefGrab')(n,{x:best[0],z:best[1]}),'grabbed a cliff r='+n.p.r+' m');
    E('ED').objs.push(n); E('edRegrid')(); const sx=n.p.sx, sz=n.p.sz, R=n.p.r*0.6;
    const maxSl=(cx,cz)=>{let m=0; for(let a=-R;a<=R;a+=3)for(let b=-R;b<=R;b+=3)if(a*a+b*b<R*R)m=Math.max(m,sl(cx+a,cz+b)); return m;};
    const before=maxSl(sx,sz); check(E('RLF').n===2&&Math.abs(before-maxSl(sx,sz))<1e-9,'picked up in place: nothing changes yet');
    const dx=n.p.r*2.6+40; const destBefore=maxSl(sx+dx,sz);
    n.x=sx+dx; E('edRegrid')(); const srcAfter=maxSl(sx,sz), destAfter=maxSl(sx+dx,sz);
    console.log(`     src slope ${before.toFixed(2)} -> ${srcAfter.toFixed(2)}, dest ${destBefore.toFixed(2)} -> ${destAfter.toFixed(2)}, ${Date.now()-t0} ms`);
    check(srcAfter<before*0.6,'old spot smoothed out'); check(destAfter>Math.max(destBefore+1,before*0.55),'cliff stands at the new spot (its face, over the slope there)');
    // the ring stays seamless: just outside the circle nothing changed
    const ring=[...Array(24)].map((_,i)=>{const a=i/24*Math.PI*2; return [sx+dx+Math.cos(a)*n.p.r*1.02,sz+Math.sin(a)*n.p.r*1.02];});
    check(ring.every(([x,z])=>Math.abs(E('reliefH')(x,z))<1e-6),'no step at the edge of the dropped piece');
    n.p.keep=1; E('edRegrid')(); check(Math.abs(maxSl(sx,sz)-before)<1e-6,'copy mode leaves the original');
    E('ED').objs.pop(); E('edRegrid')(); check(E('RLF').n===0&&Math.abs(maxSl(sx,sz)-before)<1e-9,'removed: terrain exactly as before');}
  return ok;};
