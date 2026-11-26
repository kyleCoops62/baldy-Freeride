// Real-GPU frames of a cork 720 off the test-map L kicker (D+S wound up), camera beside the landing
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
let tr = []; await page.exposeFunction('__trk', n => tr.push(n)); await page.evaluate(() => __game.BUS.on('trick', e => window.__trk(e.name)));
await page.evaluate(() => { const G = __game, S = G.S, I = G.input; G.start('park'); window.__hold = 1; const k = G.ED.objs.find(o => o.name === 'Test L'), K = k.K, sx = Math.sin(k.rot), cz = Math.cos(k.rot);
  S.pos.set(k.x + sx * -30, 0, k.z + cz * -30); S.pos.y = G.H(S.pos.x, S.pos.z); S.psi = k.rot; S.vel.set(sx * 14, 0, cz * 14); S.ground = true;
  const kn = K.Lt + 8, cx = k.x + sx * kn + cz * 16, czz = k.z + cz * kn - sx * 16; window.__shot = { p: [cx, G.H(cx, czz) + 5, czz], l: [k.x + sx * kn, G.H(k.x + sx * kn, k.z + cz * kn) + 4, k.z + cz * kn] };
  window.__U = () => [(S.pos.x - k.x) * sx + (S.pos.z - k.z) * cz - K.Lt, S.ground ? 1 : 0]; window.__hold = 0; });
let st = 0, shots = 0, t0 = Date.now();
while (Date.now() - t0 < 12000 && shots < 26) { const [u, gnd] = await page.evaluate(() => window.__U());
  if (st === 0 && u > -6) { await page.keyboard.down('Space'); st = 1; }
  if (st === 1 && u > -2.5) { await page.keyboard.down('d'); await page.keyboard.down('s'); st = 2; }
  if (st === 2 && u > -0.4) { await page.keyboard.up('Space'); st = 3; }
  if (st === 3 && !gnd) { await page.keyboard.up('s'); st = 4; }
  if (st >= 3) { await page.screenshot({ path: `results/ck_${String(shots++).padStart(2, '0')}.jpg`, quality: 70, clip: { x: 240, y: 60, width: 800, height: 600 } }); }
  if (st === 4 && gnd && shots > 6) { await page.keyboard.up('d'); st = 5; } }
console.log('tricks', tr.join(' | '));
await browser.close();
