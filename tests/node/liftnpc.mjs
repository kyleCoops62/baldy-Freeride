// Other skiers riding the lifts on the real map (59_lift_ride liftNpcStep / liftLoad / liftUnload): a skier put in each lift's line
// steps onto the loading spot, boards (the gondola too: they used to queue for it, never board and give up after 2 min), rides to the
// top and gets off into a run.   node --max-old-space-size=8000 tests/node/run.mjs tests/node/liftnpc.mjs   (the test map has no lifts)
export default async G=>{const E=globalThis.__EV; let ok=true; const check=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg); if(!c)ok=false;};
  const lifts=E('liftW').filter(L=>L.sides&&L.spot), NPC=E('NPC'), upd=E('updateLifts'), nq=E('liftNpcQueue'), cam=E('camera'), dt=1/30;
  if(!lifts.length||!NPC.list.length){check(true,'no lifts or no skiers on this map'); return ok;}
  // gondola cabins creep through the stations (they used to pass the loading spot at full rope speed); liftEta still knows when one comes
  for(const L of lifts.filter(L=>L.gond).slice(0,1)){ const LS=E('LIFTF').loadS, eta=E('liftEta'), rs=E('riders').filter(r=>r.sd.L===L); let vSpot=0, worst=0, n=0;
    for(const r of rs.slice(0,6)){ const t0=eta(r); if(!isFinite(t0)||t0>120)continue; const s0=r.sd; let t=0, prev=null, at=null; const d=1/60;
      for(let k=0;k<200*60&&at==null;k++){const was=r.arc==null&&r.sd.up?r.s:-1; upd(d); t+=d; if(was>=0&&was<LS&&r.arc==null&&r.sd.up&&r.s>=LS){at=t; vSpot=Math.max(vSpot,(r.s-was)/d);}}
      if(at!=null){worst=Math.max(worst,Math.abs(at-t0)); n++;}}
    check(n>0&&vSpot<1.0&&worst<0.25, L.n+': cabins pass the loading spot at '+vSpot.toFixed(2)+' m/s (rope 5.5), arrival known to '+worst.toFixed(2)+' s ('+n+' cabins)');}
  const pick=[...lifts.filter(L=>L.gond).slice(0,1),...lifts.filter(L=>!L.gond).slice(0,2)];
  for(const L of pick){ const sp=L.spot, n=NPC.list.find(m=>!m.onChair&&!m.lq&&!m._used); n._used=true; L.queue.length=0; L.step=null;
    n.lq={sp,x0:sp.x+3,z0:sp.z,x:sp.x+3,z:sp.z,t:0,d:1,wait:true,wt:0,step:null,seat:0,st:0,dur:1,sx:0,sz:0}; L.queue.push(n); cam.position.set(sp.x,sp.y!=null?sp.y+30:3000,sp.z);
    let t=0, stepped=false, u=0; while(t<90&&!n.onChair){ if(n.lq){nq(n,dt,dt,sp.x,sp.z); if(n.lq&&n.lq.step){stepped=true; u=n.lq.st/n.lq.dur;}} upd(dt); t+=dt;}
    check(!!n.onChair&&stepped&&u>=0.97&&n.onChair.gond===!!L.gond, L.n+(L.gond?' (gondola)':'')+': a skier in line stepped onto the spot and boarded after '+t.toFixed(1)+' s ('+(Math.min(1,u)*100).toFixed(0)+'% of the step done)');
    if(!n.onChair)continue; const r=n.onChair; let tr=0; const tmax=(r.sd.len+60)/E('liftV0')(L)*2.5; while(tr<tmax&&n.onChair){upd(dt*3); tr+=dt*3;}
    check(!n.onChair&&!r.seats.some(q=>q.npc===n), L.n+': rode to the top and got off after '+tr.toFixed(0)+' s');}
  return ok;};
