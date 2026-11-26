// World colour + forest cover from ESRI World Imagery (z15, ~3.5 m), resampled to the game frame:
//   world/world_sat.jpg   2048-wide summer photo of the valley (towns, river, roads read from far away; snow is added in-game)
//   world/world_forest.png 8 m grey grid: 255 = tree canopy (conifers on the hills, cottonwoods along the river)
// node tools/world/make_sat.mjs
import { fetchMosaic, tx, ty, encode } from './tiles.mjs'; import { WBOX, WX0, WX1, WZ0, WZ1, lonOfX, latOfZ } from './world.mjs'; import fs from 'fs';
const Z = 15, M = await fetchMosaic('esri', Z, WBOX.lat0, WBOX.lat1, WBOX.lon0, WBOX.lon1);
console.log('mosaic', M.w, M.h);
function px(x, z) { const gx = tx(lonOfX(x), Z) - M.px0 - 0.5, gy = ty(latOfZ(z), Z) - M.py0 - 0.5, i = Math.max(0, Math.min(M.w - 2, gx | 0)), j = Math.max(0, Math.min(M.h - 2, gy | 0)), fx = gx - i, fy = gy - j, o = [0, 0, 0];
  for (let c = 0; c < 3; c++) { const k = (j * M.w + i) * 3 + c, d = M.data; o[c] = (d[k] * (1 - fx) + d[k + 3] * fx) * (1 - fy) + (d[k + M.w * 3] * (1 - fx) + d[k + M.w * 3 + 3] * fx) * fy; } return o; }
const SW = 2048, SH = Math.round(SW * (WZ1 - WZ0) / (WX1 - WX0)), s = new Uint8Array(SW * SH * 3);
for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const c = px(WX0 + (i + 0.5) / SW * (WX1 - WX0), WZ0 + (j + 0.5) / SH * (WZ1 - WZ0)); s.set(c.map(Math.round), (j * SW + i) * 3); }
encode(s, SW, SH, 'world/world_sat.jpg', 'rgb24', ['-q:v', '4']);
// forest: same test as tools/forest/make_forest.mjs (darker than its ~100 m surroundings or very dark, not tan), on an 8 m grid
const CS = 8, CW = Math.round((WX1 - WX0) / CS), CH = Math.round((WZ1 - WZ0) / CS), N = CW * CH, L = new Float32Array(N), G = new Float32Array(N);
for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const [r, g, b] = px(WX0 + (i + 0.5) * CS, WZ0 + (j + 0.5) * CS), k = j * CW + i; L[k] = 0.3 * r + 0.55 * g + 0.15 * b; G[k] = g - (r + b) / 2; }
function blur(a, r) { const t = new Float32Array(N), o = new Float32Array(N);
  for (let y = 0; y < CH; y++) { let s = 0, n = 0; for (let x = -r; x < CW; x++) { if (x + r < CW) { s += a[y * CW + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * CW + x - r - 1]; n--; } if (x >= 0) t[y * CW + x] = s / n; } }
  for (let x = 0; x < CW; x++) { let s = 0, n = 0; for (let y = -r; y < CH; y++) { if (y + r < CH) { s += t[(y + r) * CW + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * CW + x]; n--; } if (y >= 0) o[y * CW + x] = s / n; } }
  return o; }
const Lm = blur(L, 7), raw = new Float32Array(N);
for (let i = 0; i < N; i++) { const rel = L[i] / Math.max(1, Lm[i]); let p = Math.min(1, Math.max(0, (0.9 - rel) / 0.22)) * 0.6 + Math.min(1, Math.max(0, (70 - L[i]) / 30)) * 0.7; if (G[i] < -10) p *= 0.3; raw[i] = Math.min(1, p); }
const sm = blur(raw, 1), cv = new Uint8Array(N); let f = 0; for (let i = 0; i < N; i++) { cv[i] = Math.round(sm[i] * 255); if (cv[i] > 128) f++; }
encode(cv, CW, CH, 'world/world_forest.png', 'gray');
fs.writeFileSync('world/sat.json', JSON.stringify({ sw: SW, sh: SH, fw: CW, fh: CH, fs: CS }));
console.log('sat', SW, SH, 'forest', CW, CH, (f / N * 100).toFixed(1) + '%');
