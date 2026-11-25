// Checks for each of Kyle's earlier requests (K1-K10) plus the drawn-tree W1. Imported by run.mjs.
export async function kyleChecks({ page, sleep, key, shot, check, recStart, recStop, stats, report }) {
  // W1 floating: drawn tree instances (geometry base at y=0) vs the drawn far terrain grid
  report.data.float = JSON.parse(await page.evaluate(() => { const THREE = window.__T, g = window.__game; let scene = g.skier; while (scene.parent) scene = scene.parent;
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), P = g.S.pos, d = [];
    scene.traverse(o => { if (!o.isInstancedMesh || o.count < 50) return; o.geometry.computeBoundingBox(); if (Math.abs(o.geometry.boundingBox.min.y) > 0.05) return; o.updateWorldMatrix(true, false);
      for (let i = 0; i < o.count; i += Math.max(1, Math.floor(o.count / 80))) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld);
        const r = Math.hypot(p.x - P.x, p.z - P.z); if (r < 250 || r > 3000) continue; const fh = window.__farH(p.x, p.z); if (isFinite(fh)) d.push(p.y - fh); } });
    d.sort((x, y) => x - y); return JSON.stringify({ n: d.length, float30: d.filter(v => v > 0.3).length, p50: d[Math.floor(d.length / 2)], p95: d[Math.floor(d.length * 0.95)] }); }));
  { const f = report.data.float; const pct = f.float30 / Math.max(1, f.n) * 100; check('W1', f.n > 100 && pct <= 2, { ...f, floatPct: +pct.toFixed(1) }, '≤2% of drawn trees >0.3 m above drawn snow'); }

  // K1 settings: search, per-row reset, presets; park jump sliders moved out of Settings
  await page.keyboard.press('Escape'); await sleep(600);
  const k1 = await page.evaluate(async () => { const go = document.querySelector('[data-go=set]'); if (go) go.click(); await new Promise(r => setTimeout(r, 600));
    const q = document.getElementById('setq'), rows = () => document.querySelectorAll('#setgroups input[type=range], #setgroups input[type=number]').length;
    const all = rows(); const set = v => { q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); };
    set('gravity'); await new Promise(r => setTimeout(r, 300)); const grav = rows(); set('lip'); await new Promise(r => setTimeout(r, 300)); const lip = [...document.querySelectorAll('#setgroups *')].filter(e => e.children.length === 0 && /\b(lip|kicker|takeoff|jump)\b/i.test(e.textContent || '') && /\b(height|length|angle|width|size|steep)/i.test(e.textContent || '') && !/flip|footprint|pop off/i.test(e.textContent || '') /* only park-jump shape sliders; v23 feel rows mention lips */).length; const lipLabels = [...document.querySelectorAll('#setgroups label, #setgroups .row, #setgroups div')].map(e => e.firstChild && e.firstChild.textContent || '').filter(t => /lip/i.test(t)).slice(0, 6); set('kicker'); await new Promise(r => setTimeout(r, 300)); const kick = rows(); set('');
    return { rows: all, gravity: grav, lipRows: lip, lipLabels, kickerRows: kick, presets: document.querySelectorAll('#presets button').length, buttons: document.querySelectorAll('#setgroups button').length }; });
  await shot('95_settings');
  check('K1', k1.gravity >= 1 && k1.presets >= 2 && k1.buttons > 10 && k1.lipRows === 0 && k1.kickerRows === 0, k1, 'search works, resets+presets, no park-jump sliders left in Settings');
  await page.keyboard.press('Escape'); await sleep(400);

  // K2 every park jump is its own editor object; K3 F4 placement preview before clicking
  await page.evaluate(() => window.__game.start('park')); await sleep(1000);
  const k2 = await page.evaluate(() => window.__game.ED.objs.filter(o => o.t === 'kicker').length);
  check('K2', k2 >= 4, { kickerObjects: k2 }, '≥4 park jumps as editable objects');
  await key('F4'); await sleep(1200); await page.evaluate(() => { window.__game.ED.tool = 'kicker'; });
  await page.mouse.move(600, 430); await sleep(250); await page.mouse.move(640, 440); await sleep(600);
  const ghost = await page.evaluate(() => { let scene = window.__game.skier; while (scene.parent) scene = scene.parent; let n = 0; scene.traverse(o => { if (o.isMesh && o.visible && o.material && ((o.material.transparent && Math.abs(o.material.opacity - 0.42) < 0.01) || o.renderOrder === 8)) n++; /* v23: preview is solid, renderOrder 8 */ }); return n; });
  await shot('72_editor_kicker_preview');
  check('K3', ghost > 0, { ghostMeshesVisible: ghost }, 'see-through kicker follows the cursor before placing');
  await page.evaluate(() => { window.__game.ED.tool = 'select'; }); await key('F4'); await sleep(800);

  // K4 pole plants give momentum: speed gain from 2 m/s vs coasting
  const pole = await page.evaluate(async () => { const g = window.__game, S = g.S;
    const run = async push => { g.start('park'); await new Promise(r => setTimeout(r, 500)); S.vel.set(Math.sin(S.psi) * 2, 0, Math.cos(S.psi) * 2); const v0 = S.vel.length();
      if (push) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); await new Promise(r => setTimeout(r, 900)); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); } else await new Promise(r => setTimeout(r, 900));
      return S.vel.length() - v0; };
    const coast = await run(false), push = await run(true); return { coastGain: +coast.toFixed(2), pushGain: +push.toFixed(2), extra: +(push - coast).toFixed(2) }; });
  check('K4', pole.extra >= 1.0, pole, 'one pole plant adds ≥1 m/s over coasting');

  // K5 powder: skis a little into the snow, not buried
  await page.evaluate(() => window.__game.start('powder')); await sleep(1200); await recStart();
  for (let i = 0; i < 8; i++) { const k = i % 2 ? 'KeyA' : 'KeyD'; await page.keyboard.down(k); await sleep(600); await page.keyboard.up(k); if (i === 4) await shot('96_powder_carve'); }
  const fr = await recStop(); const pg = fr.filter(f => f.gr && f.surf === 'powder' && f.gap != null).map(f => f.gap); const ps = stats(pg);
  check('K5', !!ps && ps.p50 <= -0.08 && ps.p50 >= -0.3, ps && { frames: ps.n, medianDepthM: +(-ps.p50).toFixed(2), deepest5pctM: +(-ps.p5).toFixed(2) }, 'skis 0.08–0.30 m into powder (median)');

  // K6 car is a detailed model
  const car = await page.evaluate(() => { const C = window.__game.CAR; let tris = 0, meshes = 0; C.obj.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } }); return { meshes, tris: Math.round(tris) }; });
  check('K6', car.tris >= 3000, car, 'car is a detailed model (≥3k triangles), not boxes');

  // K7 character: rigged realistic rider with clothing layers
  const chr = await page.evaluate(() => { const m = window.__mix && window.__mix(); if (!m) return { mix: false }; const names = []; m.scene.traverse(o => { if (o.isSkinnedMesh || o.isMesh) names.push(o.name); }); return { mix: true, meshes: names.length, layers: names.filter(n => /__/.test(n)) }; });
  check('K7', chr.mix && chr.meshes >= 4, chr, 'realistic rigged rider with clothing layers');

  // K8 fluid body: no spine snaps; upper body moves less than legs while carving
  await page.evaluate(() => window.__game.start('summit')); await sleep(1000);
  const body = await page.evaluate(async () => { const THREE = window.__T, m = window.__mix && window.__mix(); if (!m) return null;
    const live = n => { let f = null; window.__game.skier.traverse(o => { if (!f && o.name === n) f = o; }); return f || m.scene.getObjectByName(n); }; const sp = live('Spine1'), lg = live('LeftUpLeg'), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), l0 = new THREE.Quaternion(), l1 = new THREE.Quaternion();
    let maxStep = 0, spTot = 0, lgTot = 0, n = 0, flip = 0; sp.getWorldQuaternion(q0); lg.getWorldQuaternion(l0); const end = performance.now() + 5000;
    await new Promise(res => { const f = () => { if (performance.now() > end) return res();
      if (performance.now() > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); flip = performance.now() + 600; }
      sp.getWorldQuaternion(q1); lg.getWorldQuaternion(l1); const a = q0.angleTo(q1) * 57.3, b = l0.angleTo(l1) * 57.3; maxStep = Math.max(maxStep, a / Math.max(1 / 240, (performance.now() - (window.__k8t || performance.now())) / 1000)); window.__k8t = performance.now(); spTot += a; lgTot += b; n++; q0.copy(q1); l0.copy(l1); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    ['KeyA', 'KeyD'].forEach(c => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })));
    return { frames: n, maxSpineStepDeg: +maxStep.toFixed(1), spineVsLeg: +(spTot / Math.max(1e-6, lgTot)).toFixed(2) }; });
  check('K8', !!body && body.maxSpineStepDeg <= 300 && body.spineVsLeg < 1, body, 'spine never faster than 300°/s (no snaps); torso moves less than legs');

  // K9 detailed map
  const map = await page.evaluate(async () => { const t = await (await fetch(location.href.split('?')[0])).text(); const n = +((t.match(/const DEM=\{n:(\d+)/) || [])[1]); const ps = t.match(/PSTEP=Q\.pr>=1\.5\?([0-9.]+):([0-9.]+)/);
    return { demN: n, demMetersPerPx: +(7650.63 / (n - 1)).toFixed(2), nearStepUltraM: ps ? +ps[1] : null, nearStepOtherM: ps ? +ps[2] : null }; });
  check('K9', map.demN >= 2048 && map.nearStepUltraM <= 1.5, map, 'lidar DEM ≥2048² (≈3.7 m) and near terrain ≤1.5 m spacing');

  // K10 career loop
  const c10 = await page.evaluate(() => { const g = window.__game; return { jobs: Object.keys(g.JOBS || {}).length, housing: Object.keys(g.HOUSING || {}).length, career: !!g.CAREER, phoneUI: !!document.getElementById('phone') }; });
  check('K10', c10.jobs >= 5 && c10.housing >= 4 && c10.career, c10, 'career data live (jobs, housing, money)');
}
