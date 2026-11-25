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
// in-page A/B (thermal-proof): hide one material group at a time via material.visible, interleaved with 'none'
const groupsM = { treeLOD: /^TreeLOD$/, granite: /^Granite$/, terminals: /^(HoodPaint|HoodSkirt|Snow|Concrete|DarkSteel|RoofMetal|Mullion|SafetyYellow|Soffit|WindowFrame|Rope|AccentRed|Glass|TimberTrim|Timber|Stone|Steel|Rubber|Lamp|DoorPaint|Glazing|PortalRed|Seam)$/, rockProc: /^RockProc$/ };
const setG = (re, v) => page.evaluate(([src, v]) => { const re = new RegExp(src); window.__game.scene().traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m && re.test(m.name || '')) m.visible = v; }); }); }, [re.source, v]);
const res = {}; for (const k of ['none', ...Object.keys(groupsM)]) res[k] = [];
for (let rep = 0; rep < 4; rep++) for (const k of Object.keys(groupsM)) {
  res.none.push(await fps()); await setG(groupsM[k], false); await page.waitForTimeout(200); res[k].push(await fps()); await setG(groupsM[k], true); await page.waitForTimeout(200); }
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const [k, v] of Object.entries(res)) console.log(k, med(v), JSON.stringify(v));
await browser.close();
