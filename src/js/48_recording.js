// ---------- clip recording (V): the game canvas + game sound, saved as a .webm ----------
let recM=null, recC=[];
function toggleRec(){ if(recM){recM.stop();return;}
  if(!window.MediaRecorder){flash('Recording not supported','Try Chrome or Edge',1600);return;}
  initAudio(); const st=renderer.domElement.captureStream(60); if(AC&&AC.rec)for(const tr of AC.rec.stream.getAudioTracks())st.addTrack(tr);
  const mt=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  try{recM=new MediaRecorder(st,{mimeType:mt,videoBitsPerSecond:12e6});}catch(e){flash('Recording failed',String(e.message||e),1600);return;}
  recC=[]; recM.ondataavailable=e=>{if(e.data.size)recC.push(e.data);};
  recM.onstop=async()=>{recM=null; document.body.classList.remove('rec'); const b=new Blob(recC,{type:'video/webm'}), name='baldy-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.webm';
    let dl=null; try{dl=window.claude&&await window.claude.use('downloads');}catch(e){}
    if(dl){try{await dl.save({filename:name,data:b}); flash('Clip saved','Check your downloads',1600);}catch(e){flash(e&&e.code==='declined'?'Clip not saved':'Could not save clip',e&&e.code==='declined'?'':String(e&&e.code||''),1600);} return;}
    const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),60000); flash('Clip saved','Check your downloads',1600);};
  recM.start(500); document.body.classList.add('rec'); flash('Recording','Press V to stop',1200);}
addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&running)toggleRec();});
