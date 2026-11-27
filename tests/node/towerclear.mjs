// Lift tower vs passing chairs (v44, plain node, no game): every chair passes the tower's sheave trains along the line (z), so the
// chair's cross-section (x,y), rolled +-LIFT_SWING roll (0.12 rad) about the grip, plus seated riders (heads ~0.95 m over the seat),
// must not cross any part of the tower. The chair's hanger side (+x) is drawn outboard on both ropes (24_lifts liftHx); only the rope's
// top, where the grip's jaw closes over it, is shared with the sheave liners.
//   node tests/node/towerclear.mjs [lift/lift_tower.json]
import fs from 'fs';
const load = f => { const g = JSON.parse(fs.readFileSync(f)), buf = Buffer.from(g.buffers[0].uri.split(',')[1], 'base64'), out = [];
  g.nodes.forEach(n => { if (n.mesh == null) return; for (const p of g.meshes[n.mesh].primitives) { const a = g.accessors[p.attributes.POSITION], bv = g.bufferViews[a.bufferView], o = (bv.byteOffset || 0) + (a.byteOffset || 0), st = bv.byteStride || 12;
    for (let i = 0; i < a.count; i++) out.push({ x: buf.readFloatLE(o + i * st), y: buf.readFloatLE(o + i * st + 4), z: buf.readFloatLE(o + i * st + 8), m: g.materials[p.material].name, n: n.name }); } });
  return { pts: out, nodes: Object.fromEntries(g.nodes.map(n => [n.name, n])) }; };
const T = load(process.argv[2] || 'lift/lift_tower.json'), C = load('lift/lift_chair.json');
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
