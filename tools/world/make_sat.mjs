// Valley forest cover from the USDA NAIP aerial photo (public domain, via the USGS National Map ImageServer), in the game frame:
//   world/world_forest.png 8 m grey grid: 255 = tree canopy (conifers on the hills, cottonwoods along the river)
// Same test as tools/forest/make_forest.mjs (darker than its ~100 m surroundings or very dark, not tan). node tools/world/make_sat.mjs
import fs from 'fs'; import path from 'path'; import { decode, encode } from './tiles.mjs'; import { WBOX, WX0, WX1, WZ0, WZ1, lonOfX, latOfZ } from './world.mjs';
const CACHE = path.join(process.env.HOME, 'Baldy-Freeride', 'worlddata', 'naip'); fs.mkdirSync(CACHE, { recursive: true });
// square-degree pixels (ArcGIS stretches the extent otherwise), ~6 m
const d = 6 / 111320, RWp = Math.ceil((WBOX.lon1 - WBOX.lon0) / d) + 2, RHp = Math.ceil((WBOX.lat1 - WBOX.lat0) / d) + 2, L0 = WBOX.lon0 - d, A1 = WBOX.lat1 + d, B = 1000;
const R = new Uint8Array(RWp * RHp * 3), jobs = []; for (let by = 0; by < RHp; by += B) for (let bx = 0; bx < RWp; bx += B) jobs.push([bx, by]);
let k = 0; const worker = async () => { while (k < jobs.length) { const [bx, by] = jobs[k++], bw = Math.min(B, RWp - bx), bh = Math.min(B, RHp - by);
  const bb = [L0 + bx * d, A1 - (by + bh) * d, L0 + (bx + bw) * d, A1 - by * d], f = path.join(CACHE, bb.map(v => v.toFixed(6)).join('_') + `_${bw}x${bh}.jpg`);
  if (!fs.existsSync(f)) for (let a = 0; ; a++) { try { const r = await fetch(`https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=${bb.join(',')}&bboxSR=4326&imageSR=4326&size=${bw},${bh}&format=jpg&f=image`, { headers: { 'User-Agent': 'Mozilla/5.0 (map builder)' } }); if (!r.ok) throw new Error(r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); break; } catch (e) { if (a > 4) throw e; await new Promise(r => setTimeout(r, 2000 * (a + 1))); } }
  const t = decode(f); for (let r = 0; r < bh; r++) R.set(t.subarray(r * bw * 3, (r + 1) * bw * 3), ((by + r) * RWp + bx) * 3); process.stdout.write('.'); } };
await Promise.all(Array.from({ length: 4 }, worker)); console.log();
function px(x, z) { const gx = (lonOfX(x) - L0) / d - 0.5, gy = (A1 - latOfZ(z)) / d - 0.5, i = Math.max(0, Math.min(RWp - 2, gx | 0)), j = Math.max(0, Math.min(RHp - 2, gy | 0)), fx = gx - i, fy = gy - j, o = [0, 0, 0];
  for (let c = 0; c < 3; c++) { const q = (j * RWp + i) * 3 + c; o[c] = (R[q] * (1 - fx) + R[q + 3] * fx) * (1 - fy) + (R[q + RWp * 3] * (1 - fx) + R[q + RWp * 3 + 3] * fx) * fy; } return o; }
const CS = 8, CW = Math.round((WX1 - WX0) / CS), CH = Math.round((WZ1 - WZ0) / CS), N = CW * CH, L = new Float32Array(N), G = new Float32Array(N);
for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const [r, g, b] = px(WX0 + (i + 0.5) * CS, WZ0 + (j + 0.5) * CS), q = j * CW + i; L[q] = 0.3 * r + 0.55 * g + 0.15 * b; G[q] = g - (r + b) / 2; }
function blur(a, r) { const t = new Float32Array(N), o = new Float32Array(N);
  for (let y = 0; y < CH; y++) { let s = 0, n = 0; for (let x = -r; x < CW; x++) { if (x + r < CW) { s += a[y * CW + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * CW + x - r - 1]; n--; } if (x >= 0) t[y * CW + x] = s / n; } }
  for (let x = 0; x < CW; x++) { let s = 0, n = 0; for (let y = -r; y < CH; y++) { if (y + r < CH) { s += t[(y + r) * CW + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * CW + x]; n--; } if (y >= 0) o[y * CW + x] = s / n; } }
  return o; }
const Lm = blur(L, 7), raw = new Float32Array(N);
for (let i = 0; i < N; i++) { const rel = L[i] / Math.max(1, Lm[i]); let p = Math.min(1, Math.max(0, (0.9 - rel) / 0.22)) * 0.6 + Math.min(1, Math.max(0, (70 - L[i]) / 30)) * 0.7; if (G[i] < -10) p *= 0.3; raw[i] = Math.min(1, p); }
const sm = blur(raw, 1), cv = new Uint8Array(N); let f = 0; for (let i = 0; i < N; i++) { cv[i] = Math.round(sm[i] * 255); if (cv[i] > 128) f++; }
encode(cv, CW, CH, 'world/world_forest.png', 'gray');
fs.writeFileSync('world/sat.json', JSON.stringify({ fw: CW, fh: CH, fs: CS }));
console.log('forest', CW, CH, (f / N * 100).toFixed(1) + '%');
