// ---------- v85 home screen (Kyle 11-29 picked "E3 · bold sport"): big DROP IN, Heli / Summit / Park / Dollar tiles, Rider · Settings · More ----------
if(typeof MutationObserver!=='undefined'&&document.getElementById('h3more'))try{const more=document.getElementById('h3more'), nb=document.getElementById('n-more'), bs=document.getElementById('b-start'), tiles=[...document.querySelectorAll('#h3tiles .h3t')];
  const setMore=o=>{more.hidden=!o; nb.setAttribute('aria-expanded',o?'true':'false'); nb.classList.toggle('on',o); document.getElementById('n-ride').classList.toggle('on',!o);};
  nb.onclick=e=>{e.stopPropagation(); setMore(more.hidden);};
  document.getElementById('n-ride').onclick=()=>setMore(false);
  document.addEventListener('click',e=>{if(!more.hidden&&!more.contains(e.target)&&e.target!==nb)setMore(false);});
  // tiles light up once the mountain has loaded (82 enables #b-start then)
  const sync=()=>{for(const t of tiles)t.disabled=bs.disabled;}; sync(); new MutationObserver(sync).observe(bs,{attributes:true,attributeFilter:['disabled']});
  for(const t of tiles){if(t.dataset.start)t.onclick=()=>{if(starts[t.dataset.start])start(t.dataset.start); else showScreen('maps');};}
  document.getElementById('t-heli').onclick=()=>{if(typeof openHeli==='function')openHeli();};
  // Controls / Controller / Challenges buttons are added next to Settings by their own files: keep them in the More panel
  const slot=document.getElementById('h3moreslot'), pull=()=>{for(const id of ['b-keys','b-pad','b-goals']){const b=document.getElementById(id); if(b&&b.parentNode!==slot)slot.appendChild(b);}};
  pull(); new MutationObserver(pull).observe(document.querySelector('#s-home .h3nav'),{childList:true}); new MutationObserver(pull).observe(more,{childList:true});
  // your own picture on the Heli tile (kept on this device only)
  const img=document.getElementById('heliimgel'), fi=document.getElementById('heliimg'), rs=document.getElementById('heliimgreset');
  const load=()=>{let u=null; try{u=localStorage.getItem('baldy.heliimg');}catch(e){} if(u){img.src=u; rs.hidden=false;} else {img.src='tex/home/heli.webp'; rs.hidden=true;}};
  fi.onchange=()=>{const f=fi.files&&fi.files[0]; if(!f)return; const im=new Image(); im.onload=()=>{const c=document.createElement('canvas'), w=900, h=Math.round(w*im.height/im.width); c.width=w; c.height=h; c.getContext('2d').drawImage(im,0,0,w,h); try{localStorage.setItem('baldy.heliimg',c.toDataURL('image/jpeg',.85));}catch(e){} URL.revokeObjectURL(im.src); load();}; im.src=URL.createObjectURL(f);};
  rs.onclick=()=>{try{localStorage.removeItem('baldy.heliimg');}catch(e){} load();}; load();}catch(e){console.warn('home screen',e);}
