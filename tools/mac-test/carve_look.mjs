// Real-GPU carve frames on the test map blue groomer at speed: chase cam + a front-quarter camera riding along
import { chromium } from 'playwright-core';
const pageArg = process.argv[2] || 'baldy.html', tag = process.argv[3] || 'cv';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:8770/' + pageArg + '?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
for (const view of ['chase', 'front']) {
  await page.evaluate(view => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Black/.test(l.t)); G.setCam(0); S.pos.set(lane.top[0], 0, lane.top[1] + 40); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 18); S.ground = true; G.camReset();
    window.__follow = view === 'front'; if (!window.__fl) { window.__fl = 1; const f = () => { if (window.__follow) { const p = S.pos, v = S.vel, sp = Math.hypot(v.x, v.z) || 1, fx = v.x / sp, fz = v.z / sp; window.__shot = { p: [p.x + fx * 3.2 - fz * 2.4, p.y + 0.9, p.z + fz * 3.2 + fx * 2.4], l: [p.x, p.y + 0.7, p.z] }; } else window.__shot = null; requestAnimationFrame(f); }; f(); } }, view);
  for (let i = 0; i < 10; i++) { const k = (Math.floor(i / 3) % 2) ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(330); await page.screenshot({ path: `results/${tag}_${view}_${String(i).padStart(2, '0')}.jpg`, quality: 75, clip: view === "front" ? { x: 400, y: 150, width: 480, height: 420 } : undefined }); await page.keyboard.up(k); }
}
await browser.close();
