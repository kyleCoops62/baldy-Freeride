// Real-GPU outfit check: every outfit option on the Blender rider, standing (front/side/back/3-4) + a carve from beside + the chest cam.
// node outfit_look.mjs <root> [tag]   env OUTFITS='[{"jstyle":"shell","fit":"slim"},...]' (default: all jacket styles x fits + hats/goggles/pack)
// Writes results/<tag>_<n>.jpg rows and results/<tag>_sheet.jpg (one row per outfit). Ultra, artifact-like routing like pose_look.
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [root, tag = 'of'] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1.5) });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window.__game.rider.mix, null, { timeout: 240000 });
await page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
  window.__oc = { a: 0, d: 2.3, h: 0.95, l: 0.85, on: 1 }; const f = () => { const c = window.__oc, G = __game; if (c.on) { const p = G.skier.position, ps = (c.fix ?? G.S.psi) + c.a; window.__shot = { p: [p.x + Math.sin(ps) * c.d, p.y + c.h, p.z + Math.cos(ps) * c.d], l: [p.x, p.y + c.l, p.z] }; } else window.__shot = null; requestAnimationFrame(f); }; f(); });
const ALL = [{ jstyle: 'tall', fit: 'baggy' }, { jstyle: 'tall', fit: 'regular' }, { jstyle: 'tall', fit: 'slim' }, { jstyle: 'shell', fit: 'baggy' }, { jstyle: 'shell', fit: 'regular' }, { jstyle: 'shell', fit: 'slim' },
  { jstyle: 'puffer', fit: 'regular' }, { jstyle: 'anorak', fit: 'baggy' }, { jstyle: 'tall', fit: 'baggy', hat: 'beanie', gog: 'sph' }, { jstyle: 'shell', fit: 'regular', hat: 'hood', pack: 'off' }];
const base = { jstyle: 'tall', fit: 'baggy', hat: 'helmet', gog: 'cyl', pack: 'on' };
const list = process.env.OUTFITS ? JSON.parse(process.env.OUTFITS) : ALL; const rows = [];
const clip = { x: 415, y: 85, width: 450, height: 560 };
for (let i = 0; i < list.length; i++) { const o = { ...base, ...list[i] }; const name = `${tag}_${i}_${o.jstyle}-${o.fit}-${o.hat}-${o.gog}-${o.pack}`;
  await page.evaluate(o => { const G = __game; G.outfit(o); G.setCam(0); G.start('round'); G.S.vel.set(0, 0, 0); window.__hold = 0; window.__oc.on = 1; window.__oc.fix = undefined; }, o);
  await page.waitForTimeout(1300); await page.evaluate(() => { window.__hold = 1; window.__oc.fix = __game.S.psi; }); await page.waitForTimeout(500); const shots = [];
  for (const [n, a] of [['front', 0], ['q', 0.75], ['side', Math.PI / 2], ['back', Math.PI]]) { await page.evaluate(a => { window.__oc.a = a; }, a); await page.waitForTimeout(350); const f = `results/${name}_${n}.jpg`; await page.screenshot({ path: f, quality: 85, clip }); shots.push(f); }
  // carve from beside (moving), then the chest cam on the same carve
  await page.evaluate(() => { window.__hold = 0; const G = __game, S = G.S; G.start('summit'); const l = G.LINES().lines.find(l => /Blue/.test(l.t)); S.pos.set(l.top[0], 0, l.top[1] + 60); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 14); S.ground = true; Object.assign(window.__oc, { fix: undefined, a: 1.25, d: 3.0, h: 1.0, l: 0.75 }); });
  await page.keyboard.down('d'); await page.waitForTimeout(850); let f = `results/${name}_carve.jpg`; await page.screenshot({ path: f, quality: 85, clip }); shots.push(f); await page.keyboard.up('d');
  await page.evaluate(() => { const G = __game, S = G.S; window.__oc.on = 0; window.__shot = null; S.vel.set(Math.sin(S.psi) * 14, 0, Math.cos(S.psi) * 14); G.setCam(1); G.camReset(); });
  await page.keyboard.down('a'); await page.waitForTimeout(900); f = `results/${name}_chest.jpg`; await page.screenshot({ path: f, quality: 85, clip: { x: 190, y: 0, width: 900, height: 720 } }); await page.keyboard.up('a');
  execSync(`ffmpeg -loglevel error -y -i ${f} -vf scale=-1:840,crop=600:840 ${f.replace('.jpg', '_c.jpg')}`); shots.push(f.replace('.jpg', '_c.jpg'));
  await page.evaluate(() => { __game.setCam(0); window.__oc = Object.assign(window.__oc, { a: 0, d: 2.3, h: 0.95, l: 0.85, on: 1 }); });
  execSync(`ffmpeg -loglevel error -y ${shots.map(s => '-i ' + s).join(' ')} -filter_complex "${shots.map((_, k) => `[${k}]scale=-1:560[s${k}]`).join(';')};${shots.map((_, k) => `[s${k}]`).join('')}hstack=${shots.length},drawtext=text='${o.jstyle} ${o.fit} ${o.hat} ${o.gog} pack-${o.pack}':x=12:y=12:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.5" results/${name}.jpg`);
  rows.push(`results/${name}.jpg`); console.log('row', name);
}
const fps = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { if (++n < 180) requestAnimationFrame(f); else res(180000 / (performance.now() - t0)); }; requestAnimationFrame(f); }));
console.log('fps(chest cam end)', fps.toFixed(1));
const mem = await page.evaluate(() => { const r = __game.renderer || null; return performance.memory ? (performance.memory.usedJSHeapSize / 1e6).toFixed(0) + ' MB heap' : '?'; }); console.log('mem', mem);
for (let k = 0; k < rows.length; k += 5) if (rows.slice(k, k + 5).length > 1) execSync(`ffmpeg -loglevel error -y ${rows.slice(k, k + 5).map(s => '-i ' + s).join(' ')} -filter_complex "vstack=${rows.slice(k, k + 5).length},scale=2400:-1" results/${tag}_sheet${k / 5}.jpg`);
await browser.close();
