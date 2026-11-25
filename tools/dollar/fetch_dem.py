# Dollar Mountain terrain: USGS 3DEP-derived elevation (AWS Terrain Tiles, terrarium z15, ~4.8 m) for a lat/lon box.
# python3 tools/dollar/fetch_dem.py lat0 lat1 lon0 lon1 out.f32   (tiles decoded with ffmpeg, no PIL)
# Writes a float32 grid (row 0 = north) + out.json {w,h,lat0,lat1,lon0,lon1}.
import sys, math, os, json, struct, subprocess, urllib.request, array
lat0, lat1, lon0, lon1 = map(float, sys.argv[1:5]); out = sys.argv[5]; Z = 15
cache = os.path.join(os.path.dirname(os.path.abspath(out)), 'tiles'); os.makedirs(cache, exist_ok=True)
def tx(lon): return (lon + 180) / 360 * 2 ** Z
def ty(lat): r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** Z
x0, x1, y0, y1 = int(tx(lon0)), int(tx(lon1)), int(ty(lat1)), int(ty(lat0))
tiles = {}
for X in range(x0, x1 + 1):
    for Y in range(y0, y1 + 1):
        f = os.path.join(cache, f'{Z}_{X}_{Y}.png')
        if not os.path.exists(f):
            d = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{X}/{Y}.png', timeout=30).read(); open(f, 'wb').write(d)
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
        tiles[(X, Y)] = raw
def elev(px, py):  # global pixel coords at zoom Z (256 px tiles)
    X, Y = int(px // 256), int(py // 256); t = tiles[(X, Y)]; i = (int(py) % 256 * 256 + int(px) % 256) * 3
    return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768
def bil(px, py):
    i, j = math.floor(px - 0.5), math.floor(py - 0.5); fx, fy = px - 0.5 - i, py - 0.5 - j
    return (elev(i, j) * (1 - fx) + elev(i + 1, j) * fx) * (1 - fy) + (elev(i, j + 1) * (1 - fx) + elev(i + 1, j + 1) * fx) * fy
latm = (lat0 + lat1) / 2; mlat = 111132.9; mlon = 111319.5 * math.cos(math.radians(latm))
W = (lon1 - lon0) * mlon; H = (lat1 - lat0) * mlat; n = int(sys.argv[6]) if len(sys.argv) > 6 else 512
g = array.array('f')
for j in range(n):
    lat = lat1 - (lat1 - lat0) * j / (n - 1)
    for i in range(n):
        lon = lon0 + (lon1 - lon0) * i / (n - 1); g.append(bil(tx(lon) * 256, ty(lat) * 256))
open(out, 'wb').write(g.tobytes())
json.dump({'n': n, 'w': W, 'h': H, 'lat0': lat0, 'lat1': lat1, 'lon0': lon0, 'lon1': lon1, 'min': min(g), 'max': max(g)}, open(out + '.json', 'w'))
print('grid', n, 'x', n, f'{W:.0f} x {H:.0f} m', 'elev', round(min(g)), '..', round(max(g)))
