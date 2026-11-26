// Real-GPU frames of the butter 180 (Q, and S+Q for a tail butter) from a side camera riding along
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
let trick = []; await page.exposeFunction('__trk', n => trick.push(n));
await page.evaluate(() => __game.BUS.on('trick', e => window.__trk(e.name)));
for (const tail of [false, true]) {
  await page.evaluate(() => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Green/.test(l.t)); G.setCam(0); S.pos.set(lane.top[0], 0, lane.top[1] + 80); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 7); S.ground = true; G.camReset();
    if (!window.__fl) { window.__fl = 1; const f = () => { const p = S.pos; window.__shot = { p: [p.x + 3.6, p.y + 0.9, p.z + 1.2], l: [p.x, p.y + 0.6, p.z] }; requestAnimationFrame(f); }; f(); } });
  await page.waitForTimeout(600);
  if (tail) await page.keyboard.down('s');
  await page.keyboard.down('q');
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(40); await page.screenshot({ path: `results/nb_${tail ? 't' : 'n'}_${String(i).padStart(2, '0')}.jpg`, quality: 75, clip: { x: 340, y: 180, width: 600, height: 420 } }); }
  await page.keyboard.up('q'); if (tail) await page.keyboard.up('s'); await page.waitForTimeout(500);
}
console.log('tricks', trick.join(' | '));
await browser.close();
