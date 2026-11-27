// Creeks OSM doesn't have (v54): traced down the valley DEM (world/world_dem.png, 10 m 3DEP) from the end of the part OSM does map, until
// they reach the Big Wood River. The DEM is pit-filled (priority flood: bridges and road fills dam the channel), then each creek follows
// the D8 steepest-descent path; the path is smoothed so it doesn't stair-step along the grid. Output: worlddata/osm/ww/traced.json
// [{n, w, p:[x*10,z*10,...]}] that make_osm.mjs adds to the rivers. node tools/world/trace_creeks.mjs
import fs from 'fs'; import { execFileSync } from 'child_process'; import { xOf, zOf } from './world.mjs';
const J = JSON.parse(fs.readFileSync('world/world.json')), NX = J.nx, NZ = J.nz, dx = (J.x1 - J.x0) / (NX - 1), dz = (J.z1 - J.z0) / (NZ - 1);
const raw = new Uint8Array(execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'world/world_dem.png', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 }));
const E = new Float32Array(NX * NZ); for (let k = 0; k < NX * NZ; k++) E[k] = (raw[k * 4] * 256 + raw[k * 4 + 1]) / 10;
// priority flood (Barnes et al.): fill every pit up to its spill point, + a tiny epsilon so flats still drain toward the outlet
const F = Float32Array.from(E), done = new Uint8Array(NX * NZ); const heap = [], hp = (k) => { heap.push(k); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (F[heap[p]] <= F[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && F[heap[l]] < F[heap[m]]) m = l; if (r < heap.length && F[heap[r]] < F[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
for (let i = 0; i < NX; i++) for (const j of [0, NZ - 1]) { const k = j * NX + i; if (!done[k]) { done[k] = 1; hp(k); } }
for (let j = 0; j < NZ; j++) for (const i of [0, NX - 1]) { const k = j * NX + i; if (!done[k]) { done[k] = 1; hp(k); } }
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
while (heap.length) { const k = pop(), i = k % NX, j = (k / NX) | 0; for (const [a, b] of N8) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue; const q = jj * NX + ii; if (done[q]) continue; done[q] = 1; if (F[q] <= F[k]) F[q] = F[k] + 1e-3; hp(q); } }
// the Big Wood (OSM) as the target the creeks run into
const osm = JSON.parse(fs.readFileSync('world/osm.json')), big = [];
for (const r of osm.rivers) if (r.n === 'Big Wood River') for (let i = 0; i < r.p.length; i += 2) big.push([r.p[i] / 10, r.p[i + 1] / 10]);
const nearBig = (x, z) => { let d = 1e9; for (const p of big) { const e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
const cell = (x, z) => [Math.round((x - J.x0) / dx), Math.round((z - J.z0) / dz)];
function trace(x, z, maxN = 20000) { let [i, j] = cell(x, z); const out = []; const seen = new Set();
  for (let n = 0; n < maxN; n++) { const k = j * NX + i; if (seen.has(k)) break; seen.add(k); const X = J.x0 + i * dx, Z = J.z0 + j * dz; out.push([X, Z]);
    if (n > 20 && nearBig(X, Z) < 12) break;
    let best = -1, bs = 0; for (const [a, b] of N8) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue; const s = (F[k] - F[jj * NX + ii]) / Math.hypot(a * dx, b * dz); if (s > bs) { bs = s; best = jj * NX + ii; } }
    if (best < 0) break; i = best % NX; j = (best / NX) | 0; }
  return out; }
const smooth = (P, w = 4) => P.map((p, k) => { let sx = 0, sz = 0, n = 0; for (let q = Math.max(0, k - w); q <= Math.min(P.length - 1, k + w); q++) { sx += P[q][0]; sz += P[q][1]; n++; } return k === 0 || k === P.length - 1 ? p : [sx / n, sz / n]; });
// seeds: where OSM's mapped part of each creek ends (or where it enters the DEM box), heading downstream
const named = n => { const pts = []; for (const r of osm.rivers) if (r.n === n) for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] / 10, r.p[i + 1] / 10]); return pts; };
const inBox = ([x, z]) => x > J.x0 + 30 && x < J.x1 - 30 && z > J.z0 + 30 && z < J.z1 - 30;
const seeds = [];
{ const ws = named('Warm Springs Creek').filter(inBox); const P = ws.length ? ws : named('Warm Springs Creek'); // the lowest mapped point of Warm Springs Creek inside the box
  let lo = null, le = 1e9; for (const p of P) { if (!inBox(p)) continue; const [i, j] = cell(p[0], p[1]); const e = E[j * NX + i]; if (e < le) { le = e; lo = p; } }
  if (!lo) { // the mapped canyon part is west of the box: start where the canyon floor crosses the box's west edge, the lowest cell on that edge near its z
    const zs = P.map(p => p[1]), zc = zs.reduce((a, b) => a + b, 0) / zs.length; let bj = -1, be = 1e9; const i0 = 2; for (let j = 0; j < NZ; j++) { const Z = J.z0 + j * dz; if (Math.abs(Z - zc) > 1500) continue; const e = F[j * NX + i0]; if (e < be) { be = e; bj = j; } }
    if (bj >= 0) lo = [J.x0 + i0 * dx, J.z0 + bj * dz]; }
  if (lo) seeds.push({ n: 'Warm Springs Creek', w: 7, p: lo }); }
{ const tc = named('Trail Creek'); if (tc.length) { let lo = tc[0], le = 1e9; for (const p of tc) { const [i, j] = cell(p[0], p[1]); const e = E[j * NX + i]; if (e < le) { le = e; lo = p; } } seeds.push({ n: 'Trail Creek', w: 6, p: lo }); } }
const out = [];
for (const s of seeds) { const raw = trace(s.p[0], s.p[1]); const P = smooth(raw); const len = P.reduce((a, p, k) => k ? a + Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]) : 0, 0);
  console.log(s.n, 'from', s.p.map(v => v.toFixed(0)).join(','), 'to', P[P.length - 1].map(v => v.toFixed(0)).join(','), 'length', len.toFixed(0), 'm, ends', nearBig(...P[P.length - 1]).toFixed(0), 'm from the Big Wood');
  const p = []; for (let k = 0; k < P.length; k += 1) p.push(Math.round(P[k][0] * 10), Math.round(P[k][1] * 10)); out.push({ n: s.n, w: 3, p, traced: 1 }); }
fs.mkdirSync(process.env.HOME + '/Baldy-Freeride/worlddata/osm/ww', { recursive: true });
fs.writeFileSync(process.env.HOME + '/Baldy-Freeride/worlddata/osm/ww/traced.json', JSON.stringify(out));
