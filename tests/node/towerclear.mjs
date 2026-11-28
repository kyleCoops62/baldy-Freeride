// Lift tower vs passing chairs (v44, plain node, no game): every chair passes the tower's sheave trains along the line (z), so the
// chair's cross-section (x,y), rolled +-LIFT_SWING roll (0.12 rad) about the grip, plus seated riders (heads ~0.95 m over the seat),
// must not cross any part of the tower. The chair's hanger side (+x) is drawn outboard on both ropes (24_lifts liftHx); only the rope's
// top, where the grip's jaw closes over it, is shared with the sheave liners.
//   node tests/node/towerclear.mjs [lift/lift_tower.json]
import fs from 'fs';
// v83: models are meshopt-compressed and quantized, so read them with three's GLTFLoader + MeshoptDecoder (positions in world space)
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; import * as THREE from 'three';
globalThis.ProgressEvent = globalThis.ProgressEvent || class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } }; // three's FileLoader reads the data-URI buffer via fetch
const load = async f => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const g = await L.parseAsync(fs.readFileSync(f, 'utf8'), ''); g.scene.updateMatrixWorld(true); const out = [], v = new THREE.Vector3();
  g.scene.traverse(o => { if (!o.isMesh) return; let top = o; while (top.parent && top.parent !== g.scene) top = top.parent; const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); out.push({ x: v.x, y: v.y, z: v.z, m: o.material.name, n: top.name }); } });
  const nodes = {}; g.scene.traverse(o => { if (o.name) nodes[o.name] = { translation: o.position.toArray() }; }); return { pts: out, nodes }; };
const T = await load(process.argv[2] || 'lift/lift_tower.json'), C = await load('lift/lift_chair.json');
const cy = T.nodes.cable_L.translation[1], sx = 2.4 / Math.abs(T.nodes.cable_L.translation[0]), GAP = 2.4;
// chair cross-section: x range per 5 cm y bin (grip at the rope: y = 0), riders on the seat (SeatPad top), roll in steps
const bins = new Map(), add = (x, y) => { const k = Math.floor(y / 0.05); const b = bins.get(k) || [1e9, -1e9]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); bins.set(k, b); };
const seatTop = Math.max(...C.pts.filter(p => p.m === 'SeatPad' && p.z > 0.25 && Math.abs(p.x) < 1.15).map(p => p.y)); // cushion top (front edge)
const shape = []; for (const p of C.pts) shape.push([p.x, p.y]); for (let x = -1.1; x <= 1.1; x += 0.05) for (let y = seatTop; y <= seatTop + 0.95; y += 0.05) shape.push([x, y]);
for (let r = -0.12; r <= 0.1201; r += 0.04) { const c = Math.cos(r), s = Math.sin(r); for (const [x, y] of shape) add(x * c - y * s, x * s + y * c); }
let bad = 0, worst = 0, where = ''; const M = 0.03; // 3 cm margin
for (const p of T.pts) { const x = p.x * sx, y = p.y - cy; for (const side of [-1, 1]) { const lx = x - side * GAP;
  if (Math.abs(lx) < 0.06 && y > -0.03) continue; // the rope's top: the grip jaw rides over the liners there
  const b = bins.get(Math.floor(y / 0.05)); if (!b) continue; const c = side * lx; /* chair-local x: its +x (hanger) points outboard */ const m = y > -0.2 ? 0.01 : M; /* the grip passes the sheave liners by a couple of cm, like the real thing */ const d = Math.min(c - (b[0] - m), (b[1] + m) - c); if (d > 0) { bad++; if (d > worst) { worst = d; where = `${p.n}/${p.m} x ${x.toFixed(2)} y ${p.y.toFixed(2)}`; } } } }
console.log((bad ? 'FAIL ' : 'ok   ') + `tower parts inside a passing chair or rider: ${bad} vertices (worst ${(worst * 100).toFixed(1)} cm in, ${where})`);
process.exit(bad ? 1 : 0);
