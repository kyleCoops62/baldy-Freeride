// Freeride feel loop, capture side (real Chrome, real GPU, Ultra, the test map).
// node tools/feel/feel_ride.mjs <rootDir> <outDir> [scenarios=carve,pow,drop] [cams=chase,film]
// Rides each scenario with a closed-loop rider (in-page key events, so the game reads them exactly like a player's),
// logs telemetry every frame from what is DRAWN (bones + ski meshes, not just S), snaps frames at the key moments from
// the chase cam and a trackside "film" cam (a filmer standing beside the run, like the athlete footage), and measures fps.
// env FEELSET='{"angul":1.4}' overrides FEEL (or any 'OBJ.key') for an A/B without a rebuild; SNAP=0 skips screenshots (clean fps pass), SNAP=ms sets the interval.
// Writes <outDir>/<scenario>.json (frames + events) and <outDir>/<scenario>_<event>_<cam>.jpg. tools/feel/feel_score.mjs scores them.
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const [root, out, scArg = 'carve,pow,drop', camArg = 'chase,film'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const SCEN = scArg.split(','), CAMS = camArg.split(',');
// CLOUD=1: bundled Chromium + SwiftShader (no GPU: pose/physics numbers are real, fps is not), three routed from THREE_DIR (npm pack three@0.160.0, default ../rt/npm/package), Q sets the quality tier (default ultra)
const CLOUD = !!process.env.CLOUD, THREE_DIR = process.env.THREE_DIR || path.resolve(root, '../rt/npm/package');
const browser = await chromium.launch(CLOUD ? { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] } : { channel: 'chrome', headless: false, args: ['--window-size=1300,820', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const CSP = "default-src http://game.local; script-src http://game.local 'unsafe-inline' 'unsafe-eval' blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/ https://unpkg.com; style-src http://game.local 'unsafe-inline' https://fonts.googleapis.com; img-src http://game.local data: blob:; font-src http://game.local data: blob: https://fonts.gstatic.com; media-src http://game.local data: blob:; connect-src http://game.local blob: https://fonts.googleapis.com https://fonts.gstatic.com; worker-src http://game.local blob:; object-src 'none'";
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.route('http://game.local/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP } }); });
if (CLOUD) { await ctx.route('**/three@0.160.0/build/three.module.js', r => r.fulfill({ path: path.join(THREE_DIR, 'build/three.module.js'), contentType: 'text/javascript' }));
  await ctx.route('**/three@0.160.0/examples/jsm/**', r => r.fulfill({ path: path.join(THREE_DIR, 'examples/jsm', r.request().url().split('/examples/jsm/')[1]), contentType: 'text/javascript' }));
  await ctx.route('**/fonts.g*.com/**', r => r.fulfill({ body: '', contentType: 'text/css' })); }
const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://game.local/baldy.html'); await page.evaluate(q => { localStorage.setItem('baldy.q', q); localStorage.setItem('baldy.map', 'test'); }, process.env.Q || 'ultra'); await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('b-start').disabled, null, { timeout: 300000 });
await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); // clean frames: no HUD, coach tips or menus
await page.evaluate(() => window.__game.start('summit')); await page.waitForTimeout(2500);
if (process.env.FEELSET) console.log('feelset', await page.evaluate(js => { const o = JSON.parse(js), G = window.__game; for (const [k, v] of Object.entries(o)) { if (k.includes('.')) { const [a, b] = k.split('.'); (G[a] || eval(a))[b] = v; } else G.FEEL[k] = v; } return js; }, process.env.FEELSET));
const SNAP = process.env.SNAP === undefined ? 250 : +process.env.SNAP;

// ---- in-page recorder + closed-loop rider ----
await page.evaluate(() => {
  const G = window.__game, S = G.S, T = G.THREE, R = G.rider; const v = () => new T.Vector3();
  const bones = {}; R.root.traverse(o => { if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); if (!bones[n]) bones[n] = o; } });
  const want = ['Hips', 'Spine1', 'Spine2', 'Head', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftArm', 'RightArm', 'LeftHand', 'RightHand'];
  window.__boneNames = Object.keys(bones);
  const wp = o => o.getWorldPosition(v());
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const held = new Set(); const hold = (codes) => { for (const c of [...held]) if (!codes.includes(c)) { key(c, 0); held.delete(c); } for (const c of codes) if (!held.has(c)) { key(c, 1); held.add(c); } };
  window.__F = { rec: [], ev: [], on: false, ctl: null, t0: 0, standH: null };
  const F = window.__F;
  const nrm = (x, z) => { const e = 1.5, hx = (G.H(x + e, z) - G.H(x - e, z)) / (2 * e), hz = (G.H(x, z + e) - G.H(x, z - e)) / (2 * e); return new T.Vector3(-hx, 1, -hz).normalize(); };
  const sample = (t) => {
    const p = S.pos, vel = S.vel, sp = vel.length(), n = nrm(p.x, p.z);
    const b = {}; for (const k of want) if (bones[k]) b[k] = wp(bones[k]);
    const footM = b.LeftFoot && b.RightFoot ? b.LeftFoot.clone().add(b.RightFoot).multiplyScalar(0.5) : p.clone();
    // travel frame on the slope: f = along velocity in the slope plane, s = side, n = slope normal
    const f = vel.clone().addScaledVector(n, -vel.dot(n)); if (f.lengthSq() < 1e-6) f.set(Math.sin(S.psi), 0, Math.cos(S.psi)); f.normalize(); const s = new T.Vector3().crossVectors(n, f).normalize();
    const hipV = b.Hips ? b.Hips.clone().sub(footM) : v(), chestV = b.Head && b.Spine1 ? b.Head.clone().sub(b.Spine1) : v(); /* upper trunk: mid-back to head (the shoulders/chest line a viewer reads) */
    const hipH = hipV.dot(n); // hips above the feet along the slope normal
    const incl = Math.atan2(hipV.dot(s), hipV.dot(n)) * 57.3; // whole-body tilt into the turn, seen from behind (+ = to the s side)
    const chestIncl = Math.atan2(chestV.dot(s), chestV.dot(n)) * 57.3; // upper-body tilt; angulation = incl - chestIncl (+ = chest more upright)
    // skis: edge angle from the ski mesh's lateral axis vs the slope normal; ski yaw vs travel
    let edge = 0, skiYaw = 0; const sk = R.skis || []; if (sk.length) { let e = 0, y = 0; for (const k of sk) { const q = k.getWorldQuaternion(new T.Quaternion()); const lat = new T.Vector3(1, 0, 0).applyQuaternion(q), fw = new T.Vector3(0, 0, 1).applyQuaternion(q); e += Math.asin(Math.max(-1, Math.min(1, lat.dot(n)))) * 57.3; y += Math.atan2(fw.dot(s), fw.dot(f)) * 57.3; } edge = e / sk.length; skiYaw = y / sk.length; }
    // shoulders yaw vs skis (counter-rotation), hands relative to the chest in the travel frame
    let shY = 0, hands = null; if (b.LeftArm && b.RightArm) { const a = b.RightArm.clone().sub(b.LeftArm); shY = Math.atan2(a.dot(f), -a.dot(s)) * 57.3; /* s = the rider's left, so right arm - left arm points to -s */ }
    // v93: shoulders vs the fall line (0 = chest square to the fall line) and skis vs the fall line (how far the skis swing across it): jump/pivot turns
    let chF = null, skF = null; { const dF = new T.Vector3(0, -1, 0).addScaledVector(n, n.y).normalize(); /* gravity projected on the slope = straight down the fall line */
      if (b.LeftArm && b.RightArm) { const a = b.RightArm.clone().sub(b.LeftArm); a.addScaledVector(n, -a.dot(n)).normalize(); chF = +(Math.abs(90 - Math.acos(Math.max(-1, Math.min(1, a.dot(dF)))) * 57.3)).toFixed(1); }
      if (sk.length) { const fw = new T.Vector3(0, 0, 1).applyQuaternion(sk[0].getWorldQuaternion(new T.Quaternion())); fw.addScaledVector(n, -fw.dot(n)).normalize(); skF = +(Math.acos(Math.max(-1, Math.min(1, fw.dot(dF)))) * 57.3).toFixed(1); } }
    if (b.LeftHand && b.RightHand && b.Spine2) { const h = (H) => { const d = H.clone().sub(b.Spine2); return [+(d.dot(f)).toFixed(3), +(d.dot(s)).toFixed(3), +(d.dot(n)).toFixed(3)]; }; hands = [h(b.LeftHand), h(b.RightHand)]; }
    const head = Math.atan2(vel.x, vel.z);
    F.rec.push({ t: +t.toFixed(4), x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), sp: +sp.toFixed(2), vy: +vel.y.toFixed(2), hd: +head.toFixed(4), g: S.ground ? 1 : 0, cr: S.crashed ? 1 : 0, lean: +S.lean.toFixed(3), yr: +(S.yawRate || 0).toFixed(3),
      hipH: +hipH.toFixed(3), incl: +incl.toFixed(1), chI: +chestIncl.toFixed(1), edge: +edge.toFixed(1), skiYaw: +skiYaw.toFixed(1), shY: +shY.toFixed(1), hands, sink: +(S.sink || 0).toFixed(3), surf: S.surface, pole: S.fluid && S.fluid.tp >= 0 ? +S.fluid.tp.toFixed(2) : -1, c: S.fluid ? +S.fluid.c.toFixed(3) : 0, inp: [...held].join(''), chF, skF });
  };
  let last = performance.now();
  const loop = (now) => { const dt = (now - last) / 1000; last = now; if (F.on) { const t = (now - F.t0) / 1000; if (F.ctl) F.ctl(t, dt, hold); sample(t); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  // closed-loop turn rider: steer until the travel heading is amp° off the fall line, then roll to the other side (big round turns)
  window.__turner = (amp, fall) => { let side = 1; return (t, dt, hold) => { if (t < 0.6) return hold([]); const hd = Math.atan2(S.vel.x, S.vel.z) - fall; const a = Math.atan2(Math.sin(hd), Math.cos(hd)) * 57.3; if (side > 0 && a > amp) side = -1; else if (side < 0 && a < -amp) side = 1; hold(S.ground ? [side > 0 ? 'KeyA' : 'KeyD'] : []); }; };
  // v93 steep chute: short turns, and a speed check (X) through the end of each turn once past 10 m/s, like a freerider controlling speed in a 38° chute
  window.__steep = (amp) => { let side = 1; return (t, dt, hold) => { if (t < 0.6) return hold([]); const hd = Math.atan2(S.vel.x, S.vel.z); const a = Math.atan2(Math.sin(hd), Math.cos(hd)) * 57.3; if (side > 0 && a > amp) side = -1; else if (side < 0 && a < -amp) side = 1; const sp = S.vel.length(), late = side > 0 ? a > amp * 0.35 : a < -amp * 0.35; hold(S.ground ? [side > 0 ? 'KeyA' : 'KeyD'].concat(late && sp > 10 ? ['KeyX'] : []) : []); }; };
  window.__straight = () => (t, dt, hold) => hold([]);
  // cliffs: drop each test cliff (3, 6, 10 m; edges at z -430/-330/-230 on the cliffs lane) from 12 m back on its top at 12 m/s, 5 s apiece
  window.__cliffs = () => { const x = S.pos.x; let k = -1; return (t, dt, hold) => { const i = Math.floor(t / 6); /* v92: 6 s per cliff (5 s cut the 6 m cliff's landing 0.15 s after touchdown) */ if (i !== k && i < 3) { k = i; const z = [-430, -330, -230][i] - 12; G.placeAt(x, z); S.pos.y = G.H(x, z); S.psi = 0; S.vel.set(0, 0, 12); S.ground = true; S.crashed = 0; } hold([]); }; };
  // the rider's leg length (hip joint -> knee -> ankle, straight): a fixed yardstick for 'standing height', so a run that never stands up (deep powder) is not scored against its own crouch
  window.__leg = () => { const a = ['LeftUpLeg', 'LeftLeg', 'LeftFoot'].map(k => bones[k] && wp(bones[k])); return a.every(Boolean) ? +(a[0].distanceTo(a[1]) + a[1].distanceTo(a[2])).toFixed(4) : null; };
  window.__hold = false;
});
console.log('bones', JSON.stringify(await page.evaluate(() => window.__boneNames.slice(0, 80))));

const lane = async (digit) => { await page.keyboard.press(digit); await page.waitForTimeout(1800); };
// film cam: a filmer below the rider with a long lens (zoom 2.6x), tracking: 22 m down the fall line, 5 m to the side, 1.3 m up, like the FWT/pow footage
const film = async (on, side = 1) => page.evaluate(([on, side]) => { const G = window.__game, S = G.S, cam = G.camera; window.__filmOn = on; if (window.__fov0 === undefined) window.__fov0 = cam.fov;
  if (!window.__fl) { window.__fl = 1; const f = () => { if (window.__filmOn) { const p = S.pos, fx = p.x + 5 * window.__filmSide, fz = p.z + 22; window.__shot = { p: [fx, Math.max(G.H(fx, fz) + 1.3, p.y - 22 * 0.45), fz], l: [p.x, p.y + 0.7, p.z] }; if (cam.zoom !== 2.6) { cam.zoom = 2.6; cam.updateProjectionMatrix(); } } else { window.__shot = null; if (cam.zoom !== 1) { cam.zoom = 1; cam.updateProjectionMatrix(); } } /* zoom, not fov: the game sets fov every frame */ requestAnimationFrame(f); }; f(); } window.__filmSide = side; }, [on, side]);

const fpsRec = () => page.evaluate(() => { window.__ts = []; const f = t => { window.__ts.push(t); if (window.__ts.length < 100000) window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
const fpsStop = () => page.evaluate(() => { cancelAnimationFrame(window.__raf); const ts = window.__ts, d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); const w = ts.slice(1).map((v, i) => [+((ts[i] - ts[0]) / 1000).toFixed(2), +(v - ts[i]).toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 12); /* v93: the slowest frames and when they happened (s from the start of the ride) */
  /* v93: rAF timestamps jitter +-2 ms around 16.7 (a frame reads 18.7 then 14.7), which put a fake 53.5 '1% low' on runs with no dropped frame.
     low1 now uses 2-frame averages (jitter cancels, a real stall still shows); drops = frames that missed a vsync (>25 ms). */
  const p2 = ts.slice(2).map((v, i) => (v - ts[i]) / 2).sort((a, b) => a - b);
  return { fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), low1: +(1000 / p2[Math.floor(p2.length * 0.99)]).toFixed(1), low1raw: +(1000 / d[Math.floor(d.length * 0.99)]).toFixed(1), drops: d.filter(x => x > 25).length, worst: w }; });

// scenario: [lane key, controller expr, seconds, events to snap]
const SC = {
  carve: { key: 'Digit8', ctl: 'window.__turner(48, 0)', sec: 14 }, // black groomer 30°: big round carves
  blue: { key: 'Digit4', ctl: 'window.__turner(45, 0)', sec: 14 },
  pow: { key: 'Digit7', ctl: 'window.__turner(40, 0)', sec: 14 }, // deep powder 26°
  drop: { key: 'Digit9', ctl: 'window.__straight()', sec: 22 }, // straight down the whole lane (course geometry, knuckles and all)
  steep: { key: 'Digit0', ctl: 'window.__steep(' + (process.env.STEEP_AMP || 30) + ')', sec: 16 }, // v93: steep 38° chute, short skidded jump/pivot turns (FWT-style): shoulders hold the fall line while the skis swing
  cliffs: { key: 'Digit9', ctl: 'window.__cliffs()', sec: 18 }, // each cliff from a known start: the landing scorecard // cliffs 34°: 3, 6, 10 m
};
for (const name of SCEN) {
  const sc = SC[name]; if (!sc) continue;
  for (const cam of CAMS) {
    await lane(sc.key); await page.evaluate(() => window.__game.setCam(0));
    await film(cam === 'film', 1);
    await page.evaluate(ctl => { const F = window.__F; F.rec = []; F.ctl = eval(ctl); F.t0 = performance.now(); F.on = true; }, sc.ctl);
    await fpsRec(); const shots = []; const t0 = Date.now();
    while (Date.now() - t0 < sc.sec * 1000) { await page.waitForTimeout(SNAP || 500); if (!SNAP) continue; const t = (Date.now() - t0) / 1000; const fn = `${name}_${cam}_${t.toFixed(2).padStart(5, '0')}.jpg`; await page.screenshot({ path: path.join(out, fn), quality: 70 }); shots.push([+t.toFixed(2), fn]); }
    const fps = await fpsStop();
    const rec = await page.evaluate(() => { const F = window.__F; F.on = false; F.ctl = null; return F.rec; });
    await page.evaluate(() => { for (const c of ['KeyA', 'KeyD', 'Space', 'KeyX']) dispatchEvent(new KeyboardEvent('keyup', { code: c })); });
    const leg = await page.evaluate(() => window.__leg());
    fs.writeFileSync(path.join(out, `${name}_${cam}.json`), JSON.stringify({ name, cam, fps, shots, leg, rec }));
    console.log(name, cam, 'frames', rec.length, 'fps', JSON.stringify(fps));
  }
}
await film(false); await browser.close();
