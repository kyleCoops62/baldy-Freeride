// Cat-track check (Kyle 11-25): cross-slope, grade and a steered ride down each track, CT.on off vs on.
// Runs inside the page: window.__ctTest(name) -> {cross:{p50,p90}, uphill, ride:{time, minV, avgV, maxDev, stalls}}
window.__ctTest = (name, on, sign) => { const G = window.__game, CT = G.CT; CT.on = on; if (!window.__crashHook) { window.__crashHook = 1; G.BUS.on && G.BUS.on('crash', e => { window.__lastCrash = e.why; }); }
  const pcs = CT.pieces.filter(p => p.run === name); if (!pcs.length) return null; const pc = pcs.reduce((a, b) => b.P.length > a.P.length ? b : a), pts = pc.P;
  let rawUp = 0; for (let i = 1; i < pts.length; i++) if (pc.raw[i] > pc.raw[i - 1] + 0.02) rawUp += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const cr = []; let up = 0, len = 0;
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    cr.push(Math.atan(Math.abs(G.H(ax + nx * 3, az + nz * 3) - G.H(ax - nx * 3, az - nz * 3)) / 6) * 57.3); const dh = G.H(bx, bz) - G.H(ax, az); if (dh > 0.02) up += l; len += l; }
  cr.sort((a, b) => a - b);
  // ride: place at the top, steer toward a point 14 m ahead on the line
  const S = G.S; G.start('summit'); window.__hold = 1; S.pos.set(pts[0][0], G.H(pts[0][0], pts[0][1]), pts[0][1]); S.vel.set(0, 0, 0);
  S.psi = Math.atan2(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]); const dir = [Math.sin(S.psi), Math.cos(S.psi)]; S.vel.set(dir[0] * 6, 0, dir[1] * 6);
  let k = 0, t = 0, minV = 99, sumV = 0, n = 0, maxDev = 0, stalls = 0, crashed = 0;
  const near = (x, z) => { let b = 1e9, bi = 0; for (let i = Math.max(0, k - 5); i < Math.min(pts.length, k + 40); i++) { const d = Math.hypot(pts[i][0] - x, pts[i][1] - z); if (d < b) { b = d; bi = i; } } return [bi, b]; };
  while (t < 240) { const [bi, dev] = near(S.pos.x, S.pos.z); k = bi; if (k >= pts.length - 4) break;
    let ai = k; while (ai < pts.length - 1 && Math.hypot(pts[ai][0] - S.pos.x, pts[ai][1] - S.pos.z) < Math.max(14, Math.hypot(S.vel.x, S.vel.z) * 1.6)) ai++;
    const hx = Math.sin(S.psi), hz = Math.cos(S.psi), tx = pts[ai][0] - S.pos.x, tz = pts[ai][1] - S.pos.z, err = Math.atan2(hx * tz - hz * tx, hx * tx + hz * tz);
    G.input.lean = Math.max(-1, Math.min(1, sign * err * 2.5)); G.input.fore = 0;
    for (let q = 0; q < 6; q++) G.step(1 / 360); t += 1 / 60;
    const v = Math.hypot(S.vel.x, S.vel.z); if (S.crashT > 0 || S.crashed) { crashed++; window.__ctCrash = { why: window.__lastCrash, t, dev, v, k, n: pts.length }; break; }
    if (t > 3) { minV = Math.min(minV, v); if (v < 2) stalls++; } sumV += v; n++; maxDev = Math.max(maxDev, dev); }
  window.__hold = 0; G.input.lean = 0; window.__ctProf = pc.P.slice(0, 40).map((q, i) => [Math.round(pc.raw[i] * 10) / 10, Math.round(pc.h[i] * 10) / 10]);
  return { pieces: pcs.length, drop: Math.round(pc.raw[0] - pc.raw[pc.raw.length - 1]), rawUpM: Math.round(rawUp), len: Math.round(len), cross: { p50: +cr[cr.length >> 1].toFixed(1), p90: +cr[Math.floor(cr.length * 0.9)].toFixed(1) }, uphillM: Math.round(up), ride: { t: +t.toFixed(1), done: k >= pts.length - 4, minV: +minV.toFixed(1), avgV: +(sumV / n).toFixed(1), maxDev: +maxDev.toFixed(1), stalls, crashed } };
};
