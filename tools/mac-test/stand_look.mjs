// side-on low view of the rider standing still: are the skis on top of the snow?
import { chromium } from 'playwright-core';
const tag = process.argv[2] || 'st';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(() => { const G = __game, S = G.S; G.start('summit'); window.__hold = 1; const lane = G.LINES().lines.find(l => /Green/.test(l.t)); const x = lane.top[0], z = lane.top[1] + 120; S.pos.set(x, G.H(x, z), z); S.vel.set(0, 0, 0); S.psi = Math.PI / 2;
  const f = () => { const p = S.pos; window.__shot = { p: [p.x, p.y + 0.5, p.z + 2.6], l: [p.x, p.y + 0.2, p.z] }; requestAnimationFrame(f); }; f(); });
await page.waitForTimeout(2500); await page.screenshot({ path: `results/${tag}.jpg`, quality: 85 });
await browser.close();
