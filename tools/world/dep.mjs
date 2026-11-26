// USGS 3DEP elevation (1 m lidar where surveyed, else 1/3") from the National Map ImageServer, as a Float32 grid.
// fetchDEP(lat0,lat1,lon0,lon1,w,h) -> Float32Array w*h (row 0 = north), requested in <=1000 px blocks, cached on disk.
import fs from 'fs'; import path from 'path';
const CACHE = path.join(process.env.HOME, 'Baldy-Freeride', 'worlddata', 'dep'); fs.mkdirSync(CACHE, { recursive: true });
function readTiff(buf) { // uncompressed little-endian float32 single-band TIFF (what exportImage returns with compression=None)
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let o = dv.getUint32(4, true); const n = dv.getUint16(o, true); const tag = {};
  for (let i = 0; i < n; i++) { const e = o + 2 + i * 12, t = dv.getUint16(e, true), ty = dv.getUint16(e + 2, true), c = dv.getUint32(e + 4, true);
    const sz = ty === 3 ? 2 : 4, vo = c * sz > 4 ? dv.getUint32(e + 8, true) : e + 8; const v = [];
    for (let k = 0; k < Math.min(c, 100000); k++) v.push(ty === 3 ? dv.getUint16(vo + k * 2, true) : dv.getUint32(vo + k * 4, true)); tag[t] = v; }
  const w = tag[256][0], h = tag[257][0], out = new Float32Array(w * h);
  if (tag[322]) { const tw = tag[322][0], th = tag[323][0], offs = tag[324], across = Math.ceil(w / tw);
    offs.forEach((off, t) => { const X = (t % across) * tw, Y = Math.floor(t / across) * th;
      for (let r = 0; r < th && Y + r < h; r++) for (let c = 0; c < tw && X + c < w; c++) out[(Y + r) * w + X + c] = dv.getFloat32(off + (r * tw + c) * 4, true); }); }
  else { const offs = tag[273], rps = (tag[278] || [h])[0]; let row = 0;
    for (const off of offs) for (let r = 0; r < rps && row < h; r++, row++) for (let c = 0; c < w; c++) out[row * w + c] = dv.getFloat32(off + (r * w + c) * 4, true); }
  return { w, h, out };
}
async function block(lat0, lat1, lon0, lon1, w, h) {
  const key = [lat0, lat1, lon0, lon1, w, h].map(v => +(+v).toFixed(6)).join('_'), f = path.join(CACHE, key + '.tif');
  if (!fs.existsSync(f)) {
    const u = `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=${lon0},${lat0},${lon1},${lat1}&bboxSR=4326&imageSR=4326&size=${w},${h}&format=tiff&pixelType=F32&noData=-9999&compression=None&interpolation=RSP_BilinearInterpolation&f=image`;
    for (let a = 0; ; a++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (map builder)' } }); if (!r.ok) throw new Error(r.status);
        const b = Buffer.from(await r.arrayBuffer()); if (b[0] !== 0x49) throw new Error('not tiff ' + b.slice(0, 80).toString()); fs.writeFileSync(f, b); break; }
      catch (e) { if (a > 4) throw e; await new Promise(r => setTimeout(r, 2000 * (a + 1))); } }
  }
  const t = readTiff(fs.readFileSync(f)); if (t.w !== w || t.h !== h) throw new Error(`size ${t.w}x${t.h} != ${w}x${h}`); return t.out;
}
// ArcGIS keeps pixels square in degrees (it stretches the extent otherwise), so fetch a square-degree raster at the finer of
// the two steps, then resample bilinearly onto the requested pixel-centre grid
export async function fetchDEP(lat0, lat1, lon0, lon1, w, h, B = 1000) {
  const out = new Float32Array(w * h), dlon = (lon1 - lon0) / w, dlat = (lat1 - lat0) / h, d = Math.min(dlon, dlat);
  const pad = 2 * d, L0 = lon0 - pad, A1 = lat1 + pad, RW = Math.ceil((lon1 - lon0 + 2 * pad) / d), RH = Math.ceil((lat1 - lat0 + 2 * pad) / d);
  const R = new Float32Array(RW * RH), jobs = [];
  for (let by = 0; by < RH; by += B) for (let bx = 0; bx < RW; bx += B) jobs.push([bx, by]);
  let k = 0; const worker = async () => { while (k < jobs.length) { const [bx, by] = jobs[k++], bw = Math.min(B, RW - bx), bh = Math.min(B, RH - by);
    const g = await block(A1 - (by + bh) * d, A1 - by * d, L0 + bx * d, L0 + (bx + bw) * d, bw, bh);
    for (let r = 0; r < bh; r++) R.set(g.subarray(r * bw, r * bw + bw), (by + r) * RW + bx); process.stdout.write('.'); } };
  await Promise.all(Array.from({ length: 4 }, worker)); process.stdout.write('\n');
  for (let pass = 0; pass < 6; pass++) for (let i = 0; i < RW * RH; i++) if (!(R[i] > 0)) { const c = [R[i - 1], R[i + 1], R[i - RW], R[i + RW]].filter(v => v > 0); if (c.length) R[i] = c.reduce((a, b) => a + b) / c.length; }
  for (let j = 0; j < h; j++) { const fy = (A1 - (lat1 - (j + 0.5) * dlat)) / d - 0.5, j0 = Math.max(0, Math.min(RH - 2, Math.floor(fy))), ty = fy - j0;
    for (let i = 0; i < w; i++) { const fx = (lon0 + (i + 0.5) * dlon - L0) / d - 0.5, i0 = Math.max(0, Math.min(RW - 2, Math.floor(fx))), tx = fx - i0, q = j0 * RW + i0;
      out[j * w + i] = (R[q] * (1 - tx) + R[q + 1] * tx) * (1 - ty) + (R[q + RW] * (1 - tx) + R[q + RW + 1] * tx) * ty; } }
  return out;
}
