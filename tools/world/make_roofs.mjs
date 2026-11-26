// Per-building roofs from the USDA NAIP aerial photo (~0.6 m, public domain): world/roofs.json, one entry per osm.json building
// [r,g,b, kind, ridgeAcross]: kind 0 flat, 1 gable, 2 hip; ridgeAcross 1 = ridge runs along the footprint's SHORT axis.
// How: sample the photo inside the footprint (1 m in from the walls). A pitched roof shows two planes lit differently by the sun,
// so the brightness split across a candidate ridge line is large; a flat roof is even. Gable vs hip: hips also split along the
// other axis near the ends. Colour = median of the brighter plane (the shaded one is darker than the real material).
// node tools/world/make_roofs.mjs   (fetches NAIP 512 m tiles around the buildings, cached in ~/Baldy-Freeride/worlddata/naip_hi)
import fs from 'fs'; import path from 'path'; import { decode } from './tiles.mjs'; import { lonOfX, latOfZ } from './world.mjs';
const O = JSON.parse(fs.readFileSync('world/osm.json')), CACHE = path.join(process.env.HOME, 'Baldy-Freeride', 'worlddata', 'naip_hi'); fs.mkdirSync(CACHE, { recursive: true });
const T = 512, PX = 0.6, N = Math.round(T / PX); // 853 px per tile side (square in metres; NAIP pixels square in degrees are stretched to fit)
const tiles = new Map(); O.bld.forEach((b, i) => { let cx = 0, cz = 0; for (let k = 0; k < b.p.length; k += 2) { cx += b.p[k] / 10; cz += b.p[k + 1] / 10; } cx /= b.p.length / 2; cz /= b.p.length / 2;
  const key = Math.floor(cx / T) + ',' + Math.floor(cz / T); (tiles.get(key) || tiles.set(key, []).get(key)).push(i); });
console.log('buildings', O.bld.length, 'tiles', tiles.size);
async function tileImg(key) { const [i, j] = key.split(',').map(Number), x0 = i * T, z0 = j * T, f = path.join(CACHE, key.replace(',', '_') + '.jpg');
  if (!fs.existsSync(f)) { const bb = [lonOfX(x0 - 8), latOfZ(z0 + T + 8), lonOfX(x0 + T + 8), latOfZ(z0 - 8)];
    for (let a = 0; ; a++) { try { const r = await fetch(`https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=${bb.join(',')}&bboxSR=4326&imageSR=4326&size=${N + 27},${N + 27}&format=jpg&f=image`, { headers: { 'User-Agent': 'Mozilla/5.0 (map builder)' } }); if (!r.ok) throw new Error(r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); break; } catch (e) { if (a > 4) throw e; await new Promise(r => setTimeout(r, 2000 * (a + 1))); } } }
  // the request is square in pixels but not in degrees: ArcGIS widens one axis; read back the real extent from the pixel aspect
  const d = decode(f), w = N + 27, h = d.length / 3 / w; return { d, w, h, x0: x0 - 8, z0: z0 - 8, sx: (T + 16) / w, sz: (T + 16) / h };
}
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function obb(p) { let best = null; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of p) { const u = q[0] * ux + q[1] * uz, v = -q[0] * uz + q[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 }; }
  if (best && best.u1 - best.u0 < best.v1 - best.v0) { const b = best; [b.ux, b.uz] = [-b.uz, b.ux]; [b.u0, b.u1, b.v0, b.v1] = [b.v0, b.v1, -b.u1, -b.u0]; } return best; } // u = long axis
const out = new Array(O.bld.length).fill(null); let k = 0, done = 0; const keys = [...tiles.keys()];
const worker = async () => { while (k < keys.length) { const key = keys[k++], I = await tileImg(key);
  for (const bi of tiles.get(key)) { const b = O.bld[bi], p = []; for (let q = 0; q < b.p.length; q += 2) p.push([b.p[q] / 10, b.p[q + 1] / 10]); const o = obb(p); if (!o) continue;
    const S = [], hu = (o.u1 - o.u0) / 2, hv = (o.v1 - o.v0) / 2, cu = (o.u0 + o.u1) / 2, cv = (o.v0 + o.v1) / 2;
    for (let u = o.u0 + 1; u <= o.u1 - 1; u += 0.6) for (let v = o.v0 + 1; v <= o.v1 - 1; v += 0.6) { const x = u * o.ux - v * o.uz, z = u * o.uz + v * o.ux; if (!inPoly(p, x, z)) continue;
      const px = Math.floor((x - I.x0) / I.sx), py = Math.floor((z - I.z0) / I.sz); if (px < 0 || py < 0 || px >= I.w || py >= I.h) continue; const q = (py * I.w + px) * 3;
      S.push({ du: (u - cu) / hu, dv: (v - cv) / hv, r: I.d[q], g: I.d[q + 1], b: I.d[q + 2], l: I.d[q] * 0.3 + I.d[q + 1] * 0.55 + I.d[q + 2] * 0.15 }); }
    if (S.length < 12) continue;
    const mean = a => a.reduce((s, x) => s + x.l, 0) / Math.max(1, a.length), sd = Math.sqrt(S.reduce((s, x) => s + (x.l - mean(S)) ** 2, 0) / S.length) || 1;
    const splitV = Math.abs(mean(S.filter(s => s.dv < -0.15)) - mean(S.filter(s => s.dv > 0.15))) / sd; // ridge along u (long axis)
    const splitU = Math.abs(mean(S.filter(s => s.du < -0.15)) - mean(S.filter(s => s.du > 0.15))) / sd; // ridge along v (short axis)
    const ends = Math.abs(mean(S.filter(s => s.du < -0.7)) - mean(S.filter(s => Math.abs(s.du) < 0.4))) / sd; // hip ends shade differently
    const pitched = Math.max(splitV, splitU) > (b.a > 400 || ["commercial","retail","hotel","industrial","school"].includes(b.t) ? 1.15 : 0.85), across = splitU > Math.max(1.0, splitV * 2) ? 1 : 0, kind = !pitched ? 0 : (!across && ends > 0.6 ? 2 : 1);
    const L = S.map(s => s.l).sort((a, b) => a - b), cut = L[Math.floor(L.length * 0.4)], bright = S.filter(s => s.l >= cut); // the lit plane / clean flat roof
    const med = c => { const a = bright.map(s => s[c]).sort((x, y) => x - y); return a[a.length >> 1]; };
    out[bi] = [med('r'), med('g'), med('b'), kind, across]; }
  done++; if (done % 20 === 0) process.stdout.write(`${done}/${keys.length} `); } };
await Promise.all(Array.from({ length: 4 }, worker));
fs.writeFileSync('world/roofs.json', JSON.stringify(out));
const c = [0, 0, 0]; let n = 0; for (const r of out) if (r) { c[r[3]]++; n++; } console.log('\nroofs', n, 'of', out.length, 'flat/gable/hip', c);
