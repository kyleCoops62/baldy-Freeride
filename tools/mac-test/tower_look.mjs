// Real-GPU look at the Blender lift towers on Baldy (Ultra): a typical tower and the tallest, from close (full model), mid and far
// (LOD1), plus fps standing by a tower line. node tower_look.mjs <root> [tag]   -> results/<tag>_*.jpg + sheet
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [root, tag = 'tw'] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => { if (/tower|lift/i.test(m.text())) console.log('console', m.text()); });
await page.goto('http://game.local/baldy.html'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); localStorage.setItem('baldy.map', 'baldy'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window._twIms, null, { timeout: 300000 });
const tw = await page.evaluate(() => { const t = window._chairTw; let tall = 0, typ = 0; t.forEach((a, i) => { if (a[4] > t[tall][4]) tall = i; if (Math.abs(a[4] - 11.95) < Math.abs(t[typ][4] - 11.95)) typ = i; }); return { tall, typ, n: t.length, hiParts: _twIms.hi.length, loParts: _twIms.lo.length }; });
console.log('towers', JSON.stringify(tw));
await page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
const out = [];
for (const [nm, idx] of [['typ', tw.typ], ['tall', tw.tall]]) {
  await page.evaluate(i => { const G = __game, t = window._chairTw[i]; G.starts.tw = [t[0] + Math.cos(t[3]) * 9, t[2] - Math.sin(t[3]) * 9]; G.start('tw'); G.S.vel.set(0, 0, 0); window.__hold = 1; }, idx);
  await page.waitForTimeout(4000);
  for (const [v, d, h, l, a] of [['close', 9, 3, 'head', 0.9], ['head', 5, 0, 'head', 2.3], ['mid', 45, 6, 'mid', 0.6], ['far', 260, 40, 'mid', 0.6]]) {
    await page.evaluate(([i, d, h, l, a]) => { const t = window._chairTw[i], y0 = t[1], top = y0 + t[4], ly = l === 'head' ? top - 0.6 : y0 + t[4] * 0.55, ang = t[3] + a;
      window.__shot = { p: [t[0] + Math.sin(ang) * d, (l === 'head' ? top + h - 1.5 : y0 + 2 + h), t[2] + Math.cos(ang) * d], l: [t[0], ly, t[2]] }; }, [idx, d, h, l, a]);
    await page.waitForTimeout(900); const f = `results/${tag}_${nm}_${v}.jpg`; await page.screenshot({ path: f, quality: 85 }); out.push(f); }
}
// fps: ride camera at the typical tower looking up the line
await page.evaluate(i => { const t = window._chairTw[i]; window.__shot = { p: [t[0] + Math.sin(t[3] + 0.5) * 20, t[1] + 6, t[2] + Math.cos(t[3] + 0.5) * 20], l: [t[0], t[1] + 8, t[2]] }; }, tw.typ);
await page.waitForTimeout(1500);
const fps = await page.evaluate(() => new Promise(res => { const ts = []; let last = performance.now(); const f = n => { ts.push(n - last); last = n; if (ts.length < 600) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); const avg = 1000 / (ts.reduce((a, b) => a + b) / ts.length), low = 1000 / ts[Math.floor(ts.length * 0.99)]; res({ avg: avg.toFixed(1), low1: low.toFixed(1), calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }); } }; requestAnimationFrame(f); }));
console.log('fps at tower', JSON.stringify(fps));
execSync(`ffmpeg -loglevel error -y ${out.map(f => '-i ' + f).join(' ')} -filter_complex "[0][1][2][3]hstack=4[a];[4][5][6][7]hstack=4[b];[a][b]vstack,scale=2400:-1" results/${tag}_sheet.jpg`);
await browser.close();
