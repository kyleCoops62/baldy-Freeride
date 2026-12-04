// tailcloth: the long jacket's tail (34_cloth tailStep) in real riding, headless with a game clock. Pass checks: the tail never flips up
// (each chain's lower link stays within ~80° of its draped direction: cos >= MINHANG; the side and back hem tips stay below their chain roots;
// the front panels lie on the thighs, so a lifted thigh lifts them on purpose), at speed
// the tail stays on the seat (back tips within TUCKMAX of their rest; v94: side/front panels on the lifted thighs within SIDEMAX), it swings and settles (no stuck offset 1 s after a landing).
// MAP=test node tests/node/run.mjs tests/node/tailcloth.mjs   (VERBOSE=1 per-frame worst)
export default async G=>{const S=G.S,I=G.input,THREE=G.THREE,EV=globalThis.__EV; let ok=true; const say=(g,m)=>{if(!g)ok=false; console.log(`${g?'PASS':'FAIL'} ${m}`);};
  for(let i=0;i<100&&!(G.rider.mix);i++)await new Promise(r=>setTimeout(r,100));
  let T=1000; performance.now=()=>T; // the tail runs on performance.now: drive it with the game clock
  const M=G.rider.mix, MINHANG=+(process.env.MINHANG||0.45), TUCKMAX=+(process.env.TUCKMAX||0.14);
  const down=new THREE.Vector3(), q=new THREE.Quaternion(), e=new THREE.Vector3();
  const hang=()=>{const Tl=M.tail; q.copy(M.WQ.Hips).multiply(new THREE.Quaternion().copy(M.bindWQ.Hips).invert()); down.set(0,-1,0).applyQuaternion(q);
    let worst=9, wi=-1, above=0; Tl.ch.forEach((c,i)=>{e.subVectors(c.x[1],c.x[0]).normalize(); const d=e.dot(new THREE.Vector3().subVectors(c.rp[1],c.rp[0]).normalize()); if(d<worst){worst=d;wi=i;} if(i>=2&&i<=6){const tipUp=-(new THREE.Vector3().subVectors(c.x[1],c.root).dot(down))+new THREE.Vector3().subVectors(c.rp[1],c.root).dot(down); if(tipUp>above)above=tipUp;}});
    return {worst,wi,above,off:Tl.ch.map(c=>c.x[1].distanceTo(c.rp[1]))};};
  const run=(sec,each)=>{const dt=1/60; let w={worst:9,above:0,t:0,wi:-1}; for(let t=0;t<sec;t+=dt){each&&each(t); G.loopStep(dt); T+=dt*1000; const h=hang(); if(t<0.25)continue; if(h.worst<w.worst){w.worst=h.worst;w.t=t;w.wi=h.wi;} w.above=Math.max(w.above,h.above); if(process.env.VERBOSE)console.log(t.toFixed(2),h.worst.toFixed(2),h.above.toFixed(2),S.ground,(S.crouch||0).toFixed(2));} return w;};
  // (tuck held 1.2 s, ~22-26 m/s: at 30+ m/s the air presses the front panels flat onto the thighs, far from the drape, on purpose)
  const DN=['F','FL','L','BL','B','BR','R','FR'], f2=a=>a.map(v=>v.toFixed(2)).join(' ');
  const lane=(re,v)=>{G.start('summit'); const l=G.LINES().lines.find(l=>new RegExp(re).test(l.t)); S.pos.set(l.top[0],0,l.top[1]+40); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=0; S.vel.set(0,0,v); S.ground=true; Object.assign(I,{lean:0,fore:0,crouch:false,analog:true});};
  // 1. tuck at speed
  lane('Black',22); I.fore=1; I.crouch=true; let w=run(1.2); let h=hang(); /* v94: the seat check is for the panels that cover the seat (BL B BR). In a tuck the thighs come up level and the side/front panels lie on them
     on purpose (34 tailSideThigh, 'fabric lying on a lifted thigh rides with it'), so they move ~15 cm off their standing drape: they get their own, looser limit (SIDEMAX) */
  const SIDEMAX=+(process.env.SIDEMAX||0.18), back=[3,4,5].map(i=>h.off[i]), sides=[1,2,6,7].map(i=>h.off[i]);
  say(w.worst>=MINHANG&&Math.max(...back)<TUCKMAX&&Math.max(...sides)<SIDEMAX,`tuck at ${S.vel.length().toFixed(0)} m/s: worst hang ${w.worst.toFixed(2)} (${DN[w.wi]}), tips off rest ${f2(h.off)}`);
  // 2. hard carves edge to edge
  lane('Blue',14); I.fore=0; I.crouch=false; w=run(4,t=>{I.lean=Math.sin(t*Math.PI*1.2)>0?1:-1;}); say(w.worst>=MINHANG&&w.above<0.18,`hard carves: worst hang ${w.worst.toFixed(2)} (${DN[w.wi]} at ${w.t.toFixed(2)} s), tip highest ${(w.above*100).toFixed(0)} cm higher than its drape`);
  // 3. kicker air + landing (L kicker, straight), then 1.2 s to settle
  G.start('park'); const k=G.ED.objs.find(o=>o.name==='Test L'), sx=Math.sin(k.rot), cz=Math.cos(k.rot); S.pos.set(k.x-sx*30,0,k.z-cz*30); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; S.vel.set(sx*14,0,cz*14); S.ground=true; Object.assign(I,{lean:0,fore:0,crouch:false});
  let air=false, landed=-1; w=run(9,t=>{const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz-k.K.Lt; I.crouch=u>-5&&u<-0.4; if(!S.ground)air=true; if(air&&S.ground&&landed<0)landed=t;});
  h=hang(); say(air&&landed>0&&w.worst>=MINHANG&&w.above<0.18,`kicker air + landing (landed at ${landed.toFixed(2)} s): worst hang ${w.worst.toFixed(2)} (${DN[w.wi]} at ${w.t.toFixed(2)} s), tip highest ${(w.above*100).toFixed(0)} cm higher than its drape`);
  say(Math.max(...h.off)<0.12,`settled after the landing: tips off rest ${f2(h.off)}`);
  // 4. a deep squat standing still (landing crouch held)
  lane('Blue',0); I.crouch=true; w=run(2); h=hang(); say(w.worst>=MINHANG&&w.above<0.18,`deep crouch: worst hang ${w.worst.toFixed(2)} (${DN[w.wi]}), tip highest ${(w.above*100).toFixed(0)} cm higher than its drape, tips off rest ${f2(h.off)}`);
  return ok;};
