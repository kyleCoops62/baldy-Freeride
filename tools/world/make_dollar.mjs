// Dollar Mountain region layers on the 2 m lidar grid: world/dollar_detail.png
//   R = fine relief offset from the 8 m base (128 + 25/m, 4 cm steps), G = rock 0..255, B = groomed 0..255
// Groomed: Dollar is groomed wall to wall inside its ski-area boundary (OSM landuse=winter_sports) wherever a cat can
// climb (< 33°), plus a 14 m corridor along every OSM piste (the Elkhorn runs leave the boundary). Rock: > 38° and not groomed.
// node tools/world/make_dollar.mjs
import fs from 'fs'; import { execFileSync } from 'child_process'; import { encode } from './tiles.mjs';
const J = JSON.parse(fs.readFileSync('world/dollar.json')), O = JSON.parse(fs.readFileSync('world/osm.json'));
const fb = fs.readFileSync(process.env.HOME + '/Baldy-Freeride/worlddata/reg/dollar_fine.f32'), F = new Float32Array(fb.buffer, fb.byteOffset, fb.length / 4);
const raw = new Uint8Array(execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'world/dollar_dem.png', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 }));
const B = i => (raw[i * 4] * 256 + raw[i * 4 + 1]) / 10;
const { rw, rh, nx, nz } = J, dx = (J.x1 - J.x0) / (rw - 1), dz = (J.z1 - J.z0) / (rh - 1);
const base = (x, z) => { const gx = (x - J.x0) / (J.x1 - J.x0) * (nx - 1), gz = (z - J.z0) / (J.z1 - J.z0) * (nz - 1), i = Math.min(nx - 2, gx | 0), j = Math.min(nz - 2, gz | 0), fx = gx - i, fz = gz - j, k = j * nx + i;
  return (B(k) * (1 - fx) + B(k + 1) * fx) * (1 - fz) + (B(k + nx) * (1 - fx) + B(k + nx + 1) * fx) * fz; };
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i] / 10, zi = p[i + 1] / 10, xj = p[j] / 10, zj = p[j + 1] / 10; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const bound = O.areas.find(a => /Dollar/.test(a.n)).p;
// piste corridor mask, rasterised
const pm = new Uint8Array(rw * rh);
for (const ps of O.pistes) for (let i = 2; i < ps.p.length; i += 2) { const ax = ps.p[i - 2] / 10, az = ps.p[i - 1] / 10, bx = ps.p[i] / 10, bz = ps.p[i + 1] / 10, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
  for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, ci = Math.round((x - J.x0) / dx), cj = Math.round((z - J.z0) / dz);
    for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) { const I = ci + a, Jj = cj + b; if (I >= 0 && Jj >= 0 && I < rw && Jj < rh && a * a + b * b <= 49) pm[Jj * rw + I] = 1; } } }
const px = new Uint8Array(rw * rh * 4); let g = 0, r = 0;
for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) { const k = j * rw + i, x = J.x0 + i * dx, z = J.z0 + j * dz;
  const res = F[k] - base(x, z); px[k * 4] = Math.max(0, Math.min(255, Math.round(128 + res * 25)));
  const i0 = Math.max(0, i - 2), i1 = Math.min(rw - 1, i + 2), j0 = Math.max(0, j - 2), j1 = Math.min(rh - 1, j + 2);
  const sl = Math.atan(Math.hypot((F[j * rw + i1] - F[j * rw + i0]) / ((i1 - i0) * dx), (F[j1 * rw + i] - F[j0 * rw + i]) / ((j1 - j0) * dz))) * 57.3;
  const gr = (inPoly(bound, x, z) && sl < 33) || pm[k] ? 255 : 0; px[k * 4 + 2] = gr; if (gr) g++;
  px[k * 4 + 1] = !gr && sl > 38 ? Math.min(255, (sl - 38) * 40) : 0; if (px[k * 4 + 1] > 128) r++; px[k * 4 + 3] = 255; }
encode(px, rw, rh, 'world/dollar_detail.png', 'rgba');
console.log('dollar detail', rw, rh, 'groomed', (g / rw / rh * 100).toFixed(1) + '%', 'rock', (r / rw / rh * 100).toFixed(2) + '%');
