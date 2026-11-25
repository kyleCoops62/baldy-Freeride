// Which scene parts cost the frame at the lift base: hide each top-level group in turn and re-measure (real Chrome, Ultra).
// node attrib_models.mjs <rootDir> [view]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const root = process.argv[2], view = process.argv[3] || 'term_overview';
const poses = JSON.parse(fs.readFileSync('results/poses.json'));
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage();
await page.goto('http://game.local/baldy.html'); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 240000 });
await page.evaluate(p => { window.__game.start('car'); window.__hold = 1; window.__shot = p; }, poses[view]); await page.waitForTimeout(6000);
const fps = () => page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 200) requestAnimationFrame(f); else res(+(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)); }; requestAnimationFrame(f); }));
const cats = { none: {}, mid: { mid: 1 }, far: { far: 1 }, hi: { hi: 1 }, shadow: { shadow: 1 }, terms: 'terms', rocks: 'rocks' };
for (let rep = 0; rep < 2; rep++) for (const [k, X] of Object.entries(cats)) {
  await page.evaluate(X => { window.__treeHide = typeof X === 'object' ? X : null; const sc = window.__game.scene();
    sc.traverse(o => { if (o.userData.__hid) { o.visible = true; o.userData.__hid = 0; } });
    if (X === 'terms' || X === 'rocks') sc.traverse(o => { const n = (o.name || '') + ' ' + (o.material && o.material.name || ''); if ((X === 'terms' ? /Terminal|bullwheel|Hood|Concrete/i : /rock|granite/i).test(n) && o.visible) { o.visible = false; o.userData.__hid = 1; } }); }, X);
  await page.waitForTimeout(700); console.log(k, await fps());
}
await browser.close();
