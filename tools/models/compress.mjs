// Compress the game's glTF models (v83, tools review): meshopt (EXT_meshopt_compression) with vertex quantization (KHR_mesh_quantization),
// written back as one glTF JSON with the buffer embedded as a data URI (the artifact can't serve .glb/.bin). The game's loader sets the
// meshopt decoder (24_lifts gltfMod; the decoder is a JS module with its wasm inline, so the artifact CSP allows it).
// node tools/models/compress.mjs [files...]   (default: every models/ lift/ park/ car/ .json; the skinned rider is left as it is)
// node tools/models/compress.mjs --lossless rider/bf_rider.json   (Fix list 1.6.4: meshopt with no quantize, reorder, dedup or prune, so every
//   vertex attribute decodes bit-exact and every triangle keeps its place and winding (the index codec may only rotate a triangle's start
//   vertex). For the skinned rider, whose code reads vertex arrays directly. make_rider.py runs it after each export. 7.89 -> 4.58 MB.)
import fs from 'fs'; import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
let files = process.argv.slice(2); const lossless = files.includes('--lossless'); files = files.filter(f => f !== '--lossless');
if (!files.length) for (const d of ['models', 'lift', 'park', 'car']) { const dir = path.join(root, d); if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) files.push(path.join(dir, f)); }
let before = 0, after = 0;
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8'); let j; try { j = JSON.parse(txt); } catch { continue; } if (!j.asset || !j.meshes) continue;
  if ((j.extensionsUsed || []).includes('EXT_meshopt_compression')) { console.log('already', path.basename(f)); continue; }
  const doc = await io.readJSON({ json: j, resources: {} });
  if (!lossless) await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD_\d+|TANGENT)$/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const out = await io.writeJSON(doc, { format: 'json' });
  const bufs = out.json.buffers || []; const keys = Object.keys(out.resources);
  bufs.forEach((b, i) => { const u = b.uri; const data = out.resources[u] ?? out.resources[keys[i]]; if (data) b.uri = 'data:application/octet-stream;base64,' + Buffer.from(data).toString('base64'); });
  for (const im of out.json.images || []) if (im.uri && out.resources[im.uri]) { im.uri = 'data:' + (im.mimeType || 'image/png') + ';base64,' + Buffer.from(out.resources[im.uri]).toString('base64'); }
  const s = JSON.stringify(out.json); before += txt.length; after += s.length;
  fs.writeFileSync(f, s); console.log(path.relative(root, f), (txt.length / 1e6).toFixed(2), '->', (s.length / 1e6).toFixed(2), 'MB');
}
console.log('total', (before / 1e6).toFixed(1), '->', (after / 1e6).toFixed(1), 'MB');
