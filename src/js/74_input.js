// ---------- input ----------
const keys=new Set();
addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();
  if(e.repeat||ED.on)return; keys.add(e.code);
  if(!heliEl.hidden){if(e.code==='Escape'||e.code==='KeyH')closeHeli(); if(e.code==='KeyM'&&H3.on)H3.mode=H3.mode==='topo'?'sat':'topo'; return;}
  if(e.code==='KeyC')cycleCam();
  if(e.code==='KeyJ'&&running)jcOpenAhead(); // jump customizer on the kicker ahead
  if(e.code==='KeyH'&&running)openHeli();
  if(e.code==='KeyR'&&running&&!paused)respawn();
  if(TESTMAP&&running&&/^Digit\d$/.test(e.code))tmGo((+e.code[5]+9)%10); // test map: 1-0 jump to the top of lane 1-10
  if(TESTMAP&&running&&e.code==='Minus'&&TM.lanes.length>10)tmGo(10); // lane 11 (superpipe) on the - key
  if(e.code==='Escape'||e.code==='KeyP'){if(running)setPaused(!paused);}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
let touch={lean:0,fore:0,crouch:false,grab:false,pole:false,active:false};
const stick=document.getElementById('stick'),knob=document.getElementById('knob');
let stickId=null;
stick.addEventListener('pointerdown',e=>{stickId=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)moveStick(e);});
const endStick=e=>{if(e.pointerId!==stickId)return;stickId=null;touch.lean=touch.fore=0;touch.active=false;knob.style.transform='';};
stick.addEventListener('pointerup',endStick);stick.addEventListener('pointercancel',endStick);
function moveStick(e){const r=stick.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}
  touch.lean=x;touch.fore=-y;touch.active=true;knob.style.transform=`translate(${x*42}px,${y*42}px)`;}
const pop=document.getElementById('pop');
pop.addEventListener('pointerdown',e=>{e.preventDefault();touch.crouch=true;pop.setPointerCapture(e.pointerId);});
const endPop=()=>touch.crouch=false; pop.addEventListener('pointerup',endPop); pop.addEventListener('pointercancel',endPop);
document.getElementById('fpbtn').addEventListener('click',()=>cycleCam());
function cycleCam(){camMode=(camMode+1)%3; input.fp=camMode===2; hcInit=false; flash(['Third person','Helmet cam','First person'][camMode],'',900);}
{const gb=document.getElementById('grabbtn');gb.addEventListener('pointerdown',e=>{e.preventDefault();touch.grab=true;gb.setPointerCapture(e.pointerId);});const eg=()=>touch.grab=false;gb.addEventListener('pointerup',eg);gb.addEventListener('pointercancel',eg);}

function readInput(){
  let lean=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  let fore=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  let crouch=keys.has('Space'); let analog=false;
  const gp=navigator.getGamepads?[...navigator.getGamepads()].find(p=>p):null;
  if(gp){const ax=gp.axes[0]||0,ay=gp.axes[1]||0;
    if(Math.abs(ax)>0.12){lean=ax;analog=true;} if(Math.abs(ay)>0.12){fore=-ay;analog=true;}
    if(gp.buttons[0]?.pressed||gp.buttons[7]?.pressed)crouch=true;
    if(gp.buttons[3]?.pressed&&!readInput.y){cycleCam();} readInput.y=gp.buttons[3]?.pressed;}
  if(touch.active){lean=touch.lean;fore=touch.fore;analog=true;}
  if(touch.crouch)crouch=true;
  let grab=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyK')||touch.grab||!!(gp&&(gp.buttons[2]?.pressed||gp.buttons[5]?.pressed));
  input.pole=keys.has('KeyE')||touch.pole||!!(gp&&gp.buttons[1]?.pressed);
  input.revert=keys.has('KeyQ')||!!(gp&&gp.buttons[4]?.pressed);
  input.slow=keys.has('KeyF')||!!(gp&&gp.buttons[6]?.pressed);
  input.check=keys.has('KeyX')||!!(gp&&gp.buttons[10]?.pressed); // speed check (38b_speed_check)
  input.lean=lean;input.fore=fore;input.crouch=crouch;input.analog=analog;input.grab=grab;
}

