#!/usr/bin/env python3
"""Verify the lidar sources Gemini found (resorts/sources/us_gaps.json) before the pipeline uses them.

Usage: python3 tools/resorts/verify_sources.py
For every record (and its alternatives) that names a NOAA Digital Coast dataset ID, reads that dataset's tile
index from the public NOAA bucket (noaa-nos-coastal-lidar-pds: laz/geoid*/<ID>/ point clouds, dem/*_<ID>/ DEMs)
and measures how much of the ski area's bbox its tiles actually cover (25 x 25 sample grid).
Writes verify={...} into each record and prints a pass/fail summary:
PASS = a dataset that exists in the bucket covers >= 99% of the area. PART = some. FAIL = none found / no cover.
License: NOAA Digital Coast and USGS data are US Government public domain (checked once, not per record).
"""
import io, json, os, re, sys, zipfile, urllib.request
import shapefile
from pyproj import CRS, Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain_3dep import get, s3_list, ROOT

NB = 'https://noaa-nos-coastal-lidar-pds.s3.us-east-1.amazonaws.com/'
CACHE = os.path.join(ROOT, 'resorts', 'cache', 'noaa')
_dem_dirs = None


def nb_list(prefix, delim=False):
    keys, prefs, tok = [], [], None
    while True:
        q = f'?list-type=2&max-keys=1000&prefix={prefix}' + ('&delimiter=/' if delim else '')
        if tok:
            q += '&continuation-token=' + urllib.parse.quote(tok)
        x = get(NB + q).decode()
        keys += re.findall(r'<Key>([^<]+)</Key>', x)
        prefs += re.findall(r'<Prefix>([^<]+)</Prefix>', x)[1:]
        m = re.search(r'<NextContinuationToken>([^<]+)</NextContinuationToken>', x)
        if not m:
            return keys, prefs
        tok = m.group(1)


def datasets(nid):
    """[(kind, prefix)] of everything in the bucket with this NOAA ID."""
    global _dem_dirs
    out = []
    for g in ('geoid18', 'geoid12b', 'geoid12a', 'geoid09', 'geoid03'):
        k, _ = nb_list(f'laz/{g}/{nid}/', delim=True)
        if k:
            out.append(('point cloud', f'laz/{g}/{nid}/'))
            break
    if _dem_dirs is None:
        _dem_dirs = nb_list('dem/', delim=True)[1]
    out += [('DEM', p) for p in _dem_dirs if p.rstrip('/').endswith('_' + nid)]
    return out


def tile_boxes(prefix):
    """Tile polygons' bounding boxes in lon/lat from the dataset's tileindex*.zip shapefile."""
    keys, _ = nb_list(prefix, delim=True)
    z = [k for k in keys if os.path.basename(k).startswith('tileindex') and k.endswith('.zip')]
    if not z:
        return None
    dest = os.path.join(CACHE, z[0].replace('/', '_'))
    zf = zipfile.ZipFile(get(NB + z[0], dest))
    base = [n[:-4] for n in zf.namelist() if n.lower().endswith('.shp')][0]
    rd = shapefile.Reader(shp=io.BytesIO(zf.read(base + '.shp')), shx=io.BytesIO(zf.read(base + '.shx')),
                          dbf=io.BytesIO(zf.read(base + '.dbf')))
    prj = [n for n in zf.namelist() if n.lower().endswith('.prj')]
    crs = CRS.from_wkt(zf.read(prj[0]).decode('latin-1')) if prj else CRS.from_epsg(4326)
    tr = Transformer.from_crs(crs, 4326, always_xy=True)
    boxes = []
    for s in rd.shapes():
        x0, y0, x1, y1 = s.bbox
        xs, ys = tr.transform([x0, x1, x0, x1], [y0, y0, y1, y1])
        boxes.append((min(xs), min(ys), max(xs), max(ys)))
    return boxes


def coverage(boxes, bb, n=25):
    hit = 0
    for i in range(n):
        for j in range(n):
            lon = bb['min_lon'] + (bb['max_lon'] - bb['min_lon']) * (i + 0.5) / n
            lat = bb['min_lat'] + (bb['max_lat'] - bb['min_lat']) * (j + 0.5) / n
            hit += any(b[0] <= lon <= b[2] and b[1] <= lat <= b[3] for b in boxes)
    return round(100 * hit / n / n, 1)


def ids_of(rec):
    s = json.dumps(rec)
    return [i for i in dict.fromkeys(re.findall(r'(?:ID[=: ]+|_|m|/)(\d{4,5})\b', s)) if not 1990 <= int(i) <= 2030]


def main():
    import urllib.parse  # noqa: F401  (nb_list)
    f = os.path.join(ROOT, 'resorts', 'sources', 'us_gaps.json')
    recs = json.load(open(f))
    areas = {r['id']: r for r in json.load(open(os.path.join(ROOT, 'resorts', 'west', 'checklist.json')))}
    tally = {}
    for r in recs:
        bb = areas[r['area']]['bbox']
        best = None
        for nid in ids_of(r):
            for kind, pre in datasets(nid):
                boxes = tile_boxes(pre)
                if not boxes:
                    continue
                c = coverage(boxes, bb)
                cand = dict(noaa_id=nid, kind=kind, prefix=NB + pre, tiles=len(boxes), area_cover_pct=c)
                if not best or (c, kind == 'DEM') > (best['area_cover_pct'], best['kind'] == 'DEM'):
                    best = cand
        st = 'FAIL' if not best or best['area_cover_pct'] == 0 else 'PASS' if best['area_cover_pct'] >= 99 else 'PART'
        if not best:
            st = 'CHECK'   # no NOAA dataset named: needs its own portal check (DGGS, MSL, USGS OPR)
        r['verify'] = dict(status=st, checked='2026-12-03', method='NOAA bucket tile index vs OpenSkiMap bbox',
                           license='US Government public domain (NOAA/USGS)' if best else None, best=best)
        r['verified'] = st == 'PASS'
        tally[st] = tally.get(st, 0) + 1
        print(f"{st:5} {r['area'][:32]:32} {(best or {}).get('kind', '-'):11} id {(best or {}).get('noaa_id', '-'):5} "
              f"cover {(best or {}).get('area_cover_pct', 0):5}%  ({r['resolution_m']} m claimed)", flush=True)
    json.dump(recs, open(f, 'w'), indent=1)
    print('summary', tally)


if __name__ == '__main__':
    main()
