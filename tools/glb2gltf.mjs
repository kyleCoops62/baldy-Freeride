// glb → .gltf JSON with the binary buffer embedded as base64 (artifacts can't serve .glb).
// Usage: node tools/glb2gltf.mjs in.glb out.gltf
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
const b = fs.readFileSync(inp);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb');
let p = 12, json = null, bin = null;
while (p < b.length) {
  const len = b.readUInt32LE(p), type = b.readUInt32LE(p + 4), chunk = b.subarray(p + 8, p + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
  if (type === 0x004e4942) bin = chunk;
  p += 8 + len;
}
if (bin) { json.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64'); }
fs.writeFileSync(out, JSON.stringify(json));
console.log(`${out}: ${(fs.statSync(out).size / 1e6).toFixed(2)} MB, nodes: ${json.nodes.map(n => n.name).join(', ')}`);
