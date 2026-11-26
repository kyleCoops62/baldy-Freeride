// in-page A/B: snowfall on vs off (storm) and night lights on vs off, interleaved so throttling cancels out
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:8770/baldy.html'); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
const fps = () => page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 180) requestAnimationFrame(f); else res(+(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)); }; requestAnimationFrame(f); }));
const set = o => page.evaluate(o => { const k = __game.sky; Object.assign(k.WX, o.wx); k.CLOCK.hour = o.h; const P = [{ sun: 1, flat: 0, snow: 0, vis: 1 }, 0, 0, 0, { sun: .03, flat: 1, snow: 2.4, vis: .1 }][o.wx.preset]; Object.assign(k.SKYS.cur, P); }, o);
await page.evaluate(() => { __game.start('summit'); window.__hold = 1; });
const res = { snowOn: [], snowOff: [], lightsOn: [], lightsOff: [] };
for (let i = 0; i < 4; i++) {
  await set({ h: 13, wx: { preset: 4, snow: 1 } }); await page.waitForTimeout(300); res.snowOn.push(await fps());
  await set({ h: 13, wx: { preset: 4, snow: 0 } }); await page.waitForTimeout(300); res.snowOff.push(await fps());
  await set({ h: 21, wx: { preset: 0, snow: 1, headlamp: 1, towerLamps: 1 } }); await page.waitForTimeout(300); res.lightsOn.push(await fps());
  await set({ h: 21, wx: { preset: 0, snow: 1, headlamp: 0, towerLamps: 0 } }); await page.waitForTimeout(300); res.lightsOff.push(await fps());
}
console.log(JSON.stringify(res));
await browser.close();
