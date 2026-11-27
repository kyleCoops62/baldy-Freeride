# Detachable quad chairlift drive/return terminal + operator hut (original design) for Baldy Freeride.
# Run: Blender -b -P tools/blender/make_terminal_drive.py   ->  models/lift_terminal_drive(.gltf|.json|_lod1.*)
# Game axes: +Y up, the lift line leaves toward +Z, origin = ground center under the bullwheel.
# Bullwheel center (0, 3.45, 0), radius 2.4 (= cable gap); haul rope at x = +-2.4. The terminal sits 0.3 m under a graded
# snow pad and the rope runs level through it at loading height (seat 0.62 m over the snow), so chairs load and unload under
# the hood nose 17 m out (LIFTF.loadS) without leaving the rope; the line-side sheave train at the nose (z 16-21) turns the
# rope up onto the climb. Like real detachable terminals the aerodynamic hood runs over the incoming line (z = -3.5 .. +21)
# with the wheel at its back end; the operator hut stands off to the -X side by the loading zone.
# Nodes: Terminal (structure, hood, hut, snow), bullwheel (empty at wheel center) > bullwheel_mesh (spins on local Y).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import make_textures as MT   # node-baked materials (Blender shader nodes baked by Cycles)

reset(7)
WY, GAP = 3.45, 2.4                      # bullwheel height (= rope at loading height, game TERMH.chair), cable half-gap
DY = WY - 6.4                            # everything over the rope sits this much lower than the old 6.4 m terminal
LS = 17.0                                # loading / unloading spot (game LIFTF.loadS)
HZ0, HZ1, HW = -3.5, 21.0, 3.5           # hood z extent, half-width
HB, HT = 6.85 + DY, 9.7 + DY             # hood skirt bottom, crown top
LEGS = (3.2, 9.6, 16.0)                  # leg (footing) positions along the line

CONC = mat('Concrete', (0.6, 0.6, 0.58), 0.85, tex=MT.model_concrete(), tile=2.5)
STEEL = mat('Steel', (0.32, 0.34, 0.37), 0.45, 0.8, tex=MT.model_metal(color=(0.33, 0.35, 0.38)), tile=2.0)
YEL = mat('SafetyYellow', (0.85, 0.62, 0.05), 0.5)
DARK = mat('DarkSteel', (0.06, 0.065, 0.07), 0.5, 0.7)
HOOD = mat('HoodPaint', (0.05, 0.22, 0.36), 0.28, 0.35, coat=0.6)
SKIRT = mat('HoodSkirt', (0.72, 0.74, 0.76), 0.35, 0.8)
GLASS = mat('Glass', (0.035, 0.06, 0.085), 0.04, 0.0, alpha=0.82, coat=1.0)
RUBBER = mat('Rubber', (0.025, 0.025, 0.025), 0.9)
ROPE = mat('Rope', (0.12, 0.12, 0.12), 0.5, 0.8)
WOOD = mat('Timber', (0.35, 0.22, 0.12), 0.75, tex=MT.model_wood(), tile=1.6)
TRIMW = mat('TimberTrim', (0.16, 0.10, 0.06), 0.7)
STONE = mat('Stone', (0.45, 0.43, 0.4), 0.85, tex=MT.model_stone(), tile=2.2)
ROOF = mat('RoofMetal', (0.11, 0.12, 0.13), 0.38, 0.7)
FRAME = mat('WindowFrame', (0.86, 0.84, 0.78), 0.5)
DOOR = mat('DoorPaint', (0.45, 0.08, 0.05), 0.45)
LAMP = mat('Lamp', (1.0, 0.85, 0.6), 0.3, emit=(1.0, 0.8, 0.5))
SNOW = mat('Snow', (0.95, 0.96, 1.0), 0.6, tex=MT.model_snow(), tile=3.0)

T = []          # Terminal node parts
W = []          # bullwheel_mesh parts (built around world center, re-pivoted on export)
add = T.append

# ------------------------------------------------------------ foundation + steel structure
add(box((9.5, 0.35, 27.0), (0, 0.175, 8.5), CONC, bev=0.05))
for z in LEGS:
    add(box((2.0, 0.6, 2.0), (0, 0.65, z), CONC, bev=0.05))                       # footing
    add(box((1.4, 0.06, 1.4), (0, 0.98, z), DARK, bev=0.01))                       # base plate
    for sx in (-0.55, 0.55):
        for sz in (-0.55, 0.55):
            T.extend(hexbolts([(sx, 1.01, z + sz)], (0, 1, 0), DARK, r=0.035, h=0.05))
    # tapered rounded leg: loft of rounded rectangles
    rings = []
    for i, y in enumerate((1.0, 2.05, 3.1, 7.15 + DY)):
        k = 1 - i * 0.09; hx, hz = 0.5 * k, 0.42 * k
        ring = []
        for j in range(16):
            a = j / 16 * math.tau; c, s = math.cos(a), math.sin(a)
            ring.append((hx * math.copysign(abs(c) ** 0.4, c), y, z + hz * math.copysign(abs(s) ** 0.4, s)))
        rings.append(ring)
    add(loft(rings, STEEL, name='leg'))
# A-frame bracing between the legs and the longitudinal girder that carries everything
for za, zb in zip(LEGS, LEGS[1:]):
    add(beam((0, 1.6, za), (0, 6.8 + DY, zb), 0.3, 0.3, STEEL, up=(1, 0, 0)))
    add(beam((0, 1.6, zb), (0, 6.8 + DY, za), 0.3, 0.3, STEEL, up=(1, 0, 0)))
add(beam((0, 7.45 + DY, -1.4), (0, 7.45 + DY, HZ1 - 0.8), 1.1, 0.6, STEEL, up=(0, 1, 0), bev=0.03))
for z in [-0.5 + i * 3.0 for i in range(7)]:                                         # cross frames under the hood
    add(beam((-3.2, 7.25 + DY, z), (3.2, 7.25 + DY, z), 0.22, 0.32, STEEL, up=(0, 1, 0)))
    for sx in (-1, 1):
        add(bar((sx * GAP, 7.1 + DY, z), (sx * GAP, 6.92 + DY, z), 0.04, DARK, detail=True))   # rail hangers
# drive: gearbox + motor on top of the girder at the wheel, shaft down to the hub
add(box((1.6, 1.0, 1.8), (0, 8.25 + DY, 0.0), YEL, bev=0.06))
add(cyl(0.38, 1.3, (0.0, 8.3 + DY, 1.55), DARK, axis='z', verts=24, bev=0.03))
for i in range(7):                                                                   # motor cooling fins
    add(lathe([(0.38, 0.0), (0.45, 0.0), (0.45, 0.03), (0.38, 0.03)], DARK, segs=24, center=(0, 8.3 + DY, 1.0 + i * 0.17), axis='z', detail=True))
add(cyl(0.22, 1.4, (0, 7.1 + DY, 0), DARK, axis='y', verts=20))                            # main shaft

# ------------------------------------------------------------ bullwheel (spins about local Y)
rim = [(2.22, -0.2), (2.48, -0.2), (2.48, -0.11), (2.39, -0.05), (2.36, 0.0), (2.39, 0.05), (2.48, 0.11), (2.48, 0.2), (2.22, 0.2), (2.22, -0.2)]
wheel_rim = lathe(rim, DARK, segs=72, center=(0, WY, 0), name='rim'); W.append(wheel_rim)
W.append(lathe([(2.395, -0.045), (2.42, -0.02), (2.42, 0.02), (2.395, 0.045)], RUBBER, segs=72, center=(0, WY, 0), name='liner'))
W.append(cyl(0.5, 0.55, (0, WY, 0), YEL, axis='y', verts=28, bev=0.04))
for i in range(10):
    a = i / 10 * math.tau; d = Vector((math.cos(a), 0, math.sin(a)))
    W.append(beam(Vector((0, WY + 0.08, 0)) + d * 0.45, Vector((0, WY + 0.08, 0)) + d * 2.25, 0.16, 0.12, YEL, up=(0, 1, 0)))
    W.append(beam(Vector((0, WY - 0.08, 0)) + d * 0.45, Vector((0, WY - 0.08, 0)) + d * 2.25, 0.16, 0.12, YEL, up=(0, 1, 0)))
    W.extend(hexbolts([Vector((0, WY + 0.28, 0)) + d * 0.3], (0, 1, 0), DARK, r=0.03, h=0.04))

# haul rope around the back of the wheel + a stub into the line (game draws the spans)
pts = [(GAP, WY, LS + 3.0), (GAP, WY, 0.0)] + [(GAP * math.cos(t), WY, -GAP * math.sin(t)) for t in [i / 24 * math.pi for i in range(1, 24)]] + [(-GAP, WY, 0.0), (-GAP, WY, LS + 3.0)]
add(tube(pts, 0.026, ROPE, verts=8))
# detachment rails (chairs ride these at walking speed) + tire conveyors
for sx in (-1, 1):
    add(tube([(sx * (GAP + 0.32), 6.9 + DY, LS + 1.5), (sx * (GAP + 0.32), 6.9 + DY, 0.0)], 0.07, STEEL, verts=10))
    add(tube([(sx * (GAP - 0.25), 6.98 + DY, LS + 1.5), (sx * (GAP - 0.25), 6.98 + DY, 0.0)], 0.045, STEEL, verts=8))
    for i in range(28):
        z = 0.4 + i * 0.6
        add(cyl(0.17, 0.12, (sx * (GAP + 0.05), 7.02 + DY, z), RUBBER, axis='x', verts=14, detail=True))
add(tube([((GAP + 0.32) * math.cos(t), 6.9 + DY, -(GAP + 0.32) * math.sin(t)) for t in [i / 24 * math.pi for i in range(25)]], 0.07, STEEL, verts=10))
# line-side sheave train at the nose: a girder over each rope line carrying 6 sheaves that hold the rope level through the
# loading spot and hand it to the climb (the game rounds the rope onto the climb between z = LS and LS + 6)
for sx in (-1, 1):
    add(beam((sx * GAP, WY + 0.95, LS - 1.0), (sx * GAP, WY + 0.95, HZ1 - 1.4), 0.22, 0.34, STEEL, up=(0, 1, 0)))
    add(bar((sx * GAP, WY + 0.95, LS + 1.5), (sx * GAP * 0.4, 7.45 + DY, LS + 1.5), 0.06, STEEL))
    for i in range(6):
        z = LS - 0.5 + i * 0.6
        add(beam((sx * GAP, WY + 0.8, z), (sx * GAP, WY + 0.3, z), 0.06, 0.18, DARK, up=(0, 0, 1), detail=True))
        add(cyl(0.2, 0.1, (sx * GAP, WY + 0.2, z), RUBBER, axis='x', verts=16))
        add(cyl(0.07, 0.16, (sx * GAP, WY + 0.2, z), DARK, axis='x', verts=10, detail=True))
# load/unload signals + lights hung under the hood front
for sx in (-1, 1):
    add(bar((sx * 0.45, 7.2 + DY, LS - 1.6), (sx * 0.45, 6.4 + DY, LS - 1.6), 0.03, DARK, detail=True))
    add(box((0.5, 0.35, 0.12), (sx * 0.45, 6.3 + DY, LS - 1.6), DARK, bev=0.02, detail=True))
    add(box((0.4, 0.25, 0.02), (sx * 0.45, 6.3 + DY, LS - 1.53), LAMP, bev=0.0, detail=True))

# ------------------------------------------------------------ the hood: aerodynamic shell (loft + solidify + subsurf)
def hood_ring(z, inflate=0.0, t0=0.0, t1=math.pi, n=24, yoff=0.0):
    def plan(z):
        if z < 0: u = min(1, -z / (-HZ0))
        elif z > HZ1 - 3.0: u = min(1, (z - (HZ1 - 3.0)) / 3.0)
        else: u = 0
        return max(0.02, (1 - u ** 2.4) ** (1 / 2.4))
    f = plan(z); w = HW * f + inflate
    # crown sweeps back: slightly higher at the wheel end, nose dips toward the line
    top = HT - 0.5 * max(0, (z - 4) / (HZ1 - 4)) ** 1.5
    h = (top - HB) * f ** 0.55 + inflate
    ring = []
    for j in range(n + 1):
        t = t0 + (t1 - t0) * j / n; c, s = math.cos(t), math.sin(t)
        x = w * math.copysign(abs(c) ** (2 / 3.2), c)
        y = HB + h * abs(s) ** (2 / 3.2) + yoff
        ring.append((x, y, z))
    return ring


zs = [HZ0 + 0.03] + [HZ0 + (HZ1 - HZ0) * (i / 55) for i in range(1, 55)] + [HZ1 - 0.03]
hood = loft([hood_ring(z) for z in zs], HOOD, cap0=False, cap1=False, closed=False, name='hood')
hood.data.materials.append(SKIRT)
for p in hood.data.polygons:                     # material band: brushed skirt (the shell itself stays closed paint)
    if p.center.y < HB + 0.38: p.material_index = 1
md = hood.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.07; md.offset = -1; md.use_even_offset = True
md = hood.modifiers.new('sub', 'SUBSURF'); md.levels = 1
add(hood)
# side windows: separate rounded panes lying on the shell (each with a rubber gasket), so the glazing reads as
# windows in a closed hood instead of a dark open slot
def hood_pt(sx, y, z, inflate):
    r = [p for p in hood_ring(z, inflate=inflate, n=120) if p[0] * sx > 0]
    r.sort(key=lambda p: p[1])
    for a, b in zip(r, r[1:]):
        if a[1] <= y <= b[1] and b[1] > a[1]:
            t = (y - a[1]) / (b[1] - a[1]); return (a[0] + (b[0] - a[0]) * t, y, z)
    return r[-1] if y > r[-1][1] else r[0]
PY0, PY1, RC = HB + 0.82, HB + 1.42, 0.16          # pane bottom/top, corner radius
def pane_outline(sx, z0, z1, inflate, nc=5):
    pts = []
    corners = [(z1 - RC, PY1 - RC, 0), (z0 + RC, PY1 - RC, 90), (z0 + RC, PY0 + RC, 180), (z1 - RC, PY0 + RC, 270)]
    for cz, cy, a0 in corners:
        for k in range(nc + 1):
            a = math.radians(a0 + 90 * k / nc); pts.append(hood_pt(sx, cy + RC * math.sin(a), cz + RC * math.cos(a), inflate))
    return pts
for sx in (-1, 1):
    for i in range(10):
        z0 = 1.1 + i * 1.75; z1 = z0 + 1.5
        rows = []
        for j in range(9):                                   # pane surface: rows across z, rounded ends
            z = z0 + (z1 - z0) * j / 8; dz = min(z - z0, z1 - z, RC)
            cut = RC - math.sqrt(max(0.0, RC * RC - (RC - dz) ** 2)) if dz < RC else 0.0
            rows.append([hood_pt(sx, PY0 + cut + (PY1 - PY0 - 2 * cut) * k / 5, z, 0.012) for k in range(6)])
        add(loft(rows, GLASS, cap0=False, cap1=False, closed=False, name='pane'))
        add(tube(pane_outline(sx, z0, z1, 0.02), 0.028, RUBBER, verts=6, closed=True, detail=True))
for sx in (-1, 1):
    add(tube([(sx * (HW * 1.0 + 0.04), HB + 0.4, z) for z in [0.0 + i * 0.5 for i in range(37)]], 0.025, DARK, verts=6, detail=True))
# snow lying on the crown (thicker in the middle, follows the shell)
snow_r = [hood_ring(z, t0=math.radians(38), t1=math.radians(142), n=16, yoff=0.07) for z in zs[2:-2]]
sn = loft(snow_r, SNOW, cap0=False, cap1=False, closed=False, name='hoodsnow')
md = sn.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.14; md.offset = 1
md = sn.modifiers.new('sub', 'SUBSURF'); md.levels = 1
add(sn)
# service ladder on the front leg up to a hatch in the girder
for sx in (-0.25, 0.25):
    add(bar((sx + 0.75, 0.35, 9.6), (sx + 0.75, 7.2 + DY, 9.6), 0.025, YEL, detail=True))
for y in [0.6 + i * 0.3 for i in range(12)]:
    add(bar((0.5, y, 9.6), (1.0, y, 9.6), 0.018, YEL, detail=True))
for y in [2.6 + i * 0.75 for i in range(2)]:      # cage hoops
    add(tube([(0.75 + 0.38 * math.cos(t), y, 9.6 + 0.38 * math.sin(t)) for t in [math.pi + i / 10 * math.pi for i in range(11)]], 0.015, YEL, verts=6, detail=True))

# ------------------------------------------------------------ operator hut (timber, stone base, standing-seam roof)
HX, HZ = -7.3, LS - 3.5       # hut center, beside the loading spot
hw, hd, wall_top = 1.7, 2.0, 3.0
add(box((hw * 2 + 0.16, 0.95, hd * 2 + 0.16), (HX, 0.475, HZ), STONE, bev=0.04))
add(box((hw * 2 + 0.24, 0.08, hd * 2 + 0.24), (HX, 0.97, HZ), CONC, bev=0.02))      # sill course
walls = box((hw * 2, wall_top - 1.0, hd * 2), (HX, (wall_top + 1.0) / 2, HZ), WOOD, bev=0.02)
add(walls)
for sx in (-1, 1):                                  # corner boards
    for sz in (-1, 1):
        add(box((0.14, wall_top - 1.0, 0.14), (HX + sx * hw, (wall_top + 1.0) / 2, HZ + sz * hd), TRIMW, bev=0.015))
# gable ends (timber triangles) — ridge runs along Z
pitch = math.radians(28); rise = (hw + 0.5) * math.tan(pitch)
for sz in (-1, 1):
    bm = bmesh.new()
    vs = [bm.verts.new((HX - hw, wall_top, HZ + sz * hd)), bm.verts.new((HX + hw, wall_top, HZ + sz * hd)), bm.verts.new((HX, wall_top + hw * math.tan(pitch), HZ + sz * hd))]
    f = bm.faces.new(vs); ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=Vector((0, 0, -sz * 0.12)), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(new_obj('gable', bm, WOOD))
# roof planes with eave overhang, fascia, standing seams, snow
ov, rl = 0.5, hd + 0.55
for sx in (-1, 1):
    ang = -sx * pitch
    half = (hw + ov) / math.cos(pitch)
    cx = HX + sx * (hw + ov) / 2; cy = wall_top + 0.12 + (hw - (hw + ov) / 2) * math.tan(pitch)
    add(box((half, 0.07, rl * 2), (cx, cy, HZ), ROOF, bev=0.012, rot=eul(0, 0, ang)))
    nrm = Vector((sx * math.sin(pitch), math.cos(pitch), 0))
    for i in range(11):                               # seams across the slope, run down-slope
        z = HZ - rl + 0.2 + i * (2 * rl - 0.4) / 10
        add(box((half, 0.045, 0.025), (cx + nrm.x * 0.05, cy + nrm.y * 0.05, z), ROOF, bev=0.008, rot=eul(0, 0, ang), detail=True))
    add(box((half * 0.94, 0.2, rl * 2 - 0.25), (cx + nrm.x * 0.16, cy + nrm.y * 0.16, HZ), SNOW, bev=0.09, segs=3, rot=eul(0, 0, ang)))
    # eave fascia + half-round gutter + downspout
    ex_ = HX + sx * (hw + ov); ey = wall_top + 0.12 - ov * math.tan(pitch)
    add(box((0.04, 0.18, rl * 2), (ex_, ey - 0.02, HZ), TRIMW, bev=0.01))
    add(tube([(ex_ + sx * 0.08, ey - 0.12, HZ - rl), (ex_ + sx * 0.08, ey - 0.12, HZ + rl)], 0.065, ROOF, verts=10, detail=True))
    wx = HX + sx * (hw + 0.1); zz = HZ - hd + 0.15
    add(tube([(ex_ + sx * 0.08, ey - 0.15, zz), (wx, ey - 0.45, zz), (wx, 1.05, zz), (wx + sx * 0.15, 0.97, zz)], 0.04, ROOF, verts=8, detail=True))
add(box((0.16, 0.12, rl * 2), (HX, wall_top + 0.12 + hw * math.tan(pitch) + 0.04, HZ), ROOF, bev=0.03))   # ridge cap
add(box((0.5, 0.18, rl * 2 - 0.2), (HX, wall_top + 0.12 + hw * math.tan(pitch) + 0.15, HZ), SNOW, bev=0.08, segs=3))
# stove pipe
add(cyl(0.09, 1.1, (HX - 0.6, wall_top + 1.3, HZ - 1.0), DARK, verts=14))
add(cyl(0.16, 0.08, (HX - 0.6, wall_top + 1.88, HZ - 1.0), DARK, r2=0.05, verts=14, detail=True))


def window(cx, cy, cz, w, h, axis, sgn=1):
    """Framed window in a wall facing +X (axis='x') or +Z (axis='z'): frame, mullion, sill, glass, snow on sill."""
    if axis == 'x':
        S = lambda a, b, c: (a, b, c); sz = lambda dx, dy, dz: (dx, dy, dz)
        P = lambda u, v, d: (cx + sgn * d, cy + v, cz + u)
        D = lambda du, dv, dd: (dd, dv, du)
    else:
        P = lambda u, v, d: (cx + u, cy + v, cz + sgn * d)
        D = lambda du, dv, dd: (du, dv, dd)
    fw = 0.09
    add(box(D(w, h, 0.02), P(0, 0, 0.0), GLASS, bev=0))
    add(box(D(w + 2 * fw, fw, 0.12), P(0, h / 2 + fw / 2, 0.03), FRAME, bev=0.012))
    add(box(D(w + 2 * fw, fw, 0.12), P(0, -h / 2 - fw / 2, 0.03), FRAME, bev=0.012))
    add(box(D(fw, h, 0.12), P(-w / 2 - fw / 2, 0, 0.03), FRAME, bev=0.012))
    add(box(D(fw, h, 0.12), P(w / 2 + fw / 2, 0, 0.03), FRAME, bev=0.012))
    add(box(D(0.05, h, 0.08), P(0, 0, 0.03), FRAME, bev=0.008, detail=True))
    add(box(D(w + 0.35, 0.06, 0.24), P(0, -h / 2 - fw - 0.02, 0.1), TRIMW, bev=0.012))
    add(box(D(w + 0.3, 0.07, 0.18), P(0, -h / 2 - fw + 0.04, 0.12), SNOW, bev=0.03, segs=3, detail=True))


window(HX + hw + 0.01, 2.05, HZ + 0.3, 1.9, 1.15, 'x')     # big window facing the lift
window(HX + 0.6, 2.1, HZ + hd + 0.01, 0.9, 0.9, 'z')        # line-side window
window(HX - hw - 0.01, 2.1, HZ - 0.6, 0.8, 0.8, 'x', sgn=-1)  # back window
# door on the -Z wall (away from the line), with frame, handle, step, lamp
dz = HZ - hd - 0.01
add(box((0.9, 2.0, 0.06), (HX - 0.4, 2.0, dz - 0.02), DOOR, bev=0.015))
for i in range(2):
    add(box((0.62, 0.7, 0.02), (HX - 0.4, 1.55 + i * 0.85, dz - 0.055), DOOR, bev=0.01, detail=True))
for x, wdt in ((HX - 0.4 - 0.5, 0.1), (HX - 0.4 + 0.5, 0.1)):
    add(box((wdt, 2.1, 0.12), (x, 2.05, dz - 0.03), FRAME, bev=0.012))
add(box((1.1, 0.1, 0.12), (HX - 0.4, 3.05, dz - 0.03), FRAME, bev=0.012))
add(cyl(0.025, 0.14, (HX - 0.05, 1.95, dz - 0.12), DARK, axis='x', verts=8, detail=True))
add(cyl(0.03, 0.08, (HX - 0.05, 1.95, dz - 0.07), DARK, axis='z', verts=8, detail=True))
add(box((1.3, 0.25, 0.6), (HX - 0.4, 0.83, dz - 0.38), STONE, bev=0.03))
add(box((1.3, 0.12, 0.55), (HX - 0.4, 0.98, dz - 0.38), SNOW, bev=0.05, segs=3, detail=True))
add(box((0.18, 0.12, 0.14), (HX - 0.4, 3.3, dz - 0.1), DARK, bev=0.02, detail=True))
add(box((0.12, 0.05, 0.1), (HX - 0.4, 3.22, dz - 0.12), LAMP, bev=0.0, detail=True))
# electrical box + conduit on the lift-facing wall
add(box((0.06, 0.55, 0.4), (HX + hw + 0.04, 1.6, HZ - 1.3), STEEL, bev=0.01, detail=True))
add(bar((HX + hw + 0.06, 1.3, HZ - 1.3), (HX + hw + 0.06, 0.9, HZ - 1.3), 0.025, DARK, detail=True))
# snow drifts around the hut base and the footings
for (x, z, s) in ((HX + hw + 0.2, HZ - 1.2, 0.9), (HX - hw - 0.2, HZ + 1.0, 1.1), (HX + 0.8, HZ + hd + 0.25, 0.8), (-0.9, 3.2, 0.6), (0.9, 9.6, 0.7), (-0.9, 16.0, 0.6)):
    d = cyl(s, 0.35, (x, 0.12, z), SNOW, verts=18, r2=s * 0.6, detail=True)
    d.data.transform(Matrix.Translation((x, 0.12, z)) @ Matrix.Diagonal((1, 1, 0.6, 1)) @ Matrix.Translation((-x, -0.12, -z))); add(d)


ft, lt = ship('lift_terminal_drive', {'Terminal': T, 'bullwheel_mesh': W}, empties=[('bullwheel', (0, WY, 0))],
              parents={'bullwheel_mesh': 'bullwheel'}, view=(-0.85, 0.42, 1.0), lens=32,
              extra_preview=lambda full: (preview('lift_terminal_drive_hut', list(full.values()), view=(1.0, 0.35, -0.9), lens=35, target=(HX, 1.9, HZ), dist=9.5),
                                          preview('lift_terminal_drive_wheel', list(full.values()), view=(0.5, -0.35, 1.0), lens=28, target=(0, WY + 0.2, 1.5), dist=9.0, ground=False)))
print('TERMINAL', ft, lt)
