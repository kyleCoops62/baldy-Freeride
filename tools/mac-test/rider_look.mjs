// Real-GPU close-ups of the rider: standing, carving (both sides), tuck, in the air; 2x resolution
import { chromium } from 'playwright-core';
const tag = process.argv[2] || 'rl';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
const setup = (v, side) => page.evaluate(([v, side]) => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Blue/.test(l.t)); S.pos.set(lane.top[0], 0, lane.top[1] + 60); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, v); S.ground = true;
  window.__side = side; if (!window.__fl) { window.__fl = 1; const f = () => { const p = S.pos, ve = S.vel, sp = Math.hypot(ve.x, ve.z) || 1, fx = sp > 0.5 ? ve.x / sp : Math.sin(S.psi), fz = sp > 0.5 ? ve.z / sp : Math.cos(S.psi), sd = window.__side; window.__shot = { p: [p.x + fx * 2.6 + fz * 1.9 * sd, p.y + 1.1, p.z + fz * 2.6 - fx * 1.9 * sd], l: [p.x, p.y + 0.75, p.z] }; requestAnimationFrame(f); }; f(); } }, [v, side]);
await setup(0, 1); await page.evaluate(() => { window.__hold = 1; }); await page.waitForTimeout(1500); await page.screenshot({ path: `results/${tag}_stand.jpg`, quality: 85, clip: { x: 340, y: 60, width: 600, height: 600 } });
await page.evaluate(() => { window.__hold = 0; });
for (const [k, sd] of [['d', 1], ['a', 1], ['d', -1]]) { await setup(15, sd); await page.keyboard.down(k); await page.waitForTimeout(900); await page.screenshot({ path: `results/${tag}_carve_${k}${sd}.jpg`, quality: 85, clip: { x: 340, y: 60, width: 600, height: 600 } }); await page.keyboard.up(k); }
await setup(15, 1); await page.keyboard.down('w'); await page.waitForTimeout(800); await page.screenshot({ path: `results/${tag}_tuck.jpg`, quality: 85, clip: { x: 340, y: 60, width: 600, height: 600 } }); await page.keyboard.up('w');
await browser.close();
