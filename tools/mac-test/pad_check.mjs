// Controller check on the real GPU (v52): a fake standard-mapping Xbox pad (navigator.getGamepads overridden) drives the start menu,
// riding (stick lean), pop (A), camera (Y), grab (X), pause (Menu) and resume (B). node pad_check.mjs <root>
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.addInitScript(() => { window.__pad = { axes: [0, 0, 0, 0], b: new Array(17).fill(0) }; const mk = () => ({ id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', index: 0, timestamp: performance.now(), axes: window.__pad.axes.slice(), buttons: window.__pad.b.map(v => ({ pressed: v > 0.5, value: v, touched: v > 0 })) }); navigator.getGamepads = () => [mk(), null, null, null]; });
await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
const W = ms => page.waitForTimeout(ms), btn = async (i, ms = 120) => { await page.evaluate(i => window.__pad.b[i] = 1, i); await W(ms); await page.evaluate(i => window.__pad.b[i] = 0, i); await W(150); };
const ok = (c, m) => console.log((c ? 'ok   ' : 'FAIL ') + m);
// menu: A on the focused button (first: the start button) starts a run
await W(500); const f0 = await page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent?.slice(0, 30));
await btn(0); await W(300); let st = await page.evaluate(() => ({ focus: document.activeElement?.id || document.activeElement?.textContent?.slice(0, 30), menu: !document.getElementById('menu').hidden }));
console.log('menu focus after first A:', f0, '->', st.focus, 'menu open', st.menu);
for (let i = 0; i < 6 && st.menu; i++) { await btn(0); await W(400); st = await page.evaluate(() => ({ focus: document.activeElement?.textContent?.slice(0, 30), menu: !document.getElementById('menu').hidden })); console.log('  A ->', st.focus, 'menu open', st.menu); }
ok(!st.menu, 'start menu: A presses the focused button and a run starts');
await W(1500);
await page.evaluate(() => window.__pad.axes[0] = -1); await W(700); const lean = await page.evaluate(() => __game.input.lean); await page.evaluate(() => window.__pad.axes[0] = 0);
ok(lean < -0.9, 'left stick left leans left (input.lean ' + lean.toFixed(2) + ')');
const cam0 = await page.evaluate(() => document.getElementById('msg')?.textContent || ''); await btn(3); const cam1 = await page.evaluate(() => document.getElementById('msg')?.textContent || '');
ok(/cam|person/i.test(cam1), 'Y changes the camera (' + cam1.slice(0, 30) + ')');
await page.evaluate(() => window.__pad.b[0] = 1); await W(400); const cr = await page.evaluate(() => __game.input.crouch); await page.evaluate(() => window.__pad.b[0] = 0); await W(60);
ok(cr, 'A held crouches (pop on release)');
await page.evaluate(() => window.__pad.b[2] = 1); await W(200); const gr = await page.evaluate(() => __game.input.grab); await page.evaluate(() => window.__pad.b[2] = 0); ok(gr, 'X grabs');
await page.evaluate(() => window.__pad.b[7] = 0.9); await W(200); const ck = await page.evaluate(() => __game.input.check); await page.evaluate(() => window.__pad.b[7] = 0); ok(ck, 'RT speed check');
await btn(9); await W(300); const paused = await page.evaluate(() => !document.getElementById('menu').hidden); ok(paused, 'Menu pauses');
await btn(13); await W(200); const fc = await page.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.textContent || '').slice(0, 20)); ok(/BUTTON/.test(fc), 'D-pad moves focus in the menu (' + fc + ')');
await btn(1); await W(300); const res = await page.evaluate(() => document.getElementById('menu').hidden); ok(res, 'B closes the menu (back to riding)');
const hint = await page.evaluate(() => document.getElementById('hint')?.textContent || ''); ok(/Apop/.test(hint) && /L stick/.test(hint) && !/L stick L stick/.test(hint), 'key bar shows Xbox buttons (' + hint.slice(0, 60) + ')');
await page.evaluate(() => window.__pad.axes[2] = 1); await W(600); const cy = await page.evaluate(() => window.__gp.cy); await page.evaluate(() => window.__pad.axes[2] = 0); ok(Math.abs(cy) > 0.8, 'right stick looks round (' + cy.toFixed(2) + ' rad)');
await page.screenshot({ path: 'results/pad.jpg', quality: 70 });
await browser.close();
