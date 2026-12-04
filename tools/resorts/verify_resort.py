#!/usr/bin/env python3
"""Verify a resort's built data against its published stats and write resort_manifest.json.

Usage: python3 tools/resorts/verify_resort.py id-sun-valley-bald-mountain   (LIDAR=<id> measures on the 1 m terrain_3dep.py mosaic)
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

def game_to_ll(x, z):
    W, H = DEM['w'], DEM['h']
    return (DEM['lon0'] + (x + W / 2) / W * (DEM['lon1'] - DEM['lon0']),
            DEM['lat1'] - (z + H / 2) / H * (DEM['lat1'] - DEM['lat0']))

def lidar(cid):
    """Sampler on the 1 m 3DEP mosaic from terrain_3dep.py, in game x/z. Returns (h, to_xy) where to_xy maps
    lon/lat to the UTM plane so lengths are measured there."""
    from pyproj import Transformer
    R = float(os.environ.get('LIDAR_RES', '1'))   # 0.5 = the --opr --res 0.5 build
    m = json.load(open(os.path.join(ROOT, 'resorts', cid, 'terrain' if R == 1 else f'terrain_{R:g}m', 'terrain.json')))
    a = np.load(os.path.join(ROOT, 'resorts', 'cache', cid + ('_1m.npy' if R == 1 else f'_{R:g}m.npy')))
    tr = Transformer.from_crs(4326, int(m['crs'].split(':')[1].split()[0]), always_xy=True)
    def h_en(e, n):
        fx, fy = (e - m['origin_e']) / R - 0.5, (m['origin_n'] - n) / R - 0.5
        i, j = int(fx), int(fy); tx, ty = fx - i, fy - j
        return float(a[j, i] * (1 - tx) * (1 - ty) + a[j, i + 1] * tx * (1 - ty) + a[j + 1, i] * (1 - tx) * ty + a[j + 1, i + 1] * tx * ty)
    def h(x, z):
        return h_en(*tr.transform(*game_to_ll(x, z)))
    return h, h_en, tr, m

def main(rid):
    pub = json.load(open(os.path.join(ROOT, 'resorts', rid, 'published.json')))
    cid = os.environ.get('LIDAR')   # checklist id with a terrain_3dep.py mosaic: measure on the 1 m lidar
    if cid:
        h, h_en, tr, tmeta = lidar(cid)
    else:
        h = sampler(load_dem()); tmeta = None
    lines = json.load(open(os.path.join(ROOT, 'lines.json')))
    lifts = json.load(open(os.path.join(ROOT, 'lifts.json')))
    pts = []  # (elev, label)
    for r in lines['runs']:
        for k in ('top', 'bot'):
            pts.append((h(*r[k]), f"run {r['n']} {k}"))
    lift_rows = []
    for L in lifts:
        if tmeta:
            xz = [tr.transform(p[0], p[1]) for p in L['p']]
            ys = [h_en(x, y) for x, y in xz]
        else:
            xz = [lonlat(p[1], p[0]) for p in L['p']]
            ys = [h(x, y) for x, y in xz]
        horiz = sum(math.dist(xz[i], xz[i + 1]) for i in range(len(xz) - 1))
        slope = sum(math.hypot(math.dist(xz[i], xz[i + 1]), ys[i + 1] - ys[i]) for i in range(len(xz) - 1))
        lo, hi = min(ys[0], ys[-1]), max(ys[0], ys[-1])
        # graded on the path over the ground along the OSM line (the rope rides towers over it); chord kept for reference
        chord = math.hypot(horiz, hi - lo)
        pts += [(ys[0], f"lift {L['n']} end"), (ys[-1], f"lift {L['n']} end")]
        want = pub['lifts'].get(L['n'])
        st, err = grade(slope, want)
        lift_rows.append(dict(name=L['n'], type=L['c'], rope_len_m=round(chord, 1), ground_len_m=round(slope, 1), horiz_len_m=round(horiz, 1),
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
            terrain=(dict(name='USGS 3DEP lidar DEM (terrain_3dep.py)', resolution_m=tmeta['res_m'], projects=[(u['project'], u['year']) for u in tmeta['sources']],
                          coverage_1m_pct=tmeta['coverage_1m_pct'], gaps=tmeta['gaps']) if tmeta else
                     dict(name='USGS 3DEP (via AWS terrain tiles), resampled to the game grid', resolution_m=15, detail='4 m lidar offset layer (detail.png)')),
            runs=dict(name='OpenStreetMap piste:type (ODbL)', count=len(lines['runs'])),
            lifts=dict(name='OpenStreetMap aerialway (ODbL)', count=len(lifts)),
            imagery=dict(name='NAIP / Copernicus Sentinel-2', resolution_m=None),
            published=pub['source']),
        checks=checks, lifts=lift_rows, gaps=gaps,
        confidence=dict(terrain=None, runs=None, lifts=None, buildings=None),
        verdict='FAIL' if 'FAIL' in allst else 'FLAG' if 'FLAG' in allst else 'PASS')
    out = os.path.join(ROOT, 'resorts', rid, (f"resort_manifest_{tmeta['res_m']:g}m.json" if tmeta else 'resort_manifest.json'))
    json.dump(man, open(out, 'w'), indent=1)
    for c in checks:
        print(f"{c['status']:4} {c['check']:11} computed {c['computed']:8} published {c['published']}  err {c['err_pct']}%  ({c['at']})")
    print(f"lifts: {len(lift_rows)} measured, {sum(r['status']=='GAP' for r in lift_rows)} with no published length")
    print('VERDICT', man['verdict'], '->', os.path.relpath(out, ROOT))
    return 1 if man['verdict'] == 'FAIL' else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "id-sun-valley-bald-mountain"))
