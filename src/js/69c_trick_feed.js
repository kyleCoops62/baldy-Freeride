// 69c_trick_feed (v74, roadmap "HUD trick names/scores: keep minimal + polish"): every trick lands in a small feed under the minimap
// (name, style out of 10, points) instead of shouting across the middle of the screen; a combo shows as one running header with its
// multiplier and total while it's alive (3 s between tricks). Only a big trick (>= TFEED.big points) still gets the centre flash.
// Settings 'Trick feed' (baldy.tfeed): on, big, show (seconds each line stays).
const TFEED_DEF={on:1,big:1500,show:5};
const TFEED=sysStore('baldy.tfeed',TFEED_DEF);
const TF={el:null,lines:[],combo:0,comboPts:0,head:null};
function tfEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function tfInit(){ if(TF.el||typeof document==='undefined'||!document.body||!document.body.appendChild)return; const el=document.createElement('div'); el.id='tfeed'; el.className='hud'; el.setAttribute('aria-live','polite');
  el.innerHTML='<div class="tfh" hidden></div><ol class="tfl"></ol>'; document.body.appendChild(el); TF.el=el; TF.head=el.querySelector('.tfh'); TF.list=el.querySelector('.tfl');}
function tfAdd(d){ tfInit(); if(!TF.el)return; const li=document.createElement('li'); const st=d.style!=null?`<span class="tfs" title="style">${(+d.style).toFixed(1)}</span>`:'';
  li.innerHTML=`<b>${tfEsc(d.name)}</b>${st}<span class="tfp">+${(d.total||0).toLocaleString()}</span>${d.sketchy?'<i>sketchy</i>':''}`; li.dataset.t=performance.now();
  TF.list.prepend(li); while(TF.list.children.length>4)TF.list.lastElementChild.remove();
  if((d.combo||1)>1){TF.combo=d.combo; TF.comboPts+=d.total||0;} else {TF.combo=1; TF.comboPts=d.total||0;}
  if(TF.combo>1){TF.head.hidden=false; TF.head.innerHTML=`Combo ×${(1+0.5*(TF.combo-1)).toFixed(1)} <span>${TF.comboPts.toLocaleString()}</span>`;}}
function tfFrame(){ if(!TF.el)return; const now=performance.now(), keep=TFEED.show*1000;
  for(const li of [...TF.list.children]){const age=now-(+li.dataset.t); if(age>keep)li.remove(); else li.style.opacity=String(Math.min(1,(keep-age)/600));}
  if(TF.combo>1&&(S.comboT||0)>3){TF.combo=0; TF.comboPts=0; TF.head.hidden=true;}}
system('trickfeed',{step:9,name:'Trick feed: tricks listed under the minimap, big ones flashed',status:'live',live:true,
  init(){ tfInit(); BUS.on('trick',d=>{if(TFEED.on>0)tfAdd(d);}); BUS.on('drop',()=>{if(TF.list)TF.list.innerHTML=''; TF.combo=0; TF.comboPts=0; if(TF.head)TF.head.hidden=true;}); },
  update(){ if(TF.el){TF.el.hidden=!(TFEED.on>0); tfFrame();} },
  settings:[['on','Trick feed under the minimap (0 = big centre flashes for every trick, as before)',0,1,1],['big','Trick feed: tricks worth at least this many points still flash in the centre',0,10000,100],['show','Trick feed: seconds each trick stays listed',2,15,0.5]]
   .map(([k,lab,mn,mx,st])=>({g:'HUD',lab,mn,mx,st,get:()=>TFEED[k],set:v=>{TFEED[k]=v;TFEED.save();},def:TFEED_DEF[k]}))});
