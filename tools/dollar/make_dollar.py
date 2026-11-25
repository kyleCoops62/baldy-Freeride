# Builds the Dollar Mountain map files from real elevation (AWS Terrain Tiles / USGS 3DEP):
#   dollar/dollar.png  512x512: R*256+G = elevation*10 dm (game hgt = v/10 - 1700), B = tree cover (none: Dollar is a bare, groomed hill)
#   dollar/detail.png  RW x RH: R = fine relief offset from the 512 grid (128 + 25*m), G = rock 0, B = groomed 0..255
#   dollar/dollar.json the DEM box the game reads (w, h, lat/lon, rw, rh)
# python3 tools/dollar/make_dollar.py   (run from the repo root; needs ffmpeg)
import subprocess, array, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
TMP = os.path.join(ROOT, 'tools', 'dollar', 'cache'); os.makedirs(TMP, exist_ok=True); OUT = os.path.join(ROOT, 'dollar'); os.makedirs(OUT, exist_ok=True)
BOX = (43.6705, 43.7005, -114.3685, -114.327)   # lat0 lat1 lon0 lon1: Dollar summit (43.6829, -114.3486) with its north/west ski faces down to the lodge flats
N, RW = 512, 1024
def grid(n, name):
    f = os.path.join(TMP, name)
    subprocess.run([sys.executable, os.path.join(HERE, 'fetch_dem.py'), *map(str, BOX), f, str(n)], check=True)
    g = array.array('f'); g.frombytes(open(f, 'rb').read()); return g, json.load(open(f + '.json'))
c, meta = grid(N, 'coarse.f32'); fgrid, _ = grid(RW, 'fine.f32')
def cs(x, y):  # bilinear sample of the coarse grid at fractional coarse coords
    i, j = min(N - 2, max(0, int(x))), min(N - 2, max(0, int(y))); fx, fy = min(1, max(0, x - i)), min(1, max(0, y - j))
    return (c[j * N + i] * (1 - fx) + c[j * N + i + 1] * fx) * (1 - fy) + (c[(j + 1) * N + i] * (1 - fx) + c[(j + 1) * N + i + 1] * fx) * fy
dx = meta['w'] / (N - 1)
# coarse png
px = bytearray(N * N * 4)
for k, e in enumerate(c):
    v = max(0, min(65535, int(round(e * 10)))); px[k * 4] = v >> 8; px[k * 4 + 1] = v & 255; px[k * 4 + 2] = 0; px[k * 4 + 3] = 255
def png(buf, w, h, name):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{h}', '-i', '-', '-pix_fmt', 'rgba', os.path.join(OUT, name)], input=bytes(buf), check=True)
png(px, N, N, 'dollar.png')
# detail: fine relief, groomed everywhere a groomer could reach (slope < 32 deg), rough off-piste on the steep breaks
px = bytearray(RW * RW * 4)
for j in range(RW):
    for i in range(RW):
        k = j * RW + i; e = fgrid[k]; x = (i + 0.5) / RW * (N - 1); y = (j + 0.5) / RW * (N - 1)
        r = max(-5, min(5, e - cs(x, y))); px[k * 4] = max(0, min(255, int(round(128 + r / 0.04))))
        ii, jj = min(RW - 2, max(1, i)), min(RW - 2, max(1, j)); fd = meta['w'] / (RW - 1)
        gx = (fgrid[jj * RW + ii + 1] - fgrid[jj * RW + ii - 1]) / (2 * fd); gz = (fgrid[(jj + 1) * RW + ii] - fgrid[(jj - 1) * RW + ii]) / (2 * fd)
        ang = math.degrees(math.atan(math.hypot(gx, gz)))
        px[k * 4 + 1] = 0; px[k * 4 + 2] = 255 if ang < 26 else max(60, int(255 - (ang - 26) * 30)); px[k * 4 + 3] = 255
png(px, RW, RW, 'detail.png')
meta.update({'rw': RW, 'rh': RW}); json.dump(meta, open(os.path.join(OUT, 'dollar.json'), 'w'))
print('dollar map', round(meta['w']), 'x', round(meta['h']), 'm, elev', round(meta['min']), '..', round(meta['max']))
