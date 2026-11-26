// Real-GPU check of replay (Y, cameras 1-3, scrub) and photo mode (O, fly, Enter saves PNG), fps in each
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true }); const page = await ctx.newPage();
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(() => { __game.start('park'); });
for (let i = 0; i < 8; i++) { const k = i % 2 ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(500); await page.keyboard.up(k); }
await page.keyboard.down('Space'); await page.waitForTimeout(400); await page.keyboard.up('Space'); await page.waitForTimeout(1500);
const before = await page.evaluate(() => [__game.S.pos.x, __game.S.pos.z].map(v => v.toFixed(2)).join(','));
const fps = () => page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 120) requestAnimationFrame(f); else res(+(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)); }; requestAnimationFrame(f); }));
await page.keyboard.press('KeyY'); await page.waitForTimeout(800);
for (const c of ['1', '2', '3']) { await page.keyboard.press('Digit' + c); await page.waitForTimeout(1200); const f = await fps(); await page.screenshot({ path: `results/rp_cam${c}.jpg`, quality: 70 }); console.log('replay cam', c, 'fps', f); }
await page.keyboard.press('Space'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(600); await page.keyboard.up('ArrowLeft'); await page.screenshot({ path: 'results/rp_scrub.jpg', quality: 70 });
console.log('hud', await page.evaluate(() => document.getElementById('rphud')?.textContent.split('\n')[0]));
await page.keyboard.press('KeyY'); await page.waitForTimeout(500);
const after = await page.evaluate(() => [__game.S.pos.x, __game.S.pos.z].map(v => v.toFixed(2)).join(','));
console.log('pos before/after replay', before, after);
await page.keyboard.press('KeyO'); await page.waitForTimeout(400); await page.keyboard.down('KeyS'); await page.waitForTimeout(500); await page.keyboard.up('KeyS'); await page.keyboard.press('KeyH');
const dl = page.waitForEvent('download', { timeout: 10000 }).catch(() => null); await page.keyboard.press('Enter'); const d = await dl; console.log('photo download', d ? d.suggestedFilename() : 'none');
await page.screenshot({ path: 'results/ph.jpg', quality: 70 }); console.log('photo fps', await fps());
await page.keyboard.press('KeyO'); await page.waitForTimeout(300);
await page.evaluate(() => __game.BUS.emit('crash', { why: 'test' })); const sl = await page.evaluate(() => new Promise(r => setTimeout(() => r(__game.S.crashSlowT), 300))); console.log('crash slow timer after 0.3 s', sl);
await browser.close();
