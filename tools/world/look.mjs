// reference image: node tools/world/look.mjs z lat0 lat1 lon0 lon1 out.jpg  (ESRI World Imagery mosaic cropped to the box)
import { fetchMosaic, tx, ty, encode } from './tiles.mjs';
const [z, lat0, lat1, lon0, lon1] = process.argv.slice(2, 7).map(Number), out = process.argv[7];
const M = await fetchMosaic('esri', z, lat0, lat1, lon0, lon1);
const x0 = Math.round(tx(lon0, z) - M.px0), x1 = Math.round(tx(lon1, z) - M.px0), y0 = Math.round(ty(lat1, z) - M.py0), y1 = Math.round(ty(lat0, z) - M.py0);
const w = x1 - x0, h = y1 - y0, c = new Uint8Array(w * h * 3);
for (let r = 0; r < h; r++) c.set(M.data.subarray(((y0 + r) * M.w + x0) * 3, ((y0 + r) * M.w + x1) * 3), r * w * 3);
encode(c, w, h, out, 'rgb24', ['-q:v', '3']); console.log(out, w, h);
