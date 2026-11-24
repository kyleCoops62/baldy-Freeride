// ---------- PHONE: the ski bum's hub (N). Jobs, housing, passes, garage, goals, log. Folds into baldy.html after systems.js + garage.js ----------
// Reads/writes only the systems.js career API (CAREER, JOBS, HOUSING, RESORTS, careerHire/Move/NextDay/Spend/Earn/Rep/Summary, CAREER_TUNE)
// and garage.js (CARS, GARAGE, garageBuy, garageDrive). UI only: no physics, rider, editor or car-handling changes.
const PHONE={open:false,tab:'me',log:[],el:null};
// goals = the story spine for a broke ski bum. check(c) runs on every career event; reward is rep and/or cash.
const GOALS=[
  {id:'job',t:'Get a job',d:'Lift operators ski free. Open Jobs.',check:c=>!!c.job,rep:10},
  {id:'pass',t:'Get on the hill',d:'Buy a pass, or work lifts for a free one.',check:c=>!!c.pass||c.job==='lift',rep:10},
  {id:'trick',t:'Land a trick',d:'Any spin or flip, clean.',check:()=>STATS.run.tricks>0||STATS.best.trick>0,rep:20},
  {id:'home',t:'Out of the car',d:'Move onto a couch or better.',check:c=>c.home!=='car',rep:20},
  {id:'local',t:'Become a local',d:'Reach 150 rep.',check:c=>c.rep>=150,cash:100},
  {id:'big',t:'Big air',d:'Two seconds in the air.',check:()=>STATS.best.air>=2,rep:40},
  {id:'car2',t:'Upgrade your ride',d:'Buy any car in the Garage.',check:()=>GARAGE.owned.length>1,rep:40},
  {id:'patrol',t:'Join ski patrol',d:'600 rep gets you hired.',check:c=>c.job==='patrol',rep:80},
  {id:'pro',t:'Go pro',d:'5,000 rep and a sponsor calls.',check:c=>c.rep>=5000,cash:1000},
];
const GOALDONE=sysStore('baldy.goals',{done:[]}); if(!Array.isArray(GOALDONE.done))GOALDONE.done=[];
function phoneGoals(){let changed=false; for(const g of GOALS){if(GOALDONE.done.includes(g.id)||!g.check(CAREER))continue;
  GOALDONE.done.push(g.id); changed=true; if(g.rep)careerRep(g.rep,'goal'); if(g.cash)careerEarn(g.cash,'goal: '+g.t); flash('Goal: '+g.t,g.rep?'+'+g.rep+' rep':'+$'+g.cash,2200);}
  if(changed){GOALDONE.save(); phoneRender();}}
function phoneLog(s){PHONE.log.unshift({day:CAREER.day,s}); PHONE.log.length=Math.min(PHONE.log.length,60); if(PHONE.open&&PHONE.tab==='log')phoneRender();}
const $money=v=>CAREER.sandbox?'free':'$'+Math.round(v).toLocaleString();

function phoneBuild(){
  const st=document.createElement('style'); st.textContent=`
#phone{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,92vw);height:min(660px,88vh);z-index:60;display:none;flex-direction:column;
  background:#f4ecd8;color:#1b2540;border:3px solid #1b2540;border-radius:28px;box-shadow:8px 8px 0 #1b2540;font:14px/1.35 var(--mono,ui-monospace,monospace);overflow:hidden}
#phone.on{display:flex} #phone header{display:flex;justify-content:space-between;align-items:center;padding:12px 16px 6px;font-weight:800;letter-spacing:.04em}
#phone nav{display:flex;flex-wrap:wrap;gap:6px;padding:6px 12px 10px;border-bottom:2px dashed #1b254055}
#phone nav button,#phone .row button{font:inherit;border:2px solid #1b2540;background:#fffaf0;color:#1b2540;border-radius:10px;padding:4px 10px;cursor:pointer}
#phone nav button.on{background:#1b2540;color:#f4ecd8} #phone .row button:disabled{opacity:.4;cursor:default}
#phone main{flex:1;overflow:auto;padding:10px 16px} #phone .row{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #1b254022}
#phone .dim{opacity:.65;font-size:12px} #phone h3{margin:4px 0 8px;font-size:16px}`;
  document.head.appendChild(st);
  const el=document.createElement('div'); el.id='phone'; el.innerHTML='<header><span>📱 PHONE</span><span class="dim">N to close</span></header><nav></nav><main></main>';
  document.body.appendChild(el); PHONE.el=el;
  el.querySelector('nav').onclick=e=>{const t=e.target.dataset.t; if(t){PHONE.tab=t; phoneRender();}};
}
const PHONE_TABS={me:'Me',jobs:'Jobs',home:'Housing',pass:'Passes',garage:'Garage',goals:'Goals',log:'Log'};
function phoneRow(main,html,btn,fn,dis){const r=document.createElement('div'); r.className='row'; r.innerHTML='<div>'+html+'</div>';
  if(btn){const b=document.createElement('button'); b.textContent=btn; b.disabled=!!dis; b.onclick=()=>{const m=fn(); if(m)flash(m,'',1400); phoneRender();}; r.appendChild(b);} main.appendChild(r);}
function phoneRender(){
  if(!PHONE.el||!PHONE.open)return; const c=CAREER, main=PHONE.el.querySelector('main');
  PHONE.el.querySelector('nav').innerHTML=Object.entries(PHONE_TABS).map(([k,v])=>`<button data-t="${k}" class="${k===PHONE.tab?'on':''}">${v}</button>`).join('');
  main.innerHTML='';
  if(PHONE.tab==='me'){
    main.innerHTML='<h3>'+(RESORTS[c.resort]?.town||'Town')+' · Day '+c.day+'</h3>'+careerSummary().map(([k,v])=>`<div class="row"><span>${k}</span><b>${v}</b></div>`).join('')+
      `<div class="row"><span>Energy</span><b>${Math.round((c.energy||0)*100)}%</b></div>`;
    const j=JOBS[c.job];
    phoneRow(main,'Work today'+(j?` <span class="dim">${j.name}: $${j.pay}</span>`:' <span class="dim">no job yet</span>'),'Work + sleep',()=>{careerNextDay(true);return '';},!j);
    phoneRow(main,'Skip work <span class="dim">rest and ski</span>','Sleep',()=>{careerNextDay(false);return '';});
  }
  if(PHONE.tab==='jobs')for(const [k,j] of Object.entries(JOBS)){const ok=c.rep>=j.rep;
    phoneRow(main,`<b>${j.name}</b><br><span class="dim">$${j.pay}/shift · ${j.ski}h on the hill${j.perk?' · '+j.perk:''}${ok?'':' · needs '+j.rep+' rep'}</span>`,
      c.job===k?'Your job':'Apply',()=>careerHire(k)?(phoneLog('Hired: '+j.name),''):'Not yet',c.job===k||!ok);}
  if(PHONE.tab==='home')for(const [k,h] of Object.entries(HOUSING))
    phoneRow(main,`<b>${h.name}</b><br><span class="dim">$${h.rent}/day · rest ${Math.round(h.rest*100)}%</span>`,c.home===k?'Home':'Move in',()=>careerMove(k)?(phoneLog('Moved: '+h.name),''):'Can\'t',c.home===k);
  if(PHONE.tab==='pass'){
    phoneRow(main,`<b>Season pass</b><br><span class="dim">${$money(CAREER_TUNE.passPrice)} · or work lifts for a free one</span>`,c.pass?'Owned':'Buy',
      ()=>{if(!careerSpend(CAREER_TUNE.passPrice,'season pass'))return 'Not enough cash'; c.pass='season'; CAREER.save(); phoneLog('Bought a season pass'); return '';},!!c.pass);
    phoneRow(main,`<b>Day ticket</b><br><span class="dim">${$money(CAREER_TUNE.dayPass)}</span>`,c.pass==='day'+c.day?'Today ✓':'Buy',
      ()=>{if(!careerSpend(CAREER_TUNE.dayPass,'day ticket'))return 'Not enough cash'; if(!c.pass)c.pass='day'+c.day; CAREER.save(); return '';},!!c.pass);
  }
  if(PHONE.tab==='garage'){main.innerHTML='<p class="dim">G near your car to get in. The car you pick here is the one parked at the lot.</p>';
    for(const [k,car] of Object.entries(CARS)){const own=GARAGE.owned.includes(k); if(car.sponsorOnly&&!own&&!(c.sponsors||[]).length)continue;
      phoneRow(main,`<b>${car.name}</b><br><span class="dim">${own?'owned':$money(car.price)} · ${car.desc}${!own&&c.rep<(car.rep||0)?' · needs '+car.rep+' rep':''}</span>`,
        GARAGE.drive===k?'Driving':own?'Drive':'Buy',()=>garageBuy(k),GARAGE.drive===k||(!own&&c.rep<(car.rep||0)));}}
  if(PHONE.tab==='goals')for(const g of GOALS)phoneRow(main,`${GOALDONE.done.includes(g.id)?'✅':'⬜'} <b>${g.t}</b><br><span class="dim">${g.d}</span>`);
  if(PHONE.tab==='log')main.innerHTML=PHONE.log.map(l=>`<div class="row"><span class="dim">Day ${l.day}</span><span>${l.s}</span></div>`).join('')||'<p class="dim">Nothing yet.</p>';
}
function phoneToggle(on=!PHONE.open){if(!PHONE.el)phoneBuild(); PHONE.open=on; PHONE.el.classList.toggle('on',on);
  if(running&&typeof setPaused==='function')setPaused(on); if(on){phoneGoals(); phoneRender();}}
system('phone',{step:11,name:'Phone: jobs, housing, passes, garage, goals',status:'live (N)',live:true,
  init(){for(const ev of ['money','rep','hired','moved','day','trick','car-bought','car-swap'])BUS.on(ev,d=>{
      if(ev==='money')phoneLog((d.d>0?'+':'−')+'$'+Math.abs(Math.round(d.d))+' '+(d.what||''));
      if(ev==='day')phoneLog('New day');
      phoneGoals(); if(PHONE.open)phoneRender();});}});
addEventListener('keydown',e=>{if(e.code!=='KeyN'||e.repeat||ED.on)return; if(!running&&!PHONE.open)return; phoneToggle();});
