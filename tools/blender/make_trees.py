# Bald Mountain's trees (original models) for Baldy Freeride, built from what grows there: subalpine fir (narrow spires near the top),
# Engelmann spruce (dense cones with hanging branchlets, upper slopes), Douglas fir (broad, layered sprays, mid slopes) and lodgepole
# pine (tall clear trunks, short rounded crowns, lower slopes), plus dead snags. Each tree is a tapered trunk with root flare (bark)
# and whorls of curved branches that carry needle-spray cards along their outer part (tex/needles.webp: one 512x256 strip per
# needle type, v 0-1/3 fir, 1/3-2/3 Douglas fir, 2/3-1 pine), so up close it reads as branches and sprays, not big flat planes.
# Run: Blender -b -P tools/blender/make_trees.py  ->  models/trees.json (full) + models/trees_lod1.json (fewer, larger cards),
# one node per variant: tree_0 .. tree_10 (22_trees variant ids: 0-2 subalpine fir (2 = Engelmann spruce), 3-5 Douglas fir,
# 6-8 lodgepole, 9-10 snags). Game axes (+Y up), origin at the base of the trunk. Materials: Bark (box UV off: u round, v up / 1.5 m)
# and Needles (card UVs into the strip). 22_trees rebuilds the card normals (rounded crown lighting) after loading.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import bf_common

reset(41)
bf_common.OUT = os.path.join(bf_common.ROOT, 'models')
BARK = mat('Bark', (0.29, 0.23, 0.19), 0.95); BARK['own_uv'] = 1
SNAGM = mat('SnagWood', (0.55, 0.52, 0.48), 0.95); SNAGM['own_uv'] = 1
NEED = mat('Needles', (1, 1, 1), 0.8); NEED['own_uv'] = 1

# species: height, crown base, max branch length, whorl spacing, branches per whorl, droop (rad), crown shape f(h 0..1) -> 0..1,
# trunk radius, needle strip, card length/width, side sprays per card, hanging branchlets
SP = {
    'subalpine': dict(H=13, base=0.4, rad=1.6, dz=0.3, per=7, droop=0.42, shape=lambda h: (1 - h) ** 0.95 + 0.06, trunk=0.18, strip=0, cl=0.6, cw=0.58, side=2, hang=0),
    'spruce':    dict(H=16, base=0.6, rad=2.2, dz=0.36, per=7, droop=0.32, shape=lambda h: (1 - h) ** 0.9 + 0.05, trunk=0.24, strip=0, cl=0.62, cw=0.6, side=2, hang=1),
    'douglas':   dict(H=20, base=1.6, rad=3.3, dz=0.55, per=7, droop=0.5, shape=lambda h: (1 - h) ** 0.85 * (0.85 + 0.15 * math.sin(h * 9)) + 0.05, trunk=0.32, strip=1, cl=0.7, cw=0.5, side=2, hang=0),
    'lodgepole': dict(H=19, base=10.0, rad=1.5, dz=0.36, per=7, droop=-0.05, shape=lambda h: math.sin(math.pi * min(1, h * 1.1)) ** 0.7 * 0.9 + 0.12, trunk=0.22, strip=2, cl=0.6, cw=0.62, side=2, hang=0),
}
VARIANTS = [('subalpine', 0), ('subalpine', 1), ('spruce', 2), ('douglas', 3), ('douglas', 4), ('douglas', 5),
            ('lodgepole', 6), ('lodgepole', 7), ('lodgepole', 8), ('snag', 9), ('snag', 10), ('cottonwood', 11)]


class MB:
    """Mesh builder: verts, faces with material index and per-loop UVs."""
    def __init__(s): s.v, s.f = [], []
    def vert(s, p): s.v.append(tuple(p)); return len(s.v) - 1
    def face(s, idx, uvs, m): s.f.append((idx, uvs, m))
    def obj(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], [f[0] for f in s.f]); me.update()
        me.materials.append(BARK); me.materials.append(NEED); me.materials.append(SNAGM)
        uv = me.uv_layers.new(name='UVMap')
        for poly, (idx, uvs, m) in zip(me.polygons, s.f):
            poly.material_index = m; poly.use_smooth = True
            for li, u in zip(poly.loop_indices, uvs): uv.data[li].uv = u
        o = link(bpy.data.objects.new(name, me)); return o


def trunk(b, R, Ht, r0, mat_i, segs=10, rings=None, lean=0.0, wob=0.06, flare=1.0):
    rings = rings or max(6, int(Ht / 1.2))
    ring = []
    for j in range(rings + 1):
        t = j / rings; y = Ht * t
        r = r0 * (1 - 0.82 * t) + (r0 * 0.9 * flare * max(0, 0.35 - y) / 0.35 if y < 0.35 else 0)   # root flare in the bottom 35 cm
        cx = math.sin(y * 0.4 + R.random()) * wob + lean * y; cz = math.cos(y * 0.3) * wob
        ring.append([b.vert((cx + math.cos(a) * r, y, cz + math.sin(a) * r)) for a in [i / segs * math.tau for i in range(segs + 1)]])
    for j in range(rings):
        for i in range(segs):
            A, B2 = ring[j], ring[j + 1]
            b.face((A[i], A[i + 1], B2[i + 1], B2[i]), [(i / segs, j * Ht / rings / 1.5), ((i + 1) / segs, j * Ht / rings / 1.5),
                                                       ((i + 1) / segs, (j + 1) * Ht / rings / 1.5), (i / segs, (j + 1) * Ht / rings / 1.5)], mat_i)


def limb(b, p0, d, L, r, mat_i, segs=4):
    """thin branch: a 4-sided tapered tube along d (no UV care: bark)"""
    d = d.normalized(); s = d.cross(Vector((0, 1, 0)))
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); u = s.cross(d).normalized(); p1 = p0 + d * L
    R0 = [b.vert(p0 + (s * math.cos(a) + u * math.sin(a)) * r) for a in [i / segs * math.tau for i in range(segs)]]
    R1 = [b.vert(p1 + (s * math.cos(a) + u * math.sin(a)) * r * 0.3) for a in [i / segs * math.tau for i in range(segs)]]
    for i in range(segs):
        k = (i + 1) % segs; b.face((R0[i], R0[k], R1[k], R1[i]), [(0, 0), (0.3, 0), (0.3, L / 1.5), (0, L / 1.5)], mat_i)


def card(b, c, d, side, up, L, W, strip, fold=0.18, twist=0.0):
    """needle spray: a folded quad from c along d (length L, width W), ridge raised along up, turned by twist (rad) about d so
    the crown has sprays at every angle (all-flat cards vanish edge-on from the side). UV: u along, v across its strip."""
    if twist:
        ct, st = math.cos(twist), math.sin(twist); side, up = side * ct + up * st, up * ct - side * st
    v0 = (strip + 0.03) / 3; v1 = (strip + 0.97) / 3; vm = (v0 + v1) / 2
    p = [c - side * W * 0.22, c + up * W * fold * 0.6, c + side * W * 0.22, c + d * L - side * W * 0.5, c + d * L + up * W * fold, c + d * L + side * W * 0.5]
    ix = [b.vert(q) for q in p]
    b.face((ix[0], ix[3], ix[4], ix[1]), [(0.02, v0), (0.98, v0), (0.98, vm), (0.02, vm)], 1)
    b.face((ix[1], ix[4], ix[5], ix[2]), [(0.02, vm), (0.98, vm), (0.98, v1), (0.02, v1)], 1)


def ribbon(b, at, out, W, strip, twist, n, R):
    """a branch card bent along the branch curve at(t), t 0..1: width W at its widest (narrow at the trunk and the tip), turned by
    twist about the branch, the edges drooping a little (fold) so it isn't a flat board"""
    v0 = (strip + 0.03) / 3; v1 = (strip + 0.97) / 3; vm = (v0 + v1) / 2
    sd0 = out.cross(Vector((0, 1, 0))).normalized(); rows = []
    for j in range(n + 1):
        t = j / n; c = at(t); d = (at(min(1, t + 0.05)) - at(max(0, t - 0.05))).normalized()
        up = sd0.cross(d).normalized()
        if up.y < 0: up = -up
        ct, st = math.cos(twist), math.sin(twist); sd = sd0 * ct + up * st; u2 = up * ct - sd0 * st
        w = W * (0.3 + 0.7 * math.sin(math.pi * min(1.0, 0.15 + t * 0.95)))
        rows.append([b.vert(c - sd * w * 0.5 - u2 * w * 0.08), b.vert(c + u2 * w * 0.06), b.vert(c + sd * w * 0.5 - u2 * w * 0.08)])
    for j in range(n):
        u0, u1 = 0.02 + 0.96 * j / n, 0.02 + 0.96 * (j + 1) / n; A, B2 = rows[j], rows[j + 1]
        b.face((A[0], B2[0], B2[1], A[1]), [(u0, v0), (u1, v0), (u1, vm), (u0, vm)], 1)
        b.face((A[1], B2[1], B2[2], A[2]), [(u0, vm), (u1, vm), (u1, v1), (u0, v1)], 1)


def conifer(name, v, lod):
    S = SP[name]; R = random.Random(500 + v * 17); b = MB()
    Ht = S['H'] * (0.85 + 0.3 * R.random())
    trunk(b, R, Ht, S['trunk'], 0, segs=10 if not lod else 6)
    dz = S['dz'] * (1.0 if not lod else 1.5)
    y = S['base']
    while y < Ht - 0.35:
        h = (y - S['base']) / max(0.1, Ht - S['base'])
        L0 = S['rad'] * S['shape'](h) * (0.8 + 0.4 * R.random()) * (Ht / S['H'])
        n = S['per'] + R.randint(0, 1) - (2 if lod else 0); a0 = R.random() * math.tau
        for k in range(max(3, n)):
            a = a0 + k / max(3, n) * math.tau + (R.random() - 0.5) * 0.5
            L = max(0.3, L0 * (0.8 + 0.4 * R.random()))
            droop = S['droop'] * (1 - h * 0.6) + (R.random() - 0.5) * 0.2
            out = Vector((math.cos(a), 0, math.sin(a)))
            # branch curve: leaves the trunk a little up, then bends down toward the tip (droop), tips sag more for long limbs
            def at(t): return Vector((0, y, 0)) + out * (L * t) + Vector((0, (0.15 - droop * t * 1.1 - 0.06 * L * t * t) * L, 0))
            if not lod and L > 0.9: limb(b, at(0.0), at(0.6) - at(0.0), (at(0.6) - at(0.0)).length, 0.018 + 0.012 * L / 3, 0)
            # the needle strip is a whole branch (stem from the trunk at u = 0 to the tip at u = 1), so each branch is one curved
            # ribbon along it, plus a second one crossed at an angle for volume (two, nearly flat and both tilted, read from any side)
            W = (L * 0.55 + 0.35) * S['cw'] / 0.5 * (1.15 if lod else 1.0)
            tw = (R.random() - 0.5) * 0.5
            for k2, tw2 in ((0, tw - 0.35), (1, tw + 0.35)) if not lod else ((0, tw),):
                ribbon(b, at, out, W * (1.0 if k2 == 0 else 0.8), S['strip'], tw2, 3 if not lod else 2, R)
            if S['hang'] and not lod:   # spruce: branchlets hanging under the limb
                for tt in (0.45, 0.75):
                    if R.random() < 0.7:
                        c = at(tt); hd = (out * 0.25 + Vector((0, -1, 0))).normalized(); sd = out.cross(Vector((0, 1, 0))).normalized()
                        card(b, c, hd, sd, out, 0.45 + 0.3 * L / 3, S['cw'] * 0.7, S['strip'], fold=0.1)
        y += dz * (0.8 + 0.4 * R.random())
    # leader: a last small spray straight up
    card(b, Vector((0, Ht - 0.5, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.7, S['cw'] * 0.8, S['strip'])
    return b.obj('tree_%d' % v)


def snag(v, lod):
    R = random.Random(700 + v * 13); b = MB(); Ht = 11 * (0.85 + 0.3 * R.random())
    trunk(b, R, Ht * 0.8, 0.26, 2, segs=8 if not lod else 5, wob=0.09)
    for i in range(26 if not lod else 10):
        y = 1.5 + R.random() * Ht * 0.6; a = R.random() * math.tau; l = 0.3 + R.random() * 0.9 * (1 - y / Ht)
        d = Vector((math.cos(a), -0.35 - R.random() * 0.4, math.sin(a)))
        limb(b, Vector((0, y, 0)), d, l, 0.035, 2, segs=4)
    return b.obj('tree_%d' % v)


def tube(b, pts, rads, mat_i, segs):
    """a bent, tapered tube through pts (Vectors) with radius per point; u round, v along / 1.5 m"""
    rings = []; ref = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        s_ = d.cross(ref)
        if s_.length < 1e-3: s_ = d.cross(Vector((1, 0, 0)))
        s_.normalize(); u = s_.cross(d).normalized(); ref = u
        rings.append([b.vert(p + (s_ * math.cos(a) + u * math.sin(a)) * rads[i]) for a in [k / segs * math.tau for k in range(segs + 1)]])
    L = 0.0
    for i in range(len(pts) - 1):
        l = (pts[i + 1] - pts[i]).length
        for k in range(segs):
            A, B2 = rings[i], rings[i + 1]
            b.face((A[k], A[k + 1], B2[k + 1], B2[k]), [(k / segs, L / 1.5), ((k + 1) / segs, L / 1.5), ((k + 1) / segs, (L + l) / 1.5), (k / segs, (L + l) / 1.5)], mat_i)
        L += l


def deciduous(v, lod):
    """v79 winter cottonwood (the valley floor, Ketchum's streets and the Big Wood): a short massive trunk that forks low into four big
    limbs leaning out at 30-55 deg, each forking again into a broad vase crown wider than it is tall, all bare: limbs bend up toward the
    light (gravitropism), taper by the pipe model and overlap where they fork (no seams), and every branch end carries a spray of
    fine twigs."""
    R = random.Random(900 + v * 31); b = MB(); n_tw = [0]
    def branch(p, d, L, r, depth):
        segs = 8 if depth == 0 else 6 if depth == 1 else 4 if depth < 4 else 3
        if lod: segs = max(3, segs - 2)
        k = 4 if depth < 2 else 3 if depth < 4 else 2; pts = [p]; rads = [r]; dd = d.normalized()
        for i in range(1, k + 1):
            t = i / k; dd = (dd + Vector((0, 0.10 if depth < 4 else -0.04, 0)) + Vector(((R.random() - 0.5) * 0.18, 0, (R.random() - 0.5) * 0.18))).normalized()
            pts.append(pts[-1] + dd * (L / k)); rads.append(r * (1 - (0.55 if depth == 0 else 0.3) * t))
        tube(b, pts, rads, 0, segs)
        maxd = 5 if lod else 6
        if depth >= maxd or rads[-1] < (0.014 if lod else 0.006):
            n_tw[0] += 1
            if True:   # twig spray at each end (LOD1 too: without them the far crowns read as bare skeletons)
                for q in range(2):
                    a = R.random() * math.tau; td = (dd + Vector((math.cos(a) * 0.9, 0.3 + R.random() * 0.4, math.sin(a) * 0.9))).normalized()
                    tube(b, [pts[-1], pts[-1] + td * (0.25 + 0.2 * R.random())], [rads[-1] * 0.7, 0.002], 0, 3)
            return
        nch = (4 if depth == 0 else 3 if depth < 4 else 2) - (1 if lod and depth >= 3 else 0)
        for j in range(nch):
            a = R.random() * math.tau + j * math.tau / nch; spread = (0.6 + R.random() * 0.35) if depth == 0 else (0.35 + R.random() * 0.35 + depth * 0.05)
            nd = (dd * (0.3 if depth == 0 else 0.55) + Vector((math.cos(a) * math.sin(spread), math.cos(spread) * 0.7, math.sin(a) * math.sin(spread)))).normalized()
            start = pts[-2].lerp(pts[-1], 0.7) if depth == 0 or j == 0 else pts[-2].lerp(pts[-1], 0.35 + 0.55 * R.random())
            Lf = (0.85 if depth == 0 else 0.66 + 0.16 * R.random())
            branch(start, nd, L * Lf * (1.25 if depth == 0 else 1.0), rads[-1] * (0.95 if depth == 0 else 0.8 if j == 0 else 0.62), depth + 1)
    H0 = 2.0 + R.random() * 1.0
    branch(Vector((0, 0, 0)), Vector(((R.random() - 0.5) * 0.08, 1, (R.random() - 0.5) * 0.08)), H0, 0.42 + R.random() * 0.08, 0)
    o = b.obj('tree_%d' % v); print('   cottonwood twigs', n_tw[0]); return o


def build(lod):
    objs = []
    for name, v in VARIANTS:
        o = snag(v, lod) if name == 'snag' else deciduous(v, lod) if name == 'cottonwood' else conifer(name, v, lod)
        objs.append(o); print('  tree_%d %s %s tris %d' % (v, name, 'lod1' if lod else 'full', tris(o)))
    return objs


full = build(False)
tf = export('trees', full)
# preview only: the needle strip on the cards (the game uses its own material), four species side by side
nt = NEED.node_tree; im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(bf_common.ROOT, 'tex', 'needles.webp'))
bs = nt.nodes['Principled BSDF']; nt.links.new(im.outputs['Color'], bs.inputs['Base Color']); nt.links.new(im.outputs['Alpha'], bs.inputs['Alpha'])
NEED.surface_render_method = 'DITHERED'
pv = [o for o in full if o.name in ('tree_0', 'tree_2', 'tree_3', 'tree_6')]
for i, o in enumerate(pv): o.location.x = (i - 1.5) * 8
preview('trees', pv, view=(0.0, 0.25, 1.0), lens=35, target=(0, 9, 0))
cw = [o for o in full if o.name == 'tree_11']
for o in full:
    if o.name != 'tree_11': o.location.y = -1000
if cw: cw[0].location.x = 0; preview('trees_cottonwood', cw, view=(0.2, 0.15, 1.0), lens=35, target=(0, 4, 0))
for o in full: bpy.data.objects.remove(o)
lod = build(True)
tl = export('trees_lod1', lod)
print('TREES', tf, tl)
