// 69d_fav_spots (v77, roadmap "favourites + best scores"): save where you are (pause menu > Save this spot) and drop back in there from
// Start > Your spots, facing the way you were. Up to FAV_MAX spots in localStorage 'baldy.favs' [{n,x,z,psi,m}] (m = map), x on each to remove.
// Best scores and medals already live in 69_challenges (N).
const FAV_MAX=12; let FAVS=[]; try{FAVS=JSON.parse(localStorage.getItem('baldy.favs')||'[]')||[];}catch(e){FAVS=[];}
function favSave(){try{localStorage.setItem('baldy.favs',JSON.stringify(FAVS));}catch(e){}}
function favName(x,z){ const rn=document.getElementById('runname'), t=rn&&rn.textContent; if(t&&t!=='—')return t; /* the run the HUD shows, or Off-piste */ const ft=Math.round((H(x,z)+BASE)*3.281/10)*10; return `Spot at ${ft.toLocaleString()} ft`; }
function favAdd(){ if(!running)return; const x=S.pos.x, z=S.pos.z, map=typeof MAPID!=='undefined'?MAPID:''; let n=favName(x,z); const same=FAVS.filter(f=>f.n.startsWith(n)).length; if(same)n+=` ${same+1}`;
  FAVS.unshift({n,x:+x.toFixed(1),z:+z.toFixed(1),psi:+S.psi.toFixed(3),m:map}); FAVS=FAVS.slice(0,FAV_MAX); favSave(); favDraw(); if(typeof flash==='function')flash('Spot saved',n+' · Start > Your spots',1600);}
function favGo(i){ const f=FAVS[i]; if(!f)return; starts.fav=[f.x,f.z]; start('fav'); S.psi=f.psi; if(FEEL.spawnSpeed>0){const fx=Math.sin(S.psi), fz=Math.cos(S.psi), dy=H(S.pos.x+fx,S.pos.z+fz)-H(S.pos.x-fx,S.pos.z-fz); S.vel.set(fx,dy/2,fz).normalize().multiplyScalar(FEEL.spawnSpeed);} if(typeof flash==='function')flash(f.n,'Your spot',1400);}
function favDraw(){ const L=document.getElementById('favlist'), hd=document.getElementById('favhead'); if(!L||!L.appendChild)return; const map=typeof MAPID!=='undefined'?MAPID:''; L.innerHTML='';
  const list=FAVS.map((f,i)=>[f,i]).filter(([f])=>(f.m||'')===map); if(hd)hd.hidden=!list.length;
  for(const [f,i] of list){const b=document.createElement('button'); b.className='start k-g fav'; b.innerHTML=`<b>${String(f.n).replace(/[&<>]/g,'')}</b><span>${Math.round((H(f.x,f.z)+BASE)*3.281).toLocaleString()} ft · saved spot</span><i class="favx" role="button" aria-label="Remove this spot" title="Remove">×</i>`;
    b.onclick=e=>{ if(e.target.classList&&e.target.classList.contains('favx')){e.stopPropagation(); FAVS.splice(i,1); favSave(); favDraw(); return;} favGo(i);}; L.appendChild(b);}}
{const b=document.getElementById('b-savespot'); if(b&&b.addEventListener)b.addEventListener('click',favAdd);}
favDraw();
window.__fav={favDraw,favGo,favAdd};
