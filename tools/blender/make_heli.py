# Original light single-engine utility helicopter for Baldy Freeride heli drops (generic, no maker or operator markings).
# Run: Blender -b -P tools/blender/make_heli.py  ->  models/heli(.gltf|.json|_lod1.*)
# Game axes: +Y up, nose faces +Z, origin = ground under the main rotor mast (skids touch y = 0).
# Nodes: Body; rotor_mesh under empty 'rotor_hub' (spins about Y); tail_mesh under empty 'tail_hub' (spins about X).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *

reset(41)
WHITE = mat('Paint', (0.86, 0.87, 0.88), 0.3, 0.2, coat=0.8)
ORANGE = mat('Stripe', (0.95, 0.35, 0.05), 0.35, 0.1, coat=0.6)
NAVY = mat('Belly', (0.04, 0.08, 0.16), 0.4, 0.2, coat=0.5)
GLASS = mat('Glass', (0.015, 0.025, 0.035), 0.05, 0.3, alpha=0.82)
DARK = mat('Trim', (0.04, 0.04, 0.045), 0.6)
METAL = mat('Metal', (0.55, 0.56, 0.58), 0.35, 0.9)
BLADE = mat('Blade', (0.08, 0.08, 0.09), 0.45, 0.2)
TIP = mat('BladeTip', (0.95, 0.7, 0.1), 0.4)
NAV_R = mat('NavRed', (0.7, 0.02, 0.02), 0.2, emit=(0.6, 0, 0))
NAV_G = mat('NavGreen', (0.02, 0.6, 0.1), 0.2, emit=(0, 0.5, 0.1))


def ss(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


N = 48; P = 2.6
def prof(z):
    """fuselage section at z: half width hw, belly yb, roof yt (superellipse of power P)."""
    if z > 1.5: u = min(1.0, (z - 1.5) / 0.95); hw = 0.92 * max(0.0, 1 - u ** 2.2) ** 0.45; yt = 2.05 - 0.55 * u ** 1.6; yb = 0.72 + 0.42 * u ** 2.2
    elif z > -1.4: hw = 0.92; yt = 2.05 + 0.18 * ss(0.6, -0.6, z); yb = 0.72
    else: u = min(1.0, (-1.4 - z) / 1.0); hw = 0.92 - 0.55 * ss(0, 1, u); yt = 2.23 - 0.35 * ss(0, 1, u); yb = 0.72 + 0.75 * ss(0, 1, u) ** 0.8
    return max(hw, 0.02), (yt + yb) / 2, max((yt - yb) / 2, 0.02)

def spt(z, a, off=0.0):
    """surface point at section z, angle a (0 = +x side, pi/2 = roof), pushed off along the normal."""
    hw, cy, hy = prof(z); c, s = math.cos(a), math.sin(a)
    x = hw * math.copysign(abs(c) ** (2 / P), c); y = hy * math.copysign(abs(s) ** (2 / P), s)
    n = Vector((math.copysign(abs(x / hw) ** (P - 1), x) / hw, math.copysign(abs(y / hy) ** (P - 1), y) / hy, 0))
    n = n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))
    return Vector((x, cy + y, z)) + n * off

def ang_at(z, y, side):
    """angle on the side (+1 right, -1 left) where the section reaches height y."""
    hw, cy, hy = prof(z); t = max(-0.999, min(0.999, (y - cy) / hy)); s = math.copysign(abs(t) ** (P / 2), t); a = math.asin(s)
    return a if side > 0 else math.pi - a

def band(z0, z1, y0, y1, side, m, off=0.012, nz=14, ny=4, name='band', taper=None):
    """a skin patch on the fuselage side between heights y0..y1 (window, stripe); taper(z)->(y0,y1) shapes the ends."""
    rings = []
    for i in range(nz + 1):
        z = z0 + (z1 - z0) * i / nz; a0, a1 = (y0, y1) if taper is None else taper(z)
        rings.append([spt(z, ang_at(z, a0 + (a1 - a0) * j / ny, side), off) for j in range(ny + 1)])
    return loft(rings, m, cap0=False, cap1=False, closed=False, name=name)

zs = [2.45 - k * 0.06 for k in range(int((2.45 + 2.4) / 0.06) + 1)]
body = loft([[spt(z, i / N * math.tau) for i in range(N)] for z in zs], WHITE, name='fuselage')
D = []
# windscreen wraps the nose top; chin windows below it
D.append(loft([[spt(z, 0.18 + (math.pi - 0.36) * j / 16, 0.01) for j in range(17)] for z in [1.28 + 1.05 * i / 14 for i in range(15)]], GLASS, cap0=False, cap1=False, closed=False, name='windscreen'))
for sd in (-1, 1):
    D.append(band(1.55, 2.3, 0.95, 1.22, sd, GLASS, nz=10, name='chin', taper=lambda z: (0.95 + 0.25 * ss(2.0, 2.3, z), 1.22)))
    # cabin windows: front door, rear door (rounded tops via taper)
    D.append(band(0.2, 1.05, 1.42, 1.9, sd, GLASS, name='win', taper=lambda z: (1.42, 1.9 - 0.12 * ss(0.85, 1.05, z))))
    D.append(band(-0.85, -0.05, 1.42, 1.9, sd, GLASS, name='win', taper=lambda z: (1.42 + 0.1 * ss(-0.65, -0.85, z), 1.9 - 0.1 * ss(-0.65, -0.85, z))))
    D.append(band(-1.35, 2.15, 1.04, 1.24, sd, ORANGE, off=0.008, nz=40, ny=2, name='stripe', taper=lambda z: (1.04 + 0.08 * ss(1.7, 2.15, z), 1.24)))
    D.append(band(-1.35, 1.6, 0.74, 1.04, sd, NAVY, off=0.006, nz=36, ny=3, name='belly'))
D.append(loft([[spt(z, -math.pi / 2 + 1.1 * (j / 12 - 0.5) * 2, 0.004) for j in range(13)] for z in [-1.35 + 2.95 * i / 36 for i in range(37)]], NAVY, cap0=False, cap1=False, closed=False, name='bellyb'))
B = [body] + D
# tail boom, engine cowl, exhaust, fins
B.append(tube([Vector((0, 1.75, -1.9)), Vector((0, 1.85, -3.6)), Vector((0, 1.95, -6.4))], 0.3, WHITE, verts=16, name='boom'))
B.append(cyl(0.18, 0.5, (0, 1.95, -6.5), WHITE, axis='z', verts=16, r2=0.14, name='boomend'))
B.append(box((1.0, 0.5, 2.0), (0, 2.42, -0.6), WHITE, bev=0.18, segs=3, name='cowl'))
B.append(box((0.8, 0.3, 0.9), (0, 2.75, -0.3), WHITE, bev=0.12, segs=2, name='intake'))
B.append(cyl(0.12, 0.45, (0.42, 2.35, -1.65), DARK, axis='x', verts=12, name='exhaust'))
fin = loft([[Vector((0.0, 1.85, -6.25)), Vector((0.06, 1.85, -6.55)), Vector((0.0, 1.85, -6.9)), Vector((-0.06, 1.85, -6.55))],
            [Vector((0.0, 3.0, -6.75)), Vector((0.04, 3.0, -6.92)), Vector((0.0, 3.0, -7.12)), Vector((-0.04, 3.0, -6.92))]], ORANGE, name='fin')
B.append(fin)
B.append(box((0.12, 0.55, 0.5), (0, 1.5, -6.6), ORANGE, bev=0.04, name='ventral'))
B.append(box((2.1, 0.05, 0.42), (0, 1.95, -5.6), WHITE, bev=0.02, name='stab'))
for sx in (-1, 1): B.append(box((0.04, 0.4, 0.42), (sx * 1.05, 2.02, -5.6), ORANGE, bev=0.01, name='endplate'))
# skids: two runners with turned-up toes, two curved cross tubes
for sx in (-1, 1):
    pts = [Vector((sx * 1.12, 0.06, -1.7)), Vector((sx * 1.12, 0.06, 1.3)), Vector((sx * 1.12, 0.14, 1.75)), Vector((sx * 1.12, 0.38, 2.0))]
    B.append(tube(pts, 0.045, METAL, verts=10, name='skid'))
for z in (-0.95, 1.0):
    pts = [Vector((-1.12, 0.06, z)), Vector((-1.0, 0.55, z)), Vector((-0.55, 0.78, z)), Vector((0.55, 0.78, z)), Vector((1.0, 0.55, z)), Vector((1.12, 0.06, z))]
    B.append(tube(pts, 0.05, METAL, verts=10, name='cross'))
# door frames, handles, step, nav lights, antenna
for sx in (-1, 1):
    B.append(beam(Vector((sx * 0.93, 0.95, 0.08)), Vector((sx * 0.93, 1.98, 0.08)), 0.04, 0.03, DARK, up=(1, 0, 0), bev=0.005, detail=True))
    B.append(box((0.03, 0.04, 0.16), (sx * 0.95, 1.3, -0.35), DARK, bev=0.01, detail=True))
    B.append(box((0.08, 0.03, 0.6), (sx * 1.0, 0.45, 0.1), METAL, bev=0.01, detail=True))
    B.append(cyl(0.05, 0.06, (sx * 1.08, 1.96, -5.6), NAV_G if sx > 0 else NAV_R, axis='x', verts=10, detail=True))
B.append(cyl(0.035, 0.45, (0, 2.72, 0.35), METAL, verts=8, detail=True))
B.append(cyl(0.18, 0.4, (0, 2.85, 0.0), METAL, verts=16, name='mast'))
# main rotor (3 blades) about the hub at (0, 3.05, 0)
HUB = Vector((0, 3.05, 0)); R = []
R.append(cyl(0.32, 0.16, tuple(HUB), METAL, verts=20, bev=0.03, name='hub'))
R.append(cyl(0.1, 0.25, tuple(HUB + Vector((0, 0.18, 0))), METAL, verts=12, name='cap'))
for k in range(3):
    a = k / 3 * math.tau; d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((math.cos(a), 0, -math.sin(a)))
    root = HUB + d * 0.35; tip = HUB + d * 5.35 + Vector((0, -0.12, 0))
    R.append(beam(root, tip - d * 0.3, 0.32, 0.045, BLADE, up=(0, 1, 0), bev=0.01, name='blade'))
    R.append(beam(tip - d * 0.3, tip, 0.32, 0.045, TIP, up=(0, 1, 0), bev=0.01, name='tip'))
    R.append(beam(HUB, root, 0.14, 0.12, METAL, up=(0, 1, 0), bev=0.01, name='grip'))
# tail rotor (2 blades) about (0.26, 2.15, -6.62), axis X
TH = Vector((0.26, 2.15, -6.62)); T = [cyl(0.1, 0.12, tuple(TH), METAL, axis='x', verts=12, name='thub')]
for sgn in (-1, 1):
    T.append(beam(TH, TH + Vector((0, sgn * 0.95, 0)), 0.16, 0.03, BLADE, up=(1, 0, 0), bev=0.005, name='tblade'))
nodes = {'Body': B, 'rotor_mesh': R, 'tail_mesh': T}
ft, lt = ship('heli', nodes, empties=[('rotor_hub', tuple(HUB)), ('tail_hub', tuple(TH))], parents={'rotor_mesh': 'rotor_hub', 'tail_mesh': 'tail_hub'},
              view=(1.0, 0.45, 0.9), lens=40, extra_preview=lambda full: preview('heli_rear', list(full.values()), view=(-0.8, 0.3, -1.0), lens=40))
print('HELI', ft, lt)
