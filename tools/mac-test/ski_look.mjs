// Real-GPU close-up of the skis while carving (low camera beside the boots) + ski base height vs the snow
import { chromium } from 'playwright-core';
const tag = process.argv[2] || 'ski';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(() => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Blue/.test(l.t)); S.pos.set(lane.top[0], 0, lane.top[1] + 60); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 14); S.ground = true;
  window.__dh = []; const f = () => { const p = S.pos, v = S.vel, sp = Math.hypot(v.x, v.z) || 1, fx = v.x / sp, fz = v.z / sp; window.__shot = { p: [p.x + fx * 1.8 + fz * 1.6, p.y + 0.35, p.z + fz * 1.8 - fx * 1.6], l: [p.x, p.y + 0.15, p.z] };
    const sk = G.rider && G.rider.skis; if (sk) { /* lowest ski vertex in world vs snow */ } requestAnimationFrame(f); }; f(); });
for (let i = 0; i < 8; i++) { const k = (Math.floor(i / 2) % 2) ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(450); await page.screenshot({ path: `results/${tag}_${i}.jpg`, quality: 75, clip: { x: 240, y: 160, width: 800, height: 450 } }); await page.keyboard.up(k); }
await browser.close();
