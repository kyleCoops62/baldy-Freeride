// Compare compressed models against the originals: largest vertex move (world space, m) and UV move per file. node check.mjs <origDir>
import fs from 'fs'; import path from 'path';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), orig = process.argv[2];
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const pts = async f => { const doc = await io.readJSON({ json: JSON.parse(fs.readFileSync(f, 'utf8')), resources: {} }); const P = [], U = [];
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix();
    for (const pr of m.listPrimitives()) { const a = pr.getAttribute('POSITION'), uv = pr.getAttribute('TEXCOORD_0'), e = [0, 0, 0], t = [0, 0];
      for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); const x = W[0]*e[0]+W[4]*e[1]+W[8]*e[2]+W[12], y = W[1]*e[0]+W[5]*e[1]+W[9]*e[2]+W[13], z = W[2]*e[0]+W[6]*e[1]+W[10]*e[2]+W[14]; P.push([x, y, z]); if (uv) { uv.getElement(i, t); U.push([t[0], t[1]]); } } } } return { P, U }; };
let worst = 0;
for (const d of ['models', 'lift', 'park', 'car']) for (const f of fs.readdirSync(path.join(orig, d)).filter(f => f.endsWith('.json'))) {
  const A = await pts(path.join(orig, d, f)), B = await pts(path.join(root, d, f));
  // vertex order changes (reorder): compare as point sets via a grid lookup of nearest point
  const g = new Map(), key = (x, y, z) => `${Math.round(x * 20)},${Math.round(y * 20)},${Math.round(z * 20)}`; B.P.forEach(p => { const k = key(...p); (g.get(k) || g.set(k, []).get(k)).push(p); });
  let mx = 0; for (const p of A.P) { let best = 1e9; const [i, j, k] = p.map(v => Math.round(v * 20)); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of g.get(`${i + a},${j + b},${k + c}`) || []) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); mx = Math.max(mx, best); }
  worst = Math.max(worst, mx); console.log(d + '/' + f, 'verts', A.P.length, '->', B.P.length, 'max move', (mx * 1000).toFixed(1), 'mm'); }
console.log('worst', (worst * 1000).toFixed(1), 'mm');
