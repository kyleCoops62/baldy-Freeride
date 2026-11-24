// ---------- NPC SKIERS: people skiing the real runs, linking turns, then "riding up" to start another run ----------
const NPC_DEF={count:60,speed:1,turns:1,show:900};
const NPCF=sysStore('baldy.npc',NPC_DEF);
const NPC={list:[],paths:[],geo:null};
function npcPaths(){ if(NPC.paths.length)return NPC.paths;
  for(const r of LINES.runs){const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); if(!sg||sg.length<4)continue;
    // walk the run downhill: flip it if it was drawn bottom to top
    let pts=sg.map(q=>[q[0],q[1]]); if(H(pts[0][0],pts[0][1])<H(pts[pts.length-1][0],pts[pts.length-1][1]))pts.reverse();
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    if(cum[cum.length-1]<180)continue; const hard=r.k==='bowl'||r.k==='chute'||r.drop>380;
    NPC.paths.push({n:r.n,pts,cum,len:cum[cum.length-1],hard,glade:r.k==='glade'});}
  return NPC.paths;}
function npcAt(P,s,out){let i=1; while(i<P.cum.length-1&&P.cum[i]<s)i++; const a=P.pts[i-1],b=P.pts[i],t=(s-P.cum[i-1])/Math.max(0.01,P.cum[i]-P.cum[i-1]);
  out[0]=a[0]+(b[0]-a[0])*t; out[1]=a[1]+(b[1]-a[1])*t; const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; out[2]=(b[0]-a[0])/l; out[3]=(b[1]-a[1])/l; return out;}
function npcMesh(R){const g=new THREE.Group();
  if(!NPC.geo)NPC.geo={body:new THREE.CapsuleGeometry(0.2,0.55,4,10),leg:new THREE.CapsuleGeometry(0.085,0.5,3,8),head:new THREE.SphereGeometry(0.13,12,10),ski:new THREE.BoxGeometry(0.09,0.02,1.7),pole:new THREE.CylinderGeometry(0.012,0.012,1.15,5),
    mats:{}};
  const M=c=>NPC.geo.mats[c]||(NPC.geo.mats[c]=new THREE.MeshStandardMaterial({color:c,roughness:0.75}));
  const jackets=[0xc8392b,0x245d96,0xeea93a,0x2f7d4a,0x7a3a8a,0xe8e4d8,0x1b1b1b,0xff7a1a,0x4fa3c7], pants=[0x1b1b1b,0x2d3440,0x4a4038,0x6b6f76,0x223a5a];
  const jk=M(jackets[Math.floor(R()*jackets.length)]), pt=M(pants[Math.floor(R()*pants.length)]), hel=M([0xf2f2f2,0x111111,0xc8392b,0x245d96][Math.floor(R()*4)]), sk=M([0x2a6f9e,0xd9b23a,0x111111,0xc8392b][Math.floor(R()*4)]);
  const body=new THREE.Mesh(NPC.geo.body,jk); body.position.y=1.12; g.add(body);
  for(const sx of [-0.12,0.12]){const l=new THREE.Mesh(NPC.geo.leg,pt); l.position.set(sx,0.48,0.05); l.rotation.x=0.25; g.add(l); const s=new THREE.Mesh(NPC.geo.ski,sk); s.position.set(sx,0.02,0.05); g.add(s);
    const p=new THREE.Mesh(NPC.geo.pole,M(0x9aa0a6)); p.position.set(sx*3.2,0.62,-0.05); p.rotation.x=-0.35; g.add(p);}
  const h=new THREE.Mesh(NPC.geo.head,hel); h.position.y=1.62; g.add(h);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;}}); scene.add(g); return g;}
function npcSpawn(n,R){const P=NPC.paths[Math.floor(R()*NPC.paths.length)]; n.P=P; n.s=R()*P.len*0.9; n.ph=R()*6.28; n.amp=(P.hard?4:7)*(0.6+R()*0.8); n.v=(P.hard?8:11)*(0.7+R()*0.6); n.wav=(P.hard?14:22)*(0.7+R()*0.6); n.y=0;}
function npcInit(){ npcPaths(); if(!NPC.paths.length)return; const R=rng(4242); for(let i=0;i<NPCF.count;i++){const n={m:npcMesh(R),lean:0,yaw:0,p:[0,0,0,0],R}; npcSpawn(n,R); NPC.list.push(n);}}
function npcUpdate(dt,playing){ if(!NPC.list.length)return; const cx=camera.position.x, cz=camera.position.z, pv=dt*(playing||!running?1:0);
  for(const n of NPC.list){ const P=n.P; n.s+=n.v*NPCF.speed*pv; if(n.s>=P.len-2){npcSpawn(n,n.R); n.s=0;} // bottom of the run: back up the lift
    npcAt(P,n.s,n.p); const [px,pz,dx,dz]=n.p; const ph=n.s/n.wav*Math.PI+n.ph, off=Math.sin(ph)*n.amp*NPCF.turns, rx=dz, rz=-dx;
    const x=px+rx*off, z=pz+rz*off, d=Math.hypot(x-cx,z-cz), vis=d<NPCF.show; n.m.visible=vis; if(!vis)continue;
    const slope=Math.cos(ph)*n.amp*NPCF.turns*Math.PI/n.wav; // sideways drift per meter along the run
    const yaw=Math.atan2(dx+rx*slope,dz+rz*slope); n.lean+=(-Math.sin(ph)*0.5*NPCF.turns-n.lean)*Math.min(1,dt*6);
    n.m.position.set(x,H(x,z)+fineSnow(x,z)*0.85-0.02,z); n.m.rotation.set(0,yaw,0); n.m.rotateZ(n.lean); n.m.children[0].rotation.x=0.35;}}
system('npc',{step:8,name:'NPC skiers on the runs',status:'live: skiers ski the real runs',live:true,init(){npcInit();},update(dt,playing){npcUpdate(dt,playing);},
  settings:[['count','Skiers on the mountain (reload)',0,300,5],['speed','Their speed',0.3,2,0.05],['turns','How wide they turn',0,2,0.05],['show','Draw them within (m)',100,3000,50]]
    .map(([k,lab,mn,mx,st])=>({g:'People on the mountain',lab,mn,mx,st,get:()=>NPCF[k],set:v=>{NPCF[k]=v;NPCF.save();},def:NPC_DEF[k]}))});
