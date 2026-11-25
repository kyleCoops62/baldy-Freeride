// Where do the long frames come from? Long Animation Frame API attribution during: teleport + helmet-cam carve, and a
// long straight run (new tree chunks streaming in). node loaf.mjs <url> [cam=1] [waitAfterTeleportMs=1200]
import { chromium } from 'playwright-core';
const [url, cam = '1', wait = '1200'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
await page.evaluate(() => { window.__loaf = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__loaf.push({ t: Math.round(e.startTime), d: Math.round(e.duration), block: Math.round(e.blockingDuration), render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0), style: Math.round(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0), scripts: e.scripts.map(s => ({ f: s.sourceFunctionName, inv: s.invoker, d: Math.round(s.duration), c: s.sourceCharPosition })) }); }).observe({ type: 'long-animation-frame', buffered: false }); });
async function phase(name, setup, ms) {
  await page.evaluate(setup.toString().startsWith('(') ? `(${setup})()` : setup);
  await page.waitForTimeout(+wait);
  const r = await page.evaluate(async ms => { window.__loaf.length = 0; const ts = []; const end = performance.now() + ms; let flip = 0, n = 0;
    await new Promise(res => { const f = t => { ts.push(t); if (t > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); n++; flip = t + 600; } if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const d = ts.slice(1).map((v, i) => v - ts[i]); const s = [...d].sort((a, b) => a - b);
    const long = []; for (let i = 0; i < d.length; i++) if (d[i] > 25) long.push([Math.round(ts[i + 1] - ts[0]), Math.round(d[i])]);
    return { avg: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / s[Math.floor(s.length * 0.99)]).toFixed(1), long, loaf: window.__loaf.slice(), hi: (window.__hiT || []).splice(0).map(h => [Math.round(h[0] - ts[0]), h[1], h[2], h[3]]) }; }, ms);
  console.log(`\n== ${name}: avg ${r.avg} 1%low ${r.low1}; frames >25ms: ${r.long.length}`, JSON.stringify(r.long.slice(0, 30)), 'hiBuilds[t,ms,trees,meshes]', JSON.stringify(r.hi));
  for (const e of r.loaf.filter(e => e.d > 30).slice(0, 25)) console.log(' LoAF', e.d, 'ms block', e.block, 'render', e.render, JSON.stringify(e.scripts.filter(s => s.d > 3)));
}
await page.keyboard.press('KeyQ'); await page.waitForTimeout(500);
await phase('teleport + carve (cam ' + cam + ')', `(()=>{const g=window.__game,L=g.LINES(); g.startLine(L.lines.find(l=>/Warm Springs, summit/.test(l.t))); g.setCam(${cam});})`, 6000);
await phase('settled carve (cam ' + cam + ')', `(()=>{})`, 6000);
await browser.close();
