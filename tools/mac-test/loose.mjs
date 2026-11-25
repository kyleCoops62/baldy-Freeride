// Linked turns: how loose does the body move, and where do snaps come from?
// node loose.mjs <url> <outtag> [loose=1]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [url, tag, loose] = process.argv.slice(2);
fs.mkdirSync('results/loose', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
await page.keyboard.press('KeyQ'); await page.waitForTimeout(300);
if (loose !== undefined) await page.evaluate(v => { window.__game.FEEL.loose = +v; }, loose);
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); g.setCam(0); });
await page.waitForTimeout(2500);
const r = await page.evaluate(async () => {
  const g = window.__game, S = g.S, R = g.rider, sk = g.skier; let sp = null; sk.traverse(o => { if (!sp && o.name === 'Spine1') sp = o; });
  let hips = null; sk.traverse(o => { if (!hips && o.name === 'Hips') hips = o; });
  const Q = () => new (sk.quaternion.constructor)(); const prev = { root: Q(), pel: Q(), tor: Q(), spW: Q(), spL: Q() }, cur = { root: Q(), pel: Q(), tor: Q(), spW: Q(), spL: Q() };
  const rows = []; let t0 = performance.now(), last = t0, flip = 0, n = 0, first = true;
  await new Promise(res => { const f = t => {
    if (t > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); n++; flip = t + 700; }
    cur.root.copy(sk.quaternion); cur.pel.copy(R.pelvis.quaternion); cur.tor.copy(R.torso.quaternion);
    if (sp) { sp.getWorldQuaternion(cur.spW); const hq = Q(); hips.getWorldQuaternion(hq); cur.spL.copy(hq.invert().multiply(cur.spW)); }
    const dt = (t - last) / 1000; last = t; const B = S.fluid || {};
    if (!first && dt > 0) { const row = { t: +((t - t0) / 1000).toFixed(3), dt: +(dt * 1000).toFixed(1) }; for (const k in cur) row[k] = +(prev[k].angleTo(cur[k]) * 57.3 / dt).toFixed(0);
      row.lean = +S.lean.toFixed(3); row.c = +(B.c || 0).toFixed(3); row.hipX = +R.pelvis.position.x.toFixed(3); row.lag = +((B.ch ?? 0) - (B.hx ?? 0)).toFixed(3);
      row.hand = R.arms.map(a => [+a.wr.x.toFixed(3), +a.wr.y.toFixed(3), +a.wr.z.toFixed(3)]); row.ground = S.ground; rows.push(row); }
    first = false; for (const k in cur) prev[k].copy(cur[k]);
    if (t - t0 < 7000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  ['KeyA', 'KeyD'].forEach(c => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })));
  return rows; });
const g = r.filter(x => x.ground && x.t > 0.7);
const mx = k => { let m = g[0]; for (const x of g) if (x[k] > m[k]) m = x; return { max: m[k], at: m.t, dtms: m.dt }; };
const rng = k => +(Math.max(...g.map(x => x[k])) - Math.min(...g.map(x => x[k]))).toFixed(3);
const handR = i => +(Math.max(...g.map(x => x.hand[0][i])) - Math.min(...g.map(x => x.hand[0][i]))).toFixed(3);
const sum = { tag, rates: { root: mx('root'), pelvisLocal: mx('pel'), torsoLocal: mx('tor'), spineWorld: mx('spW'), spineVsHips: mx('spL') }, motion: { hipXRange: rng('hipX'), crouchRange: rng('c'), chestLagRange: rng('lag'), handXRange: handR(0), handYRange: handR(1), handZRange: handR(2) } };
console.log(JSON.stringify(sum, null, 1));
fs.writeFileSync(`results/loose/${tag}.json`, JSON.stringify({ sum, rows: r }));
// side-by-side frames: rider from behind at 6 moments through two linked turns
await page.keyboard.down('KeyD');
for (let i = 0; i < 8; i++) { if (i === 3) { await page.keyboard.up('KeyD'); await page.keyboard.down('KeyA'); } await page.waitForTimeout(200); await page.evaluate(() => { const S = window.__game.S, v = S.vel, h = Math.hypot(v.x, v.z) || 1, fx = v.x / h, fz = v.z / h; window.__shot = { p: [S.pos.x - fx * 4.2, S.pos.y + 1.5, S.pos.z - fz * 4.2], l: [S.pos.x + fx * 1.5, S.pos.y + 0.7, S.pos.z + fz * 1.5] }; }); await page.waitForTimeout(40); await page.screenshot({ path: `results/loose/${tag}_${i}.jpg`, quality: 80, clip: { x: 390, y: 120, width: 500, height: 520 } }); await page.evaluate(() => { window.__shot = null; }); }
await page.keyboard.up('KeyA');
await browser.close();
