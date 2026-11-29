// Real-GPU look at the Blender chairs passing a lift tower on Baldy (Ultra): waits until a chair is at the tower on each rope and shoots
// it from the side, from below and from behind, plus close stills of a chair on the line. node chair_look.mjs <root> [tag] [towerIdx]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const [root, tag = 'ch', TI] = process.argv.slice(2); fs.mkdirSync('results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => { if (/chair|tower/i.test(m.text())) console.log('console', m.text()); });
await page.goto('http://game.local/baldy.html'); await page.evaluate(() => { localStorage.setItem('baldy.q', 'ultra'); localStorage.setItem('baldy.coach', '{"on":0}'); localStorage.setItem('baldy.map', 'baldy'); }); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0 && !document.getElementById('b-start').disabled && window._twIms && window._chairModel, null, { timeout: 300000 });
await page.evaluate(() => { for (const id of ['menu', 'screen-main', 'hud', 'hint', 'coach', 'minimap', 'stats', 'mapwrap', 'bal', 'slowbar']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
const idx = TI ? +TI : await page.evaluate(() => { const t = window._chairTw; let b = 0; t.forEach((a, i) => { if (Math.abs(a[4] - 11.95) < Math.abs(t[b][4] - 11.95)) b = i; }); return b; });
await page.evaluate(i => { const G = __game, t = window._chairTw[i]; G.starts.tw = [t[0] + Math.cos(t[3]) * 9, t[2] - Math.sin(t[3]) * 9]; G.start('tw'); G.S.vel.set(0, 0, 0); window.__hold = 1; }, idx);
await page.waitForTimeout(3000);
const out = [];
for (const side of [1, -1]) for (const [v, d, h, a] of [['side', 7, -2.5, Math.PI / 2], ['under', 3.5, -6, 0.25], ['along', 9, -1.2, 0.0]]) {
  await page.evaluate(([i, d, h, a, side]) => { const t = window._chairTw[i], c = Math.cos(t[3]), s = Math.sin(t[3]), g = t[5] || 2.4, rx = t[0] + c * g * side, rz = t[2] - s * g * side, top = t[1] + t[4];
    // line direction along the tower's local z: (sin yaw, cos yaw); side offset along local x: (cos yaw, -sin yaw)
    const lz = [s, c], lx = [c * side, -s * side], dx = lx[0] * Math.sin(a) + lz[0] * Math.cos(a), dz = lx[1] * Math.sin(a) + lz[1] * Math.cos(a);
    window.__shot = { p: [rx + dx * d, top + h, rz + dz * d], l: [rx, top - 1.3, rz] }; window.__rope = [rx, rz]; }, [idx, d, h, a, side]);
  await page.waitForFunction(() => { const [rx, rz] = window.__rope, M = new __game.THREE.Matrix4(); for (const ns of [4, 6]) if (_chairModel[ns]) for (const k of ['A', 'B']) for (const m of [_chairModel[ns][k].hi[0]]) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); const e = M.elements; if (Math.hypot(e[12] - rx, e[14] - rz) < 0.9) return true; } return false; }, null, { timeout: 60000, polling: 'raf' }).catch(() => console.log('no chair came', side, v));
  const f = `results/${tag}_${side > 0 ? 'R' : 'L'}_${v}.jpg`; await page.screenshot({ path: f, quality: 88 }); out.push(f);
}
execSync(`ffmpeg -loglevel error -y ${out.map(f => '-i ' + f).join(' ')} -filter_complex "[0][1][2]hstack=3[a];[3][4][5]hstack=3[b];[a][b]vstack,scale=2400:-1" results/${tag}_sheet.jpg`);
await browser.close();
