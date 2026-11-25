// Kicker takeoffs on real hardware: no pop / pop at the lip / late pop, for each park kicker.
// Logs launch angle vs the lip's angle, vertical speed, air time, landing spot vs the knuckle, speed in/out,
// and anything jumpy at takeoff (vertical-speed jumps, body rotation snaps). node lippop.mjs <url> [outtag]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [url, tag = 'lippop'] = process.argv.slice(2);
fs.mkdirSync('results/lippop', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: false });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
await page.keyboard.press('KeyQ'); await page.evaluate(() => window.__game.start('park')); await page.waitForTimeout(1500);
const kicks = await page.evaluate(() => window.__game.park().KICK.map((K, i) => ({ i, n: K.n, u0: K.u0, Lt: K.Lt, gap: K.gap, deck: K.deck, land: K.land, vIn: K.vIn, hw: K.hw })));
console.log('kickers', JSON.stringify(kicks));
const out = [];
for (const K of kicks) for (const mode of ['ride', 'pop', 'late']) {
  const r = await page.evaluate(async ([K, mode]) => {
    const g = window.__game, S = g.S, P = g.park(), d = P.parkDir, a = P.PARK.a, key = (c, dn) => window.dispatchEvent(new KeyboardEvent(dn ? 'keydown' : 'keyup', { code: c }));
    const at = u => [a[0] + d[0] * u, a[1] + d[1] * u], uOf = (x, z) => (x - a[0]) * d[0] + (z - a[1]) * d[1];
    const lipU = K.u0 + K.Lt, [lx, lz] = at(lipU - 0.3), [mx, mz] = at(lipU - 1.3); const lipAng = Math.atan2(g.H(lx, lz) - g.H(mx, mz), 1) * 57.3;
    const v = K.vIn || 11, [sx, sz] = at(K.u0 - 30); S.pos.set(sx, g.H(sx, sz), sz); S.psi = Math.atan2(d[0], d[1]); S.vel.set(d[0] * v, 0, d[1] * v); S.ground = true; S.crashed = 0; S.fluid = null;
    const rows = []; let to = null, land = null, t0 = performance.now(), held = false, released = false, prevVy = 0, prevQ = g.skier.quaternion.clone(), last = t0;
    await new Promise(res => { const f = t => { const u = uOf(S.pos.x, S.pos.z), dt = Math.max(1e-3, (t - last) / 1000); last = t;
      if (mode !== 'ride' && !held && u > lipU - 6) { key('Space', true); held = true; }
      if (mode === 'pop' && held && !released && u > lipU - 0.5) { key('Space', false); released = true; }
      if (mode === 'late' && held && !released && !S.ground && S.airT > 0.06) { key('Space', false); released = true; }
      const q = g.skier.quaternion, rot = prevQ.angleTo(q) * 57.3 / dt; prevQ.copy(q);
      const row = { t: +((t - t0) / 1000).toFixed(3), u: +(u - lipU).toFixed(2), y: +(S.pos.y - g.H(S.pos.x, S.pos.z)).toFixed(2), vy: +S.vel.y.toFixed(2), vh: +Math.hypot(S.vel.x, S.vel.z).toFixed(2), g: S.ground, rot: Math.round(rot), cr: !!S.crashed };
      rows.push(row);
      if (!to && !S.ground) to = { u: row.u, vy: row.vy, vh: row.vh, ang: +(Math.atan2(S.vel.y, row.vh) * 57.3).toFixed(1), t: row.t };
      if (to && !land && S.ground && row.t - to.t > 0.15) land = { u: row.u, t: row.t, air: +(row.t - to.t).toFixed(2), vh: row.vh, crashed: !!S.crashed };
      prevVy = S.vel.y;
      if ((land && row.t - land.t > 0.8) || row.t > 9 || S.crashed) { res(); return; } requestAnimationFrame(f); }; requestAnimationFrame(f); });
    key('Space', false);
    const air = to ? rows.filter(r => r.t >= to.t && (!land || r.t <= land.t)) : [];
    const peak = air.length ? Math.max(...air.map(r => r.y)) : 0;
    // vertical-speed jumps in the air beyond gravity (dv per frame should be about -9.8*dt)
    const vyJumps = []; for (let i = 1; i < rows.length; i++) { const a2 = rows[i - 1], b = rows[i]; if (!a2.g && !b.g && b.vy - a2.vy > 0.5) vyJumps.push([b.t, +(b.vy - a2.vy).toFixed(2), b.u]); }
    const toRot = to ? Math.max(...rows.filter(r => Math.abs(r.t - to.t) < 0.25).map(r => r.rot)) : 0;
    const approach = rows.filter(r => r.u > -3 && r.u < 0 && r.g); const earlyAir = rows.filter(r => r.u < -0.6 && !r.g && to && r.t <= to.t + 0.01);
    return { lipAng: +lipAng.toFixed(1), to, land, peak: +peak.toFixed(2), knuckleU: +(K.gap || 0).toFixed(1), vyJumps: vyJumps.slice(0, 5), takeoffRotSnap: toRot, leftEarlyM: to && to.u < -0.6 ? to.u : 0, crashed: rows.some(r => r.cr), rows: rows.filter((r, i) => i % 3 === 0) };
  }, [K, mode]);
  const s = { kicker: K.n, mode, lipAng: r.lipAng, launchAng: r.to?.ang, vyTO: r.to?.vy, speedIn: r.to?.vh, takeoffU: r.to?.u, air: r.land?.air, peak: r.peak, landU: r.land?.u, knuckle: r.knuckleU, speedOut: r.land?.vh, crashed: r.crashed, takeoffRotSnapDegS: r.takeoffRotSnap, vyJumps: r.vyJumps };
  out.push({ ...s, rows: r.rows }); console.log(JSON.stringify(s));
  await page.waitForTimeout(300);
}
fs.writeFileSync(`results/lippop/${tag}.json`, JSON.stringify(out));
await browser.close();
