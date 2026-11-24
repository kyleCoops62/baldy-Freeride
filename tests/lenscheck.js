const {chromium}=require('playwright');
const only=process.argv[2]?process.argv[2].split(','):null;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route('**/three@0.160.0/build/three.module.js',r=>r.fulfill({path:'npm/package/build/three.module.js',contentType:'text/javascript'}));
 await p.route('**/three@0.160.0/examples/jsm/**',r=>{const f=r.request().url().split('/examples/jsm/')[1];r.fulfill({path:'npm/package/examples/jsm/'+f,contentType:'text/javascript'});});
 await p.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await p.goto('http://localhost:8765/baldy.html');
 await p.waitForFunction(()=>!document.getElementById('b-start').disabled,null,{timeout:240000});
 await p.evaluate(()=>{__game.start('summit');window.__hold=true;
   window.__T={I:__game.input,S:__game.S,G:__game,
    reset(w){const G=__game;window.__shot=null;G.start(w);window.__hold=true;Object.assign(G.input,{lean:0,fore:0,crouch:false,pole:false,revert:false,grab:false});G.S.crashed=0;G.setCam(0);},
    run(sec,f){const dt=1/360,n=Math.round(sec/dt);for(let i=0;i<n;i++){f&&f(i*dt);__game.step(dt);}},
    side(d=3.2,h=0.9,ang=Math.PI/2){const S=__game.S,a=S.psi+ang;window.__shot={p:[S.pos.x+Math.sin(a)*d,S.pos.y+h,S.pos.z+Math.cos(a)*d],l:[S.pos.x,S.pos.y+0.9,S.pos.z]};}}; });
 const r=await p.evaluate(async()=>{const T=__T;const THREE=await import('three');const out=[];
  for(const [sv,fv] of [[9,0],[0,-5],[0,5],[7,-4]]){T.reset('park');T.run(1);T.S.pos.y+=8;T.S.ground=false;T.S.vel.y=5;T.S.spinV=sv;T.S.flipV=fv;__game.setCam(1);T.I.crouch=true;
   let mn=9,who='',cnt=0;for(let k=0;k<14;k++){T.run(0.08);for(let i=0;i<4;i++){__game.upd(1/60);__game.updCam(1/60);}
    const cam=__game.camera,rc=new THREE.Raycaster();let top=__game.skier;while(top.parent)top=top.parent;top.updateMatrixWorld(true);cam.updateMatrixWorld(true);const objs=[];__game.skier.traverse(o=>{if(o.isMesh&&o.visible)objs.push(o);});
    for(let x=-0.9;x<=0.9;x+=0.3)for(let y=-0.9;y<=0.9;y+=0.3){rc.setFromCamera(new THREE.Vector2(x,y),cam);const h=rc.intersectObjects(objs,false)[0];if(h&&h.distance<0.15)cnt++;if(h&&h.distance<mn){mn=h.distance;who=h.object.name+'@'+k+' xy='+x.toFixed(1)+','+y.toFixed(1);}}}
   out.push({sv,fv,cnt,min:+mn.toFixed(3),who,flip:Math.round(T.S.flip*57.3),spin:Math.round(T.S.spin*57.3)});}
  return out;});
 for(const o of r)console.log(JSON.stringify(o)); await b.close();})();
