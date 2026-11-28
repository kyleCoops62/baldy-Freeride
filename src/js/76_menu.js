// ---------- menu ----------
const menu=document.getElementById('menu');
function showScreen(id){for(const x of ['home','maps','char','set'])document.getElementById('s-'+x).hidden=x!==id; document.getElementById('report').hidden=id!=='home'; if(id==='home')fillReport(); if(id==='set')buildSettings();
  document.getElementById('b-resume').hidden=!running; {const sv=document.getElementById('b-savespot'); if(sv)sv.hidden=!running;} if(id==='maps'&&typeof favDraw==='function')favDraw(); if(id==='home'){const b=document.getElementById(running?'b-resume':'b-start');if(!b.disabled)b.focus({preventScroll:true});}}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>showScreen(b.dataset.go));
document.getElementById('b-start').onclick=()=>showScreen('maps');
document.getElementById('b-char').onclick=()=>showScreen('char');
document.getElementById('b-set').onclick=()=>showScreen('set');
