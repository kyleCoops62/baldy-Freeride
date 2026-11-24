// Count WebGL draw calls and triangles per frame by quality tier (wraps the GL draw functions). Usage: node gpu_count.mjs [url] [tiers]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:8768/baldy.html';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  const C = window.__gl = { calls: 0, tris: 0, inst: 0, passes: 0 };
  const P = WebGL2RenderingContext.prototype;
  const mode = m => (m === 4 ? 1 / 3 : 0);
  const de = P.drawElements; P.drawElements = function (m, n, t, o) { C.calls++; C.tris += n * mode(m); return de.call(this, m, n, t, o); };
  const da = P.drawArrays; P.drawArrays = function (m, f, n) { C.calls++; C.tris += n * mode(m); return da.call(this, m, f, n); };
  const dei = P.drawElementsInstanced; P.drawElementsInstanced = function (m, n, t, o, k) { C.calls++; C.inst += k; C.tris += n * mode(m) * k; return dei.call(this, m, n, t, o, k); };
  const dai = P.drawArraysInstanced; P.drawArraysInstanced = function (m, f, n, k) { C.calls++; C.inst += k; C.tris += n * mode(m) * k; return dai.call(this, m, f, n, k); };
  const bf = P.bindFramebuffer; P.bindFramebuffer = function (t, fb) { C.passes++; return bf.call(this, t, fb); };
});
for (const q of (process.argv[3] || 'ultra,medium').split(',')) {
  await page.goto(url); await page.evaluate(k => localStorage.setItem('baldy.q', k), q); await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); });
  await page.waitForTimeout(2000);
  const r = await page.evaluate(async () => { const C = window.__gl; for (const k in C) C[k] = 0; let frames = 0; const end = performance.now() + 3000;
    await new Promise(res => { const f = t => { frames++; if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    return { frames, callsPerFrame: Math.round(C.calls / frames), trisPerFrameM: +(C.tris / frames / 1e6).toFixed(2), instancesPerFrame: Math.round(C.inst / frames), fbBindsPerFrame: Math.round(C.passes / frames) }; });
  console.log(q, JSON.stringify(r));
}
await browser.close();
