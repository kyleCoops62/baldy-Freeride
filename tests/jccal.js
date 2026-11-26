const {chromium}=require('playwright');
const SHOTS=process.argv[2]==='shots', idx=+(process.argv[3]||2), mode=process.argv[4]||'back';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:360}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html'+(['test','dollar'].includes(process.argv[2])?'?map='+process.argv[2]:''));
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 const r=await p.evaluate(()=>{const G=__game,S=G.S,I=G.input,out=[]; G.start('park'); window.__hold=true; let why='';G.BUS.on('crash',e=>why=e.why);
  const ks=G.ED.objs.filter(o=>o.t==='kicker');
  for(const k of ks)for(const pop of [0,1,2]){const K=k.K, sx=Math.sin(k.rot), cz=Math.cos(k.rot); const u0=-30;
   S.pos.set(k.x+sx*u0,0,k.z+cz*u0); S.pos.y=G.H(S.pos.x,S.pos.z); S.psi=k.rot; const v=18; S.vel.set(sx*v,0,cz*v); S.ground=true; S.crashed=0; why=''; Object.assign(I,{lean:0,fore:0,crouch:false});
   const li0=S.landImp||0; let imp=null; let toU=null,toV=0,ldU=null,air=0,t=0; const dt=1/360;
   for(let i=0;i<360*6&&ldU==null;i++){const u=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz; if(pop)I.crouch=S.ground&&u>K.Lt-6&&u<K.Lt-(pop==2?-0.4:0.3); if(pop==2)I.lean=S.ground&&u>K.Lt-6?-1:0; const g0=S.ground; G.step(dt); t+=dt;
     if(g0&&!S.ground&&toU==null){toU=u;toV=S.vel.length();} if(!S.ground)air+=dt; if(!g0&&S.ground&&toU!=null&&air>0.2){imp=(S.landImp||0)-li0;} if(!g0&&S.ground&&toU!=null&&air>0.2)ldU=(S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz;}
   const kn=K.Lt+K.Lw+K.gap, le=kn+(K.le!=null?K.le:K.cut!=null?(K.deck+K.cut)*K.land/K.deck+(K.r||2.5)/2:K.land); const jcs=[0,0.5,0.75,1].map(pc=>{G.jc.JC.popCrouch=pc; const r=G.jc.fly(k,G.jc.lipV(k,k.K.vs||G.jc.sweet(k)),pop?G.jc.pop():0); return pc+':'+(r.land).toFixed(1)+'/'+r.efh.toFixed(2);}).join(' '); out.push(`JC[${jcs}] ${k.name.padEnd(14)} pop ${pop} vs ${(k.K.vs||0).toFixed(1)} TO u ${toU&&toU.toFixed(1)} (lip ${K.Lt.toFixed(1)}) v ${toV.toFixed(1)} air ${air.toFixed(2)} land u ${ldU&&ldU.toFixed(1)} spin ${Math.round(Math.abs(S.spin)*57.3)} zone ${kn.toFixed(1)}-${le.toFixed(1)} imp ${imp==null?'-':imp.toFixed(1)} m/s EFH ${imp==null?'-':(imp*imp/19.6).toFixed(2)} ${ldU<kn?'SHORT':ldU>le?'LONG':'ok'} ${S.crashed>0?'CRASH '+why:''}${toU==null?' why '+why+' at u '+((S.pos.x-k.x)*sx+(S.pos.z-k.z)*cz).toFixed(1)+' v '+S.vel.length().toFixed(1):''}`);}
  return out.join('\n');});
 console.log(r); await b.close();})();
