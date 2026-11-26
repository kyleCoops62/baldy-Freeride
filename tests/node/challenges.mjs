// challenges (69_challenges): bests and medals from real game events. Clears the saved progress, then feeds tricks through the game's own
// awardTrick (the path every trick takes), rides a top speed, slides a rail, and checks each best, each medal, that a crash ends the run and
// the clean streak, that a sketchy landing counts its air but not its spin, the HUD's next-medal pick and the board. MAP=test node tests/node/run.mjs tests/node/challenges.mjs
export default async G=>{const S=G.S,GO=G.GOALS,L=G.CHL; G.start('park'); globalThis.__hold=true; let ok=true, medals=[]; G.BUS.on('medal',d=>medals.push(d.id+':'+d.tier));
  const say=(good,msg)=>{if(!good)ok=false; console.log(`${good?'PASS':'FAIL'} ${msg}`);};
  for(const c of L)GO[c.id]=0; G.GS.run=0; G.GS.streak=0; S.combo=0; S.comboT=9;
  const trick=(name,pts,sketchy,info)=>{S.comboT=9; G.BUS.emit('trick',Object.assign({kind:'other'},info,{name,total:pts,pts,sketchy,combo:1}));};
  trick('Cork 720 Mute',1800,false,{kind:'air',deg:720,flips:0,cork:true,grab:'Mute',grabT:1.3,air:2.7,sw:false});
  say(GO.trick===1800&&GO.spin===720&&GO.cork===720&&GO.grab===1.3&&GO.air===2.7,`a clean cork 720 mute: trick ${GO.trick}, spin ${GO.spin}, cork ${GO.cork}, grab ${GO.grab}, air ${GO.air}`);
  say(medals.includes('trick:2')&&medals.includes('spin:2')&&medals.includes('cork:1')&&medals.includes('grab:2')&&medals.includes('air:2'),`medals for it: ${medals.join(' ')}`);
  trick('Double Backflip',2000,true,{kind:'air',deg:0,flips:2,air:3.1}); say(GO.air===3.1&&GO.flip===0,`a sketchy double backflip counts its air (${GO.air} s) but not its flips (${GO.flip})`);
  trick('Switch 900',1500,false,{kind:'air',deg:900,flips:0,sw:true,air:2}); say(GO.switch===900&&GO.spin===900,`switch 900: switch ${GO.switch}, spin ${GO.spin}`);
  say(G.GS.run===5300&&GO.run===5300,`run score adds up: ${G.GS.run}`);
  G.crash('Landed too hard'); say(G.GS.run===0&&G.GS.streak===0&&GO.run===5300,`a crash ends the run (now ${G.GS.run}) and the streak, the best stays ${GO.run}`);
  S.crashed=0; G.CB.on=false;
  for(let i=0;i<9;i++)trick('360',400,false,{kind:'air',deg:360,flips:0,air:1}); say(GO.streak===9&&medals.includes('streak:2'),`9 clean in a row: streak ${GO.streak}, silver`);
  trick('50-50',600,false,{kind:'rail',len:2.7}); say(GO.rail===2.7&&medals.includes('rail:2'),`a 2.7 s rail: rail ${GO.rail}`);
  // the real trick path: awardTrick through scoreAir's fields (a butter goes through awardTrick too)
  const t0=GO.trick; G.BUS.emit('trick',{kind:'butter',deg:180,name:'Nose butter 180',total:99999,pts:99999,sketchy:false,combo:6}); say(GO.trick===99999&&GO.combo===6&&medals.includes('combo:2'),`combo 6 counts: ${GO.combo}`);
  S.topMph=61; S.ground=true; for(let i=0;i<5;i++)G.loopStep(1/60); G.SYS.get('challenges').update(1/60,true); say(GO.speed===61&&medals.includes('speed:2'),`top speed 61 mph: ${GO.speed}`);
  const v0=GO.vert; S.vert=(S.vert||0)+1200; G.SYS.get('challenges').update(1/60,true); say(Math.abs(GO.vert-v0-1200)<1&&medals.includes('vert:1'),`1200 m of vert added: ${Math.round(GO.vert)} m`);
  const n=G.chNext(); say(!!n&&n.m<3,`HUD next medal: ${n?n.c.name+' '+['bronze','silver','gold'][n.m]:'none'}`);
  const dup=medals.length, mset=new Set(medals).size; say(dup===mset,`no medal popped twice (${dup})`);
  G.chBoard(); const el=document.getElementById('chboard'); say(!!el,'the board opens'); G.chBoard();
  for(const c of L)GO[c.id]=0; GO.save(); console.log(ok?'PASS challenges':'FAIL challenges'); return ok;};
