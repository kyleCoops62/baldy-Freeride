// Real-GPU frames of a wipeout at speed (test map blue groomer): tumble then settle, follow camera beside the slide
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(() => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Blue/.test(l.t)); S.pos.set(lane.top[0], 0, lane.top[1] + 80); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 16); S.ground = true;
  const f = () => { const p = S.pos; window.__shot = { p: [p.x + 5, p.y + 1.6, p.z + 2.5], l: [p.x, p.y + 0.4, p.z] }; requestAnimationFrame(f); }; f(); });
await page.waitForTimeout(500); await page.evaluate(() => __game.crash('test wipeout'));
for (let i = 0; i < 12; i++) { await page.waitForTimeout(170); await page.screenshot({ path: `results/cr_${String(i).padStart(2, '0')}.jpg`, quality: 75, clip: { x: 340, y: 160, width: 600, height: 440 } }); }
await browser.close();
