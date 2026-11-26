// XYZ tile fetch + mosaic for the world builder (no PIL/numpy on the Mac: ffmpeg decodes/encodes).
// fetchMosaic(kind, z, lat0, lat1, lon0, lon1) -> {w,h,data (rgb24 Uint8Array), px0, py0} in global pixel coords at zoom z.
// kind: 'esri' (World Imagery JPEG, reference + town/forest colour), 'terrarium' (AWS terrain tiles, USGS 3DEP elevation).
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const CACHE = path.join(process.env.HOME, 'Baldy-Freeride', 'worlddata', 'tiles');
const URL = {
  esri: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  terrarium: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
};
export const tx = (lon, z) => (lon + 180) / 360 * 2 ** z * 256;
export const ty = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z * 256; };
export const lonOf = (px, z) => px / 256 / 2 ** z * 360 - 180;
export const latOf = (py, z) => { const n = Math.PI - 2 * Math.PI * py / 256 / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)); };
export function decode(file) { return new Uint8Array(execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 })); }
export function encode(buf, w, h, file, fmt = 'rgb24', extra = []) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', fmt, '-s', `${w}x${h}`, '-i', '-', ...extra, file], { input: Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength), maxBuffer: 1 << 30 });
}
async function get(kind, z, x, y) {
  const dir = path.join(CACHE, kind, String(z)); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${x}_${y}.${kind === 'esri' ? 'jpg' : 'png'}`);
  if (!fs.existsSync(f)) {
    for (let a = 0; ; a++) {
      try { const r = await fetch(URL[kind](z, x, y), { headers: { 'User-Agent': 'Mozilla/5.0 (map builder)' } }); if (!r.ok) throw new Error(r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); break; }
      catch (e) { if (a > 3) throw new Error(`${kind} ${z}/${x}/${y} ${e.message}`); await new Promise(r => setTimeout(r, 1000 * (a + 1))); }
    }
  }
  return f;
}
export async function fetchMosaic(kind, z, lat0, lat1, lon0, lon1) {
  const X0 = Math.floor(tx(lon0, z) / 256), X1 = Math.floor(tx(lon1, z) / 256), Y0 = Math.floor(ty(lat1, z) / 256), Y1 = Math.floor(ty(lat0, z) / 256);
  const nx = X1 - X0 + 1, ny = Y1 - Y0 + 1, w = nx * 256, h = ny * 256, data = new Uint8Array(w * h * 3);
  const jobs = []; for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) jobs.push([X, Y]);
  let k = 0; const worker = async () => { while (k < jobs.length) { const [X, Y] = jobs[k++]; const f = await get(kind, z, X, Y); const t = decode(f);
    for (let r = 0; r < 256; r++) data.set(t.subarray(r * 768, r * 768 + 768), ((Y - Y0) * 256 + r) * w * 3 + (X - X0) * 768); } };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { w, h, data, px0: X0 * 256, py0: Y0 * 256, z };
}
// elevation (m) from a terrarium mosaic at global pixel coords (bilinear)
export function elevAt(M, px, py) {
  const x = px - M.px0 - 0.5, y = py - M.py0 - 0.5, i = Math.max(0, Math.min(M.w - 2, Math.floor(x))), j = Math.max(0, Math.min(M.h - 2, Math.floor(y))), fx = Math.min(1, Math.max(0, x - i)), fy = Math.min(1, Math.max(0, y - j));
  const e = (a, b) => { const k = (b * M.w + a) * 3, d = M.data; return d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; };
  return (e(i, j) * (1 - fx) + e(i + 1, j) * fx) * (1 - fy) + (e(i, j + 1) * (1 - fx) + e(i + 1, j + 1) * fx) * fy;
}
