// Superpipe on real hardware: fps + frames while riding the Dollar superpipe (or the test map's lane 11) hands off with the line help,
// plus a still from the drop-in looking down the pipe (checks the far snow never buries the pipe floor) and the hits/tricks it logged.
// node pipe_look.mjs <rootDir> [dollar|test]   (writes results/pipe_<map>_*.jpg, prints fps + every air)
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, map = 'dollar'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html?map=' + (map === 'test' ? 'test' : 'baldy')); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
let log = []; await page.exposeFunction('__trk', n => log.push(n)); await page.evaluate(() => __game.BUS && __game.BUS.on('trick', e => window.__trk(e.name + ' ' + (e.pts || ''))));
if (map === 'test') { await page.evaluate(() => __game.start('summit')); await page.waitForTimeout(800); await page.keyboard.press('Minus'); }
else await page.evaluate(() => __game.start('dollarPipe'));
await page.waitForTimeout(2500); await page.screenshot({ path: `results/pipe_${map}_dropin.jpg`, quality: 75 });
fs.mkdirSync('results', { recursive: true });
await page.evaluate(() => { window.__ts = []; const f = t => { window.__ts.push(t); window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
await page.keyboard.down('w'); await page.waitForTimeout(900); await page.keyboard.up('w'); // nudge off the start; the line help carries you wall to wall from here
for (let i = 0; i < 40; i++) { await page.waitForTimeout(750); await page.screenshot({ path: `results/pipe_${map}_${String(i).padStart(2, '0')}.jpg`, quality: 70 }); }
const fps = await page.evaluate(() => { cancelAnimationFrame(window.__raf); const ts = window.__ts, d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); return { fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1) }; });
console.log(map, 'superpipe', JSON.stringify(fps), '\n tricks:', log.join(' | ') || '(none logged)');
await browser.close();
