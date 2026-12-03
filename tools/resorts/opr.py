#!/usr/bin/env python3
"""USGS 3DEP OPR (original product resolution) DEMs: index + coverage for ski areas.

The '1m' product is a resampled subset; OPR holds each lidar project's own DEM (often 0.5 m) and covers areas the
1 m set misses. Each OPR subproject on prd-tnm S3 has a GDAL .vrt listing its tiles with their pixel rectangles.

Usage: python3 tools/resorts/opr.py [area ids...]      (default: every area in coverage.json not fully 1 m)
Reads only the first 4 KB of each subproject's VRT to get its extent, and the full VRT only when it overlaps an area.
Writes coverage.json rows' 'opr' = best subproject (covers >= 99% at the finest resolution, else most cover) and
prints a pass/fail summary.
"""
import json, os, re, sys, urllib.request, urllib.parse
from pyproj import CRS, Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain_3dep import get, s3_list, ROOT, S3

OPR = 'StagedProducts/Elevation/OPR/Projects/'
CACHE = os.path.join(ROOT, 'resorts', 'cache', 'opr')


def head(url, n=4096):
    req = urllib.request.Request(url, headers={'Range': f'bytes=0-{n - 1}'})
    for i in range(5):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            if i == 4:
                raise


def vrt_meta(txt):
    srs = re.search(r'<SRS[^>]*>(.*?)</SRS>', txt, re.S).group(1)
    srs = srs.replace('&quot;', '"')
    m = re.search(r'(PROJCS\[.*\]\])\s*,\s*VERT_CS', srs, re.S)
    crs = CRS.from_wkt(m.group(1) if m else srs)
    gt = [float(v) for v in re.search(r'<GeoTransform>(.*?)</GeoTransform>', txt).group(1).split(',')]
    W = int(re.search(r'rasterXSize="(\d+)"', txt).group(1)); H = int(re.search(r'rasterYSize="(\d+)"', txt).group(1))
    return crs, gt, W, H


def subprojects(state):
    f = os.path.join(CACHE, f'subs_{state}.json')
    if os.path.exists(f):
        return json.load(open(f))
    _, projs = s3_list(OPR, delim=True)
    out = []
    for p in projs:
        name = p[len(OPR):].strip('/')
        if not name.startswith(state + '_'):
            continue
        keys, subs = s3_list(p, delim=True)
        for d in [p] + subs:
            ks = keys if d == p else s3_list(d, delim=True)[0]
            v = [k for k in ks if k.endswith('.vrt')]
            if not v:
                continue
            try:
                crs, gt, W, H = vrt_meta(head(S3 + urllib.parse.quote(v[0])))
            except Exception as e:
                print('  skip', v[0], e); continue
            yr = max([int(y) for y in re.findall(r'(20\d\d|19\d\d)', d)] + [2000 + int(y) for y in re.findall(r'_[A-Z](\d\d)/?$', name)] or [0])
            out.append(dict(project=name, sub=d[len(p):].strip('/') or name, vrt=v[0], year=yr, res=abs(gt[1]),
                            crs=crs.to_wkt(), x0=gt[0], y1=gt[3], x1=gt[0] + W * gt[1], y0=gt[3] + H * gt[5]))
    os.makedirs(CACHE, exist_ok=True)
    json.dump(out, open(f, 'w'))
    return out


def tiles(sub):
    f = os.path.join(CACHE, re.sub(r'[^\w]', '_', sub['vrt']) + '.json')
    if os.path.exists(f):
        return json.load(open(f))
    txt = get(S3 + urllib.parse.quote(sub['vrt'])).decode('utf-8', 'replace')
    gt = [float(v) for v in re.search(r'<GeoTransform>(.*?)</GeoTransform>', txt).group(1).split(',')]
    out = []
    for m in re.finditer(r'<SourceFilename[^>]*>([^<]+)</SourceFilename>.*?<DstRect xOff="([\d.]+)" yOff="([\d.]+)" xSize="([\d.]+)" ySize="([\d.]+)"', txt, re.S):
        xo, yo, xs, ys = map(float, m.group(2, 3, 4, 5))
        out.append([gt[0] + xo * gt[1], gt[3] + (yo + ys) * gt[5], gt[0] + (xo + xs) * gt[1], gt[3] + yo * gt[5],
                    m.group(1).replace('/vsicurl/', '')])
    json.dump(out, open(f, 'w'))
    return out


def cover(sub, bb, n=25, tl=None):
    tr = Transformer.from_crs(4326, CRS.from_wkt(sub['crs']), always_xy=True)
    lons = [bb['min_lon'] + (bb['max_lon'] - bb['min_lon']) * (i + 0.5) / n for i in range(n) for _ in range(n)]
    lats = [bb['min_lat'] + (bb['max_lat'] - bb['min_lat']) * (j + 0.5) / n for _ in range(n) for j in range(n)]
    xs, ys = tr.transform(lons, lats)
    if tl is None:   # extent only
        return 100 * sum(sub['x0'] <= x <= sub['x1'] and sub['y0'] <= y <= sub['y1'] for x, y in zip(xs, ys)) / n / n
    return 100 * sum(any(t[0] <= x <= t[2] and t[1] <= y <= t[3] for t in tl) for x, y in zip(xs, ys)) / n / n


def main(ids):
    cf = os.path.join(ROOT, 'resorts', 'west', 'coverage.json')
    rows = json.load(open(cf))
    areas = {r['id']: r for r in json.load(open(os.path.join(ROOT, 'resorts', 'west', 'checklist.json')))}
    todo = [r for r in rows if r['id'] in ids] if ids else [r for r in rows if not r['best'].endswith('all tiles')]
    subs = {}
    tally = {}
    for r in todo:
        st = r['state']
        if st not in subs:
            subs[st] = subprojects(st)
            print(f'OPR {st}: {len(subs[st])} subprojects', flush=True)
        bb = areas[r['id']]['bbox']
        cands = []
        for s in subs[st]:
            if cover(s, bb) <= 0:
                continue
            c = round(cover(s, bb, tl=tiles(s)), 1)
            if c > 0:
                cands.append(dict(project=s['project'], sub=s['sub'], year=s['year'], res_m=s['res'], cover_pct=c, vrt=S3 + s['vrt']))
        cands.sort(key=lambda c: (c['cover_pct'] >= 99, -c['res_m'] if c['cover_pct'] >= 99 else c['cover_pct'], c['year']), reverse=True)
        r['opr'] = cands[:4]
        b = cands[0] if cands else None
        res = 'PASS' if b and b['cover_pct'] >= 99 else 'PART' if b else 'NONE'
        tally[res] = tally.get(res, 0) + 1
        print(f"{res:4} {r['name'][:34]:34} {st} " + (f"{b['sub'][:40]} {b['res_m']} m {b['year']} cover {b['cover_pct']}%" if b else '-'), flush=True)
    json.dump(rows, open(cf, 'w'), indent=1)
    print('summary', tally)


if __name__ == '__main__':
    main(sys.argv[1:])
