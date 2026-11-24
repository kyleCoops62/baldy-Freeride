// CPU profile of 8 s of carving (Chrome DevTools Protocol). Prints the functions with the most self time,
// and which functions were running during frames longer than 50 ms. Usage: node profile.mjs [url]
import { chromium } from 'playwright-core';
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); });
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
const frames = await page.evaluate(async () => { const ts = []; let flip = 0, n = 0; const end = performance.now() + 8000; const t0 = performance.timeOrigin;
  await new Promise(res => { const f = t => { ts.push(t); if (t > flip) { window.dispatchEvent(new KeyboardEvent('keyup', { code: n % 2 ? 'KeyD' : 'KeyA' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: n % 2 ? 'KeyA' : 'KeyD' })); n++; flip = t + 600; } if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return { ts, origin: t0 }; });
const { profile } = await cdp.send('Profiler.stop');
const byId = new Map(profile.nodes.map(n => [n.id, n]));
const name = n => `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
const self = new Map(); const dts = profile.timeDeltas; let t = profile.startTime; const sampleT = [];
for (let i = 0; i < profile.samples.length; i++) { t += dts[i]; sampleT.push(t); const n = byId.get(profile.samples[i]); const k = name(n); self.set(k, (self.get(k) || 0) + dts[i]); }
const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => `${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`);
console.log('TOP SELF TIME (8 s):\n' + top.join('\n'));
// long frames: map rAF timestamps (ms since timeOrigin) to profile µs (monotonic): use first sample alignment
const d = frames.ts.slice(1).map((x, i) => [frames.ts[i], x - frames.ts[i]]).filter(([, dt]) => dt > 50);
console.log('long frames:', d.map(([s, dt]) => Math.round(dt)).join(', '));
// which functions (with their parents) dominate during the longest frame: approximate by the sample window with the densest single-function run
const runs = []; let cur = null;
for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); const k = name(n); if (cur && cur.k === k) { cur.dur += dts[i]; } else { cur = { k, dur: dts[i], at: sampleT[i] }; runs.push(cur); } }
console.log('LONGEST CONTINUOUS RUNS:\n' + runs.sort((a, b) => b.dur - a.dur).slice(0, 10).map(r => `${(r.dur / 1000).toFixed(1).padStart(6)} ms  ${r.k}`).join('\n'));
await browser.close();
