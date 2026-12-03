// Chest cam frame mid-carve + the same frozen pose from outside, with arm joints projected (behind-lens check). node chest_look.mjs <root> <tag> [key a|d|-]
// env O='{"jstyle":"puffer"}' outfit, X='js' evaluated after the freeze (result printed as X:), T ms before the freeze, OUT dir.
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, tag = 'cp', key = 'a'] = process.argv.slice(2); const OUT = process.env.OUT || 'results';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => { if (m.text().startsWith('SEG')) console.log(m.text()); });
await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window.__game.rider.mix, null, { timeout: 240000 });
await page.evaluate(o => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } const G = __game, S = G.S; if (o) G.outfit(JSON.parse(o)); G.start('summit'); const l = G.LINES().lines.find(l => /Blue/.test(l.t)); S.pos.set(l.top[0], 0, l.top[1] + 60); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = 0; S.vel.set(0, 0, 14); S.ground = true; G.setCam(1); G.camReset(); }, process.env.O || '');
if (key !== '-') await page.keyboard.down(key); await page.waitForTimeout(+(process.env.T || 900));
{ const r = await page.evaluate(x => { window.__hold = 1; if (x) { try { return String(eval(x)); } catch (e) { return 'ERR ' + e.message; } } return ''; }, process.env.X || ''); if (r) console.log('X:', r); } await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/${tag}_chest.jpg`, quality: 85 });
const info = await page.evaluate(() => { const G = __game, c = G.camera, M = G.rider.mix, out = { near: c.near, fov: c.fov }; const v = new (c.position.constructor)();
  for (const b of ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand']) { M.b[b].getWorldPosition(v); const d = v.distanceTo(c.position); v.project(c); out[b] = [v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(3), d.toFixed(2)]; }
  const vis = []; M.root.traverse(o => { if (o.isMesh && o.visible) vis.push(o.name); }); out.vis = vis.join(','); return out; });
console.log(JSON.stringify(info));
await page.evaluate(() => { const G = __game, p = G.skier.position; G.setCam(0); const ps = G.S.psi + 0.5; window.__shot = { p: [p.x + Math.sin(ps) * 2.2, p.y + 1.6, p.z + Math.cos(ps) * 2.2], l: [p.x, p.y + 1.0, p.z] }; });
await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/${tag}_out.jpg`, quality: 85, clip: { x: 340, y: 60, width: 600, height: 600 } });
await browser.close();
