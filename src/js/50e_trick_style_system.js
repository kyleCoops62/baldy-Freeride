// ---------- trick depth: settings and the run's memory of tricks (39b_trick_style) ----------
system('trickstyle',{step:9,name:'Trick depth: names, double corks, style, switch-ups',status:'live',live:true,
  init(){BUS.on('crash',trickStyleReset); BUS.on('drop',trickStyleReset);}});
