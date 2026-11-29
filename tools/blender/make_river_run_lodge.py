# River Run Lodge (main building), Bald Mountain base, Ketchum ID: a 1:1 game asset built from the measurement table in
# https://claude.ai/artifact/STgCTQfsMr5nb1vnYhD9WE (Kyle 2026-11-29: "take your assumptions" on all open questions).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (exports to //exports/ next to the saved .blend,
#                                                                     or ~/Baldy-Freeride/exports/ if the .blend is unsaved)
#   Blender -b -P tools/blender/make_river_run_lodge.py -- [out_dir] (exports to out_dir, default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground level at the centre of the roof outline
# (lon -114.367432, lat 43.670519, ground ~1,756 m). Every dimension is a named variable below with its tag:
#   MEASURED  = from the 2025 NAIP aerial at 0.2825 m/px (traced roof edge, +-0.85 m)
#   ESTIMATED = derived from photo proportions, +- range given
#   ASSUMED   = not visible in any source; Kyle OK'd the assumption 2026-11-29. Fix the number and rerun.
# glTF export converts to three.js Y-up: Blender +Y (north) becomes glTF -Z.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

NAME = 'RiverRunLodge'

# ------------------------------------------------------------------ measurement table (roof outline, building-local axes)
ROT_DEG       = 3.0     # MEASURED  +-1   main ridge bearing 357 deg: building turned 3 deg anticlockwise from north
MAIN_CX       = -1.25   # MEASURED  +-0.85 x of the main range centreline (both halves share it)
MAIN_W_N      = 26.3    # MEASURED  +-1.0 main range roof width, north of the cross arms
MAIN_W_S      = 29.1    # MEASURED  +-1.5 main range roof width, south of the cross arms (trees on its SW corner)
MAIN_N_Y      = 34.2    # MEASURED  +-1.0 north roof edge (R1-R2)
MAIN_S_Y      = -34.5   # MEASURED  +-1.5 south roof edge (R9)  -> overall 68.7 m
ARM_X0        = -22.0   # MEASURED  +-1.0 west arm roof edge (R13-R14)
ARM_X1        = 22.3    # MEASURED  +-1.0 east arm roof edge (R4-R5)  -> overall 44.3 m
ARM_Y0        = -3.4    # MEASURED  +-1.0 south roof edge of the cross arms
ARM_DEPTH     = 23.2    # MEASURED  +-1.0 cross-arm roof depth (north-south)
OVERHANG      = 1.2     # ASSUMED   eave and rake overhang; walls sit this far inside the roof outline
PITCH_DEG     = 30.0    # ESTIMATED +-4   all roofs (P1 face-on gables 30.6 / 32.5 deg, snow-inflated)
ROOF_EDGE_H   = 7.3     # ESTIMATED +-1.5 height of the roof edge (eave line seen in P1); arm ridge = 14.0, main 14.9 / 15.7
ROOF_T        = 0.35    # ASSUMED   roof build-up thickness (deck + insulation + shingles)
FASCIA        = 0.30    # ASSUMED   fascia board depth below the roof edge
NORTH_END     = 'gable' # ASSUMED   north end of the main range ('gable' or 'hip'); shadowed in the aerial
SOUTH_END     = 'hip'   # ESTIMATED aerial facets converge at the south end
WALL_T        = 0.39    # ESTIMATED +-0.06 log wall thickness = one log diameter (P3 log courses)
STOREY        = 3.7     # ASSUMED   +-0.4 floor to floor, two storeys above ground
PLINTH_H      = 0.8     # ASSUMED   river-stone base course height
PLINTH_PROUD  = 0.08    # ASSUMED   how far the stone base stands out of the log face
WIN_W         = 1.6     # ASSUMED   standard window width on the long walls
WIN_BAY       = 3.6     # ASSUMED   window spacing on the long walls
SILL_1, HEAD_1 = 0.9, 3.0   # ASSUMED ground-floor window sill / head
SILL_2, HEAD_2 = 4.5, 6.4   # ASSUMED upper-floor window sill / head
GLAZE_W       = 11.6    # ASSUMED   width of the full-height glazed centre on each arm end (P1/P2 show 4 tall bays)
GLAZE_COLS    = 4       # ESTIMATED P1, P2: four glazing columns per arm end
GLAZE_POST    = 0.4     # ESTIMATED timber post width between glazing columns
DOOR_W, DOOR_H = 2.0, 2.4   # ASSUMED double entry doors (P3 door height 2.1 m used as the photo reference)
PORCH_W       = 6.0     # ASSUMED   north entry porch width
PORCH_D       = 4.0     # ASSUMED   north entry porch depth out from the wall
PORCH_EDGE_H  = 3.0     # ESTIMATED +-0.4 porch roof edge height (P3, door = 2.1 m reference)
POST_R        = 0.20    # ASSUMED   round timber post radius
# chimneys: plan positions MEASURED +-1 m on the aerial, same local frame as the outline (before the 3 deg turn)
CHIMNEYS      = [(-1.1, 17.2), (13.8, 17.5), (-14.1, 0.6), (-5.1, -16.7)]
CHIMNEY_W, CHIMNEY_D = 1.8, 1.4   # ASSUMED
CHIMNEY_ABOVE = 2.0     # ASSUMED   chimney top above the roof surface at its position
MECH_XY       = (1.1, -9.6)        # MEASURED +-1 rooftop mechanical unit
MECH_SIZE     = (6.0, 4.0, 1.6)    # ESTIMATED +-1 m plan (aerial), height ASSUMED
TRI_TARGET    = 15000   # ASSUMED   LOD0 budget (template); LOD1 at 50%
LOD1_RATIO    = 0.5
# Step 4 reference: the 2025 NAIP crop the footprint was traced on (public domain, USDA FSA)
AERIAL_FILE   = 'ref/river_run_lodge_naip2025.jpg'   # relative to this script; or an absolute path
AERIAL_M_PX   = 0.390625 * math.cos(math.radians(43.67060))   # 0.2825 m/px: EPSG:3857 pixel x cos(lat)
AERIAL_PX     = 1152
ORIGIN_PX     = (556, 608)          # origin's pixel in the crop (centre of the traced roof outline)

ASSUMED = ['OVERHANG', 'ROOF_T', 'FASCIA', 'NORTH_END', 'STOREY', 'PLINTH_H', 'PLINTH_PROUD', 'WIN_W', 'WIN_BAY',
           'SILL_1/HEAD_1', 'SILL_2/HEAD_2', 'GLAZE_W', 'DOOR_W/DOOR_H', 'PORCH_W', 'PORCH_D', 'POST_R',
           'CHIMNEY_W/D', 'CHIMNEY_ABOVE', 'MECH height', 'TRI_TARGET']

# ------------------------------------------------------------------ derived
TANP   = math.tan(math.radians(PITCH_DEG))
TV     = ROOF_T / math.cos(math.radians(PITCH_DEG))      # vertical thickness of the sloped roof
WALL_H = ROOF_EDGE_H + OVERHANG * TANP - TV               # wall top meets the roof underside at the wall line
ARM_CY = ARM_Y0 + ARM_DEPTH / 2
ARM_H  = ARM_DEPTH / 2
MN_H, MS_H = MAIN_W_N / 2, MAIN_W_S / 2
WARN = []


# ------------------------------------------------------------------ scene helpers
def clean():
    col = bpy.data.collections.get(NAME)
    if col:
        def walk(c):
            for ch in list(c.children):
                walk(ch)
            for o in list(c.objects):
                bpy.data.objects.remove(o, do_unlink=True)
            if c is not col:
                bpy.data.collections.remove(c)
        walk(col)
    else:
        col = bpy.data.collections.new(NAME)
        bpy.context.scene.collection.children.link(col)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    return col


def sub(parent, name):
    c = bpy.data.collections.new(name)
    parent.children.link(c)
    return c


MATS = {}
def mat(name, rgb, rough, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True   # 4.x needs it; 5.x always has nodes
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*rgb, 1)
    MATS[name] = m
    return m


def obj_from_bm(bm, name, m, col):
    me = bpy.data.meshes.new(name)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o


def quad(bm, pts, flip=False):
    vs = [bm.verts.new(p) for p in pts]
    if flip:
        vs.reverse()
    return bm.faces.new(vs)


def add_box(bm, c, s, rz=0.0):
    """Axis box (centre c, size s), rotated rz about its vertical axis; outward normals."""
    hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
    R = Matrix.Rotation(rz, 3, 'Z')
    P = [Vector(c) + R @ Vector((x, y, z)) for z in (-hz, hz) for y in (-hy, hy) for x in (-hx, hx)]
    v = [bm.verts.new(p) for p in P]
    for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        bm.faces.new([v[i] for i in f])


def add_beam(bm, a, b, w):
    """Square timber of side w from point a to point b."""
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    s1 = ax.cross(up).normalized() * (w / 2); s2 = ax.cross(s1).normalized() * (w / 2)
    v = [bm.verts.new(p + i * s1 + j * s2) for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    fs = [bm.faces.new([v[0], v[3], v[2], v[1]]), bm.faces.new([v[4], v[5], v[6], v[7]])]
    for i in range(4):
        k = (i + 1) % 4
        fs.append(bm.faces.new([v[i], v[k], v[4 + k], v[4 + i]]))
    bmesh.ops.recalc_face_normals(bm, faces=fs)


def add_cyl(bm, c, r, h, n=8):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=h,
                          matrix=Matrix.Translation(Vector(c) + Vector((0, 0, h / 2))))


# ------------------------------------------------------------------ roof prisms
def prism(bm, axis, c, half, a0, a1, end0='gable', end1='gable', z_edge=ROOF_EDGE_H, drop=0.0, fascia=FASCIA):
    """Closed roof solid. Ridge along `axis` ('x' or 'y') from a0 to a1, centred on c across it, half-span `half`.
    Roof edge at z_edge, fascia below it, hipped ends pull the ridge in by `half`. drop shifts the whole solid down."""
    z0, ze = z_edge - fascia - drop, z_edge - drop
    zr = z_edge + half * TANP - drop
    r0 = a0 + (half if end0 == 'hip' else 0)
    r1 = a1 - (half if end1 == 'hip' else 0)
    def P(a, b, z):  # a along the ridge, b across it
        return Vector((a, c + b, z)) if axis == 'x' else Vector((c + b, a, z))
    V = lambda *p: bm.verts.new(P(*p))
    b0 = [V(a0, -half, z0), V(a1, -half, z0), V(a1, half, z0), V(a0, half, z0)]
    e0 = [V(a0, -half, ze), V(a1, -half, ze), V(a1, half, ze), V(a0, half, ze)]
    r = [V(r0, 0, zr), V(r1, 0, zr)]
    F = lambda *vs: bm.faces.new(vs)
    F(b0[0], b0[3], b0[2], b0[1])                              # bottom
    F(b0[0], b0[1], e0[1], e0[0]); F(b0[2], b0[3], e0[3], e0[2])  # long fascias
    F(e0[0], e0[1], r[1], r[0]); F(e0[2], e0[3], r[0], r[1])      # slopes
    if end0 == 'hip':
        F(b0[3], b0[0], e0[0], e0[3]); F(e0[3], e0[0], r[0])
    else:
        F(b0[3], b0[0], e0[0], r[0], e0[3])
    if end1 == 'hip':
        F(b0[1], b0[2], e0[2], e0[1]); F(e0[1], e0[2], r[1])
    else:
        F(b0[1], b0[2], e0[2], r[1], e0[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)   # closed solid: make every face point out


def roof_specs():
    return [('x', ARM_CY, ARM_H, ARM_X0, ARM_X1, 'gable', 'gable'),
            ('y', MAIN_CX, MN_H, ARM_CY, MAIN_N_Y, 'gable', NORTH_END),
            ('y', MAIN_CX, MS_H, MAIN_S_Y, ARM_CY, SOUTH_END, 'gable')]


def roof_z(x, y):
    """Top of the roof at plan point (x, y), local frame (None if outside every roof)."""
    best = None
    for axis, c, half, a0, a1, e0, e1 in roof_specs():
        a, b = (x, y - c) if axis == 'x' else (y, x - c)
        if not (a0 <= a <= a1 and abs(b) <= half):
            continue
        d = half - abs(b)
        if e0 == 'hip':
            d = min(d, a - a0)
        if e1 == 'hip':
            d = min(d, a1 - a)
        z = ROOF_EDGE_H + d * TANP
        best = z if best is None else max(best, z)
    return best


def boolean(target, cutter, op):
    md = target.modifiers.new('bool', 'BOOLEAN')
    md.operation = op
    md.object = cutter
    md.solver = 'EXACT'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=md.name)


def build_roof(col, scratch):
    def solid(name, drop):
        bm = bmesh.new()
        objs = []
        for i, s in enumerate(roof_specs()):
            b = bmesh.new()
            prism(b, *s, z_edge=ROOF_EDGE_H, drop=drop)
            objs.append(obj_from_bm(b, f'{name}_{i}', MATS['Lodge_Roof'], scratch))
        base = objs[0]
        for o in objs[1:]:
            boolean(base, o, 'UNION')
            bpy.data.objects.remove(o, do_unlink=True)
        base.name = name; base.data.name = name
        return base
    roof = solid('Lodge_Roof', 0.0)
    col_shape = roof.copy(); col_shape.data = roof.data.copy(); col_shape.name = 'roof_solid'
    scratch.objects.link(col_shape)
    cut = solid('roof_cut', TV)
    # the cutter must not reach below the fascia line: give it a deep base so the soffit opens cleanly
    boolean(roof, cut, 'DIFFERENCE')
    bpy.data.objects.remove(cut, do_unlink=True)
    scratch.objects.unlink(roof); col.objects.link(roof)
    return roof, col_shape


# ------------------------------------------------------------------ walls
def wall_polygon(off):
    """Wall outer outline (roof outline inset by OVERHANG), then offset by `off` (+ = outward). Counter-clockwise."""
    O = OVERHANG
    xn0, xn1 = MAIN_CX - MN_H + O, MAIN_CX + MN_H - O
    xs0, xs1 = MAIN_CX - MS_H + O, MAIN_CX + MS_H - O
    xa0, xa1 = ARM_X0 + O, ARM_X1 - O
    ya0, ya1 = ARM_Y0 + O, ARM_Y0 + ARM_DEPTH - O
    yn, ys = MAIN_N_Y - O, MAIN_S_Y + O
    P = [(xs0, ys), (xs1, ys), (xs1, ya0), (xa1, ya0), (xa1, ya1), (xn1, ya1), (xn1, yn), (xn0, yn), (xn0, ya1),
         (xa0, ya1), (xa0, ya0), (xs0, ya0)]
    if off == 0:
        return [Vector(p) for p in P]
    n = len(P); out = []
    for i in range(n):
        a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % n])
        n1 = Vector(((b - a).y, -(b - a).x)).normalized(); n2 = Vector(((c - b).y, -(c - b).x)).normalized()
        out.append(b + (n1 + n2) * off)   # right-angle mitre
    return out


WALL_NAMES = ['S', 'E_South', 'S_EastArm', 'E_EastArm', 'N_EastArm', 'E_North', 'N', 'W_North', 'N_WestArm',
              'W_WestArm', 'S_WestArm', 'W_South']


def openings_for(name, L):
    """(s0, s1, z0, z1, kind) along the wall from its start corner. kind: win | door | glaze."""
    ops = []
    if name in ('E_EastArm', 'W_WestArm'):   # full-height glazed centre (P1 east, P2 west)
        cw = (GLAZE_W - (GLAZE_COLS - 1) * GLAZE_POST) / GLAZE_COLS
        s = (L - GLAZE_W) / 2
        for i in range(GLAZE_COLS):
            a = s + i * (cw + GLAZE_POST)
            door = name == 'W_WestArm' and i in (1, 2)
            ops.append((a, a + cw, 0.0 if door else 0.45, HEAD_1, 'door' if door else 'glaze'))
            ops.append((a, a + cw, HEAD_1 + 0.35, WALL_H - 0.35, 'glaze'))
        return ops
    n = int((L - 2.0) // WIN_BAY)
    if n < 1:
        return ops
    s0 = (L - n * WIN_BAY) / 2 + (WIN_BAY - WIN_W) / 2
    mid = n // 2
    for i in range(n):
        a = s0 + i * WIN_BAY
        if name == 'N' and i == mid:   # north entry under the porch
            c = L / 2
            ops.append((c - DOOR_W / 2, c + DOOR_W / 2, 0.0, DOOR_H, 'door'))
        else:
            ops.append((a, a + WIN_W, SILL_1, HEAD_1, 'win'))
        ops.append((a, a + WIN_W, SILL_2, HEAD_2, 'win'))
    return ops


def build_wall(name, o0, o1, i0, i1, H, col):
    """One log wall from outer corner o0->o1 (inner mitred corners i0, i1), split on a grid around its openings so every
    face is a quad. No end caps: neighbouring walls share the mitre plane, so the walls close as a set."""
    L = (o1 - o0).length
    d = (o1 - o0) / L
    nin = Vector((-d.y, d.x))   # inward (polygon is CCW)
    ops = openings_for(name, L)
    S = sorted({0.0, L, *[o[0] for o in ops], *[o[1] for o in ops]})
    Z = sorted({0.0, H, *[o[2] for o in ops], *[o[3] for o in ops]})
    def outer(s, z):
        p = o0 + d * s
        return Vector((p.x, p.y, z))
    def inner(s, z):
        if s <= 1e-6: p = i0
        elif s >= L - 1e-6: p = i1
        else: p = o0 + d * s + nin * WALL_T
        return Vector((p.x, p.y, z))
    def hole(sa, sb, za, zb):
        for o in ops:
            if o[0] - 1e-6 <= sa and sb <= o[1] + 1e-6 and o[2] - 1e-6 <= za and zb <= o[3] + 1e-6:
                return True
        return False
    bm = bmesh.new()
    for a, b in zip(S, S[1:]):
        for za, zb in zip(Z, Z[1:]):
            if hole(a, b, za, zb):
                continue
            quad(bm, [outer(a, za), outer(b, za), outer(b, zb), outer(a, zb)])
            quad(bm, [inner(b, za), inner(a, za), inner(a, zb), inner(b, zb)])
    for a, b in zip(S, S[1:]):   # top and bottom caps
        quad(bm, [outer(a, H), outer(b, H), inner(b, H), inner(a, H)])
        quad(bm, [outer(b, 0), outer(a, 0), inner(a, 0), inner(b, 0)])
    glass, frames = [], []
    for sa, sb, za, zb, kind in ops:   # reveals (normals face into the opening)
        quad(bm, [outer(sa, za), outer(sa, zb), inner(sa, zb), inner(sa, za)], flip=True)
        quad(bm, [outer(sb, za), inner(sb, za), inner(sb, zb), outer(sb, zb)], flip=True)
        quad(bm, [outer(sa, zb), outer(sb, zb), inner(sb, zb), inner(sa, zb)], flip=True)
        if za > 0:
            quad(bm, [outer(sa, za), inner(sa, za), inner(sb, za), outer(sb, za)], flip=True)
        glass.append((sa, sb, za, zb, kind))
    w = obj_from_bm(bm, 'Lodge_Wall_' + name, MATS['Lodge_Log'], col)
    # glass / door leaves set 0.12 m into the opening, one quad each
    gb, db = bmesh.new(), bmesh.new()
    for sa, sb, za, zb, kind in glass:
        inset = 0.12
        p = lambda s, z: outer(s, z) + Vector((nin.x, nin.y, 0)) * inset
        quad(db if kind == 'door' else gb, [p(sa, za), p(sb, za), p(sb, zb), p(sa, zb)])
    out = [w]
    if len(gb.verts):
        out.append(obj_from_bm(gb, 'Lodge_Glass_' + name, MATS['Lodge_Glass'], col))
    else:
        gb.free()
    if len(db.verts):
        out.append(obj_from_bm(db, 'Lodge_Door_' + name, MATS['Lodge_Door'], col))
    else:
        db.free()
    # stone base course, skipping door spans
    pb = bmesh.new()
    gaps = sorted((o[0], o[1]) for o in ops if o[2] == 0.0)
    spans, s = [], 0.0
    for a, b in gaps:
        spans.append((s, a)); s = b
    spans.append((s, L))
    nout = -nin
    for a, b in spans:
        if b - a < 0.05:
            continue
        ex = (PLINTH_PROUD if a <= 1e-6 else 0.0, PLINTH_PROUD if b >= L - 1e-6 else 0.0)
        q = lambda s_, z, off: (lambda v: Vector((v.x, v.y, z)))(o0 + d * s_ + Vector((nout.x, nout.y)) * off)
        a2, b2 = a - ex[0], b + ex[1]
        quad(pb, [q(a2, 0, PLINTH_PROUD), q(b2, 0, PLINTH_PROUD), q(b2, PLINTH_H, PLINTH_PROUD), q(a2, PLINTH_H, PLINTH_PROUD)])
        quad(pb, [q(a2, PLINTH_H, PLINTH_PROUD), q(b2, PLINTH_H, PLINTH_PROUD), q(b, PLINTH_H, 0), q(a, PLINTH_H, 0)])
        if a > 1e-6:
            quad(pb, [q(a, 0, 0), q(a2, 0, PLINTH_PROUD), q(a2, PLINTH_H, PLINTH_PROUD), q(a, PLINTH_H, 0)])
        if b < L - 1e-6:
            quad(pb, [q(b2, 0, PLINTH_PROUD), q(b, 0, 0), q(b, PLINTH_H, 0), q(b2, PLINTH_H, PLINTH_PROUD)])
    out.append(obj_from_bm(pb, 'Lodge_Plinth_' + name, MATS['Lodge_Stone'], col))
    return out


def build_gables(col):
    """Triangles between wall top and roof underside at each gable end: glazed with a king-post truss on the arm ends
    (P1, P2), log on the north end."""
    out = []
    O = OVERHANG
    rise_under = lambda half: (half - O) * TANP        # wall-line underside rises this much to the ridge underside
    ends = [('E', 'x', ARM_X1 - O, ARM_CY, ARM_H, +1, True), ('W', 'x', ARM_X0 + O, ARM_CY, ARM_H, -1, True)]
    if NORTH_END == 'gable':
        ends.append(('N', 'y', MAIN_N_Y - O, MAIN_CX, MN_H, +1, False))
    for tag, axis, at, c, half, sgn, glazed in ends:
        hw, rz = half - O, rise_under(half)
        def P(b, z, depth):   # b across the ridge, depth inward from the outer wall face
            a = at - sgn * depth
            return Vector((a, c + b, z)) if axis == 'x' else Vector((c + b, a, z))
        bm = bmesh.new()
        if glazed:
            ins = 0.12
            tri = [P(-hw, WALL_H, ins), P(hw, WALL_H, ins), P(0, WALL_H + rz, ins)]
            f = bm.faces.new([bm.verts.new(p) for p in tri])
            out.append(obj_from_bm(bm, 'Lodge_Glass_Gable_' + tag, MATS['Lodge_Glass'], col))
            tb = bmesh.new()
            beam = 0.3
            tie_c = P(0, WALL_H + beam / 2, 0.15)
            add_box(tb, tie_c, (2 * hw, beam, beam) if axis == 'y' else (beam, 2 * hw, beam))
            kp = P(0, WALL_H + rz / 2, 0.15)
            add_box(tb, kp, (beam, beam, rz))
            for s_ in (-1, 1):   # struts from the king post foot to mid-rafter, as in P2
                add_beam(tb, P(0, WALL_H + beam, 0.15), P(s_ * hw / 2, WALL_H + rz / 2, 0.15), beam)
            out.append(obj_from_bm(tb, 'Lodge_Truss_' + tag, MATS['Lodge_Timber'], col))
        else:
            fo = [P(-hw, WALL_H, 0), P(hw, WALL_H, 0), P(0, WALL_H + rz, 0)]
            fi = [P(-hw + WALL_T, WALL_H, WALL_T), P(hw - WALL_T, WALL_H, WALL_T), P(0, WALL_H + rz - WALL_T, WALL_T)]
            vo = [bm.verts.new(p) for p in fo]; vi = [bm.verts.new(p) for p in fi]
            bm.faces.new(vo); bm.faces.new(list(reversed(vi)))
            for i in range(3):
                j = (i + 1) % 3
                bm.faces.new([vo[j], vo[i], vi[i], vi[j]])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            out.append(obj_from_bm(bm, 'Lodge_Gable_' + tag, MATS['Lodge_Log'], col))
    return out


def build_porch(col):
    yw = MAIN_N_Y - OVERHANG
    bm = bmesh.new()
    for x in (-PORCH_W / 2 + POST_R, PORCH_W / 2 - POST_R):
        add_cyl(bm, (MAIN_CX + x, yw + PORCH_D - POST_R, 0), POST_R, PORCH_EDGE_H - FASCIA)
    posts = obj_from_bm(bm, 'Lodge_Porch_Posts', MATS['Lodge_Timber'], col)
    rb = bmesh.new()
    prism(rb, 'y', MAIN_CX, PORCH_W / 2 + 0.4, yw - 1.0, yw + PORCH_D + 0.4, 'gable', 'gable', z_edge=PORCH_EDGE_H)
    roof = obj_from_bm(rb, 'Lodge_Porch_Roof', MATS['Lodge_Roof'], col)
    return [posts, roof]


def build_chimneys(col):
    bm = bmesh.new()
    for x, y in CHIMNEYS:
        z = roof_z(x, y)
        if z is None:
            WARN.append(f'chimney at ({x},{y}) is outside the roof; skipped'); continue
        top = z + CHIMNEY_ABOVE
        add_box(bm, (x, y, (WALL_H + top) / 2), (CHIMNEY_W, CHIMNEY_D, top - WALL_H))
        add_box(bm, (x, y, top + 0.1), (CHIMNEY_W + 0.2, CHIMNEY_D + 0.2, 0.2))   # cap
    out = [obj_from_bm(bm, 'Lodge_Chimneys', MATS['Lodge_Stone'], col)]
    mx, my = MECH_XY
    z = roof_z(mx, my) or ROOF_EDGE_H
    mb = bmesh.new()
    add_box(mb, (mx, my, z - 0.4 + MECH_SIZE[2] / 2), MECH_SIZE)
    out.append(obj_from_bm(mb, 'Lodge_RoofMech', MATS['Lodge_Metal'], col))
    return out


def build_collision(col, roof_solid):
    bm = bmesh.new()
    P = wall_polygon(0)
    bot = [bm.verts.new((p.x, p.y, 0)) for p in P]
    top = [bm.verts.new((p.x, p.y, WALL_H)) for p in P]
    bm.faces.new(list(reversed(bot))); bm.faces.new(top)
    n = len(P)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bot[i], bot[j], top[j], top[i]])
    walls = obj_from_bm(bm, 'col_walls', MATS['Lodge_Roof'], col)
    boolean(walls, roof_solid, 'UNION')
    bpy.data.objects.remove(roof_solid, do_unlink=True)
    walls.name = NAME + '_COL'; walls.data.name = walls.name
    walls.data.materials.clear()
    walls.display_type = 'WIRE'
    return walls


# ------------------------------------------------------------------ finishing
def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def finish(objs):
    R = Matrix.Rotation(math.radians(ROT_DEG), 4, 'Z')
    for o in objs:
        o.data.transform(R)          # bake the 3 deg north alignment into the mesh: rotation stays (0,0,0)
        o.data.update()
        o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if o.type != 'MESH' or not o.data.polygons:
            continue
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
        bpy.ops.object.mode_set(mode='OBJECT')
        o.select_set(False)


def make_lod1(objs, col):
    lod = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); c.name = o.name + '_LOD1'; c.data.name = c.name
        col.objects.link(c)
        if tris(o) > 40:
            md = c.modifiers.new('dec', 'DECIMATE'); md.ratio = LOD1_RATIO
            bpy.context.view_layer.objects.active = c
            bpy.ops.object.modifier_apply(modifier=md.name)
        lod.append(c)
    return lod


def out_dir():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if argv:
        return os.path.abspath(argv[0])
    if bpy.data.filepath:
        return bpy.path.abspath('//exports')
    here = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    repo = os.path.abspath(os.path.join(here, '..', '..'))
    if os.path.isdir(os.path.join(repo, 'src')):
        return os.path.join(repo, 'exports')
    return os.path.expanduser('~/Baldy-Freeride/exports')


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)


# ------------------------------------------------------------------ Step 4: verification
def verification(col):
    """Top orthographic camera at the aerial's own scale + the aerial as a ground plane, and the estimated photo cameras."""
    vcol = sub(col, NAME + '_Verify')
    here = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    path = AERIAL_FILE if os.path.isabs(AERIAL_FILE) else os.path.join(here, AERIAL_FILE)
    size = AERIAL_PX * AERIAL_M_PX                                   # 325.5 m on a side
    cx = (AERIAL_PX / 2 - ORIGIN_PX[0]) * AERIAL_M_PX                # image centre relative to the origin
    cy = (ORIGIN_PX[1] - AERIAL_PX / 2) * AERIAL_M_PX
    bm = bmesh.new()
    vs = [bm.verts.new((cx + sx * size / 2, cy + sy * size / 2, -0.05)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new()
    for l, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l[uv].uv = t
    m = bpy.data.materials.get('Verify_Aerial') or bpy.data.materials.new('Verify_Aerial')
    if not m.node_tree: m.use_nodes = True   # 4.x needs it; 5.x always has nodes
    nt = m.node_tree
    if os.path.exists(path):
        tex = nt.nodes.get('aerial') or nt.nodes.new('ShaderNodeTexImage'); tex.name = 'aerial'
        tex.image = bpy.data.images.load(path, check_existing=True)
        b = nt.nodes.get('Principled BSDF')
        nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 1.0
    else:
        WARN.append('aerial reference not found at ' + path + ' (verification plane left untextured)')
    me = bpy.data.meshes.new('Verify_AerialPlane'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    plane = bpy.data.objects.new('Verify_AerialPlane', me); vcol.objects.link(plane)
    cam = bpy.data.cameras.new('Verify_TopCam'); cam.type = 'ORTHO'; cam.ortho_scale = size
    co = bpy.data.objects.new('Verify_TopCam', cam); co.location = (cx, cy, 200); vcol.objects.link(co)
    # estimated ground photo cameras (36 mm sensor). Positions ESTIMATED from the photos; see the doc's verification notes
    for name, loc, look, lens in (('Verify_Cam_P1_river_east', (78, 6, 0.5), (0, 8, 7), 50),
                                  ('Verify_Cam_P2_plaza_west', (-48, -14, 1.6), (-21, 8, 6), 24),
                                  ('Verify_Cam_P3_north_entry', (-14, 62, 1.6), (0, 33, 5), 28)):
        c = bpy.data.cameras.new(name); c.lens = lens; c.sensor_width = 36
        o = bpy.data.objects.new(name, c); o.location = loc
        o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        vcol.objects.link(o)
    sc = bpy.context.scene
    sc.camera = co
    sc.render.resolution_x = sc.render.resolution_y = AERIAL_PX    # 1 render px = 1 aerial px = 0.2825 m
    return vcol


def self_check(lod0, colm):
    rows = []
    Rinv = Matrix.Rotation(-math.radians(ROT_DEG), 3, 'Z')
    pts = [Rinv @ (o.matrix_world @ v.co) for o in lod0 for v in o.data.vertices]
    roof = bpy.data.objects['Lodge_Roof']
    rp = [Rinv @ v.co for v in roof.data.vertices]
    def chk(label, got, want, tol):
        ok = abs(got - want) <= tol
        rows.append((label, got, want, tol, ok))
    chk('roof N-S length (m)', max(p.y for p in rp) - min(p.y for p in rp), 68.7, 1.0)
    chk('roof E-W across arms (m)', max(p.x for p in rp) - min(p.x for p in rp), 44.3, 1.0)
    chk('arm ridge height (m)', ROOF_EDGE_H + ARM_H * TANP, 14.0, 2.0)
    chk('main ridge height (m)', max(p.z for p in rp), 15.0, 2.0)
    chk('roof edge height (m)', ROOF_EDGE_H, 7.3, 1.5)
    chk('min z (origin at ground)', min(p.z for p in pts), 0.0, 0.01)
    t0 = sum(tris(o) for o in lod0)
    print('\n==== %s summary ====' % NAME)
    bb = [o.matrix_world @ Vector(c) for o in lod0 for c in o.bound_box]
    print('bbox (world, m): X %.2f  Y %.2f  Z %.2f' % tuple(max(p[i] for p in bb) - min(p[i] for p in bb) for i in range(3)))
    print('triangles LOD0 %d (target < %d), collision %d' % (t0, TRI_TARGET, tris(colm)))
    if t0 > TRI_TARGET:
        WARN.append('LOD0 over the triangle target')
    for label, got, want, tol, ok in rows:
        print('  %-28s %8.2f  table %6.2f +-%.2f  %s' % (label, got, want, tol, 'OK' if ok else 'DEVIATION'))
        if not ok:
            WARN.append('deviation beyond tolerance: ' + label)
    # normals: every closed part should have positive signed volume (outward normals)
    for o in lod0 + [colm]:
        bm = bmesh.new(); bm.from_mesh(o.data)
        closed = all(e.is_manifold for e in bm.edges)
        if closed:
            vol = bm.calc_volume(signed=True)
            if vol < 0:
                WARN.append(o.name + ' has inward normals')
        bm.free()
        if any(abs(s - 1) > 1e-6 for s in o.scale) or any(abs(r) > 1e-6 for r in o.rotation_euler):
            WARN.append(o.name + ' has unapplied transforms')
    print('north: mesh baked with +%.1f deg about Z (ridge bearing %.0f deg); +Y = true north' % (ROT_DEG, 360 - ROT_DEG))
    print('ASSUMED values still in use:', ', '.join(ASSUMED))
    print('warnings:', '; '.join(WARN) if WARN else 'none')
    return rows


def main():
    col = clean()
    for n, rgb, r, mt in (('Lodge_Log', (0.60, 0.43, 0.24), 0.75, 0), ('Lodge_Stone', (0.44, 0.41, 0.37), 0.9, 0),
                          ('Lodge_Roof', (0.34, 0.31, 0.28), 0.85, 0), ('Lodge_Glass', (0.06, 0.08, 0.10), 0.05, 0),
                          ('Lodge_Timber', (0.38, 0.25, 0.14), 0.7, 0), ('Lodge_Door', (0.30, 0.19, 0.10), 0.6, 0),
                          ('Lodge_Metal', (0.55, 0.56, 0.57), 0.5, 0.6)):
        mat(n, rgb, r, mt)
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    scratch = sub(col, NAME + '_tmp')
    lcol = sub(col, NAME + '_LOD0')
    roof, roof_solid = build_roof(lcol, scratch)
    parts = [roof]
    P0, PI = wall_polygon(0), wall_polygon(-WALL_T)
    for i, nm in enumerate(WALL_NAMES):
        j = (i + 1) % len(P0)
        parts += build_wall(nm, P0[i], P0[j], PI[i], PI[j], WALL_H, lcol)
    parts += build_gables(lcol) + build_porch(lcol) + build_chimneys(lcol)
    ccol = sub(col, NAME + '_Collision')
    colm = build_collision(ccol, roof_solid)
    bpy.data.collections.remove(scratch)
    finish(parts + [colm])
    l1col = sub(col, NAME + '_LOD1'); l1col.hide_render = True
    lod1 = make_lod1(parts, l1col)
    verification(col)
    self_check(parts, colm)
    print('triangles LOD1 %d' % sum(tris(o) for o in lod1))
    d = out_dir()
    export(parts + [colm], os.path.join(d, 'river_run_lodge.glb'))
    export(lod1, os.path.join(d, 'river_run_lodge_LOD1.glb'))
    print('exported', os.path.join(d, 'river_run_lodge.glb'), '+ _LOD1.glb')


main()
