// FPS by quality tier and pixel density, no recorder overhead. Usage: node fps_tiers.mjs [url] [dsf]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:8768/baldy.html';
const dsf = process.argv[3];
const args = ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
if (dsf) args.push('--force-device-scale-factor=' + dsf);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DSF || 1) });
const out = {};
for (const q of (process.argv[4] || 'ultra,high,medium,low').split(',')) {
  await page.goto(url); await page.evaluate(k => localStorage.setItem('baldy.q', k), q); await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => { const ts = []; let flip = 0, n = 0; const end = performance.now() + 12000;
    await new Promise(res => { const f = t => { ts.push(t); if (t > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); n++; flip = t + 600; } if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    ['KeyA', 'KeyD'].forEach(c => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })));
    const d = ts.slice(10).map((t, i) => t - ts[i + 9]).sort((a, b) => b - a); const avg = 1000 * d.length / d.reduce((a, b) => a + b, 0); const w = d.slice(0, Math.max(1, Math.floor(d.length / 100)));
    const gl = document.getElementById('c'); return { avg: +avg.toFixed(1), low1: +(1000 * w.length / w.reduce((a, b) => a + b, 0)).toFixed(1), canvasPx: gl.width + 'x' + gl.height, dpr: devicePixelRatio }; });
  out[q] = r; console.log(q, JSON.stringify(r));
}
await browser.close();
