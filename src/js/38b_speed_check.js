// ---------- speed check (v35b) ----------
// Kyle 11-26: "add a ability to speed check ... just make it like a little hip turn that helps bleed off speed". Tap or hold X (L3 on a
// gamepad): your hips turn the skis a little across the way you are going (FEEL.chkAngle, about 25°), their edges brush the snow sideways and
// scrub speed in proportion to how far across they are and how long you hold it, then they swing back and you carry on the same way. It is not
// a hockey stop: the skis never go square across, the path does not bend, and a tap takes off only a couple of mph. Your shoulders stay
// facing where you are going (the hips do the turning, 40_body_pose), and the skid throws its little spray and sound like any skid.
// Physics: the brushing ski's friction is Coulomb sliding friction on its edge, a = bite x g x cos(slope) x sin(angle across), along -velocity.
// Leaning (A/D) picks which way the tails swing; with no lean they swing out downhill so the tips point a touch up the hill.
FEEL_DEF.chkAngle=28; FEEL_DEF.chkBite=0.9; /* v60 (Kyle: speed check 'a bit stronger'): ~40% more speed off (was 25 / 0.7) */ FEEL_DEF.chkIn=0.12; FEEL_DEF.chkOut=0.18; FEEL_DEF.chkMin=2;
for(const k of ['chkAngle','chkBite','chkIn','chkOut','chkMin'])if(FEEL[k]==null)FEEL[k]=FEEL_DEF[k];
try{if(!localStorage.getItem('baldy.chkV60')){if(FEEL.chkAngle===25)FEEL.chkAngle=28; if(FEEL.chkBite===0.7)FEEL.chkBite=0.9; localStorage.setItem('baldy.chkV60','1');}}catch(e){}
FEEL_UI.push(['chkAngle','Speed check: how far the hips turn the skis across (°)',8,60,1],['chkBite','Speed check: how hard the edges scrub (higher = more speed off)',0.1,1.5,0.05],
  ['chkIn','Speed check: how quickly the skis swing across (s)',0.04,0.4,0.01],['chkOut','Speed check: how quickly they swing back (s)',0.04,0.5,0.01],['chkMin','Speed check: works above this speed (m/s)',0,6,0.5]);
const CHK={n:new THREE.Vector3(),lost:0,t:0};
// one physics step: ease the check in or out, swing the skis by the change in offset, and scrub speed while they are across
function chkStep(dt){const on=S.ground&&!S.crashed&&!S.rail&&!S.pipeZ&&!(Math.abs(S.butterRot||0)>0.01)&&!(S.revT>0), sp=S.vel.length();
  const want=on&&input.check&&sp>FEEL.chkMin?1:0, c0=S.chk||0;
  S.chk=want?Math.min(1,c0+dt/Math.max(0.01,FEEL.chkIn)):Math.max(0,c0-dt/Math.max(0.01,FEEL.chkOut));
  if(!on){if(S.chkOff){S.psi-=S.chkOff; S.chkOff=0;} S.chk=0; return;}
  if(c0===0&&S.chk>0){ // which way the tails swing: with the lean if you are leaning, else out downhill
    const nn=normalAt(S.pos.x,S.pos.z,CHK.n), rx=-Math.cos(S.psi), rz=Math.sin(S.psi); S.chkSide=Math.abs(S.lean)>0.25?-Math.sign(S.lean):(Math.sign(rx*nn.x+rz*nn.z)||1); CHK.t=0;}
  const e=S.chk*S.chk*(3-2*S.chk), off=(S.chkSide||1)*FEEL.chkAngle*Math.PI/180*e; S.psi+=off-(S.chkOff||0); S.chkOff=off;
  if(Math.abs(off)>1e-4&&sp>0.3){const nn=normalAt(S.pos.x,S.pos.z,CHK.n), a=FEEL.chkBite*g*nn.y*Math.abs(Math.sin(off))*SK.grip**0.5*(1+0.3*Math.min(1,(S.sink||0)/0.2)), dv=Math.min(sp,a*dt);
    S.vel.multiplyScalar((sp-dv)/sp); CHK.lost+=dv; CHK.t+=dt;}}
