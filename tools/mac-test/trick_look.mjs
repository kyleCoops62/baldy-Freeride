// Real-GPU frames of a trick off the test-map L kicker, camera following beside the rider. Serves the repo itself (no server needed).
// node trick_look.mjs <rootDir> <outDir> <ck|sh|ckg>   ck = cork 720 (D+S at the lip), ckg = same with a grab, sp = flat spin (D held from the lip), sh = shifty (tap D in the air)
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, out, kind] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const CSP = "default-src http://game.local; script-src http://game.local 'unsafe-inline' 'unsafe-eval' blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/ https://unpkg.com; style-src http://game.local 'unsafe-inline' https://fonts.googleapis.com; img-src http://game.local data: blob:; font-src http://game.local data: blob: https://fonts.gstatic.com; media-src http://game.local data: blob:; connect-src http://game.local blob: https://fonts.googleapis.com https://fonts.gstatic.com; worker-src http://game.local blob:; object-src 'none'"; // the live artifact's CSP (no data: in connect-src)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404 }); r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream', headers: { 'content-security-policy': CSP } }); });
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html?map=test'); await page.waitForFunction(() => window.__game && !document.getElementById('b-start').disabled, null, { timeout: 240000 });
let tr = []; await page.exposeFunction('__trk', n => tr.push(n)); await page.evaluate(() => __game.BUS.on('trick', e => window.__trk(e.name)));
await page.evaluate(() => { const G = __game, S = G.S; G.start('park'); window.__hold = 1; const k = G.ED.objs.find(o => o.name === 'Test L'), K = k.K, sx = Math.sin(k.rot), cz = Math.cos(k.rot);
  S.pos.set(k.x + sx * -30, 0, k.z + cz * -30); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = k.rot; S.vel.set(sx * 14, 0, cz * 14); S.ground = true;
  const kn = K.Lt + 8, cx = k.x + sx * kn + cz * 16, czz = k.z + cz * kn - sx * 16; window.__shot = { p: [cx, G.H(cx, czz) + 5, czz], l: [k.x + sx * kn, G.H(k.x + sx * kn, k.z + cz * kn) + 4, k.z + cz * kn] };
  setInterval(() => { const p = S.pos; window.__shot = { p: [p.x + cz * 5 - sx * 1.5, p.y + 1.2, p.z - sx * 5 - cz * 1.5], l: [p.x, p.y + 0.9, p.z] }; }, 8);
  window.__U = () => [(S.pos.x - k.x) * sx + (S.pos.z - k.z) * cz - K.Lt, S.ground ? 1 : 0, S.spin || 0, S.trkA || 0]; window.__hold = 0; });
const kb = page.keyboard; let st = 0, shots = 0, t0 = Date.now(), maxSpin = 0, maxTilt = 0;
while (Date.now() - t0 < 12000 && shots < 26) { const [u, gnd, spin, ta] = await page.evaluate(() => window.__U()); maxSpin = Math.max(maxSpin, Math.abs(spin)); maxTilt = Math.max(maxTilt, Math.abs(ta));
  if (st === 0 && u > -6) { await kb.down('Space'); st = 1; }
  if (st === 1 && u > -2.5) { if (kind !== 'sh') { await kb.down('d'); if (kind !== 'sp') await kb.down('s'); } st = 2; }
  if (st === 2 && u > -0.4) { await kb.up('Space'); st = 3; }
  if (st === 3 && !gnd) { if (kind === 'sh') { await page.waitForTimeout(120); await kb.down('d'); await page.waitForTimeout(220); await kb.up('d'); } else { if (kind !== 'sp') await kb.up('s'); if (kind === 'ckg') await kb.down('ShiftLeft'); } st = 4; }
  if (st >= 3) await page.screenshot({ path: path.join(out, `${kind}_${String(shots++).padStart(2, '0')}.jpg`), quality: 70, clip: { x: 340, y: 110, width: 600, height: 500 } });
  if (st === 4 && gnd && shots > 6) { await kb.up('d'); await kb.up('ShiftLeft'); st = 5; } }
console.log(kind, 'tricks', tr.join(' | '), 'max spin', (maxSpin * 180 / Math.PI).toFixed(0), 'max tilt', (maxTilt * 180 / Math.PI).toFixed(0));
await browser.close();
