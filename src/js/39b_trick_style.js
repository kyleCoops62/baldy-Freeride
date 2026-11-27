// ---------- trick depth: names, double corks, style judging, a pop that waits for the kicker (v37, audit item 9) ----------
// Kyle: "make the game look crisp and fun to play with the tricks being fun to do not irritating". Every trick now says which way it went
// (Left 720, Right Double Cork 1080), a big cork can be a double, and each trick gets a style score out of 10 from five things a judge
// looks at: how clean you landed, how square you spotted the finish, how big it was, how long you held a grab, and whether it is new this
// run (the third same trick in a row is worth less than something new). Style scales the points from x0.7 (style 0) to x1.3 (style 10).
// Rails get switch-ups (tap Grab on the rail), "270 on" when you spin onto one, and "out" when you spin off it.
FEEL_DEF.styleK=1; if(FEEL.styleK==null)FEEL.styleK=1;
FEEL_DEF.dblCork=1; if(FEEL.dblCork==null)FEEL.dblCork=1;
FEEL_DEF.popBuf=0.15; if(FEEL.popBuf==null)FEEL.popBuf=0.15;
FEEL_UI.push(['styleK','Style judging: how much style changes your points (0 off, 1 = x0.7 to x1.3)',0,2,0.05],
  ['dblCork','Double corks: hold the cork keys just after the lip on a big spin to go double (0 off)',0,1,1],
  ['popBuf','Pop forgiveness: let go of Space this early before a kicker and the pop still fires at the lip (s)',0,0.4,0.01]);
// spin direction the way riders say it: S.spin > 0 turns to your left (as the superpipe names, 63_superpipe_ride)
const trickDir=()=>S.spin>0?'Left':'Right';
// a cork goes double when you keep holding the cork keys (spin + S or W) for the first 0.15 s of the air on a spin heading for 900 or more.
// S.dcW ramps 0..1 while you hold, then stays: the cork's lean-over (53_air_tricks corkAngle) blends from one hump to two, so nothing jumps
function corkDouble(){if(!S.cork||S.offK>0||!(FEEL.dblCork>0)||S.airT>0.15)return; const tl=Math.max(0,Math.min(4,S.tLand||0.5)), proj=Math.abs(S.spin+(S.spinR||0)*tl);
  const hold=Math.abs(input.lean)>0.3&&Math.abs(input.fore)>0.35&&Math.sign(input.fore)===-S.cork;
  if(hold&&proj>=2.4*Math.PI&&S.airT+tl>1.3)S.dcW=Math.max(S.dcW||0,Math.min(1,S.airT/0.15));}
const corkN=()=>S.cork&&(S.dcW||0)>=0.6?2:1;
// the air trick's name and base points from what you rotated (deg = spin in 180s, flips = whole flips, fl = flip angle in rad)
function airTrick(deg,flips,fl){const dir=trickDir(), nf=['','','Double ','Triple '][Math.min(3,flips)], out=S.railOut&&deg>=180?' out':'', D=deg>=180?dir+' ':'';
  if(S.cork&&S.offK>0&&S.offK<0.75&&deg>=180)return {rot:`${D}Off-axis ${deg}${out}`,pts:deg*1.25+200};
  if(S.cork&&deg>=180){const k=corkN(); return {rot:`${D}${k>1?'Double ':''}${S.cork>0?'Cork':'Bio'} ${deg}${out}`,pts:deg*1.4+400+(k>1?700:0),cork:true,dbl:k>1};}
  if(flips>=1&&deg>=360)return {rot:`${D}${nf}${S.flip<0?'Rodeo':'Misty'} ${deg}${out}`,pts:deg*1.3+flips*700};
  if(flips>=1)return {rot:`${nf}${S.flip>0?'Front flip':'Backflip'}`,pts:flips*700};
  if(deg>=360&&fl>Math.PI*0.35)return {rot:`${D}Cork ${deg}${out}`,pts:deg*1.3+300,cork:true};
  if(deg>=180)return {rot:`${D}${deg}${out}`,pts:deg*1.1};
  if(flips<1&&(S.hsShift||0)>0.45)return {rot:`${(S.hsShift*57.3|0)>60?'Big ':''}Shifty`,pts:120+Math.round(S.hsShift*57.3)};
  return {rot:'',pts:0};}
// style out of 10. d: {kind:'air'|'rail', name, air, spinErr (rad left over from a clean finish), grab, grabT, sketchy, land (0 clean .. 1 at the
// crash limit), bal (rails: 0 centred .. 1 falling), press}. Parts are 0..1, weighted, and kept on the result so the HUD can say why
const TS={seen:new Map(),last:null};
function trickStyle(d){const P={};
  if(d.kind==='rail'){P.land=1-Math.min(1,Math.max(0,d.bal||0)); P.spot=1; P.amp=Math.min(1,(d.len||0)/3); P.grab=d.press?1:0.4;}
  else {P.land=d.sketchy?0.25*(1-Math.min(1,d.land||0)):1-0.6*Math.min(1,d.land||0); P.spot=1-Math.min(1,Math.abs(d.spinErr||0)/(Math.PI/4));
    P.amp=Math.min(1,(d.air||0)/2.5); P.grab=d.grab?0.5+0.5*Math.min(1,(d.grabT||0)/Math.max(0.4,0.6*(d.air||1))):0.3;}
  const base=String(d.name||'').replace(/ through the kink$/,''), seen=TS.seen.get(base)||0; P.fresh=1/(1+seen); TS.seen.set(base,seen+1);
  const s=10*(0.3*P.land+0.15*P.spot+0.2*P.amp+0.2*P.grab+0.15*P.fresh), k=Math.max(0,FEEL.styleK);
  return TS.last={s,parts:P,mult:1+(0.06*s-0.3)*k};}
function trickStyleReset(){TS.seen.clear();}
// pop forgiveness: Space let go just before a kicker's ramp counts as a pop at its lip (38_physics pops into S.popQ for kicker ramps already)
function popBuffered(){if(!(FEEL.popBuf>0)||!S.ground)return false; const v=S.vel, t=FEEL.popBuf; const kr=kickRampAt(S.pos.x+v.x*t,S.pos.z+v.z*t); return !!(kr&&kr.u<kr.K.Lt);}
// rail stance names: rel 0 = 50-50, 90 = boardslide, 180 = switch 50-50 (box prefix, presses as 62_rails names them)
function railStance(deg,box,pressed){const kind=box?'Box ':'';
  if(pressed)return `${kind}${deg===180?'Switch ':''}${deg===90?'Boardslide ':''}${pressed}`.replace('Boardslide Nose press','Nose press boardslide').replace('Boardslide Tail press','Tail press boardslide');
  return deg===90?`${kind}Boardslide`:deg===180?`Switch ${kind}50-50`:`${kind}50-50`;}
