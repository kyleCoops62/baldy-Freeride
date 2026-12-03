// Freeride feel loop, scoring side: turns feel_ride.mjs telemetry into the same numbers measured on the athlete footage
// (tools/feel/targets.json) and prints PASS/FAIL per check. node tools/feel/feel_score.mjs <outDir> [scenario_cam ...] [--json]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), dir = args[0], asJson = args.includes('--json');
const T = JSON.parse(fs.readFileSync(path.join(here, 'targets.json'), 'utf8'));
const files = (args.slice(1).filter(a => !a.startsWith('--')).map(n => n + '.json')).concat([]);
const list = files.length ? files : fs.readdirSync(dir).filter(f => /^[a-z]+_[a-z]+\.json$/.test(f));
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const r1 = x => Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function turns(rec, SH) {
  const R = rec.filter(r => r.g && !r.cr && r.t > 1.2); if (R.length < 30) return null;
  // edge changes = ski edge sign flips (with hysteresis so chatter at flat skis doesn't count)
  const flips = []; let sg = 0; for (const r of R) { const s = r.edge > 6 ? 1 : r.edge < -6 ? -1 : 0; if (s && s !== sg) { if (sg) flips.push(r.t); sg = s; } }
  const half = flips.slice(1).map((t, i) => t - flips[i]);
  // per turn (between two flips): apex = frame of peak |edge|; measure the body there
  const ap = []; for (let i = 0; i + 1 < flips.length; i++) { const seg = R.filter(r => r.t > flips[i] && r.t < flips[i + 1]); if (seg.length < 5) continue; const a = seg.reduce((m, r) => Math.abs(r.edge) > Math.abs(m.edge) ? r : m, seg[0]);
    const k = R.indexOf(a), b0 = R[Math.max(0, k - 3)], b1 = R[Math.min(R.length - 1, k + 3)], w = wrap(b1.hd - b0.hd) / Math.max(1e-3, b1.t - b0.t);
    const s = -Math.sign(a.edge); /* ski edge + = tipped toward -s */ const hand = a.hands ? (a.hands[0][0] + a.hands[1][0]) / 2 : NaN, handUp = a.hands ? (a.hands[0][2] + a.hands[1][2]) / 2 : NaN;
    ap.push({ t: a.t, sp: a.sp, edge: Math.abs(a.edge), incl: a.incl * s, chI: a.chI * s, ang: (a.incl - a.chI) * s, R: a.sp / Math.max(0.02, Math.abs(w)), latG: a.sp * Math.abs(w) / 9.81, hipH: a.hipH, counter: (a.shY - a.skiYaw) * -s, hand, handUp, chF: a.chF ?? NaN, skF: Math.max(...seg.map(r => r.skF ?? NaN).filter(Number.isFinite)) }); }
  // edge change time: from 50% of the last turn's peak edge on one side to 50% of the next peak on the other
  const ect = []; for (let i = 0; i + 1 < ap.length; i++) { const A = ap[i], B = ap[i + 1], seg = R.filter(r => r.t >= A.t && r.t <= B.t); const lo = seg.find(r => Math.abs(r.edge) < 0.5 * A.edge), hi = seg.find(r => lo && r.t > lo.t && Math.sign(r.edge) !== Math.sign(lo.edge || 1) && Math.abs(r.edge) > 0.5 * B.edge); if (lo && hi) ect.push(hi.t - lo.t); }
  // turn-in: from an edge flip until the new turn's yaw rate reaches 70% of its peak (how fast the new arc bites)
  const tin = []; for (let i = 0; i < flips.length; i++) { const nx = flips[i + 1] ?? Infinity, seg = R.filter(r => r.t >= flips[i] && r.t < nx); if (seg.length < 5 || nx === Infinity) continue; const pk = Math.max(...seg.map(r => Math.abs(r.yr))); const hit = seg.find(r => Math.abs(r.yr) >= 0.7 * pk && Math.sign(r.yr) === Math.sign(seg.at(-1).yr)); if (hit) tin.push(hit.t - flips[i]); }
  // hips rise through the crossover and sink into the arc: hip height at apex vs at the flip
  const standH = SH || Math.max(...R.map(r => r.hipH)); const hipX = flips.map(t => { const r = R.find(q => q.t >= t); return r ? r.hipH : NaN; });
  // pole plant: plant start relative to the next edge flip (negative = before the flip, as real skiers do)
  const plants = []; for (let i = 1; i < R.length; i++) if (R[i].pole >= 0 && R[i - 1].pole < 0) plants.push(R[i].t); const plantLead = plants.map(t => { const f = flips.find(x => x > t - 0.6); return f !== undefined ? t - f : NaN; });
  return { n: ap.length, halfTurn: med(half), turnIn: med(tin), edgeChange: med(ect), speed: med(ap.map(a => a.sp)), radius: med(ap.map(a => a.R)), latG: med(ap.map(a => a.latG)), edge: med(ap.map(a => a.edge)), incl: med(ap.map(a => a.incl)), angulation: med(ap.map(a => a.ang)), counter: med(ap.map(a => a.counter)), chestFall: med(ap.map(a => a.chF)), skiSwing: med(ap.map(a => a.skF)),
    hipApex: med(ap.map(a => a.hipH)) / standH, hipCross: med(hipX) / standH, handFwd: med(ap.map(a => a.hand)), handUp: med(ap.map(a => a.handUp)), plantsPerTurn: plants.length / Math.max(1, flips.length), plantLead: med(plantLead), standH };
}
function airs(rec, SH) {
  const out = []; let i = 0; const standH = SH || Math.max(...rec.filter(r => r.g).map(r => r.hipH));
  while (i < rec.length) { if (rec[i].g) { i++; continue; } const a = i; while (i < rec.length && !rec[i].g) i++; const b = i; if (b >= rec.length) break; const air = rec[b].t - rec[a].t; if (air < 0.35) continue;
    if (rec.slice(Math.max(1, a - 2), b + 1).some((r, j) => Math.hypot(r.x - rec[Math.max(0, a - 2) + j].x, r.z - rec[Math.max(0, a - 2) + j].z) > 3)) continue; /* v92: the harness teleported the rider into or during this air (next cliff): not a real drop */
    const seg = rec.slice(a, b), y0 = rec[a].y, yl = rec[b].y, drop = y0 - yl; const vyL = rec[b - 1].vy; const midA = seg[Math.floor(seg.length * 0.5)];
    const k2 = rec.findIndex((r, j) => j > b && !r.g), k3 = k2 < 0 ? -1 : rec.findIndex((r, j) => j > k2 && r.g);
    const hopT = k2 < 0 ? 9 : rec[k2].t - rec[b].t, hopLen = k2 < 0 ? 0 : (k3 < 0 ? 9 : rec[k3].t - rec[k2].t);
    const bounce = hopT < 0.5 && hopLen < 0.35 ? 1 : 0; /* a short hop right after touchdown = bounced off the landing (a real next cliff is a long air, not a bounce) */
    const tp = rec.find((r, j) => j > b && Math.hypot(r.x - rec[j - 1].x, r.z - rec[j - 1].z) > 3); /* v92: the harness teleported the rider (next cliff) */
    const tEnd = Math.min(bounce ? rec[b].t + 1.5 : Math.min(rec[b].t + 1.5, hopT < 9 ? rec[k2].t : 1e9), tp ? tp.t : 1e9);
    const after = rec.filter(r => r.t >= rec[b].t && r.t < tEnd); const low = after.reduce((m, r) => r.hipH < m.hipH ? r : m, after[0] || rec[b]);
    const rec90 = after.find(r => r.t > low.t && r.hipH > 0.9 * standH); const cut = tEnd < rec[b].t + 1.5 && !rec90; /* rode off the next drop before standing up */
    const pre = seg.filter(r => r.t > rec[b].t - 0.25); // the last 0.25 s before touchdown: legs reaching for the snow
    
    out.push({ t: rec[a].t, air, stuck: 1 - bounce, drop, vyLand: vyL, crashed: after.some(r => r.cr), hipAirMid: midA.hipH / standH, hipPreLand: med(pre.map(r => r.hipH)) / standH, handFwdAir: midA.hands ? (midA.hands[0][0] + midA.hands[1][0]) / 2 : NaN, handUpAir: midA.hands ? (midA.hands[0][2] + midA.hands[1][2]) / 2 : NaN,
      landMin: low.hipH / standH, tToMin: (after.find(r => r.hipH <= low.hipH + 0.02 * standH) || low).t - rec[b].t, /* v93: first time within 2% of the bottom (a hard landing that sits pinned at the deepest crouch read as late) */ recover: rec90 ? rec90.t - rec[b].t : cut ? NaN : 9 }); }
  return out;
}
const check = (v, t) => { if (!t || v === null || !Number.isFinite(v)) return '  -  '; return v >= t[0] && v <= t[1] ? 'PASS ' : 'FAIL '; };
const report = {};
for (const f of list) {
  const D = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); const key = D.name, tg = T[key] || {};
  const SH = D.leg ? (T.standK || 0.94) * D.leg : 0; /* v92: one fixed yardstick (the rider's relaxed standing height from the leg length), not each run's tallest frame: a powder run that never stands up was being scored against its own crouch */
  const tu = turns(D.rec, SH), ai = airs(D.rec, SH); report[f] = { fps: D.fps, turns: tu, airs: ai };
  if (asJson) continue;
  console.log(`\n== ${f}  fps ${D.fps.fps} (1% ${D.fps.low1}) drops ${D.fps.drops ?? '-'}  ${tg._src ? '[' + tg._src + ']' : ''}`);
  let pass = 0, n = 0;
  const row = (k, v, t) => { const c = check(v, t); if (c.trim() !== '-') { n++; if (c === 'PASS ') pass++; } console.log(`  ${c} ${k.padEnd(14)} ${String(r1(v)).padStart(7)}   target ${t ? t.join('..') : '-'}`); };
  if (tu) for (const k of Object.keys(tu)) if (k !== 'standH') row(k, tu[k], tg[k]);
  ai.forEach((a, j) => { console.log(`  air ${j + 1}: ${r1(a.air)} s, drop ${r1(a.drop)} m, land vy ${r1(a.vyLand)}${a.crashed ? ' CRASH' : ''}`); for (const k of ['stuck', 'hipAirMid', 'hipPreLand', 'handFwdAir', 'handUpAir', 'landMin', 'tToMin', 'recover']) row('  ' + k, a[k], (T.landing || {})[k]); });
  row('fps', D.fps.fps, [58, 999]); console.log(`  score ${pass}/${n}`);
}
if (asJson) console.log(JSON.stringify(report, null, 1));
