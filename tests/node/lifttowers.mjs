// Lift towers on the real map (24_lifts liftTowersClear / liftRopeY): every tower's sheaves sit under the rope (they used to sit
// under it by the snow depth + 0.3 m, up to 1.5 m, so the rope floated), and riders' skis (gondola: cabin floor) clear the snow
// by 1.4 m+ everywhere past the station approaches (Seattle Ridge's skis used to drag 0.5 m deep for 70 m).
//   node --max-old-space-size=8000 tests/node/run.mjs tests/node/lifttowers.mjs   (the test map has no lifts: nothing to check there)
export default async G=>{const E=globalThis.__EV; let ok=true; const check=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg); if(!c)ok=false;};
  const lifts=E('liftW').filter(L=>L.sides), tw=E('_chairTw'), H=E('H'), snowY=E('snowY'), side=E('liftSideAt'), v=new G.THREE.Vector3(), LS=E('LIFTF').loadS;
  let miss=0, n=0; for(const t of tw)for(const L of lifts)for(const sd of L.sides){ const y=E('liftRopeY')(sd,t[0],t[2]); let d=Infinity; for(const p of sd.pts)d=Math.min(d,Math.hypot(p.x-t[0],p.z-t[2])); if(d>4)continue; n++; miss=Math.max(miss,Math.abs(y-(t[1]+t[4])));}
  check((n>0||!tw.length)&&miss<0.08,'rope sits on the sheaves of all '+n+' chair-tower sides, within the 27 cm sheave radius where the two ropes bend apart (worst '+(miss*100).toFixed(1)+' cm off)');
  let raise=0, rn=''; for(const t of tw){const r=t[4]+t[1]-H(t[0],t[2])-10.55; if(r>raise){raise=r; rn=t[0].toFixed(0)+','+t[2].toFixed(0);}}
  check(raise<12.5,'towers raised for clearance stay real-sized: tallest raise '+raise.toFixed(1)+' m (at '+rn+')');
  for(const L of lifts){ const sd=L.sides.find(s=>s.up), dep=L.gond?5.2:3.05; let lo=Infinity, at=0;
    for(let s=45;s<sd.len-45;s+=1){side(sd,s,v); const c=v.y-dep-snowY(v.x,v.z); if(c<lo){lo=c; at=s;}}
    check(lo>=1.4,L.n+': '+(L.gond?'cabin floor':'skis')+' clear the snow by '+lo.toFixed(2)+' m at least (lowest '+at+' m up the line)');}
  // v45: every chair's hanger (Blender chair, +x side; the mirrored copy B has it on -x) is on the side away from the tower: it
  // leaves the grip outboard so it clears the sheave wheels
  const CM=E('_chairModel'); if(CM){ await new Promise(r=>setTimeout(r,0)); E('updateLifts')(0.016); const M=new G.THREE.Matrix4(), g=new G.THREE.Vector3(), h=new G.THREE.Vector3(); let n=0, bad=0;
    for(const ns of [4,6])if(CM[ns])for(const [k,sx] of [['A',1],['B',-1]])for(const S of [CM[ns][k].hi,CM[ns][k].lo]){const m=S[0]; for(let i=0;i<m.count;i++){m.getMatrixAt(i,M); g.set(0,0,0).applyMatrix4(M); h.set(0.5*sx,-0.3,0).applyMatrix4(M);
      let best=Infinity, T=null; for(const t of tw){const d=(t[0]-g.x)**2+(t[2]-g.z)**2; if(d<best){best=d; T=t;}} if(!T||best>36)continue; n++;
      if(Math.hypot(h.x-T[0],h.z-T[2])<Math.hypot(g.x-T[0],g.z-T[2]))bad++;}}
    check(n>0&&bad===0,'chair hangers are on the outboard side at every tower: '+n+' chairs near a tower, '+bad+' on the inside');}
  return ok;};
