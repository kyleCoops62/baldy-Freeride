#!/usr/bin/env python3
"""Resort terrain from USGS 3DEP 1 m lidar DEMs (pipeline step 2).

Usage: python3 tools/resorts/terrain_3dep.py <checklist id>   e.g. id-sun-valley-bald-mountain
       python3 tools/resorts/terrain_3dep.py wood-river-valley --box 43.445 43.72 -114.47 -114.235 --state ID
Needs: numpy, pillow, pyproj, tifffile, imagecodecs. Network: prd-tnm.s3.amazonaws.com only.

1. Area = the resort's OpenSkiMap bbox (resorts/west/checklist.json) + 500 m buffer, in its UTM zone (NAD83).
2. Finds every 3DEP 1 m project tile (10 km UTM tiles) that covers it, newest project first
   (index cached in resorts/cache/3dep_index_<ST>.json, tiles in resorts/cache/3dep/).
3. Mosaics at 1 m: each pixel takes the newest lidar that has data there. Pixels no 1 m project covers
   are filled from 3DEP 1/3 arc-second (~10 m) and counted as gaps (never invented).
4. Writes resorts/<id>/terrain/: L0 = 1 m, L1 = 2 m ... tiles of 512x512 as 16-bit PNG
   (h = hmin + v * 0.05 m), plus terrain.json (grid, sources, coverage, gaps).
Prints only a pass/fail summary. Big outputs are gitignored: only terrain.json is committed.
"""
import json, math, os, re, sys, time, urllib.request, urllib.parse, datetime
import numpy as np, tifffile
from PIL import Image
from pyproj import Transformer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S3 = 'https://prd-tnm.s3.amazonaws.com/'
P1M = 'StagedProducts/Elevation/1m/Projects/'
TILE, STEP, BUF, NODATA = 512, 0.05, 500.0, -1e5
CACHE = os.path.join(ROOT, 'resorts', 'cache')


def get(url, dest=None):
    if dest and os.path.exists(dest):
        return dest
    for i in range(6):   # S3 through the proxy resets now and then
        try:
            with urllib.request.urlopen(url, timeout=600) as r:
                data = r.read()
            break
        except Exception:
            if i == 5:
                raise
            time.sleep(2 ** i)
    if not dest:
        return data
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    tmp = dest + '.part'
    open(tmp, 'wb').write(data)
    os.replace(tmp, dest)
    return dest


def s3_list(prefix, delim=False):
    keys, prefs, tok = [], [], None
    while True:
        q = f'?list-type=2&max-keys=1000&prefix={urllib.parse.quote(prefix, safe="/")}' + ('&delimiter=/' if delim else '')
        if tok:
            q += '&continuation-token=' + urllib.parse.quote(tok)
        x = get(S3 + q).decode()
        keys += re.findall(r'<Key>([^<]+)</Key>', x)
        prefs += re.findall(r'<Prefix>([^<]+)</Prefix>', x)[1:] if delim else []
        m = re.search(r'<NextContinuationToken>([^<]+)</NextContinuationToken>', x)
        if not m:
            return keys, prefs
        tok = m.group(1)


def index(state):
    """{ 'x71y485_z11': [[project, key, year], ...] } for every 1 m project whose name starts with the state."""
    f = os.path.join(CACHE, f'3dep_index_{state}.json')
    if os.path.exists(f):
        return json.load(open(f))
    _, projects = s3_list(P1M, delim=True)
    idx = {}
    for p in projects:
        name = p[len(P1M):].strip('/')
        if not name.startswith(state + '_'):
            continue
        keys, _ = s3_list(p + 'TIFF/')
        yr = max([int(y) for y in re.findall(r'(20\d\d|19\d\d)', name)] + [2000 + int(y) for y in re.findall(r'_[A-Z](\d\d)$', name)] or [0])  # name year or delivery suffix (C25 = 2025), newest wins
        for k in keys:
            m = re.search(r'USGS_1M_(\d+)_x(\d+)y(\d+)', k) or re.search(r'USGS_one_meter_()x(\d+)y(\d+)', k)
            if m and k.endswith('.tif'):   # older projects (USGS_one_meter_xNNyNNN) don't name the UTM zone: z0 = any
                idx.setdefault(f'x{m[2]}y{m[3]}_z{m[1] or 0}', []).append([name, k, yr])
    for v in idx.values():
        v.sort(key=lambda e: -e[2])
    os.makedirs(CACHE, exist_ok=True)
    json.dump(idx, open(f, 'w'))
    return idx


def read_tile(path):
    t = tifffile.TiffFile(path)
    p = t.pages[0]
    tp = p.tags['ModelTiepointTag'].value
    sc = p.tags['ModelPixelScaleTag'].value
    a = p.asarray().astype(np.float32)
    a[a < -1e4] = np.nan
    return a, tp[3], tp[4], sc[0]


def paste(out, E0, N1, a, e0, n1, res):
    """Copy a (origin e0,n1 top-left, res m) into out (origin E0,N1, 1 m) where out is still empty."""
    assert abs(res - 1) < 1e-6
    H, W = out.shape
    c0 = int(round(E0 - e0)); r0 = int(round(n1 - N1))   # out pixel (0,0) in tile pixels
    rs, re_ = max(r0, 0), min(r0 + H, a.shape[0])
    cs, ce = max(c0, 0), min(c0 + W, a.shape[1])
    if rs >= re_ or cs >= ce:
        return 0
    src = a[rs:re_, cs:ce]
    dst = out[rs - r0:re_ - r0, cs - c0:ce - c0]
    m = np.isnan(dst) & ~np.isnan(src)
    dst[m] = src[m]
    return int(m.sum())


def fill_13(out, E0, N1, zone, tr_inv):
    """Fill NaNs from 3DEP 1/3 arc-second (bilinear). Returns filled count and files used."""
    rr, cc = np.nonzero(np.isnan(out))
    if rr.size == 0:
        return 0, []
    lon, lat = tr_inv.transform(E0 + cc + 0.5, N1 - rr - 0.5)
    used = []
    for la in range(int(math.floor(lat.min())) + 1, int(math.floor(lat.max())) + 2):
        for lo in range(int(math.ceil(-lon.max())), int(math.ceil(-lon.min())) + 1):
            name = f'n{la:02d}w{lo:03d}'
            key = f'StagedProducts/Elevation/13/TIFF/current/{name}/USGS_13_{name}.tif'
            dest = os.path.join(CACHE, '3dep13', name + '.tif')
            try:
                get(S3 + key, dest)
            except Exception:
                continue
            t = tifffile.TiffFile(dest); p = t.pages[0]
            tp, sc = p.tags['ModelTiepointTag'].value, p.tags['ModelPixelScaleTag'].value
            a = p.asarray().astype(np.float32); a[a < -1e4] = np.nan
            fx = (lon - tp[3]) / sc[0] - 0.5; fy = (tp[4] - lat) / sc[1] - 0.5
            ok = (fx >= 0) & (fy >= 0) & (fx < a.shape[1] - 1) & (fy < a.shape[0] - 1)
            i, j = fx[ok].astype(int), fy[ok].astype(int); tx, ty = fx[ok] - i, fy[ok] - j
            v = (a[j, i] * (1 - tx) * (1 - ty) + a[j, i + 1] * tx * (1 - ty) + a[j + 1, i] * (1 - tx) * ty + a[j + 1, i + 1] * tx * ty)
            sel = ok.copy(); sel[ok] = ~np.isnan(v)
            out[rr[sel], cc[sel]] = v[~np.isnan(v)]
            used.append(key)
    return int(np.isfinite(out[rr, cc]).sum()), used


def write_lods(out, hmin, tdir):
    lv, a, counts = 0, out, []
    while True:
        d = os.path.join(tdir, f'L{lv}')
        os.makedirs(d, exist_ok=True)
        ny, nx = math.ceil(a.shape[0] / TILE), math.ceil(a.shape[1] / TILE)
        for ty in range(ny):
            for tx in range(nx):
                b = a[ty * TILE:(ty + 1) * TILE, tx * TILE:(tx + 1) * TILE]
                q = np.zeros((TILE, TILE), np.uint16)
                v = np.clip(np.round((np.nan_to_num(b, nan=hmin) - hmin) / STEP), 0, 65535).astype(np.uint16)
                q[:b.shape[0], :b.shape[1]] = v
                Image.fromarray(q).save(os.path.join(d, f'{tx}_{ty}.png'), optimize=True)
        counts.append([nx, ny])
        if nx == 1 and ny == 1:
            return counts
        h2, w2 = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
        a = np.nanmean(a[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2), axis=(1, 3)).astype(np.float32)
        lv += 1


def main(rid):
    if '--box' in sys.argv:   # any area: --box lat0 lat1 lon0 lon1 --state ID (e.g. the whole Wood River Valley)
        a = sys.argv[sys.argv.index('--box') + 1:][:4]; lat0, lat1, lon0, lon1 = map(float, a)
        res = dict(id=rid, state=sys.argv[sys.argv.index('--state') + 1], centroid=dict(lon=(lon0 + lon1) / 2),
                   bbox=dict(min_lat=lat0, max_lat=lat1, min_lon=lon0, max_lon=lon1))
    else:
        res = {r['id']: r for r in json.load(open(os.path.join(ROOT, 'resorts', 'west', 'checklist.json')))}[rid]
    bb = res['bbox']
    zone = int((res['centroid']['lon'] + 180) // 6) + 1
    epsg = 26900 + zone
    tr = Transformer.from_crs(4326, epsg, always_xy=True)
    tr_inv = Transformer.from_crs(epsg, 4326, always_xy=True)
    xs, ys = tr.transform([bb['min_lon'], bb['max_lon'], bb['min_lon'], bb['max_lon']],
                          [bb['min_lat'], bb['min_lat'], bb['max_lat'], bb['max_lat']])
    E0, E1 = math.floor(min(xs) - BUF), math.ceil(max(xs) + BUF)
    N0, N1 = math.floor(min(ys) - BUF), math.ceil(max(ys) + BUF)
    out = np.full((N1 - N0, E1 - E0), np.nan, np.float32)
    idx = index(res['state'])
    used = {}
    for tx in range(E0 // 10000, (E1 - 1) // 10000 + 1):
        for ty in range(N0 // 10000 + 1, (N1 - 1) // 10000 + 2):   # tile yNNN = its top edge in 10 km
            for name, key, yr in sorted(idx.get(f'x{tx}y{ty}_z{zone}', []) + idx.get(f'x{tx}y{ty}_z0', []), key=lambda e: -e[2]):
                dest = os.path.join(CACHE, '3dep', os.path.basename(key))
                get(S3 + key, dest)
                a, e0, n1, r = read_tile(dest)
                n = paste(out, E0, N1, a, e0, n1, r)
                if n:
                    u = used.setdefault(name, dict(project=name, year=yr, pixels=0, tiles=[]))
                    u['pixels'] += n; u['tiles'].append(os.path.basename(key))
    total = out.size
    gap_n = int(np.isnan(out).sum())
    filled, f13 = fill_13(out, E0, N1, zone, tr_inv) if gap_n else (0, [])
    left = int(np.isnan(out).sum())
    hmin, hmax = float(np.nanmin(out)), float(np.nanmax(out))
    if hmax - hmin > 65535 * STEP:
        sys.exit(f'FAIL relief {hmax - hmin:.0f} m does not fit 16 bits at {STEP} m')
    tdir = os.path.join(ROOT, 'resorts', rid, 'terrain')
    lods = write_lods(out, hmin, tdir)
    np.save(os.path.join(CACHE, f'{rid}_1m.npy'), out)   # full mosaic for verify (gitignored)
    meta = dict(resort=rid, built=datetime.date.today().isoformat(), crs=f'EPSG:{epsg} (NAD83 / UTM {zone}N)',
                origin_e=E0, origin_n=N1, width=out.shape[1], height=out.shape[0], res_m=1.0,
                buffer_m=BUF, tile=TILE, encoding=f'uint16 PNG, h = hmin + v * {STEP}', hmin=round(hmin, 3),
                hmax=round(hmax, 3), lods=[dict(level=i, res_m=2 ** i, tiles=c) for i, c in enumerate(lods)],
                sources=sorted(used.values(), key=lambda u: -u['year']),
                coverage_1m_pct=round(100 * (total - gap_n) / total, 3),
                gaps=dict(pixels_without_1m=gap_n, filled_from_3dep_13as=filled, still_empty=left, fill_files=f13))
    json.dump(meta, open(os.path.join(tdir, 'terrain.json'), 'w'), indent=1)
    print(f"{'PASS' if left == 0 else 'FAIL'} {rid}: {out.shape[1]}x{out.shape[0]} m at 1 m, {hmin:.1f}-{hmax:.1f} m, "
          f"1 m lidar {meta['coverage_1m_pct']}%, 10 m fill {filled} px, empty {left} px")
    for u in meta['sources']:
        print(f"  source {u['project']} ({u['year']}): {u['pixels']} px from {len(u['tiles'])} tiles")
    print(f"  LODs: {len(lods)} levels, L0 {lods[0][0]}x{lods[0][1]} tiles -> {os.path.relpath(tdir, ROOT)}")
    return 0 if left == 0 else 1


if __name__ == '__main__':
    import urllib.parse
    sys.exit(main(sys.argv[1]))
