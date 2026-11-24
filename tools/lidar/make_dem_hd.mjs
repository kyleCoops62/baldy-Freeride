// Real USGS 3DEP 1 m lidar → baldy.png-format DEM at higher resolution, in the game's own lat/lon frame.
// Same encoding as baldy.png: R*256+G = elevation in decimeters, B = tree cover 0..255 (resampled from the current baldy.png).
// Usage (from repo root):
//   cd tools/lidar && npm install && node make_dem_hd.mjs <rawTifDir> [N=2048] [out=../../baldy_hd.png]
// Raw tiles: the 8 USGS_1M_11_x70..71y484..485 GeoTIFFs listed in lidar_tiles.txt (≈1.2 GB, not committed).
// To use in the game: set DEM.n to N and load the new file in loadDEM() (format unchanged).
import fs from 'node:fs';
import path from 'node:path';
import { fromFile } from 'geotiff';
import proj4 from 'proj4';
import { PNG } from 'pngjs';

const [rawDir, Narg, outArg] = process.argv.slice(2);
if (!rawDir) { console.error('usage: node make_dem_hd.mjs <rawTifDir> [N] [out]'); process.exit(1); }
const N = +(Narg || 2048);
const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(outArg || path.join(here, '../../baldy_hd.png'));
const DEM = { lat0: 43.635, lat1: 43.705, lon0: -114.45, lon1: -114.355 };   // must match baldy.html
const UTM11 = '+proj=utm +zone=11 +datum=NAD83 +units=m +no_defs';

// load every raw tile fully once (only the part overlapping our box)
const tiles = [];
const files = fs.readdirSync(rawDir).filter(f => f.endsWith('.tif')).sort((a, b) => b.includes('D23') - a.includes('D23')); // newer survey first
const corners = [[DEM.lon0, DEM.lat0], [DEM.lon0, DEM.lat1], [DEM.lon1, DEM.lat0], [DEM.lon1, DEM.lat1]].map(c => proj4('WGS84', UTM11, c));
const minE = Math.min(...corners.map(c => c[0])) - 5, maxE = Math.max(...corners.map(c => c[0])) + 5;
const minN = Math.min(...corners.map(c => c[1])) - 5, maxN = Math.max(...corners.map(c => c[1])) + 5;
for (const f of files) {
  const img = await (await fromFile(path.join(rawDir, f))).getImage();
  const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution(), nod = img.getGDALNoData();
  const x0 = Math.max(0, Math.floor((minE - ox) / rx)), x1 = Math.min(img.getWidth(), Math.ceil((maxE - ox) / rx));
  const y0 = Math.max(0, Math.floor((maxN - oy) / ry)), y1 = Math.min(img.getHeight(), Math.ceil((minN - oy) / ry));
  if (x1 <= x0 || y1 <= y0) continue;
  const [data] = await img.readRasters({ window: [x0, y0, x1, y1], samples: [0] });
  tiles.push({ f, ox: ox + x0 * rx, oy: oy + y0 * ry, rx, ry, w: x1 - x0, h: y1 - y0, data, nod });
  console.log('loaded', f, `${x1 - x0}×${y1 - y0}`);
}
const valid = v => v !== undefined && Number.isFinite(v) && v > -1000;
function sample(e, n) {           // bilinear in the first tile that has data here
  for (const t of tiles) {
    const fx = (e - t.ox) / t.rx - 0.5, fy = (n - t.oy) / t.ry - 0.5;
    if (fx < 0 || fy < 0 || fx >= t.w - 1 || fy >= t.h - 1) continue;
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, k = j * t.w + i;
    const a = t.data[k], b = t.data[k + 1], c = t.data[k + t.w], d = t.data[k + t.w + 1];
    if (![a, b, c, d].every(v => valid(v) && v !== t.nod)) continue;
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  return NaN;
}

// tree cover from the existing 512² baldy.png (blue channel), bilinear
const old = PNG.sync.read(fs.readFileSync(path.join(here, '../../baldy.png')));
const ON = old.width;
const cover = (u, v) => {
  const gx = Math.min(Math.max(u * (ON - 1), 0), ON - 1.001), gz = Math.min(Math.max(v * (ON - 1), 0), ON - 1.001);
  const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, B = (x, y) => old.data[(y * ON + x) * 4 + 2];
  return (B(i, j) * (1 - fx) + B(i + 1, j) * fx) * (1 - fz) + (B(i, j + 1) * (1 - fx) + B(i + 1, j + 1) * fx) * fz;
};
const oldElev = (u, v) => { // fallback where lidar has no data (should be none)
  const x = Math.round(u * (ON - 1)), y = Math.round(v * (ON - 1)), k = (y * ON + x) * 4;
  return (old.data[k] * 256 + old.data[k + 1]) / 10;
};

const png = new PNG({ width: N, height: N });
let holes = 0, lo = 1e9, hi = -1e9;
for (let j = 0; j < N; j++) {
  const v = j / (N - 1), lat = DEM.lat1 - v * (DEM.lat1 - DEM.lat0);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), lon = DEM.lon0 + u * (DEM.lon1 - DEM.lon0);
    const [e, n] = proj4('WGS84', UTM11, [lon, lat]);
    let h = sample(e, n); if (!Number.isFinite(h)) { h = oldElev(u, v); holes++; }
    lo = Math.min(lo, h); hi = Math.max(hi, h);
    const dm = Math.round(h * 10), k = (j * N + i) * 4;
    png.data[k] = dm >> 8; png.data[k + 1] = dm & 255; png.data[k + 2] = Math.round(cover(u, v)); png.data[k + 3] = 255;
  }
  if (j % 256 === 0) console.log(`row ${j}/${N}`);
}
fs.writeFileSync(out, PNG.sync.write(png, { colorType: 2 }));
console.log(`wrote ${out}: ${N}², ${(7650.63 / (N - 1)).toFixed(2)} m/px, ${lo.toFixed(1)}–${hi.toFixed(1)} m, holes ${holes}`);
