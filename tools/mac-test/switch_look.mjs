// Real-GPU look at switch carving: rider beside-camera frames + chase + helmet cam, on the test map blue groomer
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
for (const [cam, tag] of [[0, 'chase'], [1, 'helmet']]) {
  await page.evaluate(cam => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Blue/.test(l.t)); G.setCam(cam); S.pos.set(lane.top[0], 0, lane.top[1] + 60); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = Math.PI; S.vel.set(0, 0, 11); S.ground = true; G.camReset(); }, cam);
  for (let i = 0; i < 12; i++) { const k = (Math.floor(i / 3) % 2) ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(260); await page.screenshot({ path: `results/swl_${tag}_${String(i).padStart(2, '0')}.jpg`, quality: 70 }); await page.keyboard.up(k); }
}
await browser.close();
