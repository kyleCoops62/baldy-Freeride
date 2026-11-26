// Carve body + ski edges (Kyle 11-26): real-GPU frames of linked carves on the test map Black lane from every camera, plus numbers.
// Views: chase (cam 0), helmet (1), first person (2), front-quarter ride-along, low side close-up of the skis, low trailing view of the cut grooves.
// node carve_edge_look.mjs [page] [tag]  -> results/<tag>_<view>_NN.jpg and a numbers line per view (fps, edge, ski roll, carve engagement)
import { chromium } from 'playwright-core';
const pageArg = process.argv[2] || 'baldy.html', tag = process.argv[3] || 'ce';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:8770/' + pageArg + '?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
for (const view of ['chase', 'helmet', 'fp', 'front', 'skis', 'groove']) {
  await page.evaluate(view => { const G = __game, S = G.S; G.start('summit'); const lane = G.LINES().lines.find(l => /Black/.test(l.t)); G.setCam(view === 'helmet' ? 1 : view === 'fp' ? 2 : 0);
    S.pos.set(lane.top[0], 0, lane.top[1] + 40); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 17); S.ground = true; G.camReset(); window.__view = view; window.__log = [];
    if (!window.__fl) { window.__fl = 1; let last = performance.now(); const f = () => { const v = window.__view, p = S.pos, ve = S.vel, sp = Math.hypot(ve.x, ve.z) || 1, fx = ve.x / sp, fz = ve.z / sp, rx = -fz, rz = fx;
      if (v === 'front') window.__shot = { p: [p.x + fx * 3.2 - fz * 2.4, p.y + 0.9, p.z + fz * 3.2 + fx * 2.4], l: [p.x, p.y + 0.7, p.z] };
      else if (v === 'skis') window.__shot = { p: [p.x + fx * 0.6 + rx * 1.3, p.y + 0.22, p.z + fz * 0.6 + rz * 1.3], l: [p.x, p.y + 0.1, p.z] };
      else if (v === 'groove') window.__shot = { p: [p.x - fx * 3.2 + rx * 0.5, p.y + 0.55, p.z - fz * 3.2 + rz * 0.5], l: [p.x - fx * 0.6, p.y, p.z - fz * 0.6] };
      else window.__shot = null;
      const now = performance.now(), B = S.fluid || {}; window.__log.push([now - last, S.carveEdge || 0, B.skiRoll || 0, S.carveEng || 0, S.visLean || 0]); last = now; requestAnimationFrame(f); }; f(); } }, view);
  for (let i = 0; i < 12; i++) { const k = (Math.floor(i / 3) % 2) ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(300); await page.screenshot({ path: `results/${tag}_${view}_${String(i).padStart(2, '0')}.jpg`, quality: 78 }); await page.keyboard.up(k); }
  const n = await page.evaluate(() => { const L = window.__log.slice(30), fps = 1000 / (L.reduce((a, r) => a + r[0], 0) / L.length); const mx = i => Math.max(...L.map(r => Math.abs(r[i])));
    return `fps ${fps.toFixed(1)} | max ski edge ${(mx(1) * 57.3).toFixed(0)}° | max extra ski roll ${(mx(2) * 57.3).toFixed(0)}° | carve engagement max ${mx(3).toFixed(2)} | crashed ${!!__game.S.crashed}`; });
  console.log(view.padEnd(7), n);
}
await browser.close();
