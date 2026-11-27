// ---------- coach: a short key bar, a full controls list that follow your own keys, and one-time tips (v39, second pass) ----------
// The first run threw 19 keys at you in a bar along the bottom, and the start menu's Controls list left out half of them (pole, butter, speed
// check, slow time, challenges, key hints). Now the bar shows the seven you need to ski (K shows every key, K again hides it), the menu lists
// every action, and both use the key you picked on the Controls screen. The coach pops a short tip the first time something happens: your
// first air, first rail, first time you are flying, stuck on a flat, a sketchy landing, each kind of wipeout, your first medal. Each tip shows
// once, never two close together, and only on a keyboard. Settings: Coach. Saved in this browser (baldy.coach).
const COACH_DEF={on:1,seen:''};
const COACH=sysStore('baldy.coach',COACH_DEF);
const CO={text:'',q:[],cd:4,showT:0,fastT:0,flatT:0,dropT:0,full:false,el:null};
const coK=def=>{if(typeof GP!=='undefined'&&GP.on){const g=gpName(def); if(g)return g;} const c=(typeof KMAP!=='undefined'&&KMAP[def])||def; return c==='Escape'?'Esc':typeof kmName==='function'?kmName(c):c.replace(/^Key/,'');};
const coKs=(...d)=>[...new Set(d.map(coK))].join(' '); // a controller names one stick for A D / W S
// the bar along the bottom: the keys you need to ski, or every key
const HINT_SHORT=[[['KeyA','KeyD'],'lean'],[['KeyW','KeyS'],'fore/aft · flip'],[['Space'],'pop'],[['ShiftLeft'],'grab'],[['KeyX'],'speed check'],[['KeyK'],'all keys'],[['Escape'],'menu']];
const HINT_ALL=[[['KeyA','KeyD'],'lean · spin'],[['KeyW','KeyS'],'fore/aft · flip'],[['Space'],'pop · tap in air: tuck'],[['ShiftLeft'],'grab'],[['KeyE'],'pole'],[['KeyQ'],'butter 180'],
  [['KeyX'],'speed check'],[['KeyF'],'slow time'],[['KeyC'],'camera'],[['KeyH'],'heli'],[['KeyB'],'skis off'],[['KeyG'],'car'],[['KeyR'],'reset'],[['KeyV'],'record'],[['KeyY'],'replay'],
  [['KeyO'],'photo'],[['KeyU'],'speedo'],[['KeyN'],'challenges'],[['KeyJ'],'jump tuner'],[['KeyK'],'hide keys'],[['Escape'],'menu']];
const coHas=c=>document.body.classList.contains(c)===true;
const coEsc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const coPadRow=([k])=>!(typeof GP!=='undefined'&&GP.on)||k.some(c=>gpName(c)); /* v61: with a controller, rows with no pad button (K all keys, R reset...) are left out instead of showing a keyboard key */
const coachHintHTML=()=>(CO.full?HINT_ALL:HINT_SHORT).filter(coPadRow).map(([k,l])=>`<span><kbd>${coEsc(coKs(...k))}</kbd>${l}</span>`).join('');
function coachHint(){const el=document.getElementById('hint'); if(el)el.innerHTML=coachHintHTML();}
// K: show every key; K again hides the bar (80_menu_customizer calls this)
function coachKeys(){const b=document.body; if(coHas('nohint')||!CO.full){CO.full=true; coachHint(); b.classList.remove('nohint');} else {b.classList.add('nohint'); CO.full=false; setTimeout(coachHint,600);}}
// the start menu's Controls list: every action, with your keys
const CTL_ROWS=[[['KeyA','KeyD'],'Lean to turn. In the air: spin. On a rail: keep your balance'],
  [['KeyW','KeyS'],'Weight forward (tuck) or back (brake). In the air: flips, and corks with A or D'],
  [['Space'],'Hold to crouch, let go to pop. Hold to soak up a landing. Tap in the air to tuck'],
  [['ShiftLeft'],'Grab (with W, S, A or D for mute, tail, japan, blunt). On a rail: switch up'],
  [['KeyX','KeyE','KeyQ'],'Speed check (a quick hip turn that bleeds off speed) · pole push · butter 180'],
  [['KeyF','KeyN','KeyU','KeyK'],'Slow time · challenges and medals · speedometer · show every key'],
  [['KeyB','KeyG','F4'],'Skis off to hike (bootpack) · get in or out of your car · editor'],
  [['KeyJ'],'Jump customizer: tune the kicker ahead (shape, landing, speed check) with live flight lines'],
  [['KeyC','KeyH','KeyR','Escape'],'Camera (third person, helmet cam, first person) · helicopter · reset · menu'],
  [['KeyY','KeyO'],'Replay the last seconds (drone, trackside, chase cams) · photo mode (fly the camera, Enter saves a picture)'],
  [['KeyV'],'Record a clip (press again to save it)']];
const coachCtlHTML=()=>CTL_ROWS.map(([k,l])=>`<kbd>${coEsc(k.map(coK).join(' · '))}</kbd><span>${coEsc(l)}</span>`).join('');
function coachCtl(){const el=document.querySelector('.ctl .keys'); if(el)el.innerHTML=coachCtlHTML();}
function coachDraw(){coachHint(); coachCtl();}
// tips: what happened the first time, and the key that helps
const COACH_TIPS={
  air:()=>`In the air: ${coKs('KeyA','KeyD')} spin, ${coKs('KeyW','KeyS')} flip, ${coK('ShiftLeft')} grabs. Let go a beat before you land.`,
  rail:()=>`On a rail: ${coKs('KeyA','KeyD')} keep your balance, ${coK('ShiftLeft')} switches up, let go of ${coK('Space')} to pop off.`,
  fast:()=>`Flying? ${coK('KeyX')} throws a quick hip turn that bleeds off speed. ${coK('KeyS')} sits back to brake.`,
  flat:()=>`Stuck on the flat? ${coK('KeyE')} pushes with your poles, ${coK('KeyW')} tucks.`,
  sketchy:()=>`Sketchy landing. Land with your skis level and pointing the way you're going to ride it away clean.`,
  'crash-tilt':()=>`Land with your skis level with the snow: let go of ${coKs('KeyW','KeyS')} a beat before you touch down.`,
  'crash-side':()=>`Land with your skis pointing the way you're going: stop the spin a beat early.`,
  'crash-hard':()=>`Big drop? Hold ${coK('Space')} as you land to soak it up.`,
  'crash-tree':()=>`Trees stop you dead. ${coK('KeyX')} checks your speed in tight spots.`,
  medal:()=>`Medal won. ${coK('KeyN')} shows every challenge and your bests.`};
const coSeen=()=>new Set(String(COACH.seen||'').split(',').filter(Boolean));
function coachQueue(id){if(!(COACH.on>0)||!COACH_TIPS[id]||coSeen().has(id)||CO.q.includes(id))return; CO.q.push(id);}
// a keyboard player only: a touch screen or a gamepad has no keys to name
const coKeyboard=()=>!(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches); // keyboard or controller (coK names the controller's buttons, v52b)
function coachShow(id){let el=CO.el||document.getElementById('coach'); if(!el){el=document.createElement('div'); el.id='coach'; el.className='hud'; document.body.appendChild(el);} CO.el=el;
  CO.text=COACH_TIPS[id](); el.textContent=CO.text; el.classList.add('on'); CO.showT=6.5; CO.shown=id; const s=coSeen(); s.add(id); COACH.seen=[...s].join(','); COACH.save(); BUS.emit('coach',{id});}
function coachUpdate(dt,playing){
  // paused (the menu is up): the tip waits, hidden, and comes back with its time left when you ski on
  if(!playing){if(CO.el&&CO.showT>0)CO.el.classList.remove('on'); return;}
  if(CO.showT>0){CO.el&&CO.el.classList.add('on'); CO.showT-=dt; if(CO.showT<=0){CO.el&&CO.el.classList.remove('on'); CO.text=''; CO.cd=14;}}
  else CO.cd-=dt;
  if(!(COACH.on>0))return; if(coHas('replaying')||coHas('photo'))return;
  CO.dropT+=dt; const busy=(typeof LR!=='undefined'&&LR.on)||(typeof BOOT!=='undefined'&&BOOT.on)||(typeof CAR!=='undefined'&&CAR.in), sp=Math.hypot(S.vel.x,S.vel.z);
  if(!S.crashed&&!busy){
    if(!S.ground&&!S.rail&&(S.airT||0)>0.45)coachQueue('air');
    if(S.rail&&(S.rail.t||0)>0.25)coachQueue('rail');
    CO.fastT=S.ground&&sp>22?CO.fastT+dt:0; if(CO.fastT>1.5)coachQueue('fast');
    const n=normalAt(S.pos.x,S.pos.z); CO.flatT=S.ground&&!S.rail&&sp<1.5&&n.y>0.995&&CO.dropT>5?CO.flatT+dt:0; if(CO.flatT>3)coachQueue('flat');}
  // one at a time, never close together, never in the air (you are busy)
  if(CO.q.length&&CO.showT<=0&&CO.cd<=0&&(S.ground||S.crashed)&&coKeyboard()){const id=CO.q.shift(); if(!coSeen().has(id))coachShow(id);}}
system('coach',{step:13,name:'Coach: key hints and first-time tips',status:'live',live:true,
  init(){coachDraw(); const d=document.querySelector('.ctl'); if(d)d.addEventListener('toggle',coachCtl);
    // keys moved on the Controls screen: draw them again
    document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#kmpanel'))setTimeout(coachDraw,0);});
    BUS.on('trick',d=>{if(d.sketchy&&d.kind==='air')coachQueue('sketchy');});
    BUS.on('crash',d=>{const w=d.why||''; coachQueue(/off balance/.test(w)?'crash-tilt':/sideways/.test(w)?'crash-side':/^Landed too hard|^Locked/.test(w)?'crash-hard':/^Hit /.test(w)?'crash-tree':''); CO.cd=Math.max(CO.cd,2.4);});
    BUS.on('medal',()=>{coachQueue('medal'); CO.cd=Math.max(CO.cd,3.6);});
    BUS.on('drop',()=>{CO.dropT=0; CO.flatT=0;});},
  update:coachUpdate,
  settings:[{g:'Coach',lab:'Tips the first time something happens (0 off)',mn:0,mx:1,st:1,get:()=>COACH.on,set:v=>{COACH.on=v; COACH.save(); if(!v){CO.q.length=0;}},def:1},
    {g:'Coach',lab:'Show every tip again (1 resets them)',mn:0,mx:1,st:1,get:()=>0,set:v=>{if(v){COACH.seen=''; COACH.save();}},def:0}]});
