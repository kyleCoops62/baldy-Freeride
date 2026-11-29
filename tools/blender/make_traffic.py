# Town traffic vehicles for Baldy Freeride (generic, no brand): a pickup and an SUV, same contract as the wagon (car_wagon):
# +Y up, front faces +Z, origin = ground under the car's centre; node Body (material 'Paint' is recoloured per car in 58c_traffic,
# 'Glass' for windows) + empties wheel_FL/FR/RL/RR at the hubs, each holding its wheel mesh (spins about local X).
# Run: Blender -b -P tools/blender/make_traffic.py [pickup|suv]  ->  models/car_pickup(.json|_lod1), models/car_suv(...)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *


def ss(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def rrect(hw, yb, yt, z, n=36, p=4.0, flat=0.0):
    """rounded-rectangle section (superellipse power p); flat lifts the belly corners less."""
    cy, hy = (yt + yb) / 2, max(0.02, (yt - yb) / 2); out = []
    for i in range(n):
        a = i / n * math.tau; c, s = math.cos(a), math.sin(a)
        out.append(Vector((hw * math.copysign(abs(c) ** (2 / p), c), cy + hy * math.copysign(abs(s) ** (2 / p), s), z)))
    return out


def arch(z, base, wheels, WR, gap=0.07):
    """rocker height lifted into a round wheel arch over each axle (the section bottom follows it, so the side shows the arch)."""
    y = base
    for zw in wheels:
        R = WR + gap; d = z - zw
        if abs(d) < R: y = max(y, WR + math.sqrt(R * R - d * d) * 0.98)
    return y


def wells(M, B, wheels, WR, x, h):
    """dark wheel-well liners inboard of each wheel, so the arch doesn't show daylight through the car."""
    for zw in wheels:
        for sx in (-1, 1): B.append(box((0.04, h, 2 * WR + 0.2), (sx * x, WR + h / 2 - 0.05, zw), M['TRIM'], bev=0.0))


def mats(seed):
    reset(seed)
    M = dict(
        PAINT=mat('Paint', (0.6, 0.6, 0.6), 0.32, 0.45, coat=0.8), GLASS=mat('Glass', (0.03, 0.05, 0.06), 0.03, 0.0, alpha=0.55),
        TRIM=mat('Trim', (0.035, 0.035, 0.04), 0.65), CLAD=mat('Cladding', (0.09, 0.09, 0.095), 0.75), CHROME=mat('Chrome', (0.8, 0.8, 0.82), 0.18, 1.0),
        HEAD=mat('Headlight', (0.85, 0.88, 0.9), 0.06, 0.2, emit=(0.25, 0.25, 0.22)), TAIL=mat('Taillight', (0.55, 0.02, 0.02), 0.12, 0.0, emit=(0.25, 0.0, 0.0)),
        AMBER=mat('Amber', (0.9, 0.45, 0.05), 0.15), PLATE=mat('Plate', (0.86, 0.86, 0.82), 0.5), RUBBER=mat('Tire', (0.03, 0.03, 0.03), 0.9),
        ALLOY=mat('Alloy', (0.62, 0.63, 0.65), 0.28, 1.0), DASH=mat('Dash', (0.05, 0.05, 0.055), 0.6), BED=mat('BedLiner', (0.06, 0.06, 0.065), 0.85))
    return M


def wheel(M, sx, hub, WR):
    prof = [(WR * 0.63, -0.11), (WR * 0.86, -0.12), (WR * 0.97, -0.1), (WR, -0.05), (WR, 0.05), (WR * 0.97, 0.1), (WR * 0.86, 0.12), (WR * 0.63, 0.11)]
    parts = [lathe(prof, M['RUBBER'], segs=40, axis='x', name='tire')]
    rim = [(0.05, sx * 0.09), (WR * 0.6, sx * 0.08), (WR * 0.64, sx * 0.1), (WR * 0.62, -sx * 0.09), (0.05, -sx * 0.05)]
    if sx < 0: rim = list(reversed(rim))
    parts.append(lathe(rim, M['ALLOY'], segs=32, axis='x', name='rim'))
    for k in range(6):
        a = k / 6 * math.tau; d = Vector((0, math.cos(a), math.sin(a)))
        parts.append(beam(Vector((sx * 0.1, 0, 0)) + d * 0.05, Vector((sx * 0.095, 0, 0)) + d * WR * 0.6, 0.035, 0.03, M['ALLOY'], up=(1, 0, 0), bev=0.006))
    parts.append(cyl(0.06, 0.03, (sx * 0.11, 0, 0), M['CHROME'], axis='x', verts=16))
    for o in parts: o.data.transform(Matrix.Translation(hub))
    return parts


def glass_band(M, z0, z1, y0f, y1f, sec, side=None, n=14, ny=3, off=0.008, pillars=()):
    """glass on a section surface: for z in z0..z1 and heights given as functions of z; sec(z)->(hw, yb, yt, p)."""
    out = []; zs = [z0 + (z1 - z0) * i / n for i in range(n + 1)]
    for sd in ((-1, 1) if side is None else (side,)):
        rows = []
        for z in zs:
            hw, yb, yt, p = sec(z); cy, hy = (yt + yb) / 2, (yt - yb) / 2; row = []
            for j in range(ny + 1):
                y = y0f(z) + (y1f(z) - y0f(z)) * j / ny; t = max(-0.999, min(0.999, (y - cy) / hy)); x = hw * (1 - abs(t) ** p) ** (1 / p)
                nx = (x / hw) ** (p - 1) / hw; nyv = math.copysign(abs(t) ** (p - 1), t) / hy; L = math.hypot(nx, nyv) or 1
                row.append(Vector((sd * (x + off * nx / L), y + off * nyv / L, z)))
            rows.append(row)
        out.append(loft(rows, M['GLASS'], cap0=False, cap1=False, closed=False, name='glass'))
    return out


def lights(M, B, front_z, rear_z, hw, yl, yr, wide=0.2):
    for sx in (-1, 1):
        B.append(box((wide, 0.13, 0.05), (sx * (hw - wide / 2 - 0.06), yl, front_z), M['HEAD'], bev=0.02))
        B.append(box((0.08, 0.05, 0.05), (sx * (hw - 0.05), yl - 0.12, front_z - 0.01), M['AMBER'], bev=0.01, detail=True))
        B.append(box((0.12, 0.22, 0.05), (sx * (hw - 0.08), yr, rear_z), M['TAIL'], bev=0.02))
    B.append(box((0.52, 0.12, 0.02), (0, yl - 0.3, front_z + 0.02), M['PLATE'], bev=0.004, detail=True))
    B.append(box((0.52, 0.12, 0.02), (0, yr - 0.32, rear_z - 0.02), M['PLATE'], bev=0.004, detail=True))


def build_suv():
    M = mats(52); L2, HW, FZ, RZ, TRK, WR = 2.35, 0.95, 1.42, -1.45, 0.82, 0.37
    def lower(z):   # body from rocker to belt line
        u = ss(1.95, L2, z); v = ss(-2.0, -L2, z)
        return HW * (1 - 0.07 * u - 0.04 * v), arch(z, 0.34 + 0.18 * u + 0.12 * v, (FZ, RZ), WR), 1.12 - 0.14 * u ** 1.4 - 0.02 * v, 6.0
    def cabin(z):   # greenhouse from belt line to roof, windshield sloping from z 0.65..1.35
        w = ss(1.35, 0.65, z); return HW * 0.9, 1.08, 1.12 + (0.78 * w), 5.0
    zs = [-L2 + i * 0.05 for i in range(int(2 * L2 / 0.05) + 1)]
    B = [loft([rrect(*lower(z)[:3], z, p=6.0) for z in zs], M['PAINT'], name='lower')]; wells(M, B, (FZ, RZ), WR, 0.6, 0.55)
    cz = [z for z in zs if -2.28 <= z <= 1.36]
    B.append(loft([rrect(*cabin(z)[:3], z, p=5.0) for z in cz], M['PAINT'], name='cabin'))
    # windows: side glass with B/C pillars, windshield, rear glass
    for z0, z1 in ((0.05, 0.75), (-1.0, -0.05), (-2.05, -1.12)):
        B += glass_band(M, z0, z1, lambda z: 1.22, lambda z: 1.78 - 0.5 * ss(0.62, 0.78, z), cabin)
    B.append(loft([[Vector((x, 1.18 + 0.72 * t, 1.33 - 0.62 * t)) for x in (-0.78, -0.4, 0, 0.4, 0.78)] for t in (0.0, 0.33, 0.66, 0.97)], M['GLASS'], cap0=False, cap1=False, closed=False, name='wind'))
    B.append(box((1.45, 0.5, 0.02), (0, 1.5, -2.3), M['GLASS'], bev=0.01, name='rear'))
    B.append(box((2 * HW + 0.04, 0.2, 0.25), (0, 0.42, L2 - 0.02), M['CLAD'], bev=0.05))      # bumpers
    B.append(box((2 * HW + 0.04, 0.2, 0.25), (0, 0.42, -L2 + 0.02), M['CLAD'], bev=0.05))
    B.append(box((1.0, 0.24, 0.04), (0, 0.85, L2 - 0.03), M['TRIM'], bev=0.02))               # grille
    for sx in (-1, 1):
        B.append(tube([Vector((sx * 0.66, 1.93, z)) for z in (-2.0, -0.5, 0.6)], 0.022, M['TRIM'], verts=8))   # roof rails
        B.append(box((0.05, 0.16, 1.9), (sx * (HW - 0.01), 0.42, 0.0), M['CLAD'], bev=0.02))  # rocker cladding between the arches
        for z in (FZ, RZ): B.append(tube([Vector((sx * (HW + 0.02), WR + 0.47 * math.sin(a), z + 0.47 * math.cos(a))) for a in [i / 14 * math.pi for i in range(15)] if WR + 0.47 * math.sin(a) > 0.32], 0.05, M['CLAD'], verts=8))
        B.append(box((0.05, 0.13, 0.18), (sx * (HW + 0.12), 1.2, 0.72), M['PAINT'], bev=0.03))   # mirror
        B.append(box((0.03, 0.03, 0.14), (sx * HW, 1.0, 0.0), M['CHROME'], bev=0.01, detail=True))
    B.append(box((1.7, 0.05, 3.6), (0, 0.5, -0.4), M['DASH'], bev=0.01))                       # floor + seats seen through glass
    for z in (0.05, -0.95): B.append(box((1.5, 0.55, 0.12), (0, 1.15, z), M['DASH'], bev=0.04))
    lights(M, B, L2 - 0.02, -L2 + 0.02, HW, 1.0, 1.2)
    return M, B, (FZ, RZ, TRK, WR)


def build_pickup():
    M = mats(53); L2, HW, FZ, RZ, TRK, WR = 2.75, 0.98, 1.72, -1.6, 0.84, 0.39
    def lower(z):
        u = ss(2.35, L2, z); return HW * (1 - 0.06 * u), arch(z, 0.4 + 0.2 * u, (FZ,), WR), 1.2 - 0.12 * u ** 1.4, 6.0
    def cabin(z):
        w = ss(1.0, 0.35, z); return HW * 0.92, 1.16, 1.2 + 0.72 * w, 5.0
    zs = [-L2 + i * 0.05 for i in range(int(2 * L2 / 0.05) + 1)]
    front = [z for z in zs if z >= -0.75]
    B = [loft([rrect(*lower(z)[:3], z, p=6.0) for z in front], M['PAINT'], name='nose')]; wells(M, B, (FZ, RZ), WR, 0.62, 0.6)
    cz = [z for z in zs if -0.72 <= z <= 1.02]
    B.append(loft([rrect(*cabin(z)[:3], z, p=5.0) for z in cz], M['PAINT'], name='cab'))
    for z0, z1 in ((-0.62, -0.08), (0.0, 0.42)):
        B += glass_band(M, z0, z1, lambda z: 1.3, lambda z: 1.84 - 0.4 * ss(0.3, 0.42, z), cabin)
    B.append(loft([[Vector((x, 1.25 + 0.64 * t, 1.0 - 0.6 * t)) for x in (-0.8, -0.4, 0, 0.4, 0.8)] for t in (0.0, 0.33, 0.66, 0.97)], M['GLASS'], cap0=False, cap1=False, closed=False, name='wind'))
    B.append(box((1.2, 0.36, 0.02), (0, 1.62, -0.735), M['GLASS'], bev=0.01, name='backglass'))
    # bed: floor, two sides, front wall, tailgate (open box)
    bz0, bz1 = -L2 + 0.05, -0.8
    B.append(box((2 * HW - 0.1, 0.06, bz1 - bz0), (0, 0.82, (bz0 + bz1) / 2), M['BED'], bev=0.01))
    for sx in (-1, 1):
        B.append(box((0.08, 0.44, bz1 - bz0), (sx * (HW - 0.04), 1.05, (bz0 + bz1) / 2), M['PAINT'], bev=0.025))
        for za, zb in ((bz0, RZ - WR - 0.08), (RZ + WR + 0.08, bz1)):   # lower bedside panels either side of the rear arch
            B.append(box((0.08, 0.32, zb - za), (sx * (HW - 0.04), 0.7, (za + zb) / 2), M['PAINT'], bev=0.02))
        B.append(box((0.12, 0.03, bz1 - bz0), (sx * (HW - 0.05), 1.265, (bz0 + bz1) / 2), M['TRIM'], bev=0.01, detail=True))
        B.append(box((0.08, 0.5, bz1 - bz0), (sx * (HW - 0.12), 1.0, (bz0 + bz1) / 2), M['BED'], bev=0.0, detail=True))
    B.append(box((2 * HW - 0.08, 0.5, 0.08), (0, 1.0, bz1 + 0.02), M['PAINT'], bev=0.02))
    B.append(box((2 * HW - 0.08, 0.52, 0.08), (0, 1.0, bz0), M['PAINT'], bev=0.025, name='tailgate'))
    B.append(box((2 * HW - 0.1, 0.5, 0.6), (0, 0.55, (bz0 + bz1) / 2 + 0.3), M['TRIM'], bev=0.02, name='under'))   # chassis under the bed
    for sx in (-1, 1):
        for z in (FZ, RZ): B.append(tube([Vector((sx * (HW + 0.02), WR + 0.5 * math.sin(a), z + 0.5 * math.cos(a))) for a in [i / 14 * math.pi for i in range(15)] if WR + 0.5 * math.sin(a) > 0.36], 0.06, M['CLAD'], verts=8))
        B.append(box((0.05, 0.16, 0.22), (sx * (HW + 0.14), 1.3, 0.38), M['TRIM'], bev=0.03))  # tow mirrors
        B.append(box((0.03, 0.03, 0.14), (sx * HW * 0.93, 1.12, -0.35), M['CHROME'], bev=0.01, detail=True))
        B.append(box((0.12, 0.04, 1.0), (sx * (HW + 0.06), 0.5, 0.1), M['CHROME'], bev=0.015))  # step bars
    B.append(box((2 * HW + 0.08, 0.22, 0.24), (0, 0.5, L2 - 0.02), M['CHROME'], bev=0.05))
    B.append(box((2 * HW + 0.06, 0.2, 0.2), (0, 0.5, -L2 + 0.02), M['CHROME'], bev=0.05))
    B.append(box((1.3, 0.38, 0.04), (0, 0.92, L2 - 0.03), M['TRIM'], bev=0.03))                 # big grille
    for y in (0.84, 1.0): B.append(box((1.24, 0.03, 0.03), (0, y, L2 - 0.005), M['CHROME'], bev=0.008, detail=True))
    B.append(box((1.7, 0.05, 1.6), (0, 0.6, 0.15), M['DASH'], bev=0.01))
    B.append(box((1.6, 0.55, 0.12), (0, 1.25, -0.6), M['DASH'], bev=0.04))
    lights(M, B, L2 - 0.02, -L2 + 0.06, HW, 1.03, 1.05, wide=0.26)
    return M, B, (FZ, RZ, TRK, WR)


for kind in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['suv', 'pickup']):
    M, B, (FZ, RZ, TRK, WR) = build_suv() if kind == 'suv' else build_pickup()
    nodes = {'Body': B}; empties = []; parents = {}
    for nm, sx, z in (('wheel_FL', 1, FZ), ('wheel_FR', -1, FZ), ('wheel_RL', 1, RZ), ('wheel_RR', -1, RZ)):
        hub = Vector((sx * TRK, WR, z)); nodes[nm + '_mesh'] = wheel(M, sx, hub, WR); empties.append((nm, tuple(hub))); parents[nm + '_mesh'] = nm
    ft, lt = ship('car_' + kind, nodes, empties=empties, parents=parents, view=(0.95, 0.35, 1.0), lens=45,
                  extra_preview=lambda full, k=kind: preview('car_' + k + '_rear', list(full.values()), view=(-0.9, 0.4, -1.0), lens=45))
    print('TRAFFIC', kind, ft, lt)
