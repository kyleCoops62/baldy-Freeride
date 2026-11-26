// ---------- challenges: goals with bronze, silver and gold medals, and your best at each (v32, audit item 5) ----------
// Kyle: "make the game look crisp and fun to play". Something to chase on every run: 16 challenges across scoring, style, air, spins, flips,
// corks, grabs, combos, clean streaks, rails, speed, carving, powder and vert. Each has three medal marks; your best counts as soon as you
// do it (no menus to start one), a medal pops up with a chime when you pass a mark, and the HUD's Goal row shows the medal you are closest
// to next. N opens the board (or Challenges on the start menu). Saved in this browser (baldy.goals).
// "Run" = from a drop or getting up after a crash to the next crash: crashing ends the run's score and the clean streak.
const FT=3.28084;
const CHL=[
  {id:'run',name:'Big run',desc:'Points in one run without crashing',tiers:[3000,8000,20000],f:v=>Math.round(v).toLocaleString()},
  {id:'trick',name:'Best trick',desc:'Points from one trick',tiers:[600,1600,3500],f:v=>Math.round(v).toLocaleString()},
  {id:'air',name:'Hang time',desc:'Longest air on a trick you ride away from',tiers:[1.5,2.5,4],f:v=>v.toFixed(1)+' s'},
  {id:'spin',name:'Spin it',desc:'Biggest spin landed clean',tiers:[360,720,1080],f:v=>Math.round(v)+'°'},
  {id:'flip',name:'Flip side',desc:'Most flips in one trick, landed clean',tiers:[1,2,3],f:v=>v===1?'1 flip':v+' flips'},
  {id:'cork',name:'Off axis',desc:'Biggest cork or bio landed clean',tiers:[540,900,1260],f:v=>Math.round(v)+'°'},
  {id:'switch',name:'Switch it up',desc:'Biggest spin taken off switch, landed clean',tiers:[180,540,900],f:v=>Math.round(v)+'°'},
  {id:'grab',name:'Hold it',desc:'Longest grab on a clean landing',tiers:[0.6,1.2,2],f:v=>v.toFixed(1)+' s'},
  {id:'combo',name:'Chain it',desc:'Tricks in one combo (each within 3 s of the last)',tiers:[3,5,8],f:v=>v+' tricks'},
  {id:'streak',name:'Clean streak',desc:'Clean tricks in a row (no crash, no sketchy landing)',tiers:[4,8,15],f:v=>v+' clean'},
  {id:'rail',name:'Rail rat',desc:'Longest slide on a rail or box',tiers:[1,2.5,4],f:v=>v.toFixed(1)+' s'},
  {id:'speed',name:'Straight line',desc:'Top speed',tiers:[45,58,70],f:v=>Math.round(v)+' mph'},
  {id:'carve',name:'Laid over',desc:'Longest single carve',tiers:[40,100,200],f:v=>Math.round(v*FT)+' ft'},
  {id:'powder',name:'Face shots',desc:'Distance in deep powder in one run',tiers:[150,500,1200],f:v=>Math.round(v*FT).toLocaleString()+' ft'},
  {id:'style',name:'Style points',desc:'Best style score on one trick, out of 10',tiers:[6.5,8,9.2],f:v=>v.toFixed(1)},
  {id:'vert',name:'Vert hound',desc:'Vertical skied, all time',tiers:[1000,5000,20000],f:v=>Math.round(v*FT).toLocaleString()+' ft'}];
const MEDALS=['Bronze','Silver','Gold'];
const GOALS_DEF=Object.assign({hud:1,toast:1},Object.fromEntries(CHL.map(c=>[c.id,0])));
const GOALS=sysStore('baldy.goals',GOALS_DEF);
const GS={run:0,streak:0,powder:0,carve:0,vertLast:0,saveT:0,dirty:false,drawT:0};
const chMedal=(c,v)=>v>=c.tiers[2]?3:v>=c.tiers[1]?2:v>=c.tiers[0]?1:0;
// a new value for a challenge: keep the best, and pop a medal for every mark it passes
function chMark(id,v){const c=CHL.find(x=>x.id===id); if(!c||!(v>GOALS[id]))return; const m0=chMedal(c,GOALS[id]), m1=chMedal(c,v); GOALS[id]=v; GS.saveT=1;
  if(m1>m0){BUS.emit('medal',{id,tier:m1,name:c.name,v}); if(GOALS.toast>0)chToast(c,m1,v); GOALS.save(); GS.saveT=0;}
  GS.dirty=true;}
let chToastT=null;
function chToast(c,m,v){let el=document.getElementById('medal'); if(!el){el=document.createElement('div'); el.id='medal'; el.className='hud'; document.body.appendChild(el);}
  const next=m<3?`next: ${MEDALS[m].toLowerCase()} at ${c.f(c.tiers[m])}`:'all three medals';
  el.className='hud m'+m; el.innerHTML=`<i></i><b>${MEDALS[m-1]} · ${c.name}</b><small>${c.f(v)} · ${next}</small>`; el.classList.add('on');
  clearTimeout(chToastT); chToastT=setTimeout(()=>el.classList.remove('on'),3200);}
// HUD Goal row: the medal you are closest to (by how far along you are toward its mark)
function chNext(){let best=null; for(const c of CHL){const v=GOALS[c.id], m=chMedal(c,v); if(m>=3)continue; const lo=m?c.tiers[m-1]:0, k=(v-lo)/Math.max(1e-9,c.tiers[m]-lo); if(!best||k>best.k)best={c,m,k,v};} return best;}
function chHud(){const el=document.getElementById('goal'); if(!el)return; const row=el.parentElement; if(row)row.style.display=GOALS.hud>0?'':'none'; if(!(GOALS.hud>0))return;
  const n=chNext(); el.textContent=n?`${n.c.name}: ${MEDALS[n.m].toLowerCase()} ${n.c.f(n.c.tiers[n.m])}`:'every medal won'; el.title=n?`${n.c.desc}. Best ${n.c.f(n.v)}`:'';}
// the board: every challenge, its three medals and your best
function chBoardDraw(){const el=document.getElementById('chboard'); if(!el)return; let won=0; for(const c of CHL)won+=chMedal(c,GOALS[c.id]);
  el.innerHTML=`<header><h3>Challenges</h3><span class="eyebrow">${won} of ${CHL.length*3} medals · N closes</span></header><div class="chgrid"></div>
    <div class="edrow"><button class="ghost" data-a="reset">Reset progress</button><button class="ghost go" data-a="close">Done</button></div>`;
  const g=el.querySelector('.chgrid');
  for(const c of CHL){const v=GOALS[c.id], m=chMedal(c,v), r=document.createElement('div'); r.className='chrow';
    r.innerHTML=`<div class="chpips">${[1,2,3].map(i=>`<i class="m${i}${m>=i?' won':''}" title="${MEDALS[i-1]}: ${c.f(c.tiers[i-1])}"></i>`).join('')}</div>
      <div><b></b><small></small></div><div class="chval"><span></span><small></small></div>`;
    r.querySelector('b').textContent=c.name; r.querySelector('div small').textContent=c.desc;
    r.querySelector('.chval span').textContent=v>0?c.f(v):'—'; r.querySelector('.chval small').textContent=m<3?`${MEDALS[m].toLowerCase()} ${c.f(c.tiers[m])}`:'done'; g.appendChild(r);}
  el.querySelector('[data-a=close]').onclick=()=>el.remove();
  el.querySelector('[data-a=reset]').onclick=()=>{if(!confirm('Clear every challenge best and medal?'))return; for(const c of CHL)GOALS[c.id]=0; GOALS.save(); GS.vertLast=S.vert||0; chBoardDraw(); chHud();};}
function chBoard(){let el=document.getElementById('chboard'); if(el){el.remove(); return;} el=document.createElement('div'); el.id='chboard'; el.className='edcard'; document.body.appendChild(el); chBoardDraw();}
addEventListener('keydown',e=>{if(e.code!=='KeyN'||e.repeat||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||''))return; chBoard();});
setTimeout(()=>{const k=document.getElementById('b-keys')||document.getElementById('b-set'); if(k&&!document.getElementById('b-goals')){const b=document.createElement('button'); b.className='big'; b.id='b-goals';
  b.innerHTML='<b>Challenges</b><span>Medals and your bests</span>'; b.onclick=chBoard; k.after(b);} chHud();},0);
system('challenges',{step:13,name:'Challenges: medals and bests',status:'live',live:true,
  init(){BUS.on('trick',d=>{GS.run+=d.total||0; chMark('run',GS.run); chMark('trick',d.total||0); chMark('combo',d.combo||1);
      if(d.sketchy)GS.streak=0; else {GS.streak++; chMark('streak',GS.streak);}
      if(d.kind==='air'){chMark('air',d.air||0); if(!d.sketchy){chMark('spin',d.deg||0); chMark('flip',d.flips||0); if(d.cork)chMark('cork',d.deg||0); if(d.sw)chMark('switch',d.deg||0); if(d.grab)chMark('grab',d.grabT||0);}}
      if(d.kind==='rail')chMark('rail',d.len||0); if(!d.sketchy&&d.style!=null)chMark('style',d.style);});
    BUS.on('crash',()=>{GS.run=0; GS.streak=0; GS.powder=0; GS.carve=0;});
    BUS.on('drop',()=>{GS.run=0; GS.powder=0; GS.carve=0; GS.vertLast=0;});
    GS.vertLast=S.vert||0; chHud();},
  update(dt,playing){if(!playing)return; chMark('speed',S.topMph||0);
    // vert: what S.vert gained since last frame (it restarts at 0 on a drop)
    const vt=S.vert||0; if(vt<GS.vertLast)GS.vertLast=vt; if(vt>GS.vertLast){const nv=GOALS.vert+vt-GS.vertLast; GS.vertLast=vt; chMark('vert',nv);}
    const on=S.ground&&!S.crashed&&!S.rail&&!(typeof LR!=='undefined'&&LR.on)&&!(typeof BOOT!=='undefined'&&BOOT.on)&&!(typeof CAR!=='undefined'&&CAR.in), sp=Math.hypot(S.vel.x,S.vel.z);
    if(on&&sp>3&&POW(S.pos.x,S.pos.z)>0.3){GS.powder+=sp*dt; chMark('powder',GS.powder);}
    if(on&&S.carving){GS.carve+=sp*dt; chMark('carve',GS.carve);} else GS.carve=0;
    if(GS.saveT>0){GS.saveT-=dt; if(GS.saveT<=0)GOALS.save();}
    GS.drawT-=dt; if(GS.dirty&&GS.drawT<=0){GS.dirty=false; GS.drawT=0.25; chHud(); chBoardDraw();}},
  settings:[{g:'Challenges',lab:'Show the next medal on the HUD (0 off)',mn:0,mx:1,st:1,get:()=>GOALS.hud,set:v=>{GOALS.hud=v;GOALS.save();chHud();},def:1},
    {g:'Challenges',lab:'Pop up a medal when you win one (0 off)',mn:0,mx:1,st:1,get:()=>GOALS.toast,set:v=>{GOALS.toast=v;GOALS.save();},def:1}]});
