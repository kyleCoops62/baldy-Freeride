// Root-cause fix: an inline "// kickers have their own crisp mesh" comment swallowed the rest of the line in updatePatch(),
// so the near-terrain patch never got its Z coordinates or UVs: all 90,601 vertices sat on the line z=0.
// The detailed 1.5 m near terrain (fine snow, grooming, corduroy, lidar detail) was never drawn.
const fs = require('fs');
let s = fs.readFileSync('baldy.html', 'utf8');
const bad = "-0.45*(1-f); // kickers have their own crisp mesh P[k*3+2]=pz; U[k*2]=px/5; U[k*2+1]=pz/5;";
if (!s.includes(bad)) throw new Error('pattern not found');
s = s.replace(bad, "-0.45*(1-f); P[k*3+2]=pz; U[k*2]=px/5; U[k*2+1]=pz/5; // kickers have their own crisp mesh");
fs.writeFileSync('baldy.html', s); console.log('patched');
