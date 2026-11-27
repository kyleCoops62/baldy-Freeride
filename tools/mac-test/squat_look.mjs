// Real-GPU look at the jacket in a held deep crouch (landing squat) from 4 sides. node squat_look.mjs <root> [tag]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [root, tag = 'sq'] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html?map=test'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window.__game.rider.mix, null, { timeout: 240000 });
await page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } const G = __game; G.start('round'); G.S.vel.set(0, 0, 0); });
await page.waitForTimeout(1200); await page.keyboard.down('Space'); await page.waitForTimeout(1500);
const out = []; for (const [n, a] of [['front', 0], ['side', Math.PI / 2], ['back', Math.PI], ['q', 2.4]]) {
  await page.evaluate(a => { window.__sqa = a; if (!window.__sqf) { window.__sqf = 1; const f = () => { const G = __game, p = G.skier.position, ps = G.S.psi + window.__sqa; window.__shot = { p: [p.x + Math.sin(ps) * 2.2, p.y + 0.9, p.z + Math.cos(ps) * 2.2], l: [p.x, p.y + 0.6, p.z] }; requestAnimationFrame(f); }; f(); } }, a);
  await page.waitForTimeout(400); const f = `results/${tag}_${n}.jpg`; await page.screenshot({ path: f, quality: 85, clip: { x: 390, y: 110, width: 500, height: 500 } }); out.push(f); }
execSync(`ffmpeg -loglevel error -y ${out.map(f => '-i ' + f).join(' ')} -filter_complex "hstack=${out.length},scale=2000:-1" results/${tag}_sheet.jpg`);
await page.keyboard.up('Space'); await browser.close();
