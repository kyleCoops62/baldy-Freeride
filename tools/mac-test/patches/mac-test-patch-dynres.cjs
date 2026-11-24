// 60 fps at max settings: keep every Max/Ultra effect on, but let the render resolution float between a floor and the
// tier's pixel ratio to hold the target frame rate (standard dynamic resolution). Both are player settings.
// Also: ambient occlusion renders at half resolution (its cost is per pixel; upsampled AO is visually the same).
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 90)); s = s.replace(a, b); };
rep("gtao.blendIntensity=0.85; composer.addPass(gtao);",
    "gtao.blendIntensity=0.85; {const ss=gtao.setSize.bind(gtao); gtao.setSize=(w,h)=>ss(Math.ceil(w/2),Math.ceil(h/2));} composer.addPass(gtao);");
// dynamic resolution controller, run once per frame
rep("function frame(now){\n  requestAnimationFrame(frame);\n  let dt=Math.min(0.05,(now-last)/1000); last=now;",
    "const DYNRES=sysStore('baldy.dynres',{on:1,target:60,floor:1});\n" +
    "const DR={acc:0,n:0,t:0,pr:0};\n" +
    "function dynRes(rawDt){ if(!DYNRES.on)return; const maxPr=Math.min(devicePixelRatio,Q.pr); if(!DR.pr)DR.pr=renderer.getPixelRatio();\n" +
    "  DR.acc+=rawDt; DR.n++; DR.t+=rawDt; if(DR.t<0.75)return; const fps=DR.n/DR.acc; DR.acc=0; DR.n=0; DR.t=0;\n" +
    "  let pr=DR.pr; if(fps<DYNRES.target-3)pr-=fps<DYNRES.target*0.75?0.25:0.1; else if(fps>DYNRES.target-0.5)pr+=0.05;\n" +
    "  pr=Math.max(Math.min(DYNRES.floor,maxPr),Math.min(maxPr,pr)); if(Math.abs(pr-DR.pr)<0.01)return; DR.pr=pr; renderer.setPixelRatio(pr); resize(); }\n" +
    "system('dynres',{step:4,name:'Hold 60 fps: dynamic resolution',status:'live',live:true,settings:[\n" +
    "  {g:'Performance',lab:'Auto resolution to hold the frame rate (0 off · 1 on)',mn:0,mx:1,st:1,get:()=>DYNRES.on,set:v=>{DYNRES.on=v;DYNRES.save(); if(!v){DR.pr=0;renderer.setPixelRatio(Math.min(devicePixelRatio,Q.pr));resize();}},def:1},\n" +
    "  {g:'Performance',lab:'Target frame rate',mn:30,mx:144,st:1,get:()=>DYNRES.target,set:v=>{DYNRES.target=v;DYNRES.save();},def:60},\n" +
    "  {g:'Performance',lab:'Lowest resolution scale',mn:0.5,mx:2,st:0.05,get:()=>DYNRES.floor,set:v=>{DYNRES.floor=v;DYNRES.save();},def:1}]});\n" +
    "function frame(now){\n  requestAnimationFrame(frame);\n  dynRes(Math.max(0.001,(now-last)/1000));\n  let dt=Math.min(0.05,(now-last)/1000); last=now;");
// a quality change resets the controller to the new tier's pixel ratio
rep("function setQuality(k){QK=k;Q=QUALITY[k];", "function setQuality(k){QK=k;Q=QUALITY[k];if(typeof DR!=='undefined')DR.pr=0;");
fs.writeFileSync('baldy.html', s); console.log('patched');
