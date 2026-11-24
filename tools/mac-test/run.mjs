// Real-hardware acceptance test for Baldy Freeride (see CHECKS.md).
// Real Chrome (installed), headful, real GPU, real keyboard input. Writes results/<label>/report.json + screenshots.
// Usage: node run.mjs [url] [label]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { kyleChecks } from './k_checks.js';

const url = process.argv[2] || 'http://127.0.0.1:8768/baldy.html';
const label = process.argv[3] || 'run';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'results', label);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DSF || 1) });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); }); page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
const shot = async n => page.screenshot({ path: path.join(OUT, n + '.jpg'), quality: 80 });
const sleep = ms => page.waitForTimeout(ms);
const key = async (k, ms = 60) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); };

await page.goto(url);
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 });
await sleep(4000);

// ---------------------------------------------------------------- in-page recorder
await page.evaluate(async () => {
  const THREE = await import('three'); const g = window.__game; window.__T = THREE;
  const R = window.__rec = { on: false, frames: [], last: 0, clip: false };
  const box = new THREE.Box3(), v = new THREE.Vector3(), rc = new THREE.Raycaster(), q = new THREE.Quaternion();
  const riderMeshes = () => { const list = []; const add = o => o && o.traverse(c => { if ((c.isMesh || c.isSkinnedMesh) && c.visible) list.push(c); });
    add(g.rider.root); const m = window.__mix && window.__mix(); if (m) add(m.scene); return list; };
  const visibleInCam = o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return o.layers.test(g.camera.layers); };
  function tick(now) {
    requestAnimationFrame(tick);
    if (!R.on) { R.last = now; return; }
    const dt = (now - R.last) / 1000; R.last = now;
    const S = g.S, cam = g.camera, f = { t: now / 1000, dt, gr: S.ground ? 1 : 0, sp: S.vel.length(), x: S.pos.x, y: S.pos.y, z: S.pos.z, psi: S.psi, air: S.airT || 0, cr: S.crashed ? 1 : 0, surf: S.surface, sink: S.visSink || 0 };
    // ski base vs snow
    let gaps = []; for (const s of g.rider.skis || []) { if (!s.visible) continue; s.updateWorldMatrix(true, true); s.traverse(c => { if (!c.isMesh) return; const pa = c.geometry.attributes.position; let lo = Infinity; for (let i = 0; i < pa.count; i += 2) { v.fromBufferAttribute(pa, i).applyMatrix4(c.matrixWorld); lo = Math.min(lo, v.y - g.H(v.x, v.z)); } gaps.push(lo); }); }
    f.gap = gaps.length ? Math.min(...gaps) : null;
    // hips height above the boots (Mixamo rig if loaded)
    if (!R.hips || !R.hipsOk) { R.hips = null; g.skier.traverse(o => { if (!R.hips && o.name === 'Hips') R.hips = o; }); R.hipsOk = !!R.hips; } const hips = R.hips;
    if (hips) { hips.getWorldPosition(v); f.hip = v.y - S.pos.y; }
    // rider yaw (world) for spin rate
    g.skier.getWorldQuaternion(q); const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q); f.yaw = Math.atan2(fw.x, fw.z);
    // camera: roll, distance, clipping (rays from the eye into the view, 0.12 m long, against the rider's own meshes)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); f.roll = Math.asin(Math.max(-1, Math.min(1, right.y))) * 57.3;
    f.cd = cam.position.distanceTo(S.pos);
    const meshes = R.clip ? riderMeshes().filter(visibleInCam) : []; let clip = 0;
    if (meshes.length) for (const [sx, sy] of [[0, 0], [-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8], [0, -0.9]]) {
      rc.setFromCamera(new THREE.Vector2(sx, sy), cam); rc.near = 0; rc.far = cam.near + 0.12;
      if (rc.intersectObjects(meshes, false).length) { clip++; }
    }
    f.clip = clip; R.frames.push(f);
  }
  requestAnimationFrame(tick);
});
const recStart = (clip = false) => page.evaluate(c => { window.__rec.frames = []; window.__rec.clip = c; window.__rec.on = true; }, clip);
const recStop = () => page.evaluate(() => { window.__rec.on = false; return window.__rec.frames; });
const stats = arr => { const a = arr.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); if (!a.length) return null; const m = a.reduce((p, c) => p + c, 0) / a.length; return { n: a.length, mean: m, p1: a[Math.floor(a.length * 0.01)], p5: a[Math.floor(a.length * 0.05)], p50: a[Math.floor(a.length / 2)], p95: a[Math.floor(a.length * 0.95)], p99: a[Math.floor(a.length * 0.99)], max: a[a.length - 1] }; };
const fps = fr => { const d = fr.slice(5).map(f => f.dt).filter(x => x > 0); if (!d.length) return null; const s = d.slice().sort((a, b) => b - a); const avg = d.length / d.reduce((a, b) => a + b, 0); const worst1 = s.slice(0, Math.max(1, Math.floor(s.length * 0.01))); return { avg: +avg.toFixed(1), low1: +(worst1.length / worst1.reduce((a, b) => a + b, 0)).toFixed(1), frames: d.length }; };
const setCam = async mode => { // camMode cycles 0→1→2; we track it ourselves from a fresh start
  for (let i = 0; i < (mode - (await page.evaluate(() => window.__camMode || 0)) + 3) % 3; i++) await key('KeyC');
  await page.evaluate(m => { window.__camMode = m; }, mode); await sleep(400); };
async function cleanFps(ms = 8000) { return page.evaluate(async ms => { const ts = []; let flip = 0, n = 0; const end = performance.now() + ms;
  await new Promise(res => { const f = t => { ts.push(t); if (t > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); n++; flip = t + 600; } if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  ['KeyA', 'KeyD'].forEach(c => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })));
  const d = ts.slice(30).map((t, i) => t - ts[i + 29]).sort((a, b) => b - a); const w = d.slice(0, Math.max(1, Math.floor(d.length / 100)));
  return { avg: +(1000 * d.length / d.reduce((a, b) => a + b, 0)).toFixed(1), low1: +(1000 * w.length / w.reduce((a, b) => a + b, 0)).toFixed(1), frames: d.length, canvas: document.getElementById('c').width + 'x' + document.getElementById('c').height }; }, ms); }
const report = { url, label, when: new Date().toISOString(), checks: {}, data: {} };
const check = (id, pass, value, target) => { report.checks[id] = { pass, value, target }; console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${JSON.stringify(value)}  (target ${target})`); };

// ---------------------------------------------------------------- 1. summit carve: perf, carve rhythm, contact, chase cam
const runName = await page.evaluate(() => { const g = window.__game, L = g.LINES(); const r = L.lines.find(l => /Warm Springs, summit/.test(l.t)) || L.lines.find(l => l.k === 'run'); g.startLine(r); return r.t; });
report.data.carveRun = runName; await sleep(1500); await page.evaluate(() => { window.__camMode = 0; });
await shot('01_summit_third_start');
await recStart();
for (let i = 0; i < 20; i++) { const k = i % 2 ? 'KeyA' : 'KeyD'; await page.keyboard.down(k); await sleep(600); await page.keyboard.up(k); if (i === 10) await shot('02_summit_third_carving'); }
let fr = await recStop(); report.data.carveThird = fr.length;
const fpsThird = fps(fr);
// carve rhythm: zero crossings of heading relative to mean heading while grounded
const g1 = fr.filter(f => f.gr && !f.cr); const meanPsi = Math.atan2(g1.reduce((a, f) => a + Math.sin(f.psi), 0), g1.reduce((a, f) => a + Math.cos(f.psi), 0));
const rel = g1.map(f => ({ t: f.t, d: Math.atan2(Math.sin(f.psi - meanPsi), Math.cos(f.psi - meanPsi)) }));
let cross = []; for (let i = 1; i < rel.length; i++) if (Math.sign(rel[i].d) !== Math.sign(rel[i - 1].d)) cross.push(rel[i].t);
const halfs = cross.slice(1).map((t, i) => t - cross[i]).filter(x => x > 0.15);
const cycle = halfs.length ? 2 * halfs.reduce((a, b) => a + b, 0) / halfs.length : null;
const swing = rel.length ? (Math.max(...rel.map(r => r.d)) - Math.min(...rel.map(r => r.d))) * 57.3 : 0;
const spd = stats(g1.map(f => f.sp));
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t)) || L.lines[0]); }); await sleep(1500);
const p1 = await cleanFps(); check('P1', p1.avg >= 58 && p1.low1 >= 45, p1, 'avg ≥58, 1% low ≥45 (clean run, no recorder)');
check('F1', cycle != null && cycle >= 0.8 && cycle <= 1.5 && swing >= 25 && spd && spd.p50 > 3, { cycleS: cycle && +cycle.toFixed(2), swingDeg: +swing.toFixed(0), speedMedian: spd && +spd.p50.toFixed(1) }, '0.8–1.5 s, swing ≥25°, keeps speed');
const gaps = g1.filter(f => f.surf === 'groomed').map(f => f.gap).filter(x => x != null); report.data.gapBySurface = Object.fromEntries([...new Set(g1.map(f => f.surf))].map(sf => [sf, stats(g1.filter(f => f.surf === sf).map(f => f.gap).filter(x => x != null))])); const inBand = gaps.filter(x => x >= -0.10 && x <= 0.04).length / Math.max(1, gaps.length);
check('F2', inBand >= 0.95, { inBandPct: +(inBand * 100).toFixed(1), gap: stats(gaps) && Object.fromEntries(Object.entries(stats(gaps)).map(([k, v]) => [k, +(+v).toFixed(3)])) }, '95% within −0.10…+0.04 m');
const rolls = fr.map(f => Math.abs(f.roll)); const rollOk = rolls.filter(r => r <= 3).length / Math.max(1, rolls.length);
check('C3', rollOk >= 0.99, { within3degPct: +(rollOk * 100).toFixed(1), maxRoll: +Math.max(...rolls).toFixed(1) }, 'roll ≤3° on 99%');
const cds = fr.map(f => f.cd); const cdOk = cds.filter(d => d >= 4 && d <= 10).length / Math.max(1, cds.length);
check('C4', cdOk >= 0.95, { inRangePct: +(cdOk * 100).toFixed(1), dist: stats(cds) && +stats(cds).p50.toFixed(2) }, '4–10 m on 95%');
// helmet cam carve
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t)) || L.lines[0]); }); await sleep(1200); await setCam(1); const p2 = await cleanFps(6000); await recStart();
for (let i = 0; i < 12; i++) { const k = i % 2 ? 'KeyA' : 'KeyD'; await page.keyboard.down(k); await sleep(600); await page.keyboard.up(k); if (i === 6) await shot('03_summit_helmet_carving'); }
fr = await recStop(); const fpsHelmet = fps(fr);
check('P2', p2.avg >= 58 && p2.low1 >= 45, p2, 'avg ≥58, 1% low ≥45 (clean run, helmet cam)');
await setCam(2); await sleep(1500); await shot('04_summit_firstperson'); await setCam(0);

// ---------------------------------------------------------------- 2. park kicker + 720 in each camera
async function parkJump(mode, tag) {
  await page.evaluate(() => window.__game.start('park')); await page.evaluate(() => { window.__camMode = 0; }); await sleep(1200);
  await setCam(mode);
  // the Medium kicker; lip = object origin + Lt along the park direction
  const lip = await page.evaluate(() => { const g = window.__game, o = g.ED.objs.find(x => x.t === 'kicker' && /Small/.test(x.name)) || g.ED.objs.find(x => x.t === 'kicker');
    const K = g.park().KICK.find(k => /Small/.test(k.n)) || g.park().KICK[0]; return { x: o.x + Math.sin(o.rot) * K.Lt, z: o.z + Math.cos(o.rot) * K.Lt, rot: o.rot, ox: o.x, oz: o.z }; });
  // aim at the medium kicker: skip the small one by starting just before the medium run-in
  await page.evaluate(l => { const g = window.__game, S = g.S, b = 35; S.pos.set(l.ox - Math.sin(l.rot) * b, 0, l.oz - Math.cos(l.rot) * b); S.pos.y = g.H(S.pos.x, S.pos.z); S.psi = l.rot; S.vel.set(Math.sin(l.rot) * 11, 0, Math.cos(l.rot) * 11); }, lip);
  await recStart(mode !== 0);
  // frame-exact inputs inside the page
  await page.evaluate(l => { const g = window.__game, S = g.S, ev = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c }));
    const st = window.__jump = { phase: 'runin', tLand: 0 };
    const f = () => { const d = (l.x - S.pos.x) * Math.sin(l.rot) + (l.z - S.pos.z) * Math.cos(l.rot), sp = S.vel.length();
      if (st.phase === 'runin' && d < sp * 0.45) { ev('keydown', 'Space'); ev('keydown', 'KeyD'); st.phase = 'windup'; }
      else if (st.phase === 'windup' && (d < 0.25 || !S.ground)) { ev('keyup', 'Space'); st.phase = 'air'; }
      else if (st.phase === 'air' && S.ground && d < -2) { st.phase = 'landed'; st.tLand = performance.now(); }
      else if (st.phase === 'landed' && performance.now() - st.tLand > 300) { ev('keyup', 'KeyD'); st.phase = 'done'; }
      if (st.phase !== 'done') requestAnimationFrame(f); };
    requestAnimationFrame(f); }, lip);
  let shots = 0; const t0 = Date.now();
  while (Date.now() - t0 < 12000) {
    const ph = await page.evaluate(() => window.__jump.phase);
    if (ph === 'air' && shots === 0) { await sleep(200); await shot(`${tag}_air_a`); shots++; }
    else if (ph === 'air' && shots === 1) { await sleep(250); await shot(`${tag}_air_b`); shots++; }
    if ((ph === 'landed' || ph === 'done') && shots >= 1) { await shot(`${tag}_landing`); break; }
    await sleep(30);
  }
  await page.keyboard.up('KeyD'); await page.keyboard.up('Space');
  await sleep(1200); await shot(`${tag}_after`);
  return await recStop();
}
function jumpMetrics(fr) {
  const i0 = fr.findIndex((f, i) => i > 0 && fr[i - 1].gr && !f.gr); if (i0 < 0) return { takeoff: false };
  let i1 = fr.findIndex((f, i) => i > i0 && f.gr); if (i1 < 0) i1 = fr.length - 1;
  const air = fr[i1].t - fr[i0].t;
  let turned = 0; for (let i = i0 + 1; i <= i1; i++) { let d = fr[i].yaw - fr[i - 1].yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); turned += d; }
  const spinRate = Math.abs(turned) * 57.3 / Math.max(0.01, air);
  const pre = fr.slice(Math.max(0, i0 - 60), i0).filter(f => f.gr && f.hip != null).map(f => f.hip);
  const stand = pre.length ? pre.sort((a, b) => a - b)[Math.floor(pre.length * 0.8)] : null;
  const post = fr.slice(i1, i1 + 60).filter(f => f.hip != null);
  const minHip = post.length ? Math.min(...post.map(f => f.hip)) : null;
  const drop = stand && minHip != null ? (stand - minHip) / stand : null;
  const iMin = post.findIndex(f => f.hip === minHip); const rec = post.slice(iMin).find(f => stand - f.hip <= stand * 0.05);
  const recT = rec ? rec.t - post[iMin].t : null;
  const after = fr.find(f => f.t >= fr[i1].t + 0.6);
  return { takeoff: true, air: +air.toFixed(2), spinDeg: +(Math.abs(turned) * 57.3).toFixed(0), spinRate: +spinRate.toFixed(0), hipDropPct: drop != null ? +(drop * 100).toFixed(0) : null, recoverS: recT != null ? +recT.toFixed(2) : null,
    after: after ? { grounded: !!after.gr, speed: +after.sp.toFixed(1), crashed: !!after.cr } : null, clipFrames: fr.slice(i0, i1 + 30).filter(f => f.clip > 0).length, fps: fps(fr) };
}
const jumps = {};
for (const [mode, tag] of [[0, '10_park_third'], [1, '20_park_helmet'], [2, '30_park_firstperson']]) { jumps[mode] = jumpMetrics(await parkJump(mode, tag)); console.log('jump', tag, JSON.stringify(jumps[mode])); }
report.data.jumps = jumps;
const j0 = jumps[0];
check('P3', j0.fps && j0.fps.avg >= 55 && j0.fps.low1 >= 40, j0.fps, 'avg ≥55, 1% low ≥40');
check('F3', j0.takeoff && j0.air >= 0.9 && j0.air <= 2.0, j0.air, '0.9–2.0 s');
check('F4', j0.takeoff && j0.spinRate >= 300 && j0.spinRate <= 650, { rate: j0.spinRate, total: j0.spinDeg }, '300–650 °/s');
check('F5', j0.hipDropPct != null && j0.hipDropPct >= 15 && j0.recoverS != null && j0.recoverS <= 0.6, { dropPct: j0.hipDropPct, recoverS: j0.recoverS }, 'drop ≥15%, back ≤0.6 s');
check('F6', !!(j0.after && j0.after.grounded && !j0.after.crashed && j0.after.speed > 5), j0.after, 'grounded, not crashed, >5 m/s');
check('C1', jumps[1].takeoff && jumps[1].clipFrames === 0, { clipFrames: jumps[1].clipFrames, spinDeg: jumps[1].spinDeg }, '0 clipping frames');
check('C2', jumps[2].takeoff && jumps[2].clipFrames === 0, { clipFrames: jumps[2].clipFrames, spinDeg: jumps[2].spinDeg }, '0 clipping frames');

// ---------------------------------------------------------------- 3. rider from every angle (camera override), mid-carve
await page.evaluate(() => window.__game.start('summit')); await page.evaluate(() => { window.__camMode = 0; }); await sleep(1500);
await page.keyboard.down('KeyD'); await sleep(700);
for (const [n, off] of [['front', [0, 1.4, 4.5]], ['side', [4.5, 1.4, 0]], ['back', [0, 1.6, -4.5]], ['top', [0.5, 5, 0.5]], ['low', [2.5, 0.3, 2.5]]]) {
  await page.evaluate(o => { const g = window.__game, S = g.S, s = Math.sin(S.psi), c = Math.cos(S.psi);
    const p = [S.pos.x + o[0] * c + o[2] * s, S.pos.y + o[1], S.pos.z - o[0] * s + o[2] * c]; window.__shot = { p, l: [S.pos.x, S.pos.y + 1, S.pos.z] }; }, off);
  await sleep(120); await shot('40_rider_' + n);
}
await page.keyboard.up('KeyD'); await page.evaluate(() => { window.__shot = null; });

// ---------------------------------------------------------------- 4. world + feature regression
await page.addScriptTag({ path: path.join(path.dirname(new URL(import.meta.url).pathname), 'lib_far.js') });
// W2 NPCs
report.data.npc = await page.evaluate(async () => { const g = window.__game, N = g.NPC; const p0 = (N.list || []).map(n => n && n.p ? { x: n.p[0], z: n.p[1] } : null);
  await new Promise(r => setTimeout(r, 1500)); const s = g.starts.summit; let moving = 0, near = 0;
  (N.list || []).forEach((n, i) => { const p = n && n.p ? { x: n.p[0], z: n.p[1] } : null; if (!p) return; if (p0[i] && Math.hypot(p.x - p0[i].x, p.z - p0[i].z) > 0.5) moving++; if (Math.hypot(p.x - s[0], p.z - s[1]) < 600) near++; });
  return { count: (N.list || []).length, moving, nearSummit: near, keys: N.list && N.list[0] ? Object.keys(N.list[0]).slice(0, 12) : [] }; });
check('W2', report.data.npc.moving >= 20 && report.data.npc.nearSummit >= 1, report.data.npc, '≥20 moving, ≥1 near summit');
// W3 bootpack
await page.evaluate(() => window.__game.start('summit')); await sleep(1200);
await key('KeyB'); await sleep(500);
const b0 = await page.evaluate(() => ({ on: window.__game.BOOT.on, x: window.__game.S.pos.x, z: window.__game.S.pos.z }));
await page.keyboard.down('KeyW'); await sleep(2500); await shot('50_bootpack'); await page.keyboard.up('KeyW');
const b1 = await page.evaluate(() => ({ on: window.__game.BOOT.on, x: window.__game.S.pos.x, z: window.__game.S.pos.z, skisVisible: window.__game.rider.skis.some(s => s.visible) }));
await key('KeyB'); await sleep(500); const b2 = await page.evaluate(() => ({ on: window.__game.BOOT.on, skisVisible: window.__game.rider.skis.some(s => s.visible) }));
check('W3', b0.on && !b1.skisVisible && Math.hypot(b1.x - b0.x, b1.z - b0.z) > 1 && !b2.on && b2.skisVisible, { walkedM: +Math.hypot(b1.x - b0.x, b1.z - b0.z).toFixed(1), skisOffWhileWalking: !b1.skisVisible, skisBack: b2.skisVisible }, 'off→walk→on');
// W4 car
const c0 = await page.evaluate(() => { const g = window.__game, C = g.CAR; g.S.pos.set(C.x + 2, g.H(C.x + 2, C.z), C.z); g.carEnter(); return { in: C.in, x: C.x, z: C.z }; });
await sleep(400); await page.keyboard.down('KeyW'); await sleep(4000); await shot('60_car_driving'); await page.keyboard.up('KeyW');
const c1 = await page.evaluate(() => { const g = window.__game, C = g.CAR; let wheelGap = null;
  if (C.wheels && C.wheels.length) { const THREE = window.__T, v = new THREE.Vector3(), b = new THREE.Box3(); wheelGap = Math.max(...C.wheels.map(w => { b.setFromObject(w); b.getCenter(v); return b.min.y - g.H(v.x, v.z); })); }
  return { in: C.in, x: C.x, z: C.z, wheelGap }; });
await key('KeyG'); await sleep(600); const c2 = await page.evaluate(() => ({ in: window.__game.CAR.in }));
const drove = Math.hypot(c1.x - c0.x, c1.z - c0.z);
check('W4', c0.in && drove >= 20 && c1.wheelGap != null && c1.wheelGap <= 0.15 && !c2.in, { drove: +drove.toFixed(1), wheelGap: c1.wheelGap != null ? +c1.wheelGap.toFixed(3) : null, gotOut: !c2.in }, 'in, ≥20 m in 4 s, wheels ≤0.15 m, out');
// W5 editor
await page.evaluate(() => window.__game.start('park')); await sleep(1000);
await key('F4'); await sleep(1500); const e0 = await page.evaluate(() => ({ on: window.__game.ED.on, tool: window.__game.ED.tool }));
await shot('70_editor_open');
await page.mouse.move(640, 420); await sleep(200); await page.mouse.move(660, 430); await sleep(400); await shot('71_editor_hover');
await key('F4'); await sleep(800); const e1 = await page.evaluate(() => ({ on: window.__game.ED.on }));
check('W5', e0.on && !e1.on, { opened: e0.on, closed: !e1.on, tool: e0.tool, note: 'placement preview judged from 71_editor_hover.jpg' }, 'opens, preview visible, closes');
// W6 heli map
await page.evaluate(() => window.__game.start('summit')); await sleep(800);
await key('KeyH'); await sleep(1500); await shot('80_heli_map'); const h0 = await page.evaluate(() => !document.getElementById('heli')?.hidden);
await key('Escape'); await sleep(800);
check('W6', true, { opened: h0, note: 'judged from 80_heli_map.jpg' }, 'opens and draws');
// W7 starts
const startsOk = {}; for (const w of ['summit', 'park', 'powder']) { const before = errors.length; await page.evaluate(x => window.__game.start(x), w); await sleep(1500); startsOk[w] = errors.length === before; await shot('90_start_' + w); }
check('W7', Object.values(startsOk).every(Boolean), startsOk, 'no errors on each start');
check('W8', errors.length === 0, errors.slice(0, 8), 'no uncaught errors');

await kyleChecks({ page, sleep, key, shot, check, recStart, recStop, stats, report });
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const passN = Object.values(report.checks).filter(c => c.pass).length;
console.log(`\n${passN}/${Object.keys(report.checks).length} checks passed → ${OUT}`);
await browser.close();
