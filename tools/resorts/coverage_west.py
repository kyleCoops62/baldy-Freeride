#!/usr/bin/env python3
"""Best elevation source for every operating western US ski area (pipeline planning).

Usage: python3 tools/resorts/coverage_west.py
For each area in resorts/west/checklist.json (operating, downhill): which 10 km UTM tiles its bbox + 500 m
touches, and whether a USGS 3DEP 1 m lidar project has a tile there (newest project named).
Tile-level only: a project can cover part of a tile, so 'full' means every tile has some 1 m project, not
every pixel (terrain_3dep.py measures pixel coverage when it builds). Writes resorts/west/coverage.json and
prints a pass/fail-style summary. Index per state is cached by terrain_3dep.index().
"""
import json, math, os, sys
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain_3dep import index, ROOT, BUF

areas = [r for r in json.load(open(os.path.join(ROOT, 'resorts', 'west', 'checklist.json')))
         if r.get('status') == 'operating' and 'downhill' in (r.get('activities') or []) and r.get('bbox')]
states = sorted({r['state'] for r in areas}, key=lambda s: s == 'ID')
idx = {}
for st in states:
    idx[st] = index(st)
    print(f'index {st}: {len(idx[st])} tiles with 1 m lidar', flush=True)

rows, tally = [], {}
for r in areas:
    bb = r['bbox']
    zone = int((r['centroid']['lon'] + 180) // 6) + 1
    tr = Transformer.from_crs(4326, 26900 + zone, always_xy=True)
    xs, ys = tr.transform([bb['min_lon'], bb['max_lon'], bb['min_lon'], bb['max_lon']],
                          [bb['min_lat'], bb['min_lat'], bb['max_lat'], bb['max_lat']])
    E0, E1, N0, N1 = min(xs) - BUF, max(xs) + BUF, min(ys) - BUF, max(ys) + BUF
    tiles, have, projs = 0, 0, set()
    for tx in range(int(E0 // 10000), int((E1 - 1) // 10000) + 1):
        for ty in range(int(N0 // 10000) + 1, int((N1 - 1) // 10000) + 2):
            tiles += 1
            c = sorted(idx[r['state']].get(f'x{tx}y{ty}_z{zone}', []) + idx[r['state']].get(f'x{tx}y{ty}_z0', []), key=lambda e: -e[2])
            if c:
                have += 1; projs.add((c[0][0], c[0][2]))
    best = '1 m lidar (3DEP), all tiles' if have == tiles else '1 m lidar (3DEP), some tiles' if have else '10 m (3DEP 1/3 arc-second) only'
    tally[best] = tally.get(best, 0) + 1
    rows.append(dict(id=r['id'], name=r['name'], state=r['state'], tiles=tiles, tiles_1m=have, best=best,
                     newest=sorted(projs, key=lambda p: -p[1])[:3]))
json.dump(rows, open(os.path.join(ROOT, 'resorts', 'west', 'coverage.json'), 'w'), indent=1)
print(f'{len(rows)} operating downhill areas')
for k, v in sorted(tally.items(), key=lambda kv: -kv[1]):
    print(f'  {v:4}  {k}')
by = {}
for r in rows:
    s = by.setdefault(r['state'], [0, 0]); s[0] += 1; s[1] += r['best'].endswith('all tiles')
print('  by state (full 1 m / areas): ' + ', '.join(f'{k} {v[1]}/{v[0]}' for k, v in sorted(by.items())))
for r in rows:
    if not r['tiles_1m']:
        print(f"  10 m only: {r['name']} ({r['state']})")
