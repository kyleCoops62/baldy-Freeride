# Baldy Freeride rider: an original body, rig and draped ski outfit, built headless in Blender 5.x.
#
#   python3 tools/blender/make_rider.py            (pip bpy module, cloud)
#   Blender -b -P tools/blender/make_rider.py      (Mac)
#
# Output rider/bf_rider.json: glTF (embedded buffers) with
#   - the skeleton the game already drives (Mixamo-style joint names, T-pose, game axes: Y up, +Z forward, +X left)
#   - Body   : skin (face, neck and hands show; the rest sits under the clothes)
#   - Eyes   : two eyeballs (the game fits helmet and goggles to them)
#   - Jacket : long baggy shell jacket, draped on the body with Blender cloth (real gravity folds), hood down, zip, cuffs
#   - Pants  : baggy pants draped the same way, stacked over the boots
#   - Hem*   : extra bone chains in the jacket tail and Cuff* bones in the pant hems; the game swings them with
#              springs (34_cloth clothBones), so the fabric really hangs, lifts in the air and slaps on landing
# Previews: rider/preview/*.png (Cycles, CPU).
import bpy, bmesh, math, os, sys, json, random, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bf_common as bf

ROOT = bf.ROOT
OUTDIR = os.path.join(ROOT, 'rider')
PREV = os.path.join(OUTDIR, 'preview')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
FAST = 'fast' in ARGS          # quick iteration: coarser voxels, fewer cloth frames, small previews
VOX = 0.0032 if FAST else 0.0024
EYE_X, EYE_Y, EYE_Z, EYE_R = 0.031, 1.727, 0.0795, 0.0125   # eyeball centre and radius (the game fits the goggles to them)
V = Vector
pi = math.pi

# ------------------------------------------------------------------ skeleton (bind = T-pose, meters, game axes)
# Same joint names and roughly the same proportions as the rig the game was tuned on, made symmetric.
J = {
    'Hips': (0, 1.031, -0.005), 'Spine': (0, 1.130, -0.022), 'Spine1': (0, 1.246, -0.036), 'Spine2': (0, 1.383, -0.042),
    'Neck': (0, 1.535, -0.026), 'Head': (0, 1.646, 0.004), 'HeadTop_End': (0, 1.834, 0.05),
    'LeftEye': (0.032, 1.727, 0.084),
    'LeftShoulder': (0.063, 1.476, -0.032), 'LeftArm': (0.192, 1.479, -0.055), 'LeftForeArm': (0.466, 1.479, -0.055),
    'LeftHand': (0.721, 1.479, -0.055),
    'LeftUpLeg': (0.091, 0.962, 0.0), 'LeftLeg': (0.089, 0.543, -0.001), 'LeftFoot': (0.091, 0.122, -0.027),
    'LeftToeBase': (0.104, 0.017, 0.094), 'LeftToe_End': (0.108, 0.017, 0.19),
}
# fingers: knuckle positions (x, y, z) and segment lengths; spread a little wider than a relaxed hand so the voxel
# union keeps them apart (the game curls them round the pole grip anyway)
FING = {'Index': ((0.857, 1.477, -0.020), (0.034, 0.031, 0.030)), 'Middle': ((0.861, 1.479, -0.047), (0.036, 0.034, 0.033)),
        'Ring': ((0.851, 1.479, -0.073), (0.033, 0.031, 0.030)), 'Pinky': ((0.835, 1.477, -0.098), (0.028, 0.022, 0.024))}
THUMB = [(0.766, 1.465, -0.022), (0.806, 1.443, 0.002), (0.840, 1.423, 0.022), (0.864, 1.410, 0.036)]
for nm, (k, segs) in FING.items():
    x = k[0]
    for i in range(4):
        J['LeftHand%s%d' % (nm, i + 1)] = (x, k[1], k[2])
        if i < 3: x += segs[i]
for i, p in enumerate(THUMB): J['LeftHandThumb%d' % (i + 1)] = p
for k in list(J):
    if k.startswith('Left'):
        x, y, z = J[k]; J['Right' + k[4:]] = (-x, y, z)
J['RightEye'] = (-0.032, 1.727, 0.084)
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop_End': 'Head'}
for S in ('Left', 'Right'):
    PARENT.update({S + 'Eye': 'Head', S + 'Shoulder': 'Spine2', S + 'Arm': S + 'Shoulder', S + 'ForeArm': S + 'Arm', S + 'Hand': S + 'ForeArm',
                   S + 'UpLeg': 'Hips', S + 'Leg': S + 'UpLeg', S + 'Foot': S + 'Leg', S + 'ToeBase': S + 'Foot', S + 'Toe_End': S + 'ToeBase'})
    for f in ('Middle', 'Thumb', 'Index', 'Ring', 'Pinky'):   # Middle first: the game takes Hand.children[0] as the grip axis
        PARENT[S + 'Hand' + f + '1'] = S + 'Hand'
        for i in (2, 3, 4): PARENT[S + 'Hand%s%d' % (f, i)] = S + 'Hand%s%d' % (f, i - 1)
NODEF = lambda n: n.endswith('_End') or n.endswith('4') or n.endswith('Eye')
# joint order = creation order (parents before children, Middle before the other fingers)
ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'RightEye', 'LeftEye']
for S in ('Left', 'Right'):
    ORDER += [S + 'Shoulder', S + 'Arm', S + 'ForeArm', S + 'Hand']
    for f in ('Middle', 'Thumb', 'Index', 'Ring', 'Pinky'): ORDER += [S + 'Hand%s%d' % (f, i) for i in (1, 2, 3, 4)]
for S in ('Left', 'Right'): ORDER += [S + 'UpLeg', S + 'Leg', S + 'Foot', S + 'ToeBase', S + 'Toe_End']
assert set(ORDER) == set(J), set(J) ^ set(ORDER)


# ------------------------------------------------------------------ shape helpers
def frame(ax, hint=V((0, 1, 0))):
    ax = V(ax).normalized(); u = V(hint) - V(hint).project(ax)
    if u.length < 1e-6:
        alt = V((0, 1, 0)) if abs(ax.y) < 0.9 else V((1, 0, 0)); u = alt - alt.project(ax)
    u.normalize(); return ax, u, ax.cross(u)


def ring(c, ax, ra, rb, n=28, p=2.0, hint=V((0, 1, 0)), off=(0.0, 0.0)):
    """ellipse (superellipse exponent p) of radii ra along u, rb along v, in the plane normal to ax."""
    ax, u, v = frame(ax, hint); out = []
    for i in range(n):
        t = 2 * pi * i / n; ct, st = math.cos(t), math.sin(t)
        a = math.copysign(abs(ct) ** (2 / p), ct); b = math.copysign(abs(st) ** (2 / p), st)
        out.append(V(c) + u * (ra * a + off[0]) + v * (rb * b + off[1]))
    return out


def limb(pts, name, n=28, p=2.0, hint=V((0, 1, 0)), caps=True):
    """pts: list of (center, ra, rb) along a path. Tube with domed ends (ellipsoids), unioned later by the remesh."""
    rings = []
    for i, (c, ra, rb) in enumerate(pts):
        a = V(pts[min(i + 1, len(pts) - 1)][0]) - V(pts[max(i - 1, 0)][0])
        rings.append(ring(c, a, ra, rb, n, p, hint))
    objs = [bf.loft(rings, None, name=name)]
    if caps:
        for k in (0, -1):
            c, ra, rb = pts[k]; j = 1 if k == 0 else -2
            a = (V(c) - V(pts[j][0])).normalized()
            objs.append(ellipsoid(c, (ra, rb, min(ra, rb)), a, hint=hint, name=name + '_cap'))
    return objs


def ellipsoid(c, r, ax=V((0, 0, 1)), hint=V((1, 0, 0)), name='ell', seg=(28, 18)):
    """r = (along u, along v, along ax); with the defaults r = (x, y, z)"""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
    ax, u, v = frame(ax, hint)
    M = Matrix(((u.x * r[0], v.x * r[1], ax.x * r[2], c[0]), (u.y * r[0], v.y * r[1], ax.y * r[2], c[1]),
                (u.z * r[0], v.z * r[1], ax.z * r[2], c[2]), (0, 0, 0, 1)))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bf.new_obj(name, bm, None)


def sph(c, r, name='sph'): return ellipsoid(c, (r, r, r), name=name)


def mirror_parts(fn):
    """fn(sign) -> list of objects, built for the left side (+x) and mirrored."""
    return fn(1) + fn(-1)


# ------------------------------------------------------------------ body
def build_body():
    P = []
    # torso: superellipse rings up the trunk (y, half width, half depth, z centre)
    T = [(0.875, 0.105, 0.080, -0.012), (0.915, 0.150, 0.100, -0.022), (0.960, 0.166, 0.108, -0.024), (1.010, 0.160, 0.104, -0.016),
         (1.070, 0.142, 0.094, -0.004), (1.130, 0.140, 0.096, 0.000), (1.200, 0.148, 0.102, 0.002), (1.270, 0.160, 0.110, 0.000),
         (1.330, 0.172, 0.116, -0.004), (1.390, 0.178, 0.112, -0.014), (1.440, 0.170, 0.100, -0.024), (1.480, 0.142, 0.084, -0.030),
         (1.505, 0.090, 0.068, -0.030), (1.520, 0.062, 0.058, -0.028)]
    rings = []
    for y, rx, rz, zc in T:
        rings.append([V((q.x, y, q.z + zc)) for q in ring((0, y, 0), (0, 1, 0), rx, rz, 36, 2.35, hint=V((1, 0, 0)))])
    P.append(bf.loft(rings, None, name='torso'))
    # chest, belly and back shaping
    for s in (1, -1):
        P.append(ellipsoid((0.070 * s, 1.338, 0.052), (0.074, 0.060, 0.050), V((0, 0, 1)), name='pec'))          # pecs
        P.append(ellipsoid((0.088 * s, 1.36, -0.098), (0.062, 0.090, 0.040), V((0, 0, 1)), name='blade'))        # shoulder blades
        P.append(ellipsoid((0.078 * s, 0.925, -0.075), (0.082, 0.088, 0.070), V((0, 0, 1)), name='glute'))       # glutes
        P.append(ellipsoid((0.118 * s, 1.235, -0.03), (0.050, 0.120, 0.075), V((0, 0, 1)), name='lat'))         # lats
        P.append(ellipsoid((0.155 * s, 0.975, -0.01), (0.030, 0.055, 0.080), V((0, 0, 1)), name='hip'))          # hip bone
    P.append(ellipsoid((0, 1.10, 0.060), (0.105, 0.110, 0.050), V((0, 0, 1)), name='belly'))
    # neck (leans forward a touch) + trapezius
    P += limb([((0, 1.470, -0.034), 0.062, 0.062), ((0, 1.560, -0.020), 0.058, 0.058), ((0, 1.640, -0.004), 0.056, 0.056)], 'neck', hint=V((1, 0, 0)), caps=False)
    for s in (1, -1):
        P.append(ellipsoid((0.075 * s, 1.488, -0.045), (0.085, 0.030, 0.050), V((0, 0, 1)), hint=V((s * 0.95, -0.3, 0)), name='trap'))
    # head: cranium, face plane, jaw, cheekbones, brow ridge, eyelid masses, nose (bridge, tip, wings), lips, ears
    P.append(ellipsoid((0, 1.736, 0.000), (0.077, 0.100, 0.098), V((0, 0, 1)), name='cranium'))
    P.append(ellipsoid((0, 1.688, 0.036), (0.067, 0.082, 0.066), V((0, 0, 1)), name='face'))
    P.append(ellipsoid((0, 1.648, 0.034), (0.052, 0.034, 0.056), V((0, 0, 1)), name='jaw'))
    P.append(ellipsoid((0, 1.633, 0.077), (0.022, 0.018, 0.019), V((0, 0, 1)), name='chin'))
    P.append(ellipsoid((0, 1.754, 0.071), (0.058, 0.011, 0.022), V((0, 0, 1)), name='browridge'))
    for s in (1, -1):
        P.append(ellipsoid((0.044 * s, 1.660, 0.002), (0.014, 0.028, 0.026), V((0, 0, 1)), name='jawangle'))   # stays inside the jaw line: a bump here read as a lump under the ear
        P.append(ellipsoid((0.043 * s, 1.704, 0.060), (0.019, 0.012, 0.017), V((0, 0, 1)), name='cheek'))
        P.append(ellipsoid((EYE_X * s, EYE_Y, 0.084), (0.019, 0.015, 0.012), V((0, 0, 1)), name='lids'))   # eyelids: the almond opening is cut after the remesh
        P.append(ellipsoid((0.078 * s, 1.718, -0.006), (0.009, 0.029, 0.018), V((0, 0, 1)), name='ear'))
        P.append(ellipsoid((0.083 * s, 1.722, -0.004), (0.004, 0.022, 0.013), V((0, 0, 1)), name='earrim'))
    P += limb([((0, 1.745, 0.090), 0.0062, 0.007), ((0, 1.722, 0.103), 0.0072, 0.008), ((0, 1.707, 0.110), 0.0085, 0.008)], 'nose', n=16, hint=V((1, 0, 0)))
    P.append(ellipsoid((0, 1.703, 0.111), (0.0105, 0.0095, 0.0095), V((0, 0, 1)), name='nosetip'))
    for s in (1, -1): P.append(ellipsoid((0.0125 * s, 1.700, 0.101), (0.0085, 0.0075, 0.0085), V((0, 0, 1)), name='nosewing'))
    P.append(ellipsoid((0, 1.6765, 0.0955), (0.0215, 0.0055, 0.0085), V((0, 0, 1)), name='upperlip'))
    P.append(ellipsoid((0, 1.6660, 0.0940), (0.0185, 0.0065, 0.0085), V((0, 0, 1)), name='lowerlip'))

    def arm(s):
        y, z = 1.479, -0.055
        A = [((0.150 * s, y + 0.004, z + 0.004), 0.060, 0.058), ((0.200 * s, y, z), 0.058, 0.056), ((0.265 * s, y - 0.004, z), 0.050, 0.050),
             ((0.335 * s, y - 0.004, z + 0.002), 0.048, 0.046), ((0.410 * s, y - 0.002, z), 0.040, 0.041), ((0.462 * s, y, z - 0.002), 0.037, 0.038),
             ((0.520 * s, y + 0.002, z), 0.041, 0.043), ((0.590 * s, y + 0.001, z), 0.036, 0.034), ((0.660 * s, y, z), 0.028, 0.025),
             ((0.712 * s, y, z), 0.024, 0.021)]
        out = limb(A, 'arm', hint=V((0, 1, 0)))
        out.append(ellipsoid((0.196 * s, y + 0.010, z - 0.002), (0.052, 0.060, 0.058), V((s, 0, 0)), hint=V((0, 1, 0)), name='deltoid'))
        # hand: palm block (thickness along y, width along z), fingers, thumb
        zc = -0.059
        H = [((0.716 * s, y, z), 0.019, 0.027), ((0.745 * s, y + 0.001, zc + 0.002), 0.020, 0.040), ((0.795 * s, y + 0.001, zc), 0.019, 0.048),
             ((0.842 * s, y, zc + 0.000), 0.0145, 0.050)]
        out += limb(H, 'palm', p=2.6, hint=V((0, 1, 0)))
        for nm, (k, segs) in FING.items():
            x = k[0] - 0.012; r0 = {'Index': 0.0090, 'Middle': 0.0094, 'Ring': 0.0089, 'Pinky': 0.0080}[nm]
            pts = [((x * s, k[1], k[2]), r0, r0 * 1.05)]
            x = k[0]
            for i, L in enumerate(segs):
                x += L * (0.93 if i == 2 else 1.0); r = r0 * (0.93 - 0.08 * i)
                pts.append(((x * s, k[1] - 0.0015 * i, k[2]), r, r * 1.02))
            out += limb(pts, 'finger', n=14, hint=V((0, 1, 0)))
        tp = [V(THUMB[0]) + V((-0.022, 0.006, -0.012))] + [V(p) for p in THUMB]
        tp[-1] = tp[-2] + (tp[-1] - tp[-2]) * 0.9
        rr = [0.016, 0.0125, 0.0108, 0.0098, 0.0088]
        out.append(ellipsoid((0.762 * s, 1.471, -0.022), (0.030, 0.015, 0.020), V((0, 0, 1)), name='thenar'))
        out += limb([((p.x * s, p.y, p.z), r, r * 0.95) for p, r in zip(tp, rr)], 'thumb', n=14, hint=V((0, 0, 1)))
        return out

    def leg(s):
        Lg = [((0.088 * s, 1.000, -0.010), 0.088, 0.092), ((0.095 * s, 0.900, 0.000), 0.084, 0.088), ((0.094 * s, 0.790, 0.006), 0.074, 0.078),
              ((0.092 * s, 0.680, 0.006), 0.064, 0.066), ((0.090 * s, 0.600, 0.004), 0.054, 0.056), ((0.089 * s, 0.543, 0.002), 0.049, 0.051),
              ((0.089 * s, 0.480, -0.008), 0.049, 0.055), ((0.089 * s, 0.400, -0.016), 0.051, 0.058), ((0.090 * s, 0.320, -0.012), 0.044, 0.046),
              ((0.091 * s, 0.230, -0.010), 0.035, 0.037), ((0.091 * s, 0.150, -0.016), 0.030, 0.034), ((0.091 * s, 0.105, -0.022), 0.031, 0.036)]
        out = limb(Lg, 'leg', hint=V((1, 0, 0)))
        out.append(ellipsoid((0.091 * s, 0.548, 0.034), (0.030, 0.034, 0.020), V((0, 0, 1)), name='kneecap'))
        out.append(ellipsoid((0.105 * s, 0.82, 0.03), (0.055, 0.110, 0.060), V((0, 0, 1)), name='quad'))
        F = [((0.091 * s, 0.050, -0.065), 0.030, 0.042), ((0.094 * s, 0.048, -0.020), 0.036, 0.050), ((0.099 * s, 0.040, 0.040), 0.044, 0.036),
             ((0.104 * s, 0.026, 0.110), 0.047, 0.024), ((0.106 * s, 0.020, 0.170), 0.040, 0.016)]
        out += limb(F, 'foot', hint=V((1, 0, 0)))
        return out

    P += mirror_parts(arm) + mirror_parts(leg)
    body = bf.join(P, 'Body')
    rm = body.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = VOX; rm.adaptivity = 0.0; rm.use_smooth_shade = True
    bf.apply_mods(body)
    vg = body.vertex_groups.new(name='smooth')   # the face keeps its features: a quarter of the smoothing there
    for v in body.data.vertices: vg.add([v.index], 0.25 if (v.co.y > 1.62 and v.co.z > 0.03) else 1.0, 'REPLACE')
    sm = body.modifiers.new('sm', 'LAPLACIANSMOOTH'); sm.lambda_factor = 0.6; sm.iterations = 6; sm.use_volume_preserve = True; sm.vertex_group = 'smooth'
    bf.apply_mods(body); body.vertex_groups.remove(body.vertex_groups['smooth'])
    # eye openings: an almond cut through the lid masses shows the eyeball behind (upper lid a touch lower than the lower lid is high)
    for s in (1, -1):
        c = ellipsoid((EYE_X * s, EYE_Y - 0.0005, 0.097), (0.0128, 0.0060, 0.0105), V((0, 0, 1)), hint=V((1, -0.08 * s, 0)), name='eyecut')
        bo = body.modifiers.new('cut', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = c; bo.solver = 'EXACT'
        bf.apply_mods(body); bpy.data.objects.remove(c)
    print('body voxel tris', bf.tris(body))
    return body


def retopo(o, tris):
    """Collapse-decimate the voxel union down to a game budget (QuadriFlow rejects these meshes headless)."""
    bf.decimate_to(o, tris)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o


def retopo_body(o, tris, head_tris=4200):
    """retopo in two passes so the head keeps a fixed share of the budget (a plain collapse leaves the face a few hundred triangles):
    the trunk and limbs first with the head held, then the head with the rest held. A vertex-group weight of 0 holds a vertex."""
    def pas(hold_head, target):
        vg = o.vertex_groups.new(name='dec')
        for v in o.data.vertices: vg.add([v.index], (0.0 if v.co.y > 1.60 else 1.0) if hold_head else (1.0 if v.co.y > 1.60 else 0.0), 'REPLACE')
        md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = min(1.0, target / bf.tris(o)); md.use_collapse_triangulate = True; md.vertex_group = 'dec'
        bf.apply_mods(o); o.vertex_groups.remove(o.vertex_groups['dec'])
    head = lambda: sum(len(p.vertices) - 2 for p in o.data.polygons if p.center.y > 1.60)
    pas(True, tris - head_tris + head()); pas(False, tris)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    print('body tris', bf.tris(o), 'head', head())
    return o


# ------------------------------------------------------------------ rig
CHILD = {}
for n in ORDER:
    if n in PARENT and PARENT[n] not in CHILD: CHILD[PARENT[n]] = n


def build_rig():
    ad = bpy.data.armatures.new('RiderRig'); arm = bf.link(bpy.data.objects.new('RiderRig', ad))
    bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n in ORDER:
        b = ad.edit_bones.new(n); h = V(J[n]); b.head = h
        if n in CHILD: t = V(J[CHILD[n]])
        elif n.endswith('Eye'): t = h + V((0, 0, 0.02))
        else:
            d = h - V(J[PARENT[n]]); t = h + d.normalized() * max(0.02, min(0.08, d.length * 0.6))
        if (t - h).length < 1e-3: t = h + V((0, 0.03, 0))
        b.tail = t; b.roll = 0
        if n in PARENT: b.parent = eb[PARENT[n]]
        b.use_connect = False; b.use_deform = not NODEF(n); eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def skin_auto(mesh, arm):
    bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    empty = [n for n in ORDER if not NODEF(n) and (mesh.vertex_groups.get(n) is None)]
    print('auto weights on', mesh.name, 'groups', len(mesh.vertex_groups), 'missing', empty)


def pose(arm, rots):
    """rots: bone -> (axis, degrees) in the bone's local frame applied on top of rest; {} clears."""
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    for n, v in rots.items():
        pb = arm.pose.bones[n]
        if n == 'Hips' and len(v) == 3 and isinstance(v[0], (int, float)): pb.location = v; continue
        q = Quaternion((1, 0, 0, 0))
        for ax, deg in (v if isinstance(v, list) else [v]):
            # axis given in world (game) axes: convert into the bone's rest frame
            aw = V(ax); R = (arm.matrix_world @ pb.bone.matrix_local).to_3x3().normalized()
            q = Quaternion(R.inverted() @ aw, math.radians(deg)) @ q
        pb.rotation_quaternion = q
    bpy.context.view_layer.update()


# a ski stance and a few extremes for checking deformation (world-axis rotations, applied down the chain)
STANCE = {'LeftUpLeg': ((1, 0, 0), -48), 'RightUpLeg': ((1, 0, 0), -48), 'LeftLeg': ((1, 0, 0), 78), 'RightLeg': ((1, 0, 0), 78),
          'LeftFoot': ((1, 0, 0), -30), 'RightFoot': ((1, 0, 0), -30), 'Spine': ((1, 0, 0), 14), 'Spine1': ((1, 0, 0), 10),
          'Neck': ((1, 0, 0), -14), 'Head': ((1, 0, 0), -12),
          'LeftArm': [((0, 0, 1), -62), ((0, 1, 0), -28)], 'RightArm': [((0, 0, 1), 62), ((0, 1, 0), 28)],
          'LeftForeArm': ((0, 1, 0), -55), 'RightForeArm': ((0, 1, 0), 55)}


# ------------------------------------------------------------------ garments
# Each garment starts as an inflated volume around the body (voxel union, so seams and shoulders blend), is opened at
# the hem, cuffs, collar and waist, then dropped onto the body with Blender cloth: gravity, a little shrink and the body
# as a collider give it real hanging folds. The settled shape is the garment's rest (bind) shape in the game.
HEM_DIRS = ['F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR']     # jacket tail chains, by angle round the hips (+z = front, +x = left)
HEM_ANG = {d: i * pi / 4 for i, d in enumerate(HEM_DIRS)}   # angle from +z toward +x
HEM_Y = (1.00, 0.875, 0.75)                                  # chain joints: root, middle, hem
JACKET_HEM = 0.755


def hem_point(d, y, r=None):
    a = HEM_ANG[d]; rx, rz = (0.215, 0.165) if r is None else r
    return V((math.sin(a) * rx, y, -0.02 + math.cos(a) * rz))


def volume(parts, name, vox):
    o = bf.join(parts, name)
    rm = o.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = vox; rm.adaptivity = 0.0
    bf.apply_mods(o); return o


def cut(o, planes):
    """planes: (point, normal): delete everything on the normal side (opens the garment there)."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for co, no in planes:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=V(co), plane_no=V(no), clear_outer=True, dist=1e-5)
    bm.to_mesh(o.data); bm.free(); return o


def jacket_volume():
    P = []
    T = [(0.700, 0.236, 0.182, -0.022), (0.800, 0.224, 0.172, -0.022), (0.900, 0.212, 0.162, -0.022), (1.000, 0.202, 0.154, -0.018),
         (1.080, 0.188, 0.144, -0.006), (1.180, 0.192, 0.148, 0.000), (1.300, 0.212, 0.158, -0.004), (1.400, 0.214, 0.150, -0.016),
         (1.460, 0.196, 0.128, -0.030), (1.505, 0.140, 0.104, -0.032), (1.530, 0.100, 0.092, -0.028)]
    rings = [[V((q.x, y, q.z + zc)) for q in ring((0, y, 0), (0, 1, 0), rx, rz, 40, 2.25, hint=V((1, 0, 0)))] for y, rx, rz, zc in T]
    P.append(bf.loft(rings, None, name='jtorso'))
    # standing collar round the neck, a touch higher at the back
    P += limb([((0, 1.49, -0.030), 0.090, 0.092), ((0, 1.56, -0.024), 0.082, 0.084), ((0, 1.64, -0.020), 0.080, 0.082)], 'collar', n=32, hint=V((1, 0, 0)), caps=False)
    # rolled-down hood lying on the upper back
    P.append(ellipsoid((0, 1.515, -0.120), (0.125, 0.060, 0.070), V((0, 0, 1)), name='hood'))
    P.append(ellipsoid((0, 1.465, -0.145), (0.105, 0.065, 0.050), V((0, 0, 1)), name='hood2'))
    for s in (1, -1):
        y, z = 1.479, -0.055
        P += limb([((0.12 * s, y + 0.01, z), 0.105, 0.110), ((0.21 * s, y, z), 0.094, 0.094), ((0.34 * s, y - 0.006, z), 0.086, 0.084),
                   ((0.48 * s, y - 0.008, z), 0.080, 0.080), ((0.60 * s, y - 0.006, z), 0.076, 0.076), ((0.735 * s, y - 0.004, z), 0.072, 0.072)],
                  'sleeve', n=32, hint=V((0, 1, 0)))
        P.append(ellipsoid((0.19 * s, 1.475, -0.05), (0.10, 0.098, 0.10), name='shoulder'))
    o = volume(P, 'Jacket', 0.010 if not FAST else 0.013)
    return cut(o, [((0, JACKET_HEM, 0), (0, -1, 0)), ((0, 1.625, 0), (0, 1, 0)), ((0.700, 0, 0), (1, 0, 0)), ((-0.700, 0, 0), (-1, 0, 0))])


PANTS_TOP, PANTS_CUFF = 1.060, 0.200


def pants_volume():
    P = []
    T = [(0.840, 0.150, 0.120, -0.030), (0.900, 0.188, 0.136, -0.028), (0.980, 0.192, 0.134, -0.022), (1.040, 0.172, 0.122, -0.012),
         (1.080, 0.160, 0.116, -0.008)]
    rings = [[V((q.x, y, q.z + zc)) for q in ring((0, y, 0), (0, 1, 0), rx, rz, 40, 2.3, hint=V((1, 0, 0)))] for y, rx, rz, zc in T]
    P.append(bf.loft(rings, None, name='ptorso'))
    for s in (1, -1):
        # elliptical legs (narrow across, deep front-to-back) so a gap stays between them; they flare and stack at the boots
        P += limb([((0.096 * s, 0.940, -0.012), 0.100, 0.122), ((0.099 * s, 0.820, 0.000), 0.090, 0.114), ((0.100 * s, 0.680, 0.004), 0.084, 0.104),
                   ((0.101 * s, 0.550, 0.002), 0.082, 0.098), ((0.103 * s, 0.420, -0.010), 0.086, 0.106), ((0.105 * s, 0.300, -0.006), 0.090, 0.112),
                   ((0.107 * s, 0.200, -0.002), 0.095, 0.120), ((0.108 * s, 0.150, 0.000), 0.097, 0.124)], 'leg', n=36, hint=V((1, 0, 0)))
    o = volume(P, 'Pants', 0.010 if not FAST else 0.013)
    return cut(o, [((0, PANTS_TOP, 0), (0, 1, 0)), ((0, PANTS_CUFF, 0), (0, -1, 0))])


def drape(garment, colliders, pin_fn, frames, shrink=0.0, bend=0.4, mass=0.25):
    """Blender cloth: pin_fn(co) -> 0..1 goal weight; body collides. Leaves the settled shape applied."""
    sc = bpy.context.scene; sc.gravity = (0, -9.81, 0); sc.frame_start = 1; sc.frame_end = frames + 1
    vg = garment.vertex_groups.new(name='pin')
    for v in garment.data.vertices:
        w = pin_fn(v.co)
        if w > 0: vg.add([v.index], w, 'REPLACE')
    for c in colliders:
        c.modifiers.new('col', 'COLLISION'); c.collision.thickness_outer = 0.006; c.collision.thickness_inner = 0.02; c.collision.cloth_friction = 6
    cl = garment.modifiers.new('cloth', 'CLOTH'); st = cl.settings
    st.quality = 7; st.mass = mass; st.air_damping = 2.0
    st.tension_stiffness = 18; st.compression_stiffness = 18; st.shear_stiffness = 6; st.bending_stiffness = bend
    st.tension_damping = 6; st.compression_damping = 6; st.bending_damping = 1.0
    st.vertex_group_mass = 'pin'; st.pin_stiffness = 1.0
    st.shrink_min = shrink
    cs = cl.collision_settings; cs.distance_min = 0.006; cs.collision_quality = 3
    cs.use_self_collision = False   # self collision explodes where the volume's inner walls start close (crotch, armpits)
    cl.point_cache.frame_start = 1; cl.point_cache.frame_end = frames + 1
    t = time.time()
    for f in range(1, frames + 2): sc.frame_set(f)
    print('drape', garment.name, len(garment.data.vertices), 'verts', frames, 'frames', round(time.time() - t, 1), 's')
    bpy.context.view_layer.objects.active = garment
    dg = bpy.context.evaluated_depsgraph_get(); ev = garment.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev); old = garment.data
    garment.modifiers.clear(); garment.data = me; bpy.data.meshes.remove(old)
    for c in colliders: c.modifiers.remove(c.modifiers['col'])
    sc.frame_set(1)
    garment.vertex_groups.remove(garment.vertex_groups['pin'])
    return garment


def hem_roll(o, depth=0.014, inset=0.006):
    """turn every open edge (hem, cuffs, collar, waist) back inside: a folded-over band so the edge reads as thick fabric."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    bnd = [e for e in bm.edges if e.is_boundary]
    vn = {v: v.normal.copy() for e in bnd for v in e.verts}
    # direction 'into the garment' along the surface at each boundary vertex
    inward = {}
    for v in vn:
        acc = V((0, 0, 0))
        for e in v.link_edges:
            if not e.is_boundary: acc += e.other_vert(v).co - v.co
        inward[v] = acc.normalized() if acc.length > 1e-9 else V((0, 0, 0))
    ret = bmesh.ops.extrude_edge_only(bm, edges=bnd)
    newv = [x for x in ret['geom'] if isinstance(x, bmesh.types.BMVert)]
    # map new verts back to their source by position
    src = {tuple(round(c, 6) for c in v.co): v for v in vn}
    for nv in newv:
        sv = src.get(tuple(round(c, 6) for c in nv.co))
        if sv is None: continue
        nv.co = sv.co + inward[sv] * depth - vn[sv] * inset
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o


# ------------------------------------------------------------------ cloth bones, weights, colours
def add_hem_bones(arm):
    """jacket tail chains: Hem<dir>1 -> Hem<dir>2 -> Hem<dir>3 (end), parented to Hips. The game swings them."""
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); E = arm.data.edit_bones
    for d in HEM_DIRS:
        prev = E['Hips']
        for i, y in enumerate(HEM_Y):
            b = E.new('Hem%s%d' % (d, i + 1)); b.head = hem_point(d, y, (0.185, 0.145))
            nxt = hem_point(d, HEM_Y[i + 1], (0.20, 0.16)) if i + 1 < len(HEM_Y) else b.head + V((0, -0.06, 0))
            b.tail = nxt; b.parent = prev; b.use_connect = False; b.use_deform = i + 1 < len(HEM_Y); prev = b
    bpy.ops.object.mode_set(mode='OBJECT')


def body_weights(body):
    """per body vertex: dict group -> weight (normalized)"""
    names = {g.index: g.name for g in body.vertex_groups}
    out = []
    for v in body.data.vertices:
        d = {names[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
        t = sum(d.values()) or 1.0; out.append({k: x / t for k, x in d.items()})
    return out


def _bvh(body, tri_ok):
    from mathutils.bvhtree import BVHTree
    me = body.data; me.calc_loop_triangles(); verts = [v.co.copy() for v in me.vertices]
    tris = [tuple(t.vertices) for t in me.loop_triangles if tri_ok([verts[i] for i in t.vertices])]
    return BVHTree.FromPolygons(verts, tris), tris, verts


def _interp(tree, tris, verts, W, co):
    from mathutils.geometry import barycentric_transform, intersect_point_tri
    loc, nrm, idx, dist = tree.find_nearest(co)
    a, b, c = tris[idx]; A, B, C = verts[a], verts[b], verts[c]
    # barycentric weights of loc in the triangle
    v0, v1, v2 = B - A, C - A, loc - A
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01 or 1e-12
    wb = (d11 * d20 - d01 * d21) / den; wc = (d00 * d21 - d01 * d20) / den; wa = 1 - wb - wc
    out = {}
    for wi, vi in ((wa, a), (wb, b), (wc, c)):
        for k, x in W[vi].items(): out[k] = out.get(k, 0) + max(0.0, wi) * x
    return out, dist


def garment_weights(g, body, kind, under=None):
    """skin a garment from the body's weights. kind 'jacket': the tail hangs from the Hem chains, except its front, which copies the
    weights of `under` (the skinned pants) so it moves exactly with them and never slips inside them over the thighs"""
    W = body_weights(body)
    if under is not None:
        from mathutils.kdtree import KDTree
        UW = body_weights(under); kd = KDTree(len(under.data.vertices))
        for v in under.data.vertices: kd.insert(v.co, v.index)
        kd.balance()
    arm_ok = lambda P: all(abs(p.x) > 0.20 and p.y > 1.33 for p in P)
    trunk_ok = lambda P: all(abs(p.x) < 0.24 for p in P) and all(p.y > 0.95 for p in P)
    leg_ok = lambda P: all(p.y < 1.08 for p in P)
    if kind == 'jacket':
        TA = _bvh(body, arm_ok); TT = _bvh(body, trunk_ok)
    else:
        TL = _bvh(body, leg_ok)
    res = []
    for v in g.data.vertices:
        co = v.co
        if kind == 'jacket':
            ax = abs(co.x)
            if ax > 0.25: w, _ = _interp(*TA, W, co)
            elif ax < 0.17: w, _ = _interp(*TT, W, co)
            else:
                k = (ax - 0.17) / 0.08; wa, _ = _interp(*TA, W, co); wt, _ = _interp(*TT, W, co)
                w = {n: wa.get(n, 0) * k + wt.get(n, 0) * (1 - k) for n in set(wa) | set(wt)}
            # the tail below the hips hangs from the chains, not from the thighs
            if co.y < 1.06 and ax < 0.30:
                t = min(1.0, max(0.0, (1.06 - co.y) / 0.10)); t = t * t * (3 - 2 * t)
                ang = math.atan2(co.x, co.z + 0.02) % (2 * pi); seg = ang / (pi / 4); i0 = int(seg) % 8; f = seg - int(seg)
                # along the chain: segment 1 from the root to the middle joint, segment 2 below it
                u = min(1.0, max(0.0, (HEM_Y[0] - co.y) / (HEM_Y[0] - HEM_Y[1])))
                s2 = min(1.0, max(0.0, (HEM_Y[1] + 0.03 - co.y) / 0.06))
                hw = {}
                for di, fw in ((i0, 1 - f), ((i0 + 1) % 8, f)):
                    d = HEM_DIRS[di]
                    hw['Hem%s1' % d] = hw.get('Hem%s1' % d, 0) + fw * (1 - s2) * (0.35 + 0.65 * u)
                    hw['Hem%s2' % d] = hw.get('Hem%s2' % d, 0) + fw * s2
                hw['Hips'] = hw.get('Hips', 0) + (1 - s2) * 0.65 * (1 - u)
                # the front of the tail lies on the thighs and moves with them, like the pants (the chains still swing the sides and back)
                sm = lambda e0, e1, x: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, (x - e0) / (e1 - e0))))
                fr = max(sm(0.30, 0.80, math.cos(ang)), sm(-0.2, 0.5, math.cos(ang)) * sm(0.84, 0.94, co.y)); wl = sm(-0.07, 0.07, co.x); wu = sm(1.02, 0.86, co.y) if co.y < 1.02 else 0.0   # fr: front, and the upper sides by the hip crease
                tw = {'Hips': 1 - wu, 'LeftUpLeg': wu * wl, 'RightUpLeg': wu * (1 - wl)}
                if under is not None and co.y < 1.0:
                    tw = {}; near = kd.find_n(co, 6); ws = [1 / (dd + 1e-3) for _, _, dd in near]
                    for (pc, pj, dd), wi in zip(near, ws):
                        for k_, x_ in UW[pj].items(): tw[k_] = tw.get(k_, 0) + x_ * wi / sum(ws)
                hw = {n: hw.get(n, 0) * (1 - fr) + tw.get(n, 0) * fr for n in set(hw) | set(tw)}
                w = {n: w.get(n, 0) * (1 - t) + hw.get(n, 0) * t for n in set(w) | set(hw)}
        else:
            w, _ = _interp(*TL, W, co)
            w = {k: x for k, x in w.items() if 'Toe' not in k}
        res.append(w)
    # smooth across the garment's own surface so neighbouring folds move together
    nb = [[] for _ in g.data.vertices]
    for e in g.data.edges:
        a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(3):
        new = []
        for i, w in enumerate(res):
            acc = dict((k, x * 0.5) for k, x in w.items())
            if nb[i]:
                k2 = 0.5 / len(nb[i])
                for j in nb[i]:
                    for k, x in res[j].items(): acc[k] = acc.get(k, 0) + x * k2
            new.append(acc)
        res = new
    for gname in {k for w in res for k in w}:
        if gname not in g.vertex_groups: g.vertex_groups.new(name=gname)
    for i, w in enumerate(res):
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; t = sum(x for _, x in top) or 1
        for k, x in top:
            if x / t > 1e-3: g.vertex_groups[k].add([i], x / t, 'REPLACE')


def tuck_under(o, y0, y1, d):
    me = o.data
    for v in me.vertices:
        if y0 < v.co.y < y1:
            k = min(1.0, (v.co.y - y0) / 0.03, (y1 - v.co.y) / 0.03); v.co -= v.normal * d * k
    me.update()


def separate(outer, inner, gap):
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); tree = BVHTree.FromObject(inner, dg)
    n = 0
    for v in outer.data.vertices:
        if v.co.y > 1.08: continue
        loc, nrm, idx, dist = tree.find_nearest(v.co)
        if loc is None: continue
        d = (v.co - loc).dot(nrm)
        if d < gap: v.co = loc + nrm * gap + (v.co - loc - nrm * (v.co - loc).dot(nrm)); n += 1
    outer.data.update(); print('separate', outer.name, 'moved', n)


def clamp_body_weights(body):
    """keep 4 influences per vertex (glTF), renormalized"""
    names = {gr.index: gr.name for gr in body.vertex_groups}
    for v in body.data.vertices:
        gs = sorted([(gr.group, gr.weight) for gr in v.groups], key=lambda x: -x[1])
        keep = gs[:4]; t = sum(x for _, x in keep) or 1
        for gi, _ in gs[4:]: body.vertex_groups[names[gi]].remove([v.index])
        for gi, x in keep: body.vertex_groups[names[gi]].add([v.index], x / t, 'REPLACE')


def paint(o, fn, name='Col'):
    """vertex colour (grey multiplier on the customizer colour) from fn(co, normal, boundary_ring) -> 0..1"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    ring = {}
    front = [v for v in bm.verts if any(e.is_boundary for e in v.link_edges)]
    for v in front: ring[v.index] = 0
    for r in (1, 2, 3):
        nxt = []
        for v in front:
            for e in v.link_edges:
                w = e.other_vert(v)
                if w.index not in ring: ring[w.index] = r; nxt.append(w)
        front = nxt
    val = [fn(v.co, v.normal, ring.get(v.index, 9)) for v in bm.verts]; bm.free()
    ca = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    for i, x in enumerate(val): ca.data[i].color = (x, x, x, 1.0)
    me.color_attributes.active_color = ca


def paint_rgb(o, fn, name='Col'):
    """vertex colour multiplier on the game's skin tone (white = the tone itself)"""
    me = o.data; ca = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices): ca.data[i].color = (*fn(v.co, v.normal), 1.0)
    me.color_attributes.active_color = ca


def sstep(e0, e1, x):
    u = min(1.0, max(0.0, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u)


def _mix(a, b, t): t = max(0.0, min(1.0, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))


def body_tint(co, n):
    """skin multiplier: short dark hair, brows, lips, a little warmth in the cheeks, ears and nose; white elsewhere"""
    c = (1.0, 1.0, 1.0); ax = abs(co.x)
    if co.y < 1.60: return c
    hair = (0.30, 0.24, 0.20)
    # hairline: forehead at ~1.80 in front, down to the ears at the sides, to the nape at the back
    line = 1.800 - 0.07 * sstep(0.03, 0.09, -co.z + 0.06) - 0.035 * sstep(0.04, 0.07, ax) * sstep(0.06, -0.01, co.z)
    if co.z < -0.02: line = min(line, 1.665 + 0.02 * sstep(0.0, 0.05, ax))
    if co.y > line and not (ax > 0.074 and abs(co.y - 1.718) < 0.03 and abs(co.z) < 0.02): c = _mix(c, hair, (co.y - line) / 0.006)
    # brows: an arch over each eye
    bx = ax - EYE_X; by = 1.7555 + 0.004 * (1 - (bx / 0.02) ** 2)
    if co.z > 0.07 and abs(bx) < 0.021 and abs(co.y - by) < 0.0035 + 0.0015 * (bx < 0): c = _mix(c, (0.26, 0.20, 0.17), 1.0)
    # lips, and the line between them
    if co.z > 0.085 and ax < 0.021 and 1.6615 < co.y < 1.681: c = _mix(c, (0.78, 0.56, 0.54), sstep(0.021, 0.015, ax))
    if co.z > 0.088 and ax < 0.017 and abs(co.y - 1.6712) < 0.0011: c = (0.42, 0.28, 0.27)
    # warmth: cheeks, nose tip, ears
    for (cx, cy, cz, r, k) in ((0.046, 1.693, 0.070, 0.022, 0.07), (0.0, 1.704, 0.112, 0.012, 0.06), (0.08, 1.718, -0.006, 0.03, 0.08)):
        d = math.sqrt((ax - cx) ** 2 + (co.y - cy) ** 2 + (co.z - cz) ** 2)
        if d < r: c = tuple(x * (1 - k * (1 - d / r) * w) for x, w in zip(c, (0.2, 1.0, 1.0)))
    return c


def jacket_tint(co, n, r):
    ax = abs(co.x); arm = ax > 0.24
    if r == 0: return 0.52
    if r <= 2: return 0.70 if (co.y < JACKET_HEM + 0.05 or ax > 0.6 or co.y > 1.55) else 0.92   # hem band, cuffs, collar
    if not arm and co.z > 0.05 and abs(co.x) < 0.007 and co.y < 1.60: return 0.20                    # centre zip
    if not arm and co.z > 0.05 and abs(co.x) < 0.016 and co.y < 1.60: return 0.80                    # storm flap
    if not arm and co.z > 0.02 and 0.06 < ax < 0.15 and abs(co.y - 0.93) < 0.006: return 0.45         # hand pocket zips
    if not arm and co.z > 0.02 and abs(ax - 0.085) < 0.005 and 1.28 < co.y < 1.40: return 0.45         # chest pocket zips
    if arm and abs(co.z + 0.055) < 0.006 and co.y > 1.45: return 0.82                                 # sleeve top seam
    if not arm and abs(co.y - 1.425) < 0.004 and ax > 0.12: return 0.84                               # yoke seam
    if co.z < -0.08 and co.y > 1.44 and ax < 0.14: return 0.88                                       # hood shading
    return 1.0


def pants_tint(co, n, r):
    if r == 0: return 0.55
    if r <= 2: return 0.75 if co.y < 0.4 else 0.85
    ax = abs(co.x)
    if co.y > 0.82 and ax < 0.008 and co.z > 0: return 0.45                                          # fly
    if 0.55 < co.y < 0.72 and abs(ax - 0.17) < 0.012: return 0.80                                    # cargo pocket edge
    if abs(co.z) < 0.004 and ax > 0.12: return 0.85                                                  # side seam
    if 0.48 < co.y < 0.60 and co.z > 0.04: return 0.92                                               # knee panel
    return 1.0


def _rbox(c, size, bev, name):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=4, profile=0.5, affect='EDGES')
    for v in bm.verts: v.co += c
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return bf.link(bpy.data.objects.new(name, me))


def _colour(o, col):
    ca = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(o.data.vertices)): ca.data[i].color = (*col, 1.0)
    o.data.color_attributes.active_color = ca


def make_pack(jk):
    """a freeride pack that sits on the jacket's back, with shoulder straps that follow the jacket over the shoulders and down the chest,
    a sternum strap, and the lower straps round the ribs into the pack's sides. Straps are skinned like the jacket under them."""
    from mathutils.bvhtree import BVHTree
    from mathutils import kdtree
    me = jk.data; me.calc_loop_triangles(); jv = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(jv, [tuple(t.vertices) for t in me.loop_triangles])
    hit = tree.ray_cast(V((0, 1.31, -0.6)), V((0, 0, 1)))[0]; zb = hit.z if hit else -0.15   # the jacket's back at the pack's middle
    parts = []
    body = _rbox(V((0, 1.31, zb - 0.068)), (0.27, 0.40, 0.13), 0.04, 'packbody'); _colour(body, (0.045, 0.048, 0.055)); parts.append(body)
    lid = _rbox(V((0, 1.495, zb - 0.072)), (0.255, 0.07, 0.14), 0.03, 'packlid'); _colour(lid, (0.06, 0.062, 0.07)); parts.append(lid)
    pk = _rbox(V((0, 1.235, zb - 0.137)), (0.21, 0.19, 0.04), 0.017, 'packpocket'); _colour(pk, (0.30, 0.10, 0.03)); parts.append(pk)
    for s in (1, -1):   # side compression straps
        cs = _rbox(V((0.136 * s, 1.30, zb - 0.07)), (0.008, 0.30, 0.03), 0.003, 'compress'); _colour(cs, (0.02, 0.02, 0.022)); parts.append(cs)
    # the pack's body side hugs the jacket: anything that would sink into it sits 4 mm proud
    for o in (body, lid):
        for v in o.data.vertices:
            loc, nrm, idx, d = tree.find_nearest(v.co)
            if loc is None: continue
            if nrm.z > 0: nrm = -nrm
            if (v.co - loc).dot(nrm) < 0.004: v.co = loc + nrm * 0.004
    # straps: a flat band swept along a path that is projected onto the jacket surface
    def sweep(ctrl, w, th, name, col):
        pts = []
        for i in range(len(ctrl) - 1):
            p0, p1, p2, p3 = ctrl[max(0, i - 1)], ctrl[i], ctrl[i + 1], ctrl[min(len(ctrl) - 1, i + 2)]
            for k in range(8):
                t = k / 8; pts.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        pts.append(ctrl[-1])
        sp, ns = [], []
        for p in pts:
            loc, nrm, idx, d = tree.find_nearest(p)
            if nrm.dot(V((loc.x, 0, loc.z))) < 0: nrm = -nrm   # face outward from the torso's axis
            sp.append(loc + nrm * (0.005 + th / 2)); ns.append(nrm)
        bm = bmesh.new(); rings = []
        for i, (p, n) in enumerate(zip(sp, ns)):
            t = (sp[min(i + 1, len(sp) - 1)] - sp[max(i - 1, 0)]).normalized(); side = t.cross(n).normalized()
            rings.append([bm.verts.new(p + side * a * w / 2 + n * b * th / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(4): bm.faces.new((r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
        m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bf.link(bpy.data.objects.new(name, m)); _colour(o, col); return o
    for s in (1, -1):
        up = [V((0.075 * s, 1.47, zb - 0.02)), V((0.095 * s, 1.545, -0.075)), V((0.10 * s, 1.55, 0.02)), V((0.105 * s, 1.48, 0.10)),
              V((0.105 * s, 1.36, 0.135)), V((0.11 * s, 1.24, 0.13)), V((0.125 * s, 1.17, 0.115))]
        lo = [V((0.125 * s, 1.17, 0.115)), V((0.165 * s, 1.15, 0.05)), V((0.175 * s, 1.15, -0.05)), V((0.135 * s, 1.16, zb - 0.01))]
        parts.append(sweep(up, 0.050, 0.009, 'strap', (0.022, 0.022, 0.025)))
        parts.append(sweep(lo, 0.025, 0.004, 'webbing', (0.03, 0.03, 0.033)))
        loc, nrm, idx, d = tree.find_nearest(V((0.125 * s, 1.17, 0.13)))   # the buckle sits on the strap where it meets the webbing
        bk = _rbox((loc if loc else V((0.125 * s, 1.17, 0.12))) + V((0, 0, 0.014)), (0.034, 0.022, 0.008), 0.003, 'buckle'); parts.append(bk); _colour(bk, (0.16, 0.16, 0.17))
    parts.append(sweep([V((0.105, 1.37, 0.14)), V((0.0, 1.372, 0.15)), V((-0.105, 1.37, 0.14))], 0.018, 0.004, 'sternum', (0.03, 0.03, 0.033)))
    for o in parts:
        for p in o.data.polygons: p.use_smooth = True
    pack = bf.join(parts, 'BFPack'); pack.data.name = 'BFPack'
    pack.data.materials.clear(); pack.data.materials.append(bf.mat('PackM', (1.0, 1.0, 1.0), 0.8))
    # skin: the pack body rides the upper back; straps copy the jacket under them
    names = {g.index: g.name for g in jk.vertex_groups}
    kd = kdtree.KDTree(len(jv))
    for i, co in enumerate(jv): kd.insert(co, i)
    kd.balance()
    groups = {}
    for v in pack.data.vertices:
        c = v.co
        if c.z < zb + 0.01 and abs(c.x) < 0.15:
            w = {'Spine2': 0.55, 'Spine1': 0.30, 'Spine': 0.15} if c.y < 1.46 else {'Spine2': 0.8, 'Spine1': 0.2}
        else:
            w = {}
            for co, i, d in kd.find_n(c, 4):
                for g in me.vertices[i].groups:
                    n = names[g.group]
                    if n.startswith('Hem') or g.weight < 1e-4: continue
                    w[n] = w.get(n, 0) + g.weight / (d + 0.003)
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; t = sum(x for _, x in top) or 1.0
        for n, x in top:
            g = groups.get(n) or pack.vertex_groups.get(n) or pack.vertex_groups.new(name=n); groups[n] = g
            g.add([v.index], x / t, 'REPLACE')
    print('pack tris', bf.tris(pack))
    return pack


def eyes():
    out = []
    for s in (1, -1):
        e = sph((EYE_X * s, EYE_Y, EYE_Z), EYE_R, name='eye'); out.append(e)
    o = bf.join(out, 'Eyes'); o.data.materials.append(bf.mat('EyeM', (1.0, 1.0, 1.0), 0.12))
    ca = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices):
        c = V((EYE_X * (1 if v.co.x > 0 else -1), EYE_Y, EYE_Z)); d = (v.co - c).normalized(); f = d.z   # how far round toward the front
        col = (0.02, 0.02, 0.02) if f > 0.975 else ((0.16, 0.22, 0.27) if f > 0.90 else ((0.08, 0.11, 0.14) if f > 0.88 else (0.86, 0.84, 0.80)))
        ca.data[i].color = (*col, 1.0)
    o.data.color_attributes.active_color = ca
    return o


def export_rider(objs, arm, path):
    import tempfile, shutil
    for x in bpy.context.scene.objects: x.select_set(x in objs or x == arm)
    tmp = tempfile.mkdtemp(); fp = os.path.join(tmp, 'bf_rider.gltf')
    bpy.ops.export_scene.gltf(filepath=fp, export_format='GLTF_SEPARATE', use_selection=True, export_yup=False, export_apply=True,
                              export_skins=True, export_def_bones=False, export_morph=False, export_animations=False,
                              export_vertex_color='ACTIVE', export_normals=True, export_extras=False, export_image_format='JPEG')
    d = json.load(open(fp))
    for b in d.get('buffers', []):
        if 'uri' in b and not b['uri'].startswith('data:'):
            import base64
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(tmp, b['uri']), 'rb').read()).decode()
    d['asset']['generator'] = 'Baldy Freeride make_rider.py (Blender %s)' % bpy.app.version_string
    s = json.dumps(d, separators=(',', ':')); open(path, 'w').write(s); shutil.rmtree(tmp)
    print('EXPORT', path, '%.2f MB' % (len(s) / 1e6), [(m['name'], [d['accessors'][p['indices']]['count'] // 3 for p in m['primitives']]) for m in d['meshes']])


# ------------------------------------------------------------------ previews (Cycles CPU; Eevee needs a GPU)
def studio(res=(900, 1200), samples=48):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24 if FAST else samples
    try: sc.cycles.use_denoising = True
    except Exception: pass
    sc.render.resolution_x, sc.render.resolution_y = (res[0] // 2, res[1] // 2) if FAST else res
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.62, 0.72, 0.9, 1); bg.inputs['Strength'].default_value = 0.8
    sun = bf.link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.data.energy = 3.5; sun.data.angle = math.radians(3)
    sun.rotation_euler = bf.look_rot(V((0.8, 1.4, 1.2)), V((0, 0, 0)))
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-pi / 2, 3, 'X'), verts=bm.verts)
    g = bf.new_obj('Ground', bm, bf.mat('PrevSnow', (0.9, 0.92, 0.96), 0.6)); g['tmp'] = 1; sun['tmp'] = 1
    return sc


def shot(name, at, eye, lens=50):
    sc = bpy.context.scene
    cam = bpy.data.objects.get('pcam') or bf.link(bpy.data.objects.new('pcam', bpy.data.cameras.new('pcam')))
    cam.data.lens = lens; cam.location = V(eye); cam.rotation_euler = bf.look_rot(cam.location, V(at)); sc.camera = cam
    os.makedirs(PREV, exist_ok=True); sc.render.filepath = os.path.join(PREV, name + '.png')
    bpy.ops.render.render(write_still=True); print('preview', sc.render.filepath)


def build(previews=True):
    t0 = time.time()
    bf.reset(7)
    b = build_body(); retopo_body(b, 18000); bf.box_uv(b); paint_rgb(b, body_tint)
    b.data.materials.append(bf.mat('Skin', (0.72, 0.52, 0.42), 0.55))
    print('body', bf.tris(b), round(time.time() - t0, 1), 's')
    jk = jacket_volume(); pa = pants_volume()
    NF = 24 if FAST else 36
    drape(pa, [b], lambda c: 1.0 if c.y > PANTS_TOP - 0.05 else 0.0, NF, shrink=0.04, bend=0.15)
    drape(jk, [b, pa], lambda c: 1.0 if c.y > 1.43 and abs(c.x) < 0.32 else (0.5 if c.y > 1.40 and abs(c.x) < 0.30 else 0.0), NF, shrink=0.05, bend=0.12)
    hem_roll(jk); hem_roll(pa)
    for o, n in ((jk, 11000), (pa, 9000)):
        bf.decimate_to(o, n); bf.box_uv(o)
        for p in o.data.polygons: p.use_smooth = True
    jk.name = jk.data.name = 'BFJacket'; pa.name = pa.data.name = 'BFPants'   # the names the game looks for
    paint(jk, jacket_tint); paint(pa, pants_tint)
    jk.data.materials.append(bf.mat('JacketM', (0.12, 0.30, 0.45), 0.8)); pa.data.materials.append(bf.mat('PantsM', (0.18, 0.18, 0.2), 0.85))
    ey = eyes()
    arm = build_rig(); skin_auto(b, arm); clamp_body_weights(b)
    add_hem_bones(arm)
    tuck_under(pa, 0.80, 1.0, 0.012)   # the pants top is hidden under the jacket: pull it in for a wider gap between the layers
    separate(jk, pa, 0.018)   # the jacket tail sits a clear layer outside the pants, so skinning can't push the pants through it
    garment_weights(pa, b, 'pants'); garment_weights(jk, b, 'jacket', under=pa)
    pk = make_pack(jk)
    for o in (jk, pa, pk):
        o.parent = arm; md = o.modifiers.new('arm', 'ARMATURE'); md.object = arm
    ey.vertex_groups.new(name='Head').add(list(range(len(ey.data.vertices))), 1.0, 'REPLACE'); ey.parent = arm
    md = ey.modifiers.new('arm', 'ARMATURE'); md.object = arm
    print('rigged', round(time.time() - t0, 1), 's')
    export_rider([b, ey, jk, pa, pk], arm, os.path.join(OUTDIR, 'bf_rider.json'))
    if previews:
        studio()
        shot('rider_front', (0, 1.0, 0), (0.0, 1.1, 4.2), 45)
        shot('rider_back', (0, 1.0, 0), (-2.0, 1.4, -3.4), 45)
        pose(arm, STANCE)
        shot('rider_stance_34', (0, 0.8, 0), (2.4, 1.2, 2.6), 45)
        shot('rider_stance_side', (0, 0.8, 0), (3.6, 0.9, 0.0), 45)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.environ.get('RIDER_TMP', '/tmp'), 'rider.blend'))
    print('total', round(time.time() - t0, 1), 's')
    return b, jk, pa, arm


if __name__ == '__main__':
    build()
