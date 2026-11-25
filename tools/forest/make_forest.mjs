// Forest vs open snow from the USDA NAIP aerial photo, on the game's 4 m terrain grid (RW×RH, same lat/lon frame
// as detail.png). Output: ../../forest.png, 8-bit grey: 255 = conifer canopy, 0 = open (runs, meadows, rock).
// Groomed runs (detail.png blue channel) are always forced open, so no tree can stand on a groomer.
// Usage: node make_forest.mjs <naip_game.png (RW×RH RGB, lat/lon frame)> [debug overlay out.png]
// NAIP: https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage
//   ?bbox=-114.45,43.635,-114.355,43.705&bboxSR=4326&imageSR=4326&size=2850,2100&format=png  (then scale to 1912×1949)
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
const here = path.dirname(new URL(import.meta.url).pathname), root = path.join(here, '../..');
const [src, dbg] = process.argv.slice(2);
const img = PNG.sync.read(fs.readFileSync(src)), W = img.width, H = img.height;
const det = PNG.sync.read(fs.readFileSync(path.join(root, 'detail.png')));
if (det.width !== W || det.height !== H) throw new Error(`size ${W}x${H} != detail.png ${det.width}x${det.height}`);
const N = W * H, L = new Float32Array(N), G = new Float32Array(N);
for (let i = 0; i < N; i++) { const r = img.data[i * 4], g = img.data[i * 4 + 1], b = img.data[i * 4 + 2]; L[i] = 0.3 * r + 0.55 * g + 0.15 * b; G[i] = g - (r + b) / 2; }
// local mean luminance over ~100 m (box blur, separable, radius 12 cells)
function blur(a, r) { const t = new Float32Array(N), o = new Float32Array(N);
  for (let y = 0; y < H; y++) { let s = 0, n = 0; for (let x = -r; x < W; x++) { if (x + r < W) { s += a[y * W + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * W + x - r - 1]; n--; } if (x >= 0) t[y * W + x] = s / n; } }
  for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let y = -r; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; n--; } if (y >= 0) o[y * W + x] = s / n; } }
  return o; }
const Lm = blur(L, 12);
// canopy: clearly darker than its surroundings or very dark overall, and not reddish-tan (dry grass / dirt)
const raw = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const rel = L[i] / Math.max(1, Lm[i]);
  let p = Math.min(1, Math.max(0, (0.92 - rel) / 0.22)) * 0.6 + Math.min(1, Math.max(0, (85 - L[i]) / 35)) * 0.6;
  if (G[i] < -14) p *= 0.3;              // tan/brown: grass, dirt roads, rock
  raw[i] = Math.min(1, p);
}
// smooth 1 cell (≈4 m) so single shadow pixels don't become trees, then force groomers open (with a 1-cell margin)
const sm = blur(raw, 1), out = new PNG({ width: W, height: H });
let forest = 0, groomCells = 0, groomCleared = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x; let gr = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) gr = Math.max(gr, det.data[(yy * W + xx) * 4 + 2]); }
  let v = sm[i]; if (gr > 60) { groomCells++; if (v > 0.35) groomCleared++; v = 0; }
  const b = Math.round(v * 255); out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = b; out.data[i * 4 + 3] = 255; if (b > 128) forest++;
}
fs.writeFileSync(path.join(root, 'forest.png'), PNG.sync.write(out, { colorType: 0 }));
console.log(`forest.png ${W}x${H}: forest ${(forest / N * 100).toFixed(1)}% of map; groomer cells ${groomCells}, of which ${groomCleared} looked like trees in the photo and were cleared`);
if (dbg) { const o = new PNG({ width: W, height: H }); for (let i = 0; i < N; i++) { const f = out.data[i * 4] / 255; o.data[i * 4] = img.data[i * 4] * (1 - f * 0.6); o.data[i * 4 + 1] = Math.min(255, img.data[i * 4 + 1] * (1 - f * 0.6) + f * 150); o.data[i * 4 + 2] = img.data[i * 4 + 2] * (1 - f * 0.6); o.data[i * 4 + 3] = 255; }
  fs.writeFileSync(dbg, PNG.sync.write(o)); }
