// world/osm.json: the valley's man-made layout from OpenStreetMap (ODbL), in game metres (x east, z south, ×10 ints):
//   roads [{k: class, w: width m, n: name, p: [x,z,...]}], bld [{p: ring, h: wall height m, r: roof (0 flat, 1 gable, 2 hip), t: type, a: area}],
//   water [{p: ring}], rivers [{w, p}], lifts [{n, c, p: [[lon,lat],...]}] (lifts outside Baldy's Overture list), pistes [{n, d, p}], areas [{n, p}] (winter_sports)
// node tools/world/make_osm.mjs   (reads ~/Baldy-Freeride/worlddata/osm/world.json, an Overpass "out geom" dump)
import fs from 'fs'; import { xOf, zOf } from './world.mjs';
const E = JSON.parse(fs.readFileSync(process.env.HOME + '/Baldy-Freeride/worlddata/osm/world.json')).elements;
const P = g => { const o = []; for (const q of g) o.push(Math.round(xOf(q.lon) * 10), Math.round(zOf(q.lat) * 10)); return o; };
const area = p => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a) / 200; };
const RW = { motorway: 12, trunk: 13, trunk_link: 7, primary: 10, secondary: 9, tertiary: 8, tertiary_link: 6, unclassified: 6.5, residential: 6.5, living_street: 5, service: 4.2, track: 3.6, cycleway: 2.6, pedestrian: 5 };
const out = { roads: [], bld: [], water: [], rivers: [], lifts: [], pistes: [], areas: [] };
const BALDY_LIFTS = ['Broadway', 'Lookout', 'Christmas', 'Lookout Express', 'Roundhouse Gondola', 'Challenger', "Frenchman's", 'River Run', 'Flying Squirrel', 'Seattle Ridge', 'Mayday'];
for (const e of E) { const t = e.tags || {}, g = e.geometry; if (!g || g.length < 2) continue;
  if (t.highway && RW[t.highway] && t.area !== 'yes') out.roads.push({ k: t.highway, w: +(t.width || 0) || RW[t.highway] * (t.lanes > 2 ? 1.3 : 1), n: t.name || '', p: P(g) });
  else if (t.building && g.length > 3) { const p = P(g.slice(0, -1)), a = area(p); if (a < 12) continue;
    const lv = +(t['building:levels'] || 0), ty = t.building;
    let h = +(String(t.height || '').replace(/[^0-9.]/g, '')) || 0;
    if (!h) h = lv ? lv * 3.1 + 0.6 : ty === 'garage' || ty === 'shed' || a < 40 ? 3 : ty === 'apartments' || ty === 'hotel' ? 9.5 : ty === 'commercial' || ty === 'retail' ? (a > 900 ? 7 : 6.5) : a > 600 ? 7.5 : 5.8;
    const rs = t['roof:shape'], r = rs === 'flat' ? 0 : rs === 'hipped' ? 2 : rs === 'gabled' ? 1 : a > 1500 ? 0 : a > 350 ? 2 : 1;
    out.bld.push({ p, h: Math.round(h * 10) / 10, r, t: ty === 'yes' ? '' : ty, a: Math.round(a), n: t.name || '' }); }
  else if (t.natural === 'water' && g.length > 3) out.water.push({ p: P(g.slice(0, -1)) });
  else if (t.waterway === 'river' || t.waterway === 'stream') out.rivers.push({ w: t.waterway === 'river' ? 16 : 3, n: t.name || '', p: P(g) });
  else if (t.aerialway && !BALDY_LIFTS.includes(t.name)) out.lifts.push({ n: t.name || t.aerialway, c: t.aerialway, p: g.map(q => [+q.lon.toFixed(6), +q.lat.toFixed(6)]) });
  else if (t['piste:type'] === 'downhill') out.pistes.push({ n: t.name || '', d: t['piste:difficulty'] || '', p: P(g) });
  else if (t.landuse === 'winter_sports' && g.length > 3) out.areas.push({ n: t.name || '', p: P(g.slice(0, -1)) });
}
// v52: the big dump has only 71 waterways (Overpass cut it short: no Warm Springs Creek, 100 m of Trail Creek). A waterway-only query
// (worlddata/osm/ww/waterways.json, same bbox) replaces them when it is there
{ const ww = process.env.HOME + '/Baldy-Freeride/worlddata/osm/ww/waterways.json';
  if (fs.existsSync(ww)) { const W = JSON.parse(fs.readFileSync(ww)).elements.filter(e => e.geometry && e.geometry.length > 1 && /^(river|stream)$/.test((e.tags || {}).waterway));
    if (W.length > out.rivers.length) { out.rivers = W.map(e => ({ w: e.tags.waterway === 'river' ? 16 : 3, n: e.tags.name || '', p: P(e.geometry) })); console.log('rivers from waterways.json:', out.rivers.length); } } }
// v54: creeks OSM stops short on, traced down the DEM by tools/world/trace_creeks.mjs (lower Warm Springs Creek, Trail Creek through Ketchum)
{ const tr = process.env.HOME + '/Baldy-Freeride/worlddata/osm/ww/traced.json';
  if (fs.existsSync(tr)) for (const r of JSON.parse(fs.readFileSync(tr))) { out.rivers.push({ w: r.w, n: r.n, p: r.p }); console.log('traced', r.n, r.p.length / 2, 'points'); } }
fs.writeFileSync('world/osm.json', JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), (fs.statSync('world/osm.json').size / 1e6).toFixed(2) + ' MB');
console.log(out.lifts.map(l => l.n + ':' + l.c).join(', ')); console.log(out.areas.map(a => a.n).join(', '));
