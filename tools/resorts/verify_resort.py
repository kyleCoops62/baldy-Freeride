#!/usr/bin/env python3
"""Verify a resort's built data against its published stats and write resort_manifest.json.

Usage: python3 tools/resorts/verify_resort.py baldy
Prints a pass/fail summary only. Exit code 1 if any check FAILs (>5%), 0 otherwise.
Rules (Kyle 11-27 + review): within 2% = PASS, 2-5% = FLAG (review), over 5% = FAIL (not shipped).
Elevations are sampled from the DEM the game ships (baldy.png: (R*256+G)/10 m, USGS 3DEP).
"""
import json, math, sys, os, datetime
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Baldy's DEM box, copied from src/js/12_terrain_data.js (DEM) and 13_height.js (lonlat)
DEM = dict(n=512, w=7650.63, h=7795.76, lat0=43.635, lat1=43.705, lon0=-114.45, lon1=-114.355)

def load_dem():
    a = np.asarray(Image.open(os.path.join(ROOT, 'baldy.png')).convert('RGBA')).astype(np.float64)
    return (a[..., 0] * 256 + a[..., 1]) / 10.0

def lonlat(lat, lon):
    W, H = DEM['w'], DEM['h']
    return ((lon - DEM['lon0']) / (DEM['lon1'] - DEM['lon0']) * W - W / 2,
            (DEM['lat1'] - lat) / (DEM['lat1'] - DEM['lat0']) * H - H / 2)

def sampler(z):
    n = DEM['n']; dx = DEM['w'] / (n - 1); dz = DEM['h'] / (n - 1)
    def h(x, y):
        fx = (x + DEM['w'] / 2) / dx; fz = (y + DEM['h'] / 2) / dz
        i = min(max(int(fx), 0), n - 2); j = min(max(int(fz), 0), n - 2)
        tx = min(max(fx - i, 0), 1); tz = min(max(fz - j, 0), 1)
        return (z[j, i] * (1 - tx) * (1 - tz) + z[j, i + 1] * tx * (1 - tz)
                + z[j + 1, i] * (1 - tx) * tz + z[j + 1, i + 1] * tx * tz)
    return h

def grade(got, want):
    if want is None: return 'GAP', None
    e = abs(got - want) / abs(want) * 100
    return ('PASS' if e <= 2 else 'FLAG' if e <= 5 else 'FAIL'), round(e, 2)

def main(rid):
    pub = json.load(open(os.path.join(ROOT, 'resorts', rid, 'published.json')))
    h = sampler(load_dem())
    lines = json.load(open(os.path.join(ROOT, 'lines.json')))
    lifts = json.load(open(os.path.join(ROOT, 'lifts.json')))
    pts = []  # (elev, label)
    for r in lines['runs']:
        for k in ('top', 'bot'):
            pts.append((h(*r[k]), f"run {r['n']} {k}"))
    lift_rows = []
    for L in lifts:
        xz = [lonlat(p[1], p[0]) for p in L['p']]
        ys = [h(x, y) for x, y in xz]
        horiz = sum(math.dist(xz[i], xz[i + 1]) for i in range(len(xz) - 1))
        slope = sum(math.hypot(math.dist(xz[i], xz[i + 1]), ys[i + 1] - ys[i]) for i in range(len(xz) - 1))
        lo, hi = min(ys[0], ys[-1]), max(ys[0], ys[-1])
        pts += [(ys[0], f"lift {L['n']} end"), (ys[-1], f"lift {L['n']} end")]
        want = pub['lifts'].get(L['n'])
        st, err = grade(slope, want)
        lift_rows.append(dict(name=L['n'], type=L['c'], slope_len_m=round(slope, 1), horiz_len_m=round(horiz, 1),
                              rise_m=round(hi - lo, 1), published_m=want, status=st, err_pct=err))
    top = max(pts); base = min(pts)
    checks = []
    for key, got, label in (('top_m', top[0], top[1]), ('base_m', base[0], base[1]), ('vertical_m', top[0] - base[0], 'top - base')):
        st, err = grade(got, pub.get(key))
        checks.append(dict(check=key, computed=round(got, 1), published=pub.get(key), err_pct=err, status=st, at=label))
    gaps = [f"no published length for lift {r['name']}" for r in lift_rows if r['status'] == 'GAP']
    allst = [c['status'] for c in checks] + [r['status'] for r in lift_rows]
    man = dict(
        resort=rid, name=pub['name'], built=datetime.date.today().isoformat(),
        sources=dict(
            terrain=dict(name='USGS 3DEP (via AWS terrain tiles), resampled to the game grid', resolution_m=15, detail='4 m lidar offset layer (detail.png)'),
            runs=dict(name='OpenStreetMap piste:type (ODbL)', count=len(lines['runs'])),
            lifts=dict(name='OpenStreetMap aerialway (ODbL)', count=len(lifts)),
            imagery=dict(name='NAIP / Copernicus Sentinel-2', resolution_m=None),
            published=pub['source']),
        checks=checks, lifts=lift_rows, gaps=gaps,
        confidence=dict(terrain=None, runs=None, lifts=None, buildings=None),
        verdict='FAIL' if 'FAIL' in allst else 'FLAG' if 'FLAG' in allst else 'PASS')
    out = os.path.join(ROOT, 'resorts', rid, 'resort_manifest.json')
    json.dump(man, open(out, 'w'), indent=1)
    for c in checks:
        print(f"{c['status']:4} {c['check']:11} computed {c['computed']:8} published {c['published']}  err {c['err_pct']}%  ({c['at']})")
    print(f"lifts: {len(lift_rows)} measured, {sum(r['status']=='GAP' for r in lift_rows)} with no published length")
    print('VERDICT', man['verdict'], '->', os.path.relpath(out, ROOT))
    return 1 if man['verdict'] == 'FAIL' else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'baldy'))
