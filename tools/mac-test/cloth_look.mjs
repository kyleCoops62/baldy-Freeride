// Real-GPU frames of the outfit in motion (cloth): fast straight run, hard carves, a spin off the L kicker. Camera follows beside the
// rider (side = 1 left of travel, -1 right; ang 0 = beside, +back). node cloth_look.mjs <rootDir> [tag]  -> results/<tag>_*.jpg + contact sheets
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [root, tag = 'cl'] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1) });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.addInitScript(d => { window.__D = d; }, process.env.CAMD || '3.2'); await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window.__game.rider.mix, null, { timeout: 240000 });
await page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
  window.__cam = { on: 0, side: 1, ang: 0, d: +(window.__D || 3.2), h: 1.0 }; const f = () => { const c = window.__cam; if (c.on) { const G = __game, p = G.skier.position, v = G.S.vel, sp = Math.hypot(v.x, v.z);
    if (sp > 1) { c.fx = v.x / sp; c.fz = v.z / sp; } const fx = c.fx ?? Math.sin(G.S.psi), fz = c.fz ?? Math.cos(G.S.psi), a = c.ang, sx = Math.cos(a) * c.side, bk = Math.sin(a);
    const ox = fz * sx - fx * bk, oz = -fx * sx - fz * bk; window.__shot = { p: [p.x + ox * c.d, p.y + c.h, p.z + oz * c.d], l: [p.x, p.y + 0.85, p.z] }; } requestAnimationFrame(f); }; f(); });
const tip = name => page.evaluate(n => { const T = __game.rider.mix.tail; console.log; return n + ' tail tip off rest (m, F FL L BL B BR R FR): ' + (T ? T.ch.map(c => c.x[1].distanceTo(c.rp[1]).toFixed(2)).join(' ') : 'none'); }, name).then(console.log);
const seq = async (name, n, gap) => { await tip(name); const out = []; for (let i = 0; i < n; i++) { const f = `results/${tag}_${name}_${i}.jpg`; await page.screenshot({ path: f, quality: 80, clip: { x: 390, y: 110, width: 500, height: 500 } }); out.push(f); await page.waitForTimeout(gap); }
  execSync(`ffmpeg -loglevel error -y ${out.map(f => '-i ' + f).join(' ')} -filter_complex "${out.map((_, i) => `[${i}]`).join('')}hstack=${n}" results/${tag}_${name}.jpg`); };
const lane = (re, v) => page.evaluate(([re, v]) => { const G = __game, S = G.S; G.start('summit'); const l = G.LINES().lines.find(l => new RegExp(re).test(l.t)); S.pos.set(l.top[0], 0, l.top[1] + 40); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, v); S.ground = true; window.__cam.on = 1; window.__cam.fx = undefined; }, [re, v]);
// 1. fast straight run, tucked, beside and behind
await lane('Black', 22); await page.keyboard.down('w'); await page.waitForTimeout(1500); await seq('tuck_side', 4, 120); await page.evaluate(() => { window.__cam.ang = 1.2; }); await seq('tuck_back', 4, 120); await page.keyboard.up('w');
// 2. edge to edge carves
await page.evaluate(() => { window.__cam.ang = 0.3; }); await lane('Blue', 14); for (const k of ['d', 'a', 'd']) { await page.keyboard.down(k); await page.waitForTimeout(500); await seq('carve_' + k, 3, 140); await page.keyboard.up(k); }
// 3. spin off the L kicker (D held from the lip)
await page.evaluate(() => { const G = __game, S = G.S; G.start('park'); const k = G.ED.objs.find(o => o.name === 'Test L'), sx = Math.sin(k.rot), cz = Math.cos(k.rot);
  S.pos.set(k.x + sx * -30, 0, k.z + cz * -30); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = k.rot; S.vel.set(sx * 14, 0, cz * 14); S.ground = true; window.__cam.ang = 0.2; window.__cam.d = +(window.__D) + 0.8; window.__cam.fx = undefined;
  window.__U = () => [(S.pos.x - k.x) * sx + (S.pos.z - k.z) * cz - k.K.Lt, S.ground ? 1 : 0]; });
let st = 0; const t0 = Date.now(); while (Date.now() - t0 < 8000 && st < 3) { const [u] = await page.evaluate(() => window.__U()); if (st === 0 && u > -5) { await page.keyboard.down('Space'); st = 1; } if (st === 1 && u > -0.4) { await page.keyboard.up('Space'); await page.keyboard.down('d'); st = 2; } if (st === 2 && !(await page.evaluate(() => __game.S.ground))) st = 3; }
await seq('air', 6, 90); await page.keyboard.up('d'); await page.waitForTimeout(300); await seq('land', 3, 120);
const m = await page.evaluate(() => { const M = __game.rider.mix, T = M.tail; return T ? T.ch.map(c => c.x[1].distanceTo(c.rp[1]).toFixed(3)).join(' ') : 'no tail'; }); console.log('tail tip offsets from rest (m):', m);
await browser.close();
