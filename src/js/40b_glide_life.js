// ---------- GLIDE LIFE (v82, Kyle 11-28: "he looks a little static when just going straight"): on a straight run the body keeps riding the snow ----------
// Everything here is read off the snow under you (noise in WORLD space, so the same patch always gives the same bumps) and off the distance you've
// travelled, never off the clock: knees soak up small chatter (rougher off-piste than on the corduroy), weight drifts a touch fore/aft and side to
// side, hands balance with it, and you sink a little lower as the speed builds. Fades out as you lean into a turn (the carving body takes over).
// Visual only: physics never reads B.gC/B.gF/B.gL.
const GLIDE_DEF={on:1,chatter:1,sway:1,arms:1,speedTuck:1,stance:1};
const GLIDEF=sysStore('baldy.glide',GLIDE_DEF);
function glideLife(B,dt,speed){
  const ok=S.ground&&!S.crashed&&!S.rail&&!(typeof BOOT!=='undefined'&&BOOT.on)&&GLIDEF.on>0;
  const st=1-THREE.MathUtils.smoothstep(Math.abs(S.lean),0.15,0.5), sp=Math.min(1,speed/6), wT=ok?st*sp*GLIDEF.on:0;
  B.gw=(B.gw||0)+(wT-(B.gw||0))*Math.min(1,dt*4); const w=B.gw; B.gd=(B.gd||0)+speed*dt;
  const x=S.pos.x, z=S.pos.z;
  // chatter: two octaves of the snow's own small bumps, ~1.6 m and ~0.7 m across; corduroy is smoother than chopped-up snow
  const n=(vnoise(x/1.6,z/1.6)*2-1)+0.5*(vnoise(x/0.7+5.3,z/0.7-3.1)*2-1), rough=0.55+0.9*(1-Math.min(1,GROOM(x,z)));
  const cT=w*n*0.05*rough*GLIDEF.chatter;
  // slow balance drift along the run (one cycle every ~10-15 m)
  const nf=vnoise(B.gd/14+11.7,3.3)*2-1, ns=vnoise(B.gd/9-7.1,8.1)*2-1;
  // speed tuck: from ~12 m/s you settle lower and a touch forward into the wind
  const tk=w*Math.min(1,Math.max(0,(speed-12)/12))*GLIDEF.speedTuck;
  B.gC=(B.gC||0)+(cT+0.08*tk+0.05*w*GLIDEF.stance-(B.gC||0))*Math.min(1,dt*14); /* stance: a ready, athletic flex instead of standing tall */
  B.gF=w*0.09*nf*GLIDEF.sway+0.05*tk; B.gL=w*0.045*ns*GLIDEF.sway;
  B.gsw=w*ns*GLIDEF.arms; B.gbob=(B.gbob||0)+((w*n*GLIDEF.arms)-(B.gbob||0))*Math.min(1,dt*8);}
