// Real-GPU look + fps for time of day and weather: rider carving from the summit at each (hour, weather); results/sky_<tag>.jpg + fps
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html'); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
const cases = (process.argv[2] || '7.75:0,10:0,13:0,16.5:0,17.6:0,18.3:0,21:0,13:2,13:3,13:4,21:3').split(',').map(s => s.split(':').map(Number));
for (const [h, w] of cases) {
  await page.evaluate(([h, w]) => { const k = __game.sky; k.CLOCK.mode = 0; k.CLOCK.hour = h; k.WX.preset = w; for (const f of ['sun', 'flat', 'snow', 'vis']) k.SKYS.cur[f] = [{ sun: 1, flat: 0, snow: 0, vis: 1 }, { sun: .55, flat: .35, snow: 0, vis: .8 }, { sun: .12, flat: 1, snow: 0, vis: .5 }, { sun: .08, flat: 1, snow: 1, vis: .28 }, { sun: .03, flat: 1, snow: 2.4, vis: .1 }][w][f]; __game.start('summit'); }, [h, w]);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__ts = []; const f = t => { window.__ts.push(t); if (window.__ts.length < 100000) window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
  for (let i = 0; i < 6; i++) { const k = i % 2 ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(600); await page.keyboard.up(k); }
  const r = await page.evaluate(() => { cancelAnimationFrame(window.__raf); const ts = window.__ts, d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); return { fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1) }; });
  const tag = `${h}_${w}`; await page.screenshot({ path: `results/sky_${tag}.jpg`, quality: 70 }); console.log(tag, JSON.stringify(r));
}
await browser.close();
