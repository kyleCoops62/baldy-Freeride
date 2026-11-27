// ---------- menu tabs, customizer, ski picker, 3D preview ----------
const TABS=['rider','skis'];
function showTab(t){TABS.forEach(x=>{document.getElementById('t-'+x).setAttribute('aria-selected',x===t);document.getElementById('p-'+x).hidden=x!==t;});try{localStorage.setItem('baldy.tab',t);}catch(e){}}
TABS.forEach(x=>document.getElementById('t-'+x).onclick=()=>showTab(x));
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function buildSwatches(){
  document.querySelectorAll('.sw').forEach(el=>{const k=el.dataset.k; el.innerHTML='';
    PALETTE[k].forEach(c=>{const b=document.createElement('button');b.style.background=hex(c);b.setAttribute('aria-label',k+' '+hex(c));b.setAttribute('aria-pressed',prefs[k]===c);
      b.onclick=()=>{prefs[k]=c;applyColors();savePrefs();el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));};el.appendChild(b);});});
}
document.getElementById('randomize').onclick=()=>{for(const k in PALETTE){const l=PALETTE[k];prefs[k]=l[Math.floor(Math.random()*l.length)];}for(const k in STYLES){const l=STYLES[k];prefs[k]=l[Math.floor(Math.random()*l.length)][0];}applyColors();savePrefs();buildSwatches();buildStyles();applyStyle(rider);applyStyle(pvRider);};
const STATLAB=[['Top speed',T=>(1.25-T.glide)/0.55],['Edge grip',T=>(T.grip-0.7)/0.75],['Quick turns',T=>(23-T.R)/11],['Pop',T=>(T.pop-0.7)/0.7],['Spin',T=>(T.spin-0.55)/0.95],['Forgiving',T=>(T.forgive-0.65)/0.78],['Stable fast',T=>(T.stab-0.6)/0.85]];
function buildSkiList(){const el=document.getElementById('skilist');el.innerHTML='';
  for(const [id,T] of Object.entries(SKIS)){const b=document.createElement('button');b.className='ski';b.setAttribute('aria-pressed',prefs.ski===id);
    b.innerHTML=`<span class="top"><b>${T.name}</b><span class="len">${Math.round(T.len*100)} cm · ${Math.round(T.waist*1000)} mm waist · ${T.R} m radius</span></span><p>${T.blurb}</p><span class="stats">${STATLAB.map(([l,f])=>`<span class="stat">${l}<span class="bar"><i style="width:${Math.round(Math.max(0.08,Math.min(1,f(T)))*100)}%"></i></span></span>`).join('')}</span>`;
    b.onclick=()=>{setSkiType(id);el.querySelectorAll('.ski').forEach(x=>x.setAttribute('aria-pressed',x===b));};el.appendChild(b);}
}
function buildStyles(){
  document.querySelectorAll('.seg[data-s]').forEach(el=>{const k=el.dataset.s; el.innerHTML='';
    STYLES[k].forEach(([id,lab])=>{const b=document.createElement('button');b.textContent=lab;b.setAttribute('aria-pressed',prefs[k]===id);
      b.onclick=()=>{prefs[k]=id;savePrefs();applyStyle(rider);applyStyle(pvRider);el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));};el.appendChild(b);});});
}
buildSwatches(); buildSkiList(); buildStyles();
// speedometer panel on/off (U key or menu), remembered
let showSpeedo=true; try{showSpeedo=localStorage.getItem('baldy.speedo')!=='0';}catch(e){}
function setSpeedo(v){showSpeedo=v;document.body.classList.toggle('nospeedo',!v);try{localStorage.setItem('baldy.speedo',v?'1':'0');}catch(e){}document.querySelectorAll('#spdseg button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.v==='1')===v)));}
document.querySelectorAll('#spdseg button').forEach(b=>b.onclick=()=>setSpeedo(b.dataset.v==='1')); setSpeedo(showSpeedo);
// v67 music row (Kyle asked for Spotify in the game; the artifact page can't load Spotify's player, so: game music on/off, and a link that opens Spotify in its own tab)
function setGameMusic(on){ if(on&&AUD.music<=0.001)AUD.music=AUD.musicOn||AUD_DEF.music; else if(!on&&AUD.music>0.001){AUD.musicOn=AUD.music; AUD.music=0;} audSave(); document.querySelectorAll('#musseg button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.v==='1')===(AUD.music>0.001))));}
document.querySelectorAll('#musseg button').forEach(b=>b.onclick=()=>setGameMusic(b.dataset.v==='1')); setGameMusic(AUD.music>0.001);
{const L=document.getElementById('spotlink'); if(L)L.addEventListener('click',()=>setGameMusic(false));} // your own music takes over
addEventListener('keydown',e=>{if(e.code==='KeyU'&&!e.repeat)setSpeedo(!showSpeedo);});
// key hints: the short bar shows for the first 20 s of a session; K shows every key, K again hides them (69b_coach)
let hintT=null;
addEventListener('keydown',e=>{if(!hintT&&/^Key[ADWS]$|^Space$/.test(e.code))hintT=setTimeout(()=>document.body.classList.add('nohint'),20000); if(e.code==='KeyK'&&!e.repeat){clearTimeout(hintT); if(typeof coachKeys==='function')coachKeys(); else document.body.classList.toggle('nohint');}});
{const qs=document.getElementById('qseg');for(const [k,v] of Object.entries(QUALITY)){const b=document.createElement('button');b.textContent=v.name;b.setAttribute('aria-pressed',k===QK);
  b.onclick=()=>{setQuality(k);qs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));};qs.appendChild(b);}}
const tuneEl=document.getElementById('tune');
function saveFeel(){try{localStorage.setItem('baldy.feel',JSON.stringify(FEEL));}catch(e){}}
function buildTune(){const el=document.getElementById('tunerows');el.innerHTML='';
  for(const [k,lab,mn,mx,st] of FEEL_UI){const r=document.createElement('label');r.className='trow';
    r.innerHTML=`<span>${lab}</span><output>${FEEL[k]}</output><input type="range" min="${mn}" max="${mx}" step="${st}" value="${FEEL[k]}">`;
    const inp=r.querySelector('input'),o=r.querySelector('output');inp.oninput=()=>{FEEL[k]=+inp.value;o.textContent=inp.value;saveFeel();};el.appendChild(r);}}
function toggleTune(v){tuneEl.hidden=v===undefined?!tuneEl.hidden:!v;if(!tuneEl.hidden)buildTune();}
document.getElementById('tunereset').onclick=()=>{Object.assign(FEEL,FEEL_DEF);saveFeel();buildTune();};
document.getElementById('tuneclose').onclick=()=>toggleTune(false);
document.getElementById('opentune').onclick=()=>toggleTune(true);
addEventListener('keydown',e=>{if(e.code==='Backquote'||e.code==='F2'){toggleTune();e.preventDefault();}});
try{const t=localStorage.getItem('baldy.tab');if(TABS.includes(t))showTab(t);}catch(e){}
// preview: its own small renderer and scene, sharing the rider materials
const pvCanvas=document.getElementById('pv');
const pvR=new THREE.WebGLRenderer({canvas:pvCanvas,antialias:true,alpha:true}); pvR.setPixelRatio(Math.min(devicePixelRatio,2)); pvR.setSize(600,720,false); pvR.shadowMap.enabled=true;
const pvScene=new THREE.Scene(); const pvCam=new THREE.PerspectiveCamera(30,600/720,0.1,50); pvCam.position.set(0,1.05,4.1); pvCam.lookAt(0,0.72,0);
pvScene.add(new THREE.HemisphereLight(0xeaf4ff,0x8090a8,1.1)); const pvSun=new THREE.DirectionalLight(0xfff1dc,2.2); pvSun.position.set(2,4,3); pvSun.castShadow=true; pvScene.add(pvSun);
const pvGround=new THREE.Mesh(new THREE.CircleGeometry(1.6,48),new THREE.MeshStandardMaterial({color:0xf4f8ff,roughness:0.95})); pvGround.rotation.x=-Math.PI/2; pvGround.receiveShadow=true; pvScene.add(pvGround);
const pvRider=buildRider(); pvScene.add(pvRider.root); pvRider.root.traverse(o=>{if(o.isMesh)o.castShadow=true;});
setSkiType(prefs.ski);
{const L=document.getElementById('skilen'), F=document.getElementById('skiflex'), lv=document.getElementById('skilenv'), fv=document.getElementById('skiflexv');
 const show=()=>{const d=+prefs.skiLen||0, f=+prefs.skiFlex||0; L.value=d; F.value=f; lv.textContent=`${Math.round(SK.len*100)} cm${d?` (${d>0?'+':''}${d})`:' (stock)'}`; fv.textContent=f<-0.6?'soft':f<-0.2?'medium-soft':f<=0.2?'medium':f<=0.6?'medium-stiff':'stiff';};
 if(L&&F){L.oninput=()=>{prefs.skiLen=+L.value; setSkiType(prefs.ski); show();}; F.oninput=()=>{prefs.skiFlex=+F.value; setSkiType(prefs.ski); show();}; show();}}
loadMixamo();
function renderPreview(now){if(menu.hidden||document.getElementById('s-char').hidden)return;const t=now/1000;pvRider.root.rotation.y=t*0.5;poseRider(pvRider,0.25+0.1*Math.sin(t*1.3),0,0,t); driveMix(pvRider);pvR.render(pvScene,pvCam);}

