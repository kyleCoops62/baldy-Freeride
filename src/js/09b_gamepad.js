// ---------- GAMEPAD (v52, Kyle 11-27: "make it compatible with controller ASAP", Xbox pad) ----------
// Browser Gamepad API, "standard" mapping (Xbox: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 L3, 11 R3, 12-15 D-pad up/down/left/right).
// Sticks and triggers are read as analog values (GP.lx/ly/lt/rt, dead zone + response curve from GPAD settings) by readInput (74), carStep (54)
// and bootStep (56). Every button is an action: a press is handed to the game as that action's key (the same keydown/keyup the keyboard sends,
// so menus, the car, lifts, replay and every other system work unchanged). GMAP = your button -> action key, per context (ride, car, lift);
// remap in Controls. In the menus the D-pad / left stick moves between buttons, A presses, B goes back, left/right change a slider.
const GPAD_DEF={dead:0.15,curve:1.4,trig:0.35,rumble:0.6,look:1.6,on:1};
const GPAD=Object.assign({},GPAD_DEF); try{Object.assign(GPAD,JSON.parse(localStorage.getItem('baldy.gpad')||'{}'));}catch(e){}
function gpadSave(){try{localStorage.setItem('baldy.gpad',JSON.stringify(GPAD)); localStorage.setItem('baldy.gmap',JSON.stringify(GMAP));}catch(e){}}
const GB_NAMES=['A','B','X','Y','LB','RB','LT','RT','View','Menu','L3','R3','D-pad up','D-pad down','D-pad left','D-pad right'];
const GMAP_DEF={ride:{0:'Space',1:'KeyE',2:'ShiftLeft',3:'KeyC',4:'KeyQ',5:'ShiftLeft',6:'KeyF',7:'KeyX',8:'KeyR',9:'Escape',10:'KeyL',11:'KeyB',12:'KeyY',13:'KeyG',14:'KeyH',15:'KeyO'},
  car:{0:'Space',3:'KeyC',8:'KeyR',9:'Escape',13:'KeyG',14:'KeyH'}, // RT gas, LT brake/reverse, left stick steers (analog, carStep)
  lift:{1:'KeyT',3:'KeyC',9:'Escape',10:'KeyL',13:'KeyL'}};
const GMAP=(()=>{let m={}; try{m=JSON.parse(localStorage.getItem('baldy.gmap')||'{}')||{};}catch(e){} const o={}; for(const c in GMAP_DEF)o[c]=Object.assign({},GMAP_DEF[c],m[c]||{}); return o;})();
const GP=window.__gp={cy:0,cu:0,on:false,id:'',lx:0,ly:0,rx:0,ry:0,lt:0,rt:0,b:new Array(17).fill(false),held:new Map(),nav:0,navT:0,menu:false};
const gpDead=v=>{const a=Math.abs(v); if(a<GPAD.dead)return 0; const u=(a-GPAD.dead)/(1-GPAD.dead); return Math.sign(v)*Math.pow(Math.min(1,u),GPAD.curve);};
function gpPad(){ if(!GPAD.on||!navigator.getGamepads)return null; for(const p of navigator.getGamepads())if(p&&p.connected!==false)return p; return null;}
function gpKey(code,down){const ev=new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true,cancelable:true}); ev.__km=1; dispatchEvent(ev);}
function gpCtx(){return typeof CAR!=='undefined'&&CAR.in?'car':typeof LR!=='undefined'&&LR.on?'lift':'ride';}
// the menus: the screen on top (a panel, then the pause/start menu); what you can press in it
function gpMenuRoot(){ for(const id of ['kmpanel','gppanel','chboard']){const e=document.getElementById(id); if(e&&!e.hidden&&e.offsetParent!==null)return e;}
  const m=document.getElementById('menu'); return m&&!m.hidden?m:null;}
function gpItems(root){return [...root.querySelectorAll('button,input,select,a[href]')].filter(e=>!e.disabled&&e.offsetParent!==null&&e.getBoundingClientRect().width>0);}
function gpFirst(root,it){return it.find(e=>e.matches('.big.primary,.start,.big'))||it.find(e=>!/back/i.test(e.textContent||''))||it[0];} // a fresh screen: its main button, not Back
function gpMove(root,dx,dy){const it=gpItems(root); if(!it.length)return; let cur=document.activeElement; if(!it.includes(cur)){gpFirst(root,it).focus({preventScroll:false}); return;}
  if(cur.type==='range'&&dx){const st=+cur.step||((+cur.max-+cur.min)/50)||1; cur.value=Math.min(+cur.max,Math.max(+cur.min,+cur.value+dx*st)); cur.dispatchEvent(new Event('input',{bubbles:true})); cur.dispatchEvent(new Event('change',{bubbles:true})); return;}
  const r=cur.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2; let best=null,bs=1e9;
  for(const e of it){if(e===cur)continue; const q=e.getBoundingClientRect(), ex=q.left+q.width/2-cx, ey=q.top+q.height/2-cy, along=ex*dx+ey*dy; if(along<=4)continue;
    const side=Math.abs(ex*dy-ey*dx), s=along+side*2.5; if(s<bs){bs=s;best=e;}}
  if(best){best.focus(); best.scrollIntoView({block:'nearest'});}}
let _gpWasMenu=false;
function gpPoll(){ const p=gpPad(); if(!p){if(GP.on){GP.on=false; for(const [i,c] of GP.held)gpKey(c,false); GP.held.clear(); GP.lx=GP.ly=GP.lt=GP.rt=0;} return;}
  if(!GP.on){GP.on=true; GP.id=p.id; setTimeout(()=>{if(typeof coachDraw==='function')coachDraw();},0); if(typeof flash==='function')flash('Controller connected','Left stick ride · A pop · X grab · Y camera · Menu pauses',2600);}
  const ax=p.axes; GP.lx=gpDead(ax[0]||0); GP.ly=gpDead(ax[1]||0); GP.rx=gpDead(ax[2]||0); GP.ry=gpDead(ax[3]||0);
  {const k=GP.rx||GP.ry?0.18:0.08; GP.cy+=(-GP.rx*GPAD.look-GP.cy)*k; GP.cu+=(GP.ry*2.5-GP.cu)*k;} // right stick: look round (44_cameras), eases back when let go
  const bv=i=>{const b=p.buttons[i]; return b?(typeof b==='object'?b.value||(b.pressed?1:0):b):0;}; GP.lt=bv(6); GP.rt=bv(7);
  const menuRoot=gpMenuRoot(), now=performance.now();
  if(menuRoot){ if(!_gpWasMenu){for(const [i,c] of GP.held)gpKey(c,false); GP.held.clear();} _gpWasMenu=true;
    const dx=(p.buttons[15]?.pressed?1:0)-(p.buttons[14]?.pressed?1:0)||(Math.abs(GP.lx)>0.5?Math.sign(GP.lx):0), dy=(p.buttons[13]?.pressed?1:0)-(p.buttons[12]?.pressed?1:0)||(Math.abs(GP.ly)>0.5?Math.sign(GP.ly):0);
    if(dx||dy){if(now>GP.navT){gpMove(menuRoot,dx,dy); GP.navT=now+(GP.nav?140:320); GP.nav=1;}} else {GP.nav=0; GP.navT=0;}
    const edge=i=>p.buttons[i]?.pressed&&!GP.b[i];
    {const it=gpItems(menuRoot), a=document.activeElement; if(it.length&&!it.includes(a))gpFirst(menuRoot,it).focus(); } // keep a visible button focused, so A always does something you can see
    if(edge(0)){const a=document.activeElement; if(a&&gpItems(menuRoot).includes(a))a.click();}
    if(edge(1)||edge(9)){gpKey('Escape',true); gpKey('Escape',false);}
    for(let i=0;i<17;i++)GP.b[i]=!!p.buttons[i]?.pressed; return;}
  _gpWasMenu=false;
  const map=GMAP[gpCtx()];
  for(let i=0;i<17;i++){const pr=i===6||i===7?bv(i)>GPAD.trig:!!p.buttons[i]?.pressed, was=GP.held.has(i);
    if(pr&&!was){const c=map[i]; if(c){GP.held.set(i,c); gpKey(c,true);}} else if(!pr&&was){gpKey(GP.held.get(i),false); GP.held.delete(i);}
    GP.b[i]=pr;}}
// polled every frame, paused or not (the menus need it too)
requestAnimationFrame(function gpLoop(){try{gpPoll();}catch(e){console.warn('gamepad',e);} requestAnimationFrame(gpLoop);}); // started after every file has loaded (CAR, LR, BUS are later files)
addEventListener('gamepaddisconnected',()=>{if(GP.on&&typeof flash==='function')flash('Controller disconnected','',1500);});
// rumble on landings and crashes (Xbox pads in Chrome: vibrationActuator dual-rumble)
function gpRumble(s,ms){const p=gpPad(); if(!p||!(GPAD.rumble>0)||!p.vibrationActuator)return; try{p.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,s*GPAD.rumble),weakMagnitude:Math.min(1,s*GPAD.rumble*0.6)});}catch(e){}}
setTimeout(()=>{if(typeof BUS==='undefined')return; BUS.on('land',e=>{if(e&&e.impact>3)gpRumble(Math.min(1,(e.impact-3)/9),120);}); BUS.on('crash',()=>gpRumble(1,380));},0);
// Controls > Controller: which button does what (per context), dead zone, stick response, trigger point, rumble
function gpPanel(){let el=document.getElementById('gppanel'); if(el){el.remove(); return;}
  el=document.createElement('div'); el.id='gppanel'; el.className='edcard'; el.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);right:auto;width:min(520px,94vw);max-height:86vh;z-index:61';
  const acts=[['','(nothing)'],...KEYACTS.map(([l,c])=>[c,l]),['Escape','Pause / menu'],['KeyW','Car: gas'],['KeyS','Car: brake / reverse']];
  const draw=()=>{el.innerHTML='<header><h3>Controller</h3><span class="eyebrow">'+(GP.on?'connected: '+GP.id.slice(0,40):'press any button on your controller')+'</span></header>';
    for(const [k,lab,mn,mx,st] of [['dead','Stick dead zone',0,0.4,0.01],['look','Right stick: how far you can look round you (rad)',0,3,0.1],['curve','Stick response (1 = straight, higher = finer near the middle)',0.6,3,0.05],['trig','Trigger press point',0.05,0.9,0.05],['rumble','Rumble',0,1,0.05]]){
      const r=document.createElement('div'); r.className='srow'; r.innerHTML=`<label><span></span><input type="range" min="${mn}" max="${mx}" step="${st}"></label><input type="number" step="${st}"><span></span>`; r.querySelector('span').textContent=lab;
      const a=r.querySelector('input[type=range]'), n=r.querySelector('input[type=number]'); a.value=n.value=GPAD[k]; const set=v=>{GPAD[k]=+v; a.value=n.value=GPAD[k]; gpadSave();}; a.oninput=()=>set(a.value); n.onchange=()=>set(n.value); el.appendChild(r);}
    for(const [ctx,title] of [['ride','Skiing'],['car','In the car (RT gas · LT brake · left stick steers)'],['lift','On the lift']]){
      const h=document.createElement('div'); h.className='edhelp'; h.style.cssText='margin-top:10px;font-weight:700;color:var(--ink)'; h.textContent=title; el.appendChild(h);
      for(let i=0;i<16;i++){ if(ctx!=='ride'&&GMAP[ctx][i]===undefined&&GMAP_DEF[ctx][i]===undefined&&![0,1,2,3,9,13].includes(i))continue;
        const r=document.createElement('div'); r.className='srow'; r.style.gridTemplateColumns='110px 1fr'; r.innerHTML='<label><span></span></label><select></select>'; r.querySelector('span').textContent=GB_NAMES[i];
        const s=r.querySelector('select'); for(const [c,l] of acts){const o=document.createElement('option'); o.value=c; o.textContent=l; s.appendChild(o);} s.value=GMAP[ctx][i]||''; s.onchange=()=>{GMAP[ctx][i]=s.value; gpadSave();}; el.appendChild(r);}}
    const f=document.createElement('div'); f.className='edrow'; f.innerHTML='<button class="ghost" data-a="reset">Reset controller</button><button class="ghost go" data-a="close">Done</button>'; el.appendChild(f);
    f.querySelector('[data-a=reset]').onclick=()=>{Object.assign(GPAD,GPAD_DEF); for(const c in GMAP_DEF){for(const k in GMAP[c])delete GMAP[c][k]; Object.assign(GMAP[c],GMAP_DEF[c]);} gpadSave(); draw();}; f.querySelector('[data-a=close]').onclick=()=>el.remove();};
  draw(); document.body.appendChild(el); const first=el.querySelector('button,input,select'); if(first)first.focus();}
setTimeout(()=>{const s=document.getElementById('b-keys')||document.getElementById('b-set'); if(s&&!document.getElementById('b-pad')){const b=document.createElement('button'); b.className='big'; b.id='b-pad'; b.innerHTML='<b>Controller</b><span>Xbox / PlayStation pad: buttons, sticks, rumble</span>'; b.onclick=gpPanel; s.after(b);}},50);

// the button for an action key (for prompts): 'A', 'RT', 'L stick'...
function gpName(code,ctx){const c=ctx||gpCtx(); if(c==='car'&&code==='KeyW')return 'RT'; if(c==='car'&&code==='KeyS')return 'LT';
  if(['KeyA','KeyD','KeyW','KeyS'].includes(code))return 'L stick'; for(const cx of [c,'ride']){const m=GMAP[cx]; for(const i in m)if(m[i]===code)return GB_NAMES[i];} return '';}
addEventListener('gamepadconnected',()=>setTimeout(()=>{if(typeof coachDraw==='function')coachDraw();},50)); addEventListener('gamepaddisconnected',()=>setTimeout(()=>{if(typeof coachDraw==='function')coachDraw();},50));
