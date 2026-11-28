// Open-world check on the real GPU (real Chrome, Ultra, 1280x720 @2x): load time, memory, terrain-node stats, scripted shots + fps.
// node world.mjs <rootDir> <outDir> <script.json | inline JSON>
// script: [{start:'dollarPark'} | {town:'ketchum'} | {shot:[px,py,pz, lx,ly,lz], name} | {wait:ms} | {ride:ms, keys:'ad'} | {fps:ms, name} | {eval:'js'} | {snap:name}]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, out, scriptArg] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const script = JSON.parse(fs.existsSync(scriptArg) ? fs.readFileSync(scriptArg, 'utf8') : scriptArg);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info'] });
const CSP = "default-src http://game.local; script-src http://game.local 'unsafe-inline' 'unsafe-eval' blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/ https://unpkg.com; style-src http://game.local 'unsafe-inline' https://fonts.googleapis.com; img-src http://game.local data: blob:; font-src http://game.local data: blob: https://fonts.gstatic.com; media-src http://game.local data: blob:; connect-src http://game.local blob: https://fonts.googleapis.com https://fonts.gstatic.com; worker-src http://game.local blob:; object-src 'none'"; // the live artifact's CSP (no data: in connect-src)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP } }); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('pageerror', e.message); }); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.type(), m.text().slice(0, 6000)); });
const t0 = Date.now();
await page.goto('http://game.local/baldy.html'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.map', 'baldy'); }); await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('b-start').disabled, null, { timeout: 300000 });
const stats = () => page.evaluate(() => ({ mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1, wt: window.__game.wt ? window.__game.wt() : null, gl: window.__game.renderer.info.memory, calls: window.__game.renderer.info.render.calls, tris: window.__game.renderer.info.render.triangles }));
console.log('loaded', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await stats()));
const rec = () => page.evaluate(() => { window.__ts = []; const f = t => { window.__ts.push(t); if (window.__ts.length < 100000) window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
const stop = () => page.evaluate(() => { cancelAnimationFrame(window.__raf); const ts = window.__ts, d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); return { fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1), worst: +d.at(-1).toFixed(1) }; });
for (const s of script) {
  if (s.start) { await page.evaluate(w => window.__game.start(w), s.start); await page.waitForTimeout(s.settle ?? 2500); }
  if (s.town) { await page.evaluate(t => window.__game.townCar(t), s.town); await page.waitForTimeout(s.settle ?? 2500); }
  if (s.eval) console.log('eval', JSON.stringify(await page.evaluate(s.eval)));
  if (s.shot) { await page.evaluate(() => { for (const id of ['menu', 'screen-main']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } }); await page.evaluate(p => { window.__shot = { p: p.slice(0, 3), l: p.slice(3, 6) }; }, s.shot); await page.waitForTimeout(s.settle ?? 2500); await page.screenshot({ path: path.join(out, s.name + '.jpg'), quality: 75 }); await page.evaluate(() => { window.__shot = null; for (const id of ['menu', 'screen-main']) { const e = document.getElementById(id); if (e) e.style.visibility = ''; } }); }
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.ride) { await rec(); const keys = s.keys || 'ad', n = Math.round(s.ride / 700); for (let i = 0; i < n; i++) { const k = keys[i % keys.length]; await page.keyboard.down(k); await page.waitForTimeout(700); await page.keyboard.up(k); } console.log('ride', s.name || '', JSON.stringify(await stop()), JSON.stringify(await stats())); }
  if (s.fps) { await rec(); await page.waitForTimeout(s.fps); console.log('fps', s.name || '', JSON.stringify(await stop()), JSON.stringify(await stats())); }
  if (s.snap) await page.screenshot({ path: path.join(out, s.snap + '.jpg'), quality: 75 });
}
console.log('errors', errs.length, 'final', JSON.stringify(await stats()));
await browser.close();
