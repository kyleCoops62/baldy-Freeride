// debug view: hillshade of world/world_dem.png (decoded through ffmpeg) -> out.jpg, downsampled by s
import { encode } from './tiles.mjs'; import { execFileSync } from 'child_process'; import fs from 'fs';
const J = JSON.parse(fs.readFileSync('world/world.json')), s = +(process.argv[3] || 4), out = process.argv[2];
const raw = new Uint8Array(execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'world/world_dem.png', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 }));
const e = (i, j) => { const k = (j * J.nx + i) * 4; return (raw[k] * 256 + raw[k + 1]) / 10; };
const w = Math.floor(J.nx / s), h = Math.floor(J.nz / s), o = new Uint8Array(w * h * 3);
for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const I = i * s, K = j * s, gx = (e(I + s, K) - e(I - s, K)) / (20 * s), gz = (e(I, K + s) - e(I, K - s)) / (20 * s);
  const l = Math.max(0, (gx * 0.6 + gz * 0.6 + 1) / Math.hypot(gx, gz, 1) / 1.5), el = (e(I, K) - J.min) / (J.max - J.min);
  const k = (j * w + i) * 3; o[k] = Math.min(255, 255 * l * (0.5 + 0.5 * el)); o[k + 1] = Math.min(255, 255 * l * (0.6 + 0.4 * el)); o[k + 2] = Math.min(255, 255 * l * 0.7 + 60 * el); }
encode(o, w, h, out, 'rgb24', ['-q:v', '3']); console.log(w, h);
