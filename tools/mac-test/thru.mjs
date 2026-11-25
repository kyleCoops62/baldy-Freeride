// Check: the snow you see is the snow you ride. Nowhere should drawn snow sit above the ridden surface H() (you'd
// look like you're inside the mountain), and the detail patch should keep up with you at speed.
// node thru.mjs <url> <outdir> [nLines]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [url, out, nL = '10'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
const lines = await page.evaluate(n => { const L = window.__game.LINES().lines; const out = []; for (let i = 0; i < n; i++) out.push(L[Math.floor(i * L.length / n)].t); return out; }, +nL);
const res = [];
for (const [li, t] of lines.entries()) {
  await page.evaluate(t => { window.__shot = null; const g = window.__game; g.startLine(g.LINES().lines.find(l => l.t === t)); }, t);
  await page.keyboard.down('w');
  const ride = await page.evaluate(() => new Promise(done => {
    const g = window.__game, S = g.S, t0 = performance.now(); let lastFar = 0, maxLagSettled = 0, n = 0, under = 0, under30 = 0, worst = 0, maxLag = 0, wp = null;
    function f() { const x = S.pos.x, z = S.pos.z, d = g.drawnAt(x, z), h = g.H(x, z), e = d.drawn - h; n++;
      if (e > 0.1) under++; if (e > 0.3) under30++; if (e > worst) { worst = e; wp = [x, z]; }
      const lg = Math.hypot(x - d.pcx, z - d.pcz); maxLag = Math.max(maxLag, lg); if (lg > 100) lastFar = performance.now() - t0; else if (n > 30) maxLagSettled = Math.max(maxLagSettled, lg);
      if (performance.now() - t0 < 12000) requestAnimationFrame(f); else done({ n, under, under30, worst: +worst.toFixed(2), wp, maxLagM: Math.round(maxLag), patchReadyS: +(lastFar / 1000).toFixed(2), lagAfterM: Math.round(maxLagSettled), speed: Math.hypot(S.vel?.x || 0, S.vel?.z || 0).toFixed(1) }); }
    requestAnimationFrame(f); }));
  await page.keyboard.up('w');
  // static sweep: every 2 m within 150 m of the rider (inside the detail patch)
  const sweep = await page.evaluate(() => { const g = window.__game, S = g.S; let n = 0, u = 0, u30 = 0, worst = 0, wp = null;
    for (let dz = -150; dz <= 150; dz += 2) for (let dx = -150; dx <= 150; dx += 2) { const x = S.pos.x + dx, z = S.pos.z + dz, d = g.drawnAt(x, z), e = d.drawn - g.H(x, z); n++; if (e > 0.1) u++; if (e > 0.3) u30++; if (e > worst) { worst = e; wp = [x, z]; } }
    return { n, pct10: +(u / n * 100).toFixed(2), pct30: +(u30 / n * 100).toFixed(2), worst: +worst.toFixed(2), wp }; });
  // look at the worst spot from 2 m up
  const wp = sweep.worst > 0.1 ? sweep.wp : ride.wp;
  if (wp) { await page.evaluate(wp => { const g = window.__game, y = g.H(wp[0], wp[1]); window.__shot = { p: [wp[0] - 6, y + 2.2, wp[1] + 6], l: [wp[0], y, wp[1]] }; }, wp); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/worst_${li}.jpg`, quality: 80 }); }
  res.push({ line: t, ride, sweep }); console.log(JSON.stringify(res.at(-1)));
}
const sum = { rideFramesUnder10: res.reduce((a, r) => a + r.ride.under, 0), rideFrames: res.reduce((a, r) => a + r.ride.n, 0), sweepPct10: +(res.reduce((a, r) => a + r.sweep.pct10, 0) / res.length).toFixed(2), maxLagM: Math.max(...res.map(r => r.ride.maxLagM)), errs };
console.log('SUMMARY', JSON.stringify(sum)); fs.writeFileSync(`${out}/thru.json`, JSON.stringify({ res, sum }, null, 1));
await browser.close();
