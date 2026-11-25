// Uncapped GPU bench (vsync off) at fixed camera views, to compare builds without the 60 fps cap hiding headroom.
// node bench.mjs <url1,url2,...>   prints fps (uncapped) and draw stats per view
import { chromium } from 'playwright-core';
const urls = process.argv[2].split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const views = [ // [x,z] offsets from the Warm Springs summit line start, look direction, height
  { name: 'summit_downhill', dx: 0, dz: 0, h: 1.7, look: [60, 0] },
  { name: 'forest_edge', dx: 260, dz: 160, h: 1.7, look: [80, 40] },
  { name: 'in_trees', dx: 420, dz: 300, h: 1.7, look: [60, 60] },
  { name: 'across_valley', dx: 600, dz: 500, h: 3, look: [200, 120] },
];
for (const url of urls) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
  const base = await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); window.__hold = 1; return [g.S.pos.x, g.S.pos.z]; });
  const out = [];
  for (const v of views) {
    await page.evaluate(([b, v]) => { const g = window.__game, x = b[0] + v.dx, z = b[1] + v.dz, y = g.H(x, z) + v.h, lx = x + v.look[0], lz = z + v.look[1]; window.__shot = { p: [x, y, z], l: [lx, g.H(lx, lz) + v.h * 0.6, lz] }; }, [base, v]);
    await page.waitForTimeout(2500); await page.evaluate(() => { window.__gpu = []; });
    const r = await page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 240) requestAnimationFrame(f); else { const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); const G = (window.__gpu || []).slice().sort((a, b) => a - b); res({ fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), gpuMed: G.length ? +G[G.length >> 1].toFixed(2) : null, gpuP95: G.length ? +G[Math.floor(G.length * 0.95)].toFixed(2) : null }); } }; requestAnimationFrame(f); }));
    out.push({ view: v.name, ...r }); await page.screenshot({ path: `results/bench_${v.name}_${urls.indexOf(url)}.jpg`, quality: 80 });
  }
  console.log(url.split('/').pop(), JSON.stringify(out));
  await page.close();
}
await browser.close();
