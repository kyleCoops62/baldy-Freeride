// Check: no tree stands on a groomed run (trunk or canopy edge), forests stay, fps unchanged.
// node groomtrees.mjs <base url> <new url> <outdir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [baseUrl, newUrl, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false });
async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); });
  await page.waitForTimeout(2000);
  page.errs = errs; return page;
}
const trees = p => p.evaluate(() => { const g = window.__game, n = g.trees(), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const t = g.treeAt(i); a[i * 2] = t[0]; a[i * 2 + 1] = t[2]; } return Array.from(a); });
async function fps(p) { return p.evaluate(() => new Promise(res => { const ts = []; let t0 = performance.now(); function f(t) { ts.push(t); if (t - t0 < 6000) requestAnimationFrame(f); else { const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); res({ avg: +(1000 * (d.length) / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1) }); } } requestAnimationFrame(f); })); }
async function shots(p, tag, pts) {
  for (const [i, q] of pts.entries()) {
    await p.evaluate(q => { window.__shot = null; window.__game.heliDrop(q[0], q[1]); }, q); await p.waitForTimeout(2500);
    await p.evaluate(q => { const g = window.__game, y = g.H(q[0], q[1]); window.__shot = { p: [q[0] - 55, y + 38, q[1] + 55], l: [q[0], y, q[1]] }; }, q);
    await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/${tag}_${i}.jpg`, quality: 85 });
  }
  await p.evaluate(() => { window.__shot = null; });
}
let base = await open(baseUrl); const bt = await trees(base); const bf = await fps(base); await base.close();
const nw = await open(newUrl); const nt = await trees(nw); const nf = await fps(nw);
// groomer test on the new page's data hooks (same detail.png both builds)
const stat = await nw.evaluate(([bt, nt]) => {
  const g = window.__game, on = (x, z) => g.GROOM(x, z) > 0.2, edge = (x, z) => on(x, z) || on(x + 2.5, z) || on(x - 2.5, z) || on(x, z + 2.5) || on(x, z - 2.5);
  const count = a => { let trunk = 0, canopy = 0, forest = 0; const hot = new Map(); for (let i = 0; i < a.length; i += 2) { const x = a[i], z = a[i + 1]; if (on(x, z)) { trunk++; const k = Math.round(x / 120) + ',' + Math.round(z / 120); hot.set(k, (hot.get(k) || 0) + 1); } if (edge(x, z)) canopy++; if (g.FOREST(x, z) > 0.5) forest++; } return { n: a.length / 2, trunk, canopy, inPhotoForest: forest, hot: [...hot].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => [...k.split(',').map(s => +s * 120), v]) }; };
  return { base: count(bt), now: count(nt) };
}, [bt, nt]);
const pts = stat.base.hot.map(h => [h[0], h[1]]);
await shots(nw, 'after', pts); const nerrs = nw.errs; await nw.close(); base = await open(baseUrl); await shots(base, 'before', pts);
const res = { stat, fps: { base: bf, now: nf }, errs: { base: base.errs, now: nerrs } };
fs.writeFileSync(`${out}/groomtrees.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));
await browser.close();
