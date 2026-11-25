// Which scene parts cost the frame at the lift base: hide each top-level group in turn and re-measure (real Chrome, Ultra).
// node attrib_models.mjs <rootDir> [view]
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const root = process.argv[2], view = process.argv[3] || 'term_overview';
const poses = JSON.parse(fs.readFileSync('results/poses.json'));
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
const page = await ctx.newPage();
await page.goto('http://game.local/baldy.html'); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 240000 });
await page.evaluate(p => { window.__game.start('car'); window.__hold = 1; window.__shot = p; }, poses[view]); await page.waitForTimeout(6000);
const fps = () => page.evaluate(() => new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 200) requestAnimationFrame(f); else res(+(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)); }; requestAnimationFrame(f); }));
const byMat = await page.evaluate(() => { const sc = window.__game.scene(), cam = window.__game.camera, out = {};
  const fr = new (cam.constructor.prototype.constructor === undefined ? Object : Object)(); 
  cam.updateMatrixWorld(); const m4 = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse); const F = new cam.position.constructor(); 
  sc.traverseVisible(o => { if (!o.isMesh) return; const g = o.geometry; let c = g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3; c *= o.isInstancedMesh ? o.count : 1;
    const k = (o.isInstancedMesh ? 'I:' : '') + ([].concat(o.material).map(m => m && (m.name || m.type)).join('+')) + (o.name ? ' [' + o.name + ']' : '');
    out[k] = out[k] || { tris: 0, n: 0, shadow: 0 }; out[k].tris += c; out[k].n++; if (o.castShadow) out[k].shadow += c; });
  return Object.entries(out).sort((a, b) => b[1].tris - a[1].tris).slice(0, 30).map(([k, v]) => k + ' ' + Math.round(v.tris / 1000) + 'k n' + v.n + ' sh' + Math.round(v.shadow / 1000) + 'k'); });
console.log(byMat.join('\n'));
await browser.close();
