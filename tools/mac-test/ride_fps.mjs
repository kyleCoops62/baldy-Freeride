// Real-GPU Ultra fps while riding (vsync on, 1280x720 @2x, real Chrome): carve A/D on a map's start, then the editor/customizer if asked.
// node ride_fps.mjs <rootDir> <map: baldy|dollar|test> <start: summit|park|round> [label]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, map, where, label] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html?map=' + map); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(w => window.__game.start(w), where); await page.waitForTimeout(3000);
const rec = () => page.evaluate(() => { window.__ts = []; const f = t => { window.__ts.push(t); if (window.__ts.length < 100000) window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
const stop = () => page.evaluate(() => { cancelAnimationFrame(window.__raf); const ts = window.__ts, d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); return { fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1), frames: d.length }; });
await rec(); for (let i = 0; i < 10; i++) { const k = i % 2 ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(700); await page.keyboard.up(k); }
const ride = await stop(); await page.screenshot({ path: `results/ride_${label || map}.jpg`, quality: 70 });
let ed = null; if (map === 'dollar') { await page.evaluate(w => window.__game.start(w), 'park'); await page.waitForTimeout(1500); await page.keyboard.press('KeyJ'); await page.waitForTimeout(2000); await rec(); await page.waitForTimeout(4000); ed = await stop(); await page.screenshot({ path: `results/ride_${label || map}_jc.jpg`, quality: 70 }); }
console.log(label || map, where, JSON.stringify({ ride, customizer: ed }));
await browser.close();
