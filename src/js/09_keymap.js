// ---------- KEY REMAPPING: every keyboard action can be moved to any key (menu → Controls) ----------
// Works as a translation layer in front of the whole game: a press of your chosen key is handed on as the action's default key,
// so every system keeps listening for its usual code. Saved in this browser (baldy.keys). Gamepad and touch are unchanged.
const KEYACTS=[['Carve / spin left','KeyA'],['Carve / spin right','KeyD'],['Fore (tuck, front flip, bio)','KeyW'],['Aft (brake, backflip, cork)','KeyS'],
  ['Pop · tuck in the air','Space'],['Grab','ShiftLeft'],['Pole push','KeyE'],['Butter 180','KeyQ'],['Speed check','KeyX'],['Slow time','KeyF'],['Camera','KeyC'],['Helicopter map','KeyH'],
  ['Reset','KeyR'],['Skis off (hike)','KeyB'],['Car','KeyG'],['Record clip','KeyV'],['Replay','KeyY'],['Photo mode','KeyO'],['Jump customizer','KeyJ'],['Speedometer','KeyU'],['Keys help','KeyK'],['Challenges','KeyN']];
const KMAP=(()=>{try{return JSON.parse(localStorage.getItem('baldy.keys')||'{}')||{};}catch(e){return {};}})(); // default code -> your code
let KM_T=null, kmListen=null;
function kmTable(){const t={}; for(const [,def] of KEYACTS){const mine=KMAP[def]; if(mine&&mine!==def){t[mine]=def; if(!Object.values(KMAP).includes(def)&&!t[def])t[def]='__none';}} return KM_T=t;} // a default key you moved away from does nothing unless something else uses it
kmTable();
function kmSave(){try{localStorage.setItem('baldy.keys',JSON.stringify(KMAP));}catch(e){} kmTable();}
for(const type of ['keydown','keyup'])addEventListener(type,e=>{
  if(kmListen&&type==='keydown'){e.preventDefault(); e.stopImmediatePropagation(); if(e.code!=='Escape'){KMAP[kmListen.def]=e.code; for(const k in KMAP)if(k!==kmListen.def&&KMAP[k]===e.code)delete KMAP[k]; kmSave();} kmListen.done(); kmListen=null; return;}
  if(e.__km||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||''))return;
  const to=KM_T[e.code]; if(!to)return; e.stopImmediatePropagation(); e.preventDefault(); if(to==='__none')return;
  const ev=new KeyboardEvent(type,{code:to,key:to,repeat:e.repeat,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,altKey:e.altKey,bubbles:true,cancelable:true}); ev.__km=1; dispatchEvent(ev);},true);
const kmName=c=>c.replace(/^Key/,'').replace(/^Digit/,'').replace('ShiftLeft','Shift').replace('ShiftRight','R Shift').replace('Space','Space').replace(/^Arrow/,'');
function kmPanel(){let el=document.getElementById('kmpanel'); if(el){el.remove(); return;}
  el=document.createElement('div'); el.id='kmpanel'; el.className='edcard'; el.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);right:auto;width:min(460px,92vw);max-height:84vh;z-index:60';
  const draw=()=>{el.innerHTML='<header><h3>Controls</h3><span class="eyebrow">click an action, then press a key · Esc cancels</span></header>';
    for(const [lab,def] of KEYACTS){const r=document.createElement('div'); r.className='srow'; r.style.gridTemplateColumns='1fr 120px'; r.innerHTML='<label><span></span></label><button class="ghost"></button>'; r.querySelector('span').textContent=lab;
      const b=r.querySelector('button'); b.textContent=kmName(KMAP[def]||def)+(KMAP[def]&&KMAP[def]!==def?' ●':''); b.onclick=()=>{b.textContent='press a key…'; kmListen={def,done:draw};}; el.appendChild(r);}
    const f=document.createElement('div'); f.className='edrow'; f.innerHTML='<button class="ghost" data-a="reset">Reset all keys</button><button class="ghost go" data-a="close">Done</button>'; el.appendChild(f);
    f.querySelector('[data-a=reset]').onclick=()=>{for(const k in KMAP)delete KMAP[k]; kmSave(); draw();}; f.querySelector('[data-a=close]').onclick=()=>el.remove();};
  draw(); document.body.appendChild(el);}
// a Controls button on the start menu, next to Settings
setTimeout(()=>{const s=document.getElementById('b-set'); if(s&&!document.getElementById('b-keys')){const b=document.createElement('button'); b.className='big'; b.id='b-keys'; b.innerHTML='<b>Controls</b><span>Move any action to any key</span>'; b.onclick=kmPanel; s.after(b);}},0);
