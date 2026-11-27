// coach: v39 (69b_coach). The key bar shows the seven keys you need to ski and follows your own key bindings; K shows every key and K again
// hides the bar; the start menu's Controls list names every action; tips show the first time something happens, one at a time, never
// in the air, never twice, never close together, and not when turned off.
// MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/coach.mjs
export default async G=>{const EV=globalThis.__EV, S=G.S; G.start('park'); globalThis.__hold=true; let ok=true;
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  const CO=EV('CO'), COACH=EV('COACH'), KMAP=EV('KMAP'), up=EV('(dt,p)=>coachUpdate(dt,p!==false)'), draw=EV('coachDraw'), keys=EV('coachKeys'), q=EV('coachQueue');
  const hintH=EV('coachHintHTML'), ctlH=EV('coachCtlHTML'), strip=h=>h.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&'), spans=()=>hintH().split('<span>').slice(1).map(strip), shown=()=>CO.text;
  COACH.seen=''; COACH.on=1; CO.q.length=0; CO.cd=0; CO.showT=0; draw();
  // 1. the short bar, with your keys
  {const n=spans().length; say(n===7&&spans().some(t=>/all keys/.test(t)),`the key bar shows ${n} keys you need to ski (was 19): ${spans().map(t=>t.trim().replace(/\s+/g,' ')).join(' | ')}`);
    KMAP.KeyX='KeyZ'; EV('kmTable()'); const sp=spans().find(t=>/speed/.test(t)).trim().replace(/\s+/g,' '); say(sp==='Z speed check',`moved speed check to Z: the bar says "${sp}"`);}
  // 2. K: every key, then hidden
  {CO.full=false; keys(); const n=spans().length, f0=CO.full; keys(); const f1=CO.full;
    say(n>=20&&f0&&!f1,`K shows every key (${n}), K again goes back`);}
  // 3. the start menu's Controls list
  {const t=strip(ctlH()); const need=['Speed check','pole push','butter 180','Slow time','challenges','speedometer','every key','Z ·'];
    const miss=need.filter(w=>!t.includes(w)); say(!miss.length,`the Controls list names every action with your keys${miss.length?' (missing '+miss.join(', ')+')':''}`);
    delete KMAP.KeyX; EV('kmTable()');}
  // 4. first air: the tip waits until you land, then shows once
  {S.ground=false; S.crashed=0; S.airT=0.6; S.rail=null; for(let i=0;i<30;i++)up(1/30); const inAir=shown();
    S.ground=true; S.airT=0; for(let i=0;i<5;i++)up(1/30); const t=shown(); say(!inAir&&/In the air/.test(t),`first air: nothing while you're flying, then on landing "${t}"`);
    for(let i=0;i<30*7;i++)up(1/30); const gone=!shown();
    S.ground=false; S.airT=0.6; for(let i=0;i<30;i++)up(1/30); S.ground=true; for(let i=0;i<30*20;i++)up(1/30); say(gone&&CO.q.length===0&&COACH.seen.split(',').includes('air')&&!shown(),`the tip goes after a few seconds and a second air shows nothing`);}
  // 5. two things in a row: the second waits its turn
  {CO.cd=0; G.BUS.emit('crash',{why:'Landed 70° sideways'}); G.BUS.emit('medal',{id:'spin',tier:1}); let first='', firstAt=-1, second='', secondAt=-1;
    S.crashed=1; for(let i=0;i<30*40;i++){up(1/30); const t=shown(); if(t&&!first){first=t; firstAt=i/30;} else if(t&&t!==first&&!second){second=t; secondAt=i/30;}} S.crashed=0;
    say(/pointing the way/.test(first)&&/Medal won/.test(second)&&firstAt>=2&&secondAt-firstAt>=18,`a wipeout then a medal: "${first.slice(0,40)}…" at ${firstAt.toFixed(1)} s, then "${second.slice(0,30)}…" at ${secondAt.toFixed(1)} s`);}
  // 5b. paused while a tip is up: it waits and comes back with its time left
  {CO.cd=0; CO.showT=0; q('rail'); S.ground=true; S.crashed=0; up(1/30); const t0=CO.text, left0=CO.showT; for(let i=0;i<30*20;i++)up(1/30,false); const left1=CO.showT; up(1/30);
    say(/On a rail/.test(t0)&&Math.abs(left1-left0)<1e-9&&CO.text===t0,`paused for 20 s with a tip up: it waits (${left0.toFixed(1)} s left before, ${left1.toFixed(1)} s after) and comes back`); for(let i=0;i<30*8;i++)up(1/30);}
  // 6. turned off: nothing new shows
  {COACH.on=0; CO.cd=0; for(let i=0;i<30*8;i++)up(1/30); q('fast'); S.ground=true; for(let i=0;i<30*20;i++)up(1/30); say(!shown()&&!COACH.seen.includes('fast'),`with tips off nothing shows`); COACH.on=1;}
  // 7. flying fast and stuck on a flat
  {CO.cd=0; CO.showT=0; S.vel.set(25,0,0); S.ground=true; for(let i=0;i<30*3;i++)up(1/30); const t=shown(); say(/hip turn/.test(t),`over 50 mph for a moment: "${t}"`); S.vel.set(0,0,0);}
  COACH.seen=''; COACH.save(); console.log(ok?'PASS coach':'FAIL coach'); return ok;};
