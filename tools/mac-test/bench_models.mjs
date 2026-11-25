// Real-GPU fps at the lift base and car (Blender models vs a baseline build), Ultra, 1280x720 @2x, real Chrome.
// node bench_models.mjs <rootDirA,rootDirB,...> [capped|uncapped]
// Each root dir is served through page.route (no local server). Camera poses come from the first build's
// terminal list (__game.terms) and the car, and are reused for the others so every build is shot from the same spots.
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path';
const roots = process.argv[2].split(','); const mode = process.argv[3] || 'capped';
const args = ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
if (mode === 'uncapped') args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
const browser = await chromium.launch({ channel: 'chrome', headless: false, args });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css', '.gltf': 'model/gltf+json' };
fs.mkdirSync('results', { recursive: true });
let poses = fs.existsSync('results/poses.json') ? JSON.parse(fs.readFileSync('results/poses.json')) : null;
const measure = page => page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 300) requestAnimationFrame(f); else { const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); const R = window.__game.renderer, r = R ? R.info.render : {}; res({ fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), calls: r.calls, tris: r.triangles, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }); } }; requestAnimationFrame(f); }));
for (const root of roots) { console.log('load', root);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await ctx.route('http://game.local/**', r => { const u = new URL(r.request().url()); const f = path.join(root, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const page = await ctx.newPage();
  await page.goto('http://game.local/baldy.html'); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 240000 });
  await page.evaluate(() => { window.__game.start('car'); window.__hold = 1; });
  await page.waitForTimeout(6000);
  if (!poses) poses = await page.evaluate(() => { const g = window.__game, C = g.CAR, T = g.terms ? g.terms() : [];
    const near = k => T.filter(t => t[4] === k).sort((a, b) => Math.hypot(a[0] - C.x, a[2] - C.z) - Math.hypot(b[0] - C.x, b[2] - C.z))[0];
    const look = (t, d, h, ty) => { const dx = C.x - t[0], dz = C.z - t[2], L = Math.hypot(dx, dz) || 1, x = t[0] + dx / L * d, z = t[2] + dz / L * d; return { p: [x, g.H(x, z) + h, z], l: [t[0], t[1] + ty, t[2]] }; };
    const d = near(0), q = near(1), out = {};
    if (d) { out.term_overview = look(d, 45, 8, 4); out.term_close = look(d, 16, 2, 5); }
    if (q) out.gondola = look(q, 40, 6, 5);
    out.car_close = { p: [C.x + 6, g.H(C.x + 6, C.z + 3) + 1.7, C.z + 3], l: [C.x, C.y + 0.8, C.z] };
    return out; });
  fs.writeFileSync('results/poses.json', JSON.stringify(poses));
  console.log('loaded'); const out = [];
  for (const [name, pose] of Object.entries(poses)) {
    await page.evaluate(p => { window.__shot = p; }, pose); await page.waitForTimeout(3000);
    out.push({ view: name, ...(await measure(page)) });
    await page.screenshot({ path: `results/models_${name}_${roots.indexOf(root)}.jpg`, quality: 80 });
  }
  // driving: get in the car and hold W
  await page.evaluate(() => { window.__shot = null; window.__hold = 0; const g = window.__game; g.S.pos.set(g.CAR.x + 2, g.H(g.CAR.x + 2, g.CAR.z), g.CAR.z); g.carEnter(); });
  await page.keyboard.down('w'); await page.waitForTimeout(2500);
  out.push({ view: 'car_drive', ...(await measure(page)) });
  await page.screenshot({ path: `results/models_car_drive_${roots.indexOf(root)}.jpg`, quality: 80 });
  await page.keyboard.up('w');
  console.log(path.basename(root), mode, JSON.stringify(out)); fs.appendFileSync('results/bench_models.txt', path.basename(root) + ' ' + mode + ' ' + JSON.stringify(out) + '\n');
  await ctx.close();
}
await browser.close();
