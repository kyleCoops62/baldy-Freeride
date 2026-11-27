# Original early-2000s-style compact station wagon (generic, no brand) for Baldy Freeride: the player's ski car.
# Run: Blender -b -P tools/blender/make_wagon.py  ->  models/car_wagon(.gltf|.json|_lod1.*)
# Game axes: +Y up, car front faces +Z, left = +X, origin = ground under the car's center (tires touch y = 0).
# Nodes (same contract as car/hatchback.json, see src/js/54_cars.js): Body (all body/interior/rack parts; material
# 'Glass' for windows) and wheel_FL, wheel_FR, wheel_RL, wheel_RR = empties at the hubs, each holding its wheel mesh
# (spin about local X, steer about Y).
# Body: one smooth shell lofted from 20-point cross-sections every ~7 cm (greenhouse blends in over the windshield
# and hatch), Catmull-Clark once, wheel wells cut with booleans, windows inset with black seals; details are placed
# on the real surface with ray casts (seams, lights, handles, mirrors, wipers, rack).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import make_textures as MT   # node-baked materials (Blender shader nodes baked by Cycles)
from mathutils.bvhtree import BVHTree

reset(31)
L2 = 2.2                 # half length (4.4 m)
HW0 = 0.87               # half width at the shoulder (1.74 m)
FZ, RZ = 1.30, -1.32     # axles (wheelbase 2.62)
TRK = 0.755              # half track
WR, WW = 0.325, 0.205    # wheel radius, width

PAINT = mat('Paint', (0.06, 0.17, 0.12), 0.32, 0.45, coat=0.8)          # deep pine-green metallic
GLASS = mat('Glass', (0.03, 0.05, 0.06), 0.03, 0.0, alpha=0.55)
TRIM = mat('Trim', (0.035, 0.035, 0.04), 0.65)                          # black plastic / rubber seals
CLAD = mat('Cladding', (0.09, 0.09, 0.095), 0.75)
CHROME = mat('Chrome', (0.8, 0.8, 0.82), 0.18, 1.0)
HEAD = mat('Headlight', (0.85, 0.88, 0.9), 0.06, 0.2, emit=(0.25, 0.25, 0.22))
TAIL = mat('Taillight', (0.55, 0.02, 0.02), 0.12, 0.0, emit=(0.25, 0.0, 0.0))
AMBER = mat('Amber', (0.9, 0.45, 0.05), 0.15)
PLATE = mat('Plate', (0.86, 0.86, 0.82), 0.5)
RACK = mat('Rack', (0.07, 0.07, 0.08), 0.4, 0.6)
SKIBOX = mat('SkiBox', (0.12, 0.13, 0.14), 0.22, 0.1, coat=0.5)
FABRIC = mat('Interior', (0.1, 0.1, 0.11), 0.95, tex=MT.model_fabric(), tile=0.35)
DASH = mat('Dash', (0.05, 0.05, 0.055), 0.6)
RUBBER = mat('Tire', (0.03, 0.03, 0.03), 0.9, tex=MT.model_tread(), tile=1.0); RUBBER['own_uv'] = 1
ALLOY = mat('Alloy', (0.62, 0.63, 0.65), 0.28, 1.0)
BRAKE = mat('BrakeDisc', (0.3, 0.29, 0.28), 0.45, 0.9)


def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def station(z):
    """Cross-section ring (20 points) at z, plus the greenhouse blend g."""
    if z > 1.62: u = min(1, (z - 1.62) / (L2 + 0.04 - 1.62)); hw = HW0 * (1 - u ** 2.1) ** (1 / 2.1)
    elif z < -1.95: u = min(1, (-z - 1.95) / (L2 + 0.04 - 1.95)); hw = HW0 * (1 - u ** 2.6) ** (1 / 2.6)
    else: hw = HW0
    yb = 0.20 + 0.16 * smooth(1.70, 2.18, z) + 0.17 * smooth(1.85, 2.18, -z)
    ybelt = 0.96 + 0.05 * min(1, max(0, -z / 2.0))
    if z > 0.92:   # hood
        yh = 0.96 - 0.12 * ((min(z, 1.95) - 0.92) / 1.03) ** 1.3 - (0.24 * ((z - 1.90) / 0.28) ** 1.8 if z > 1.90 else 0)
    elif z < -2.06:
        yh = ybelt - 0.05 * smooth(2.06, 2.2, -z)
    else:
        yh = ybelt
    g = 0.0
    if 0.0 < z <= 0.92: g = 1 - z / 0.92
    elif -1.93 <= z <= 0.0: g = 1.0
    elif -2.06 < z < -1.93: g = (z + 2.06) / 0.13
    g = g * g * (3 - 2 * g) if 0 < g < 1 else g
    yr = 1.47 - 0.025 * min(1, max(0, -z / 2.0)); rw = 0.70
    ys = min(0.70, yb + 0.62 * (yh - yb))
    y4 = min(ybelt, yh - 0.03)
    low = [(0, yb), (hw - 0.14, yb), (hw - 0.03, yb + 0.1), (hw, ys), (hw - 0.025, y4)]
    gx = hw - 0.07
    G = [(gx, ybelt + 0.02), ((gx + rw) / 2 + 0.01, ybelt + 0.5 * (yr - ybelt)), (rw, yr - 0.06), (rw - 0.14, yr - 0.005), (rw * 0.45, yr + 0.008), (0, yr + 0.012)]
    H = [(hw - 0.06, yh - 0.005), (hw * 0.8, yh + 0.012), (hw * 0.6, yh + 0.02), (hw * 0.4, yh + 0.026), (hw * 0.2, yh + 0.03), (0, yh + 0.032)]
    top = [(h[0] + (q[0] - h[0]) * g, h[1] + (q[1] - h[1]) * g) for h, q in zip(H, G)]
    half = low + top                                   # 11 points, index 0..10 (0 and 10 on the center line)
    ring = [(0.0, half[0][1], z)] + [(x, y, z) for x, y in half[1:10]] + [(0.0, half[10][1], z)] + [(-x, y, z) for x, y in reversed(half[1:10])]
    return ring, g


zs = [-2.18 + i * 0.07 for i in range(63)]
zs[-1] = 2.18
rings, gs = zip(*[station(z) for z in zs])
bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = 20
for i in range(len(R) - 1):
    zm = (zs[i] + zs[i + 1]) / 2; gm = (gs[i] + gs[i + 1]) / 2
    for j in range(n):
        f = bm.faces.new((R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]))
        mi = 0
        if j in (5, 6, 13, 14):          # greenhouse sides
            pillar = (-0.43 < zm < -0.29) or (-1.40 < zm < -1.27) or zm < -1.99 or gm < 0.45
            if not pillar: mi = 1
        elif 8 <= j <= 11 or (j in (7, 12) and zm < -1.95):   # windshield / wide hatch glass
            if 0.04 < gm < 0.985 and (zm > 0.05 or zm < -1.95): mi = 1
        f.material_index = mi
for ring in (R[0], R[-1]):
    f = bm.faces.new(ring); bmesh.ops.poke(bm, faces=[f])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
body = new_obj('shell', bm, PAINT); body.data.materials.append(GLASS); body.data.materials.append(TRIM); body.data.materials.append(CLAD)
md = body.modifiers.new('sub', 'SUBSURF'); md.levels = 2 if False else 1
apply_mods(body)
# a second subdivision only where it matters for the silhouette is overkill; instead relax the shell once
# lower body cladding (rugged wagon look) + window insets with black seals
me = body.data
for p in me.polygons:
    if p.center.y < 0.40 and p.material_index == 0: p.material_index = 3
bm = bmesh.new(); bm.from_mesh(me)
gl = [f for f in bm.faces if f.material_index == 1]
res = bmesh.ops.inset_region(bm, faces=gl, thickness=0.028, depth=-0.012, use_even_offset=True)
for f in res['faces']: f.material_index = 2
bm.to_mesh(me); bm.free()
# wheel wells: short cylinders per side (keeps the cabin floor intact)
for z in (FZ, RZ):
    for sx in (-1, 1):
        c = cyl(0.405, 0.6, (sx * (HW0 - 0.02), WR, z), CLAD, axis='x', verts=56)
        bo = body.modifiers.new('well', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = c; bo.solver = 'EXACT'
        apply_mods(body); bpy.data.objects.remove(c)
for p in body.data.polygons: p.use_smooth = True
B = [body]; add = B.append
dg = bpy.context.evaluated_depsgraph_get(); bvh = BVHTree.FromObject(body, dg)


def hit(o, d):
    r = bvh.ray_cast(Vector(o), Vector(d).normalized())
    return (r[0], r[1]) if r[0] is not None else (None, None)


def side(sx, y, z): return hit((sx * 2.0, y, z), (-sx, 0, 0))
def front(x, y): return hit((x, y, 4.0), (0, 0, -1))
def back(x, y): return hit((x, y, -4.0), (0, 0, 1))
def top(x, z): return hit((x, 3.0, z), (0, -1, 0))


def surf_box(p, nrm, size, m, out=0.0, bev=0.02, segs=2, detail=False, up=(0, 1, 0)):
    nrm = Vector(nrm).normalized(); u = Vector(up); r = u.cross(nrm)
    if r.length < 1e-3: r = Vector((1, 0, 0))
    r.normalize(); u = nrm.cross(r).normalized()
    M = Matrix((r, u, nrm)).transposed().to_4x4(); M.translation = Vector(p) + nrm * out
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts); bm.transform(M)
    o = new_obj('sb', bm, m)
    if bev: bevel(o, bev, segs)
    if detail: o['detail'] = 1
    return o


def seam(pts, r=0.0045):
    q = [hp - hn * 0.001 for hp, hn in pts if hp is not None]
    if len(q) >= 2: add(tube(q, r, TRIM, verts=6, detail=True))


# ------------------------------------------------------------ seams: doors, hood, hatch
for sx in (-1, 1):
    seam([side(sx, y, 0.86) for y in [0.44 + i * 0.05 for i in range(11)]])                 # front door leading edge
    seam([side(sx, y, -0.36) for y in [0.42 + i * 0.05 for i in range(12)]])                # B-pillar door gap
    seam([side(sx, y, -1.0) for y in [0.66 + i * 0.05 for i in range(7)]])                  # rear door trailing edge
    seam([side(sx, 0.42, z) for z in [-0.66 + i * 0.08 for i in range(20)]])                 # sill line
    seam([top(sx * 0.78, z) for z in [0.95 + i * 0.08 for i in range(14)]])                  # hood shut lines
    seam([back(sx * 0.66, y) for y in [0.56 + i * 0.05 for i in range(10)]])                 # hatch sides
seam([top(x, 0.95) for x in [-0.78 + i * 0.06 for i in range(27)]])                         # hood rear edge
seam([back(x, 0.56) for x in [-0.66 + i * 0.06 for i in range(23)]])                        # hatch bottom
# fuel door
p, nn = side(-1, 0.86, -1.62)
if p: add(surf_box(p, nn, (0.17, 0.14, 0.006), PAINT, out=0.0, bev=0.02, detail=True)); seam([side(-1, 0.86 + 0.075 * math.sin(a), -1.62 + 0.09 * math.cos(a)) for a in [i / 16 * math.tau for i in range(17)]], r=0.003)

# ------------------------------------------------------------ lights, grille, plates, bumpers
LENS = mat('HeadLens', (0.9, 0.93, 0.95), 0.02, 0.0, alpha=0.3, coat=1.0)
BOWL = mat('HeadBowl', (0.78, 0.79, 0.8), 0.12, 1.0)


def wrap_hit(x, y, sx):
    """Surface point seen from a direction that turns from straight ahead to the side as |x| grows (front corners)."""
    w = smooth(0.35, 0.86, abs(x)) * 0.9; d = Vector((-sx * w, 0, -1)).normalized()
    return hit(Vector((x, y, 1.9)) - d * 3.0, d)


def patch(xs, ys, sx, out, m, name='patch'):
    rows = []
    for x in xs:
        row = []
        for y in ys:
            hp, hn = wrap_hit(x, y, sx)
            if hp is None: return None
            row.append(hp + hn * out)
        rows.append(row)
    o = loft(rows, m, cap0=False, cap1=False, closed=False, name=name); return o


def outline(xs, ys, sx, out, r, m):
    loop = [(x, ys[0]) for x in xs] + [(xs[-1], y) for y in ys[1:]] + [(x, ys[-1]) for x in reversed(xs[:-1])] + [(xs[0], y) for y in reversed(ys[1:-1])]
    pts = [wrap_hit(x, y, sx) for x, y in loop]
    pts = [hp + hn * out for hp, hn in pts if hp is not None]
    if len(pts) > 3: add(tube(pts, r, TRIM, verts=6, closed=True, detail=True))


def lin(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]


for sx in (-1, 1):
    # headlight: swept-back cluster that wraps the front corner, chrome bowl + twin projectors under a clear lens
    hx = [sx * v for v in lin(0.40, 0.80, 9)]
    hy_in, hy_out = lin(0.64, 0.78, 5), lin(0.66, 0.76, 5)
    hy = lambda x: [a + (b - a) * smooth(0.4, 0.8, abs(x)) for a, b in zip(hy_in, hy_out)]
    rows_b, rows_l = [], []
    for x in hx:
        rb, rl = [], []
        for y in hy(x):
            hp, hn = wrap_hit(x, y, sx)
            if hp is None: break
            rb.append(hp - hn * 0.004); rl.append(hp + hn * 0.008)
        if len(rb) == 5: rows_b.append(rb); rows_l.append(rl)
    if len(rows_b) > 2:
        add(loft(rows_b, BOWL, cap0=False, cap1=False, closed=False, name='hbowl'))
        add(loft(rows_l, LENS, cap0=False, cap1=False, closed=False, name='hlens'))
        loop = [r[0] for r in rows_l] + rows_l[-1][1:] + [r[-1] for r in reversed(rows_l[:-1])] + rows_l[0][1:-1][::-1]
        add(tube(loop, 0.009, TRIM, verts=6, closed=True, detail=True))
    for px in (0.50, 0.63):                                                              # projector lenses
        hp, hn = wrap_hit(sx * px, 0.71, sx)
        if hp: add(cyl(0.045, 0.02, hp + hn * 0.002, HEAD, axis=hn, verts=20, bev=0.006, detail=True))
    p2, n2 = front(sx * 0.64, 0.39)
    add(cyl(0.05, 0.05, p2 + n2 * 0.005, CHROME, axis=n2, verts=16, bev=0.01, detail=True))
    add(cyl(0.042, 0.02, p2 + n2 * 0.03, HEAD, axis=n2, verts=16, detail=True))
    p3, n3 = side(sx, 0.62, 1.93)
    if p3: add(surf_box(p3, n3, (0.1, 0.04, 0.02), AMBER, out=0.002, bev=0.008, detail=True))
    p4, n4 = back(sx * 0.63, 0.9)
    add(surf_box(p4, n4, (0.2, 0.34, 0.04), TAIL, out=-0.012, bev=0.018, segs=3))       # tall wagon tail lamps
    add(surf_box(p4 + Vector((0, -0.1, 0)), n4, (0.16, 0.07, 0.04), mat('Reverse', (0.9, 0.9, 0.9), 0.1), out=-0.008, bev=0.012, detail=True))
    p5, n5 = side(sx, 1.0, 0.66)                                                         # door mirror
    if p5:
        base = p5 + n5 * 0.02
        add(beam(base, base + Vector((sx * 0.12, 0.01, -0.03)), 0.05, 0.05, TRIM))
        hc = base + Vector((sx * 0.2, 0.03, -0.05))
        mb = box((0.18, 0.13, 0.08), hc, PAINT, bev=0.035, segs=3); add(mb)
        add(box((0.15, 0.1, 0.01), hc + Vector((0, 0, -0.042)), CHROME, bev=0.0, detail=True))
    for z in (0.12, -1.02):                                                              # door handles
        ph, nh = side(sx, 0.88, z)
        if ph: add(surf_box(ph, nh, (0.15, 0.035, 0.03), CHROME, out=0.012, bev=0.012, up=(0, 1, 0), detail=True))
# grille: dark recessed mesh between the lights with a painted surround bar and slim chrome slats; lower intake the same
gx, gy = lin(-0.36, 0.36, 9), lin(0.60, 0.74, 4)
g = patch(gx, gy, 1, -0.006, TRIM, 'grille')
if g: add(g); outline(gx, gy, 1, 0.004, 0.012, TRIM)
for y in (0.635, 0.67, 0.705):
    pts = [wrap_hit(x, y, 1) for x in lin(-0.34, 0.34, 9)]
    add(tube([hp + hn * 0.006 for hp, hn in pts if hp], 0.008, CHROME, verts=6, detail=True))
ix, iy = lin(-0.46, 0.46, 11), lin(0.30, 0.41, 3)
g = patch(ix, iy, 1, -0.01, TRIM, 'intake')
if g: add(g); outline(ix, iy, 1, 0.003, 0.014, TRIM)
for x in lin(-0.4, 0.4, 9):                                                              # intake mesh bars
    pts = [wrap_hit(x, y, 1) for y in lin(0.305, 0.405, 3)]
    add(tube([hp + hn * 0.002 for hp, hn in pts if hp], 0.006, TRIM, verts=4, detail=True))
pf, nf = front(0.0, 0.5); add(surf_box(pf, nf, (0.52, 0.12, 0.012), PLATE, out=0.012, bev=0.004, detail=True))
pr, nr = back(0.0, 0.64); add(surf_box(pr, nr, (0.52, 0.12, 0.012), PLATE, out=0.006, bev=0.004, detail=True))
pc, nc = back(0.0, 0.79); add(surf_box(pc, nc, (0.7, 0.04, 0.02), CHROME, out=0.006, bev=0.006, detail=True))  # hatch garnish
for sx in (-1, 1):                                                                       # rubbing strips + arch flares
    add(tube([hp + hn * 0.012 for hp, hn in [side(sx, 0.58, z) for z in [0.72 - i * 0.08 for i in range(23)]] if hp], 0.022, CLAD, verts=8))
    for z in (FZ, RZ):
        arc = [(sx * (HW0 + 0.0), WR + 0.43 * math.sin(a), z + 0.43 * math.cos(a)) for a in [i / 20 * math.pi for i in range(21)]]
        pts = []
        for x, y, zz in arc:
            hp, hn = side(sx, y, zz)
            if hp and y > 0.3: pts.append(hp + hn * 0.006)
        if len(pts) > 2: add(tube(pts, 0.035, CLAD, verts=8))
# wipers (front pair + rear), antenna, exhaust
for x0, x1 in ((-0.42, 0.12), (0.1, 0.6)):
    a, na = top(x0, 0.84); b, nb = top(x1, 0.62)
    if a and b:
        add(bar(a + na * 0.025, b + nb * 0.025, 0.009, TRIM, verts=6, detail=True))
        add(bar(a + na * 0.012, a + na * 0.045, 0.02, TRIM, verts=8, detail=True))
a, na = back(0.0, 1.05); b, nb = back(0.42, 1.2)
if a and b: add(bar(a + na * 0.02, b + nb * 0.02, 0.008, TRIM, verts=6, detail=True))
pa, nan = top(-0.35, -1.85)
if pa: add(bar(pa, pa + Vector((0, 0.42, -0.12)), 0.004, TRIM, verts=6, detail=True))
add(cyl(0.035, 0.22, (-0.45, 0.24, -2.12), CHROME, axis='z', verts=14, detail=True))

# ------------------------------------------------------------ roof rack + ski box
for sx in (-1, 1):
    pts = [hp + Vector((0, 0.06, 0)) for hp, hn in [top(sx * 0.6, z) for z in [-1.85 + i * 0.12 for i in range(16)]] if hp]
    add(tube(pts, 0.022, RACK, verts=10))
    for z in (-1.85, -0.05):
        hp, hn = top(sx * 0.6, z)
        if hp: add(box((0.06, 0.08, 0.12), hp + Vector((0, 0.03, 0)), RACK, bev=0.015))
ybar = max(top(0, -0.45)[0].y, top(0, -1.45)[0].y) + 0.11
for z in (-0.45, -1.45):
    add(beam((-0.66, ybar, z), (0.66, ybar, z), 0.05, 0.035, RACK, bev=0.01))
    for sx in (-1, 1):
        hp, hn = top(sx * 0.6, z); add(beam(hp + Vector((0, 0.04, 0)), (sx * 0.6, ybar, z), 0.04, 0.04, RACK, up=(0, 0, 1), bev=0.008))
bz0, bz1, bw, bh = -1.9, 0.0, 0.42, 0.36
box_r = []
for i in range(21):
    t = i / 20; z = bz0 + (bz1 - bz0) * t
    k = max(0.0, 1 - min(1.0, (t - 0.7) / 0.3) ** 2.2) ** 0.5 if t > 0.7 else (1 - max(0, (0.12 - t) / 0.12) ** 2.4) ** 0.45
    k = max(k, 0.08); ring = []
    for j in range(20):
        a = j / 20 * math.tau; c, s = math.cos(a), math.sin(a)
        x = bw * k * math.copysign(abs(c) ** 0.45, c)
        y = ybar + 0.03 + bh * 0.5 + (bh * 0.5) * (k ** 0.6 if s > 0 else 1.0) * math.copysign(abs(s) ** 0.45, s)
        ring.append((x, y, z))
    box_r.append(ring)
sb = loft(box_r, SKIBOX, name='skibox'); md = sb.modifiers.new('sub', 'SUBSURF'); md.levels = 1; add(sb)
add(tube([(bw * 0.98, ybar + 0.04 + bh * 0.48, z) for z in [-1.7 + i * 0.1 for i in range(15)]], 0.012, TRIM, verts=6, detail=True))
add(tube([(-bw * 0.98, ybar + 0.04 + bh * 0.48, z) for z in [-1.7 + i * 0.1 for i in range(15)]], 0.012, TRIM, verts=6, detail=True))
add(box((0.12, 0.05, 0.03), (bw + 0.01, ybar + 0.2, -0.95), CHROME, bev=0.01, detail=True))   # lock

# ------------------------------------------------------------ interior (visible through the glass)
add(box((1.5, 0.05, 2.9), (0, 0.36, -0.6), DASH, bev=0.01))
add(box((1.52, 0.26, 0.42), (0, 0.86, 0.6), DASH, bev=0.08, segs=3))
add(box((0.42, 0.08, 0.16), (0.37, 1.0, 0.48), DASH, bev=0.03, detail=True))
add(box((0.22, 0.32, 0.5), (0, 0.55, 0.25), DASH, bev=0.04, detail=True))                    # console
add(bar((0, 0.66, 0.22), (0, 0.78, 0.16), 0.012, CHROME, detail=True))
sw_c = Vector((0.37, 0.98, 0.3)); tilt = math.radians(25)
add(tube([sw_c + Vector((0.18 * math.cos(a), 0.18 * math.sin(a) * math.cos(tilt), 0.18 * math.sin(a) * math.sin(tilt))) for a in [i / 24 * math.tau for i in range(25)]], 0.017, DASH, verts=8))
add(bar(sw_c, sw_c + Vector((0, -0.12, 0.3)), 0.025, DASH, verts=8))
add(cyl(0.06, 0.05, sw_c, DASH, axis=(0, math.sin(tilt), -math.cos(tilt)), verts=12, detail=True))
for sx in (-1, 1):
    x = sx * 0.37
    add(box((0.5, 0.13, 0.5), (x, 0.53, -0.02), FABRIC, bev=0.04, segs=3))
    add(box((0.5, 0.6, 0.13), (x, 0.88, -0.3), FABRIC, bev=0.05, segs=3, rot=eul(-0.22, 0, 0)))
    add(box((0.28, 0.17, 0.1), (x, 1.26, -0.39), FABRIC, bev=0.04, segs=3, rot=eul(-0.15, 0, 0)))
    add(box((0.05, 0.36, 0.05), (x + sx * 0.18, 0.46, -0.02), DASH, bev=0.0, detail=True))
add(box((1.36, 0.13, 0.5), (0, 0.53, -1.05), FABRIC, bev=0.04, segs=3))
add(box((1.36, 0.56, 0.13), (0, 0.86, -1.34), FABRIC, bev=0.05, segs=3, rot=eul(-0.18, 0, 0)))
for x in (-0.45, 0.0, 0.45):
    add(box((0.26, 0.14, 0.09), (x, 1.2, -1.41), FABRIC, bev=0.035, segs=3, rot=eul(-0.12, 0, 0), detail=True))
add(box((1.36, 0.03, 0.62), (0, 0.98, -1.75), DASH, bev=0.01, detail=True))                 # cargo cover
# a pair of skis leaning in the cargo bay (they are ski bums)
for dx in (-0.06, 0.06):
    add(beam((0.35 + dx, 0.42, -2.0), (0.35 + dx, 1.25, -1.62), 0.09, 0.015, mat('SkiTop', (0.75, 0.18, 0.08), 0.35), up=(0, 0, 1), bev=0.005, detail=True))

# ------------------------------------------------------------ wheels (mesh built at the origin, outer face toward sx)
def wheel(sx, hub):
    parts = []
    prof = [(0.205, -0.098), (0.255, -0.104), (0.295, -0.099), (0.317, -0.083), (0.325, -0.05), (0.326, 0.0), (0.325, 0.05), (0.317, 0.083), (0.295, 0.099), (0.255, 0.104), (0.205, 0.098)]
    t = lathe(prof, RUBBER, segs=56, center=(0, 0, 0), axis='x', name='tire')
    bm = bmesh.new(); bm.from_mesh(t.data); uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        angs = [math.atan2(l.vert.co.z, l.vert.co.y) for l in f.loops]
        base = angs[0]
        for l, a in zip(f.loops, angs):
            if a - base > math.pi: a -= math.tau
            if base - a > math.pi: a += math.tau
            l[uvl].uv = (a / math.tau * 5, 0.5 + l.vert.co.x / 0.24)
    bm.to_mesh(t.data); bm.free(); parts.append(t)
    rim = [(0.06, sx * 0.08), (0.17, sx * 0.07), (0.20, sx * 0.09), (0.215, sx * 0.1), (0.205, sx * 0.105), (0.2, sx * 0.08), (0.2, -sx * 0.09), (0.185, -sx * 0.09), (0.185, sx * 0.06), (0.06, sx * 0.04)]
    if sx < 0: rim = list(reversed(rim))
    parts.append(lathe(rim, ALLOY, segs=48, center=(0, 0, 0), axis='x', name='rim'))
    for k in range(5):
        a = k / 5 * math.tau
        for da in (-0.17, 0.17):
            d = Vector((0, math.cos(a + da * 0.6), math.sin(a + da * 0.6)))
            parts.append(beam(Vector((sx * 0.09, 0, 0)) + d * 0.05, Vector((sx * 0.085, 0, 0)) + d * 0.19, 0.03, 0.035, ALLOY, up=(1, 0, 0), bev=0.008))
    parts.append(cyl(0.055, 0.03, (sx * 0.1, 0, 0), ALLOY, axis='x', verts=20, bev=0.01))
    parts.append(cyl(0.035, 0.012, (sx * 0.116, 0, 0), DASH, axis='x', verts=16))
    for k in range(5):
        a = k / 5 * math.tau + 0.3
        parts.append(cyl(0.011, 0.02, (sx * 0.112, 0.075 * math.cos(a), 0.075 * math.sin(a)), CHROME, axis='x', verts=6, detail=True))
    parts.append(lathe([(0.06, -sx * 0.035), (0.16, -sx * 0.035), (0.16, -sx * 0.015), (0.06, -sx * 0.015)], BRAKE, segs=32, axis='x', name='disc'))
    for o in parts: o.data.transform(Matrix.Translation(hub))
    return parts


nodes = {'Body': B}
empties = []; parents = {}
for nm, sx, z in (('wheel_FL', 1, FZ), ('wheel_FR', -1, FZ), ('wheel_RL', 1, RZ), ('wheel_RR', -1, RZ)):
    hub = Vector((sx * TRK, WR, z))
    nodes[nm + '_mesh'] = wheel(sx, hub); empties.append((nm, tuple(hub))); parents[nm + '_mesh'] = nm

ft, lt = ship('car_wagon', nodes, empties=empties, parents=parents, view=(0.95, 0.35, 1.0), lens=45,
              extra_preview=lambda full: preview('car_wagon_rear', list(full.values()), view=(-0.9, 0.4, -1.0), lens=45))
print('WAGON', ft, lt, 'ybar', ybar)
