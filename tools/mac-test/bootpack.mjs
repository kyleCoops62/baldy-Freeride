// Bootpack acceptance test (Kyle 11-24: "skis are on your back but also still on, build a walking animation").
// Checks: B1 no ski left on the feet while walking; B2 skis visible on the back; B3 legs actually step
// (alternating hip swing, 1–3 steps/s, amplitude ≥15°); B4 moves uphill; B5 B again puts the skis back on the feet.
// Screenshots: front / side / back / low / chase while walking. Usage: DSF=2 node bootpack.mjs <url> <label>
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path';
const url = process.argv[2], label = process.argv[3] || 'boot';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'results', label); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DSF || 1) });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
await page.goto(url); await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
const shot = n => page.screenshot({ path: path.join(OUT, n + '.jpg'), quality: 80 });
await page.evaluate(async () => { window.__T = await import('three'); });
// classify every visible ski-like mesh: near the snow under the boots ("on feet") vs high up behind the body ("on back")
const skiState = () => page.evaluate(() => { const THREE = window.__T, g = window.__game, b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(); const out = { feet: 0, back: 0, list: [] };
  const vis = o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };
  g.skier.updateWorldMatrix(true, true);
  g.skier.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !vis(o)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(s); const ws = new THREE.Vector3(); o.getWorldScale(ws); s.multiply(ws); b.setFromObject(o); const long = Math.max(s.x, s.y, s.z), thin = Math.min(s.x, s.y, s.z);
    if (long < 1.3 || long > 2.3 || thin > 0.16) return; // ski-shaped: 1.3–2.3 m long, thin
    b.getCenter(c); const above = c.y - g.H(c.x, c.z); const where = above < 0.45 ? 'feet' : 'back'; out[where]++; out.list.push({ where, above: +above.toFixed(2), len: +long.toFixed(2), name: o.name || o.parent?.name || '' }); });
  return out; });
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t)) || L.lines[0]); });
await page.waitForTimeout(1500);
const before = await skiState();
await page.keyboard.press('KeyB'); await page.waitForTimeout(600);
// walk uphill: face up the fall line
await page.evaluate(() => { const g = window.__game, S = g.S; S.psi += Math.PI; });
const p0 = await page.evaluate(() => { const S = window.__game.S; return { x: S.pos.x, y: S.pos.y, z: S.pos.z, boot: window.__game.BOOT.on }; });
await page.keyboard.down('KeyW');
// leg swing recorder (live skeleton under the skier)
const legs = page.evaluate(async () => { const THREE = window.__T, g = window.__game; const find = n => { let f = null; g.skier.traverse(o => { if (!f && o.name === n) f = o; }); return f; };
  const L = find('LeftUpLeg'), R = find('RightUpLeg'), hips = find('Hips'); if (!L || !R) return null; const q = new THREE.Quaternion(), qh = new THREE.Quaternion(), fw = new THREE.Vector3();
  const pitch = b => { b.getWorldQuaternion(q); hips.getWorldQuaternion(qh); const d = new THREE.Vector3(0, 1, 0).applyQuaternion(q.premultiply(qh.invert())); return Math.atan2(d.z, -d.y) * 57.3; };
  const samples = []; const end = performance.now() + 5000;
  await new Promise(res => { const f = t => { samples.push([t, pitch(L), pitch(R)]); if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return samples; });
await page.waitForTimeout(1200); const during = await skiState();
for (const [n, off] of [['front', [0, 1.3, 3.2]], ['side', [3.2, 1.3, 0]], ['back', [0, 1.5, -3.2]], ['low', [1.6, 0.4, 2.0]]]) {
  await page.evaluate(o => { const S = window.__game.S, s = Math.sin(S.psi), c = Math.cos(S.psi); window.__shot = { p: [S.pos.x + o[0] * c + o[2] * s, S.pos.y + o[1], S.pos.z - o[0] * s + o[2] * c], l: [S.pos.x, S.pos.y + 1, S.pos.z] }; }, off);
  await page.waitForTimeout(150); await shot('boot_' + n); }
await page.evaluate(() => { window.__shot = null; }); await page.waitForTimeout(300); await shot('boot_chase');
const legSamples = await legs; await page.keyboard.up('KeyW');
const p1 = await page.evaluate(() => { const S = window.__game.S; return { x: S.pos.x, y: S.pos.y, z: S.pos.z }; });
await page.keyboard.press('KeyB'); await page.waitForTimeout(600); const after = await skiState(); await shot('boot_clicked_back_in');
// leg metrics: amplitude, alternation (L and R out of phase), step frequency
let legM = null;
if (legSamples && legSamples.length > 20) { const Ls = legSamples.map(s => s[1]), Rs = legSamples.map(s => s[2]); const amp = a => Math.max(...a) - Math.min(...a);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length; const ml = mean(Ls), mr = mean(Rs); let cov = 0, vl = 0, vr = 0; for (let i = 0; i < Ls.length; i++) { cov += (Ls[i] - ml) * (Rs[i] - mr); vl += (Ls[i] - ml) ** 2; vr += (Rs[i] - mr) ** 2; }
  let cross = 0; for (let i = 1; i < Ls.length; i++) if (Math.sign(Ls[i] - ml) !== Math.sign(Ls[i - 1] - ml)) cross++; const dur = (legSamples.at(-1)[0] - legSamples[0][0]) / 1000;
  legM = { leftSwingDeg: +amp(Ls).toFixed(1), rightSwingDeg: +amp(Rs).toFixed(1), leftRightCorr: +(cov / Math.sqrt(vl * vr || 1)).toFixed(2), stepsPerSec: +(cross / dur).toFixed(2) }; }
const climbed = p1.y - p0.y, walked = Math.hypot(p1.x - p0.x, p1.z - p0.z);
const checks = {
  B1: { pass: during.feet === 0, value: { skisOnFeetWhileWalking: during.feet, list: during.list }, target: '0 skis on the feet while bootpacking' },
  B2: { pass: during.back >= 2, value: { skisOnBack: during.back }, target: '2 skis on the back' },
  B3: { pass: !!legM && legM.leftSwingDeg >= 15 && legM.rightSwingDeg >= 15 && legM.leftRightCorr < -0.3 && legM.stepsPerSec >= 1 && legM.stepsPerSec <= 3, value: legM, target: 'each leg swings ≥15°, legs alternate (corr < −0.3), 1–3 steps/s' },
  B4: { pass: walked > 3 && climbed > 0.3, value: { walkedM: +walked.toFixed(1), climbedM: +climbed.toFixed(2) }, target: 'walks uphill' },
  B5: { pass: after.feet >= 2 && after.back === 0, value: { onFeet: after.feet, onBack: after.back }, target: 'clicking back in puts both skis on the feet, none on the back' },
  B6: { pass: errors.length === 0, value: errors, target: 'no errors' } };
for (const [k, v] of Object.entries(checks)) console.log(`${v.pass ? 'PASS' : 'FAIL'} ${k}: ${JSON.stringify(v.value)} (target ${v.target})`);
fs.writeFileSync(path.join(OUT, 'boot_report.json'), JSON.stringify({ url, before, during, after, checks }, null, 2));
await browser.close();
