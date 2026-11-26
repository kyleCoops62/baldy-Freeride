// debug: OSM pistes (by difficulty colour), lifts (red), buildings (yellow), winter_sports areas (cyan) over ESRI imagery
// node tools/world/overlay.mjs z lat0 lat1 lon0 lon1 out.jpg
import { fetchMosaic, tx, ty, encode } from './tiles.mjs'; import fs from 'fs';
const [z, lat0, lat1, lon0, lon1] = process.argv.slice(2, 7).map(Number), out = process.argv[7];
const M = await fetchMosaic('esri', z, lat0, lat1, lon0, lon1), E = JSON.parse(fs.readFileSync(process.env.HOME + '/Baldy-Freeride/worlddata/osm/world.json')).elements;
const x0 = Math.round(tx(lon0, z) - M.px0), y0 = Math.round(ty(lat1, z) - M.py0), w = Math.round(tx(lon1, z) - M.px0) - x0, h = Math.round(ty(lat0, z) - M.py0) - y0;
const c = new Uint8Array(w * h * 3); for (let r = 0; r < h; r++) c.set(M.data.subarray(((y0 + r) * M.w + x0) * 3, ((y0 + r) * M.w + x0 + w) * 3), r * w * 3);
const dot = (x, y, col, s = 1) => { for (let a = -s; a <= s; a++) for (let b = -s; b <= s; b++) { const X = x + a | 0, Y = y + b | 0; if (X >= 0 && Y >= 0 && X < w && Y < h) c.set(col, (Y * w + X) * 3); } };
const P = p => [tx(p.lon, z) - M.px0 - x0, ty(p.lat, z) - M.py0 - y0];
const col = { easy: [40, 200, 60], intermediate: [40, 90, 255], advanced: [20, 20, 20], expert: [20, 20, 20], freeride: [255, 120, 0] };
for (const e of E) { const t = e.tags || {}, g = e.geometry; if (!g) continue;
  let cc = null, s = 1; if (t.aerialway) { cc = [255, 30, 30]; s = 2; } else if (t['piste:type'] === 'downhill') cc = col[t['piste:difficulty']] || [255, 0, 255]; else if (t.building) cc = [255, 230, 0]; else if (t.landuse === 'winter_sports') cc = [0, 255, 255];
  if (!cc) continue;
  for (let i = 1; i < g.length; i++) { const [ax, ay] = P(g[i - 1]), [bx, by] = P(g[i]), n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let k = 0; k <= n; k++) dot(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, cc, s); } }
encode(c, w, h, out, 'rgb24', ['-q:v', '3']); console.log(w, h);
