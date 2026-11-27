// world/horizon.png + horizon.json (v55): the ranges you see from Baldy beyond the world DEM box (Boulders to the north, Pioneers to the east,
// Smokies to the west, the valley south past Bellevue), from AWS terrarium tiles (USGS 3DEP) at zoom 10, resampled to a 300 m grid in game
// metres. 16-bit height in R*256+G (decimetres above 0), drawn by 19b_horizon as one far mesh. node tools/world/make_horizon.mjs
import fs from 'fs'; import { fetchMosaic, elevAt, tx, ty, encode } from './tiles.mjs'; import { xOf, zOf, lonOfX, latOfZ } from './world.mjs';
const LAT0 = 43.20, LAT1 = 44.15, LON0 = -115.0, LON1 = -113.75, Z = 10, STEP = 300;
const M = await fetchMosaic('terrarium', Z, LAT0, LAT1, LON0, LON1);
const x0 = Math.ceil(xOf(LON0) / STEP) * STEP, x1 = Math.floor(xOf(LON1) / STEP) * STEP, z0 = Math.ceil(zOf(LAT1) / STEP) * STEP, z1 = Math.floor(zOf(LAT0) / STEP) * STEP;
const nx = (x1 - x0) / STEP + 1, nz = (z1 - z0) / STEP + 1, out = new Uint8Array(nx * nz * 3); let mn = 1e9, mx = -1e9;
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * STEP, z = z0 + j * STEP, lon = lonOfX(x), lat = latOfZ(z);
  const e = Math.max(0, elevAt(M, tx(lon, Z), ty(lat, Z))); mn = Math.min(mn, e); mx = Math.max(mx, e); const v = Math.round(e * 10), k = (j * nx + i) * 3; out[k] = v >> 8; out[k + 1] = v & 255; out[k + 2] = 0; }
encode(out, nx, nz, 'world/horizon.png', 'rgb24', []);
fs.writeFileSync('world/horizon.json', JSON.stringify({ nx, nz, x0, x1, z0, z1, step: STEP, min: mn, max: mx }));
console.log('horizon', nx, 'x', nz, 'cells', STEP, 'm, elevation', mn.toFixed(0), '-', mx.toFixed(0), 'm,', (fs.statSync('world/horizon.png').size / 1e6).toFixed(2), 'MB');
