// Top visible scene objects by triangle count (× instances), at the carve course start. Usage: node heavy_objects.mjs [url]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:8768/baldy.html';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(url); await page.evaluate(() => localStorage.setItem('baldy.q', 'ultra')); await page.reload();
await page.waitForFunction(() => window.__game && window.__game.trees() > 0, null, { timeout: 180000 }); await page.waitForTimeout(3000);
await page.evaluate(() => { const g = window.__game, L = g.LINES(); g.startLine(L.lines.find(l => /Warm Springs, summit/.test(l.t))); });
await page.waitForTimeout(2500);
const out = await page.evaluate(async () => {
  const THREE = await import('three'); const g = window.__game; let scene = g.skier; while (scene.parent) scene = scene.parent;
  const cam = g.camera, fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const vis = o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };
  const rows = [];
  scene.traverse(o => { if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) || !vis(o)) return; const gm = o.geometry; const tri = (gm.index ? gm.index.count : gm.attributes.position.count) / 3;
    const n = o.isInstancedMesh ? o.count : 1; if (!gm.boundingSphere) gm.computeBoundingSphere(); const sph = (o.isInstancedMesh && o.boundingSphere ? o.boundingSphere : gm.boundingSphere).clone().applyMatrix4(o.matrixWorld);
    const inView = fr.intersectsSphere(sph);
    rows.push({ name: o.name || o.parent?.name || o.type, kind: o.isInstancedMesh ? 'inst' : o.isSkinnedMesh ? 'skin' : 'mesh', tris: Math.round(tri), inst: n, total: Math.round(tri * n), shadow: o.castShadow, inView }); });
  const agg = {}; for (const r of rows) { const k = r.kind + '|' + r.tris + '|' + r.name; const a = agg[k] || (agg[k] = { ...r, count: 0, total: 0, inst: 0, inViewTotal: 0 }); a.count++; a.total += r.total; a.inst += r.inst; if (r.inView) a.inViewTotal += r.total; }
  const top = Object.values(agg).sort((a, b) => b.inViewTotal - a.inViewTotal).slice(0, 14);
  return JSON.stringify({ visibleTotalM: +(rows.reduce((s, r) => s + r.total, 0) / 1e6).toFixed(2), inViewTotalM: +(rows.filter(r => r.inView).reduce((s, r) => s + r.total, 0) / 1e6).toFixed(2), top });
});
console.log(out);
await browser.close();
