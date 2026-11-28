// 38c_hold_rotate (v66, Kyle 11-27: "make the tricks you do proportional to the length you hold the button ... don't lock onto a three or a
// 1 or a cork ... spin at a constant acceleration ... stall and then resume a trick in the air but when you resume make it take longer to get
// started", and "a way to shifty: start a spin a little to the right and then come back centre").
// While the spin key (A/D) or flip key (W/S) is held in the air, that rotation speeds up at FEEL.spinAcc / flipAcc up to spinTop / flipTop;
// the hold you carried off the lip keeps full acceleration, a spin started or resumed in the air gets restartK of it, ramping in over restartT.
// Let go and the rotation stalls (stallK). A spin let go before shiftyMax degrees springs back to centre instead: a shifty (S.hsShift = how
// far it went, read by airTrick). Takeoff (39) resets the state; corks still come from lean + fore at the lip (53_air_tricks).
function holdRotReset(){ S.hs={onS:Math.abs(input.lean)>0.25,onF:Math.abs(input.fore)>0.25,rampS:1,rampF:1,startedS:false,startedF:false,commitS:false}; S.hsShift=0; }
function holdRotStep(dt,Is,If){ const H=S.hs||(holdRotReset(),S.hs), a=simF('air')*Math.sqrt(SK.spin), af=simF('air')*(0.8+0.2*SK.spin); /* v71: ski swing weight (type, length, flex) */
  // spin
  {const tS=Math.abs(input.lean)>0.25?-Math.sign(input.lean):0; let w=S.spinV/Is;
    if(tS){ if(!H.onS){H.onS=true; H.rampS=0; H.pT=0; H.shT=0; H.shy=false;} H.pT=(H.pT||0)+dt; H.rampS=Math.min(1,H.rampS+dt/Math.max(0.01,FEEL.restartT));
      const shy=!H.commitS&&Math.abs(S.spin)<FEEL.shiftyMax*Math.PI/180*0.6&&!S.cork; /* v77: the first part of a twist is the skis alone (a shifty), quick */
      const acc=FEEL.spinAcc*a*(H.startedS?FEEL.restartK*H.rampS:1)*(shy?FEEL.shiftyAcc:1); const top=FEEL.spinTop*a;
      if(Math.sign(w)===-tS&&Math.abs(w)>0.3)w+=tS*acc*1.6*dt; else w=Math.sign(w+tS*acc*dt)*Math.min(Math.max(top,Math.abs(w)),Math.abs(w+tS*acc*dt));}
    else { const lim=FEEL.shiftyMax*Math.PI/180;
      if(H.onS){H.onS=false; H.startedS=true; H.relT=0; /* v78 (Kyle 11-28 "shifty still doesn't work"): a tap is a shifty: the skis twist out to */
        if(!H.commitS&&Math.abs(S.spin)<lim&&!S.cork){H.shy=true; const d=Math.sign(S.spin||w||1); H.shT=d*Math.max(Math.abs(S.spin),FEEL.shiftyDeg*Math.PI/180*Math.min(1,0.55+(H.pT||0)/0.35));} /* shiftyDeg however short the tap */
        else {H.shT=0; H.shy=false;}}
      H.relT=(H.relT||0)+dt;
      if(H.shy&&H.relT<FEEL.shiftyHold){const K=FEEL.shiftyOutK; w+=(K*(H.shT-S.spin)-2*Math.sqrt(K)*w)*dt; S.hsShift=Math.max(S.hsShift,Math.abs(S.spin));} /* twist out and hold */
      else if(H.shy||(!H.commitS&&Math.abs(S.spin)<lim)){const K=FEEL.shiftyK; w+=(-K*S.spin-2*Math.sqrt(K)*w)*dt; S.hsShift=Math.max(S.hsShift,Math.abs(S.spin));} /* then back to centre */
      else w*=Math.exp(-FEEL.stallK*dt);}
    if(Math.abs(S.spin)>=FEEL.shiftyMax*Math.PI/180&&H.onS)H.commitS=true; /* only a held key commits: a shifty twisting out past the line is still a shifty */
    S.spinV=w*Is;}
  // flip (corks lean the spin over instead: no separate flip)
  if(!S.cork){const tF=Math.abs(input.fore)>0.25?Math.sign(input.fore):0; let w=S.flipV/If;
    if(tF){ if(!H.onF){H.onF=true; H.rampF=0;} H.rampF=Math.min(1,H.rampF+dt/Math.max(0.01,FEEL.restartT));
      const acc=FEEL.flipAcc*af*(H.startedF?FEEL.restartK*H.rampF:1)*Math.min(1,S.airT/0.2), top=FEEL.flipTop*af;
      if(Math.sign(w)===-tF&&Math.abs(w)>0.3)w+=tF*acc*1.6*dt; else w=Math.sign(w+tF*acc*dt)*Math.min(Math.max(top,Math.abs(w)),Math.abs(w+tF*acc*dt));}
    else { if(H.onF){H.onF=false; H.startedF=true;} w*=Math.exp(-FEEL.stallK*dt);}
    S.flipV=w*If;}
}
