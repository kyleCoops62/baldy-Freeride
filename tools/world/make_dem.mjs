// world/world_dem.png: the whole valley's bare-earth elevation (USGS 3DEP) on a 10 m vertex grid over WBOX.
// R*256+G = elevation in decimetres, B = 0 (forest goes in world_cover.png), A = 255.  node tools/world/make_dem.mjs
import { fetchDEP } from './dep.mjs'; import { encode } from './tiles.mjs'; import { WBOX, WX0, WX1, WZ0, WZ1 } from './world.mjs'; import fs from 'fs';
const STEP = 10, NX = Math.round((WX1 - WX0) / STEP) + 1, NZ = Math.round((WZ1 - WZ0) / STEP) + 1;
const dlon = (WBOX.lon1 - WBOX.lon0) / (NX - 1), dlat = (WBOX.lat1 - WBOX.lat0) / (NZ - 1);
const g = await fetchDEP(WBOX.lat0 - dlat / 2, WBOX.lat1 + dlat / 2, WBOX.lon0 - dlon / 2, WBOX.lon1 + dlon / 2, NX, NZ);
const px = new Uint8Array(NX * NZ * 4); let mn = 1e9, mx = -1e9;
for (let i = 0; i < NX * NZ; i++) { const v = Math.max(0, Math.min(65535, Math.round(g[i] * 10))); mn = Math.min(mn, g[i]); mx = Math.max(mx, g[i]); px[i * 4] = v >> 8; px[i * 4 + 1] = v & 255; px[i * 4 + 3] = 255; }
fs.writeFileSync(process.env.HOME + '/Baldy-Freeride/worlddata/world_dem.f32', Buffer.from(g.buffer));
encode(px, NX, NZ, 'world/world_dem.png', 'rgba');
fs.writeFileSync('world/world.json', JSON.stringify({ nx: NX, nz: NZ, x0: WX0, x1: WX1, z0: WZ0, z1: WZ1, ...WBOX, min: mn, max: mx }));
console.log('world dem', NX, 'x', NZ, 'elev', mn.toFixed(0), '..', mx.toFixed(0));
