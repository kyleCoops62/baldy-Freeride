// snowstick: snow sticking on the rider (50f_snow_stick). Checks: a new run is clean; deep powder cakes the shins first, then the thighs;
// a groomer shakes it off; a face-down crash packs the front and a crash on your back packs the seat and back; a hard landing knocks
// some off; falling snow settles only when slow; the outfit shaders take every injection. MAP=test node tests/node/run.mjs tests/node/snowstick.mjs
export default async G=>{const S=G.S,I=G.input,CB=G.CB,THREE=G.THREE,EV=globalThis.__EV; let ok=true; const say=(g,m)=>{if(!g)ok=false; console.log(`${g?'PASS':'FAIL'} ${m}`);};
  for(let i=0;i<100&&!(G.rider.mix);i++)await new Promise(r=>setTimeout(r,100));
  const SN=EV('SNST'), A=SN.A, f=a=>[...a].map(v=>v.toFixed(2)).join(' '); globalThis.__hold=true;
  EV('snowStickInstall()'); say(!!SN.u&&SN.mats.length>=4,`installed on ${SN.mats.length} outfit materials`);
  // every replace hits: run each onBeforeCompile on the real three.js shader sources
  const L=THREE.ShaderLib; let miss=[];
  for(const m of SN.mats){const src=m.isMeshPhysicalMaterial?L.physical:L.standard, sh={uniforms:{},vertexShader:src.vertexShader,fragmentShader:src.fragmentShader};
    m.onBeforeCompile(sh); for(const t of ['vSnK=','snMask=smooth','mix(diffuseColor.rgb'])if(!(sh.vertexShader+sh.fragmentShader).includes(t))miss.push(m.name||m.type,t);
    if(!sh.uniforms.uSnA)miss.push('uniforms');}
  say(!miss.length,`shader injections all present${miss.length?' missing: '+miss.join(','):''}`);
  const run=(sec,each)=>{const dt=1/60; for(let t=0;t<sec;t+=dt){each&&each(t); G.loopStep(dt); EV('snowStickStep')(dt);}};
  // 1. clean start
  G.start('powder'); say(A.every(v=>v===0),`new run is clean: ${f(A)}`);
  // 2. deep powder: straight down the powder lane
  Object.assign(I,{lean:0,fore:0,crouch:false}); run(1.5); const sh1=A[0], th1=A[1]; run(4);
  say(sh1>0.15&&A[0]>0.6,`powder: shins ${sh1.toFixed(2)} after 1.5 s, ${A[0].toFixed(2)} after 5.5 s (speed ${S.vel.length().toFixed(1)} m/s, depth ${(S.powder||0).toFixed(2)} m)`);
  say(A[1]>th1&&A[1]<A[0],`powder: thighs build slower than shins (${A[1].toFixed(2)} vs ${A[0].toFixed(2)})`);
  say(A[4]<0.05&&A[2]<0.05,`powder leaves the back and seat clean (${A[4].toFixed(2)}, ${A[2].toFixed(2)})`);
  // 3. groomer: shakes off
  const a0=A[0]; G.start('round'); A[0]=a0; A[1]=0.5; run(20); say(A[0]<a0*0.75&&A[0]>0.05,`groomer at ${S.vel.length().toFixed(0)} m/s for 20 s sheds the shins ${a0.toFixed(2)} -> ${A[0].toFixed(2)} (slowly, not gone)`);
  // 4. real crashes (the crash test's four kinds at speed): snow lands on several patches, more on the side that faced the snow
  const fl=G.normalAt(S.pos.x,S.pos.z,new THREE.Vector3());
  for(const [why,sp] of [['Tips dove in the deep snow. Sit back a little in powder.',14],['Landed 70° sideways',12],['Landed too hard',16],['Landed 80° off balance',10],['Caught an edge',15]]){
    G.start('round'); EV('snowStickClear()'); const ps=S.psi; S.vel.set(Math.sin(ps)*sp,0,Math.cos(ps)*sp); G.crash(why); let t=0, fw=0, n=0;
    while(S.crashed&&t<8){run(1/60); t+=1/60; const nn=G.normalAt(CB.p.x,CB.p.z,new THREE.Vector3()), fz=-nn.dot(new THREE.Vector3(0,0,1).applyQuaternion(CB.q)); fw+=fz; n++;}
    const fz=fw/Math.max(1,n), front=A[1]+A[3], back=A[2]+A[4], tot=A.reduce((a,b)=>a+b,0), np=[...A].filter(v=>v>0.05).length;
    say(tot>1&&np>=3&&(fz>0.25?front>back:fz<-0.25?back>front:true),`${why.split('.')[0]} at ${sp} m/s: ${np} patches, total ${tot.toFixed(2)}, mean facing ${fz.toFixed(2)} (front ${front.toFixed(2)} back ${back.toFixed(2)})  [${f(A)}]`);}
  // 5. hard landing knocks some off
  A.fill(0.8); G.BUS.emit('land',{impact:10,air:1}); say(A[3]<0.7&&A[3]>0.4,`hard landing (impact 10) knocks the chest 0.80 -> ${A[3].toFixed(2)}`);
  // 6. snowfall settles when slow, not at speed
  const WX=G.sky.WX, SK=G.sky.SKYS, ws=WX.snow; WX.snow=1; SK.cur.snow=2; EV('snowStickClear()'); S.vel.set(0,0,0);
  for(let i=0;i<600;i++)EV('snowStickStep')(1/60); const slow=SN.fall; EV('snowStickClear()'); S.vel.set(0,0,15); for(let i=0;i<600;i++)EV('snowStickStep')(1/60); const fast=SN.fall; WX.snow=ws;
  say(slow>0.05&&fast<slow*0.2,`10 s of heavy snowfall: ${slow.toFixed(3)} standing, ${fast.toFixed(3)} at 15 m/s`);
  // 7. a new run clears it
  A.fill(0.5); G.start('summit'); say(A.every(v=>v===0)&&SN.fall===0,'start() clears the outfit');
  return ok;};
