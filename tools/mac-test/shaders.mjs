import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype, L = window.__links = [];
  const att = P.attachShader; P.attachShader = function (pr, sh) { (pr.__sh = pr.__sh || []).push(sh); return att.call(this, pr, sh); };
  const lk = P.linkProgram; P.linkProgram = function (pr) { const t0 = performance.now(); const r = lk.call(this, pr); let name = '?';
    for (const sh of pr.__sh || []) { const src = this.getShaderSource(sh) || ''; const m = src.match(/#define SHADER_NAME ([^\n]+)/); if (m) { name = m[1]; break; } const m2 = src.match(/#define SHADER_TYPE ([^\n]+)/); if (m2) name = m2[1]; }
    L.push({ t: Math.round(t0), name, ms: +(performance.now() - t0).toFixed(1) }); return r; }; });
await page.goto(process.argv[2]); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
const tStart = await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); return performance.now(); });
await page.keyboard.down('KeyD'); await page.waitForTimeout(600); await page.keyboard.up('KeyD'); await page.keyboard.down('KeyA'); await page.waitForTimeout(600); await page.keyboard.up('KeyA');
await page.waitForTimeout(5000);
const r = await page.evaluate(t => ({ before: window.__links.filter(x => x.t < t).length, after: window.__links.filter(x => x.t >= t) }), tStart);
console.log('programs linked before ride:', r.before); console.log('linked during ride:', JSON.stringify(r.after));
await browser.close();
