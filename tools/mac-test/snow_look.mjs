// Real-GPU look at snow sticking on the rider (50f_snow_stick): Ultra, test map, rider held still, patches set by hand, then a real
// powder run and a real crash. node snow_look.mjs <rootDir> [tag]  -> results/<tag>_*.jpg
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, tag = 'sn'] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window.__game.rider.mix, null, { timeout: 240000 });
const hide = () => page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
// camera round the rider: ang 0 = in front of them (looking at their chest), PI = behind
await page.evaluate(() => { window.__ang = 0; window.__dist = 2.4; const f = () => { if (window.__camOn) { const G = __game, p = G.skier.position, ps = G.S.psi + window.__ang, d = window.__dist;
  window.__shot = { p: [p.x + Math.sin(ps) * d, p.y + 1.05, p.z + Math.cos(ps) * d], l: [p.x, p.y + 0.8, p.z] }; } requestAnimationFrame(f); }; f(); });
const shot = async (name, ang, dist = 2.4) => { await page.evaluate(([a, d]) => { window.__ang = a; window.__dist = d; window.__camOn = 1; }, [ang, dist]); await page.waitForTimeout(500); await page.screenshot({ path: `results/${tag}_${name}.jpg`, quality: 85, clip: { x: 390, y: 60, width: 500, height: 600 } }); };
await page.evaluate(() => { const G = __game; G.start('round'); G.S.vel.set(0, 0, 0); }); await page.waitForTimeout(1500); await hide();
await page.evaluate(() => { window.__hold = 1; }); await page.waitForTimeout(500);
const set = a => page.evaluate(a => { const SN = __EVSN(); SN.shed = 0; SN.A.set(a.A); SN.fall = a.f; }, a);
await page.evaluate(() => { window.__EVSN = () => window.__snst; });
const has = await page.evaluate(() => !!window.__snst); if (!has) { console.log('no window.__snst hook'); }
await set({ A: [0, 0, 0, 0, 0, 0, 0, 0], f: 0 }); await shot('clean_front', 0);
await set({ A: [0.9, 0.5, 0, 0.15, 0, 0.1, 0, 0.1], f: 0 }); await shot('powder_front', 0); await shot('powder_side', Math.PI / 2);
await set({ A: [0.6, 0.2, 0.85, 0.1, 0.75, 0.5, 0.6, 0.4], f: 0 }); await shot('backcrash_back', Math.PI); await shot('backcrash_side', -Math.PI / 2);
await set({ A: [0.3, 0.8, 0.2, 0.8, 0.1, 0.6, 0.4, 0.7], f: 0 }); await shot('frontcrash_front', 0);
await set({ A: [0, 0, 0, 0, 0, 0, 0, 0], f: 0.7 }); await shot('snowfall_front', 0.6, 2.0);
await set({ A: [0.5, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], f: 0 }); await shot('close_legs', 0.4, 1.3);
// real powder run, chase view (game camera)
await page.evaluate(() => { window.__camOn = 0; window.__shot = null; window.__hold = 0; const SN = window.__snst; SN.shed = 1; __game.start('powder'); }); await page.waitForTimeout(6000);
await page.screenshot({ path: `results/${tag}_powder_run.jpg`, quality: 80 }); const A1 = await page.evaluate(() => [...window.__snst.A].map(v => +v.toFixed(2)));
console.log('after 6 s of powder', JSON.stringify(A1));
await page.evaluate(() => { __game.start('round'); }); await page.waitForTimeout(2500); await page.evaluate(() => __game.crash('Caught an edge')); await page.waitForTimeout(2500);
await page.evaluate(() => { window.__hold = 1; }); const A2 = await page.evaluate(() => [...window.__snst.A].map(v => +v.toFixed(2))); console.log('after a crash', JSON.stringify(A2));
await shot('realcrash_a', 0.5); await shot('realcrash_b', Math.PI + 0.5);
await browser.close();
