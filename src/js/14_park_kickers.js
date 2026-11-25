// ---------- terrain park: four real tabletop kickers (S, M, L, XL) on an open 18° fall line ----------
// each kicker: curved takeoff to a steep lip, a short back wall, a flat deck (the "gap"), a rounded knuckle, then a steep landing
const PARK={a:[172,-1066],b:[100,-1377],kickers:[],off:true}; // off: the four jumps are editor objects now (F4 to move or change them)
const KICK=[{u0:38,lip:1.6,ang:24,gap:5,vIn:10.5,n:'Small'},{u0:95,lip:2.6,ang:27,gap:9,vIn:12,n:'Medium'},{u0:168,lip:3.6,ang:30,gap:13,vIn:14,n:'Large'},{u0:250,lip:4.6,ang:32,gap:17,vIn:15,n:'XL'}];
function kickDims(){PARK.kickers.length=0;for(const K of KICK){const t=Math.tan(K.ang*Math.PI/180);K.Lt=2*K.lip/t;K.deck=K.lip*0.9;K.Lw=1.2;K.land=K.deck/Math.tan(13*Math.PI/180);K.hw=4+K.lip*0.9;kickCut(K,-1,58,12);PARK.kickers.push([K.u0,K.lip]);}}
const KICK_DEF=KICK.map(K=>({...K}));
try{const sv=JSON.parse(localStorage.getItem('baldy.park')||'null'); if(sv)sv.forEach((o,i)=>KICK[i]&&Object.assign(KICK[i],o));}catch(e){}
kickDims();
let parkDir=null;
function initPark(){const dx=PARK.b[0]-PARK.a[0],dz=PARK.b[1]-PARK.a[1],l=Math.hypot(dx,dz);parkDir=[dx/l,dz/l];}
function parkUV(x,z){const rx=x-PARK.a[0], rz=z-PARK.a[1];return [rx*parkDir[0]+rz*parkDir[1],-rx*parkDir[1]+rz*parkDir[0]];}
function parkLip(x,z){ if(typeof ED!=='undefined'&&edLip(x,z))return true; if(!parkDir||!KICK.length)return false; const [u,vv]=parkUV(x,z); if(u<0||u>340)return false; const v=Math.abs(vv);
  for(const K of KICK){const k=u-K.u0; if(v<K.hw&&((k>K.Lt-0.7&&k<K.Lt)||(Math.abs(k-(K.Lt+K.Lw+K.gap))<0.5)))return true;} return false;} // blue dye on lips and knuckles
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function kickerProfile(K,k){
  if(k<0)return 0;
  if(k<K.Lt)return K.lip*(k/K.Lt)**2;                                   // curved transition up to the lip
  const k2=k-K.Lt; if(k2<K.Lw)return K.lip+(K.deck-K.lip)*sstep(0,K.Lw,k2); // back of the lip steps down to the deck
  const k3=k2-K.Lw; if(k3<K.gap)return K.deck;                           // flat deck
  const k4=k3-K.gap, r=K.r||2.5, sl=K.deck/K.land;                            // rounded knuckle, then a steep landing
  const drop=k4<r?sl*k4*k4/(2*r):sl*(k4-r/2); const h=K.deck-drop;
  // cut-in landing: the steep line keeps going K.cut below the natural slope, then the floor climbs back to it over K.Lr
  // (gentle enough to stay downhill), so a long popped air still lands on the steep part instead of the flat bottom
  const kb=(K.deck+K.cut)/sl+r/2, f=-K.cut*(1-sstep(kb-0.25*K.Lr,kb+K.Lr,k4));
  const q=0.3+0.55*K.deck*K.deck, d=h-f, w=Math.sqrt(q); return f+Math.max(d,0)+(Math.sqrt(d*d+q)-Math.abs(d))/2*(1-sstep(1.5*w,3*w,Math.abs(d))); // rounded bottom ~8-12 m long on big jumps (was ~2 m: an overshoot met an abrupt 25° bend); exactly the landing line above it and the runout floor below it
}
// landing cut-in depth (cut<0: auto 35% of the lip), runout length back up to the slope, side wall width from its steepness
function kickCut(K,cut,wallAng,run,knuckle){K.cut=cut<0?+(0.45*K.lip).toFixed(2):cut; K.Lr=Math.max(4,K.cut*run); const sl=K.deck/K.land; // run 12: the floor climbs back at ~5-7° relative, still downhill on the park slope
  K.r=knuckle>0?knuckle:Math.max(2.5,0.8*K.lip); // knuckle radius grows with the jump: a short no-pop air on an XL still meets a rounded edge, not a corner
  K.end=K.Lt+K.Lw+K.gap+(K.deck+K.cut)/sl+K.r/2+K.Lr+8; K.ww=Math.max(0.8,1.5*Math.max(K.lip,K.cut)/Math.tan(wallAng*Math.PI/180));}
// side wall falloff past the deck edge: rounded shoulder, straight-ish face, soft toe
function kickWall(K,d){return 1-sstep(0,1,d/K.ww);}
// which kicker transition you are on: {K,u,ax,az} with u along the kicker and (ax,az) its direction, or null. Used to leave the lip at its real angle.
const _kr={K:null,u:0,ax:0,az:1};
function kickRampAt(x,z){
  if(typeof ED!=='undefined'&&ED.grid.size){const l=ED.grid.get(EDK(Math.floor(x/32),Math.floor(z/32))); if(l)for(const o of l){if(o.t!=='kicker'||!o.K)continue; const [u,v]=edLocal(o,x,z); if(u>=0&&u<o.K.Lt+0.6&&Math.abs(v)<o.K.hw){_kr.K=o.K;_kr.u=u;_kr.ax=Math.sin(o.rot);_kr.az=Math.cos(o.rot);return _kr;}}}
  if(parkDir&&KICK.length&&!PARK.off){const [u,vv]=parkUV(x,z); for(const K of KICK){const k=u-K.u0; if(k>=0&&k<K.Lt+0.6&&Math.abs(vv)<K.hw){_kr.K=K;_kr.u=k;_kr.ax=parkDir[0];_kr.az=parkDir[1];return _kr;}}}
  return null;}
// on a kicker transition, shrink a footprint so it never reaches past the lip (the snow under your skis, not the drop behind the lip)
function rampFoot(x,z,e){const kr=kickRampAt(x,z); return kr&&kr.u<kr.K.Lt?Math.max(0.12,Math.min(e,(kr.K.Lt-kr.u)*0.9)):e;}
// speed check: a brushed run-in before each takeoff pulls you to that kicker's sweet-spot speed (never speeds you up)
function parkCheck(x,z){ const ev=edSpeedCheck(x,z); if(ev)return ev; if(!parkDir||!KICK.length)return 0; const [u,vv]=parkUV(x,z); if(u<-5||u>340)return 0; const v=Math.abs(vv);
  for(const K of KICK){const k=u-K.u0; if(k>-26&&k<-2&&v<K.hw+3)return K.vIn||0;} return 0;}
function parkH(x,z){
  if(!parkDir||PARK.off)return 0;
  const [u,vv]=parkUV(x,z); if(u<-5||u>340)return 0; const v=Math.abs(vv); let h=0;
  for(const K of KICK){const k=u-K.u0; if(k<0||k>K.end)continue; if(v>K.hw+K.ww)continue;
    let p=kickerProfile(K,k); if(v>K.hw){p*=kickWall(K,v-K.hw);} // steep, shaped side walls
    h=Math.max(h,p);}
  return h;
}

