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
FAST = 'fast' in ARGS
SLV_CAP = tuple(float(x) for x in os.environ.get('SLV_CAP', '0.085,0.062').split(','))   # v84 sleeve radius cap, shoulder -> cuff (m)
SLV_MIN = tuple(float(x) for x in os.environ.get('SLV_MIN', '0.062,0.046').split(','))   # never closer than this to the arm axis          # quick iteration: coarser voxels, fewer cloth frames, small previews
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
def face_mask():
    """the face from chin to brow as lofted horizontal slices: (y, half width, front z at the middle, centre z, front bluntness).
    The front of each slice is z = zc + (zf - zc) * cos(u)**e at x = w * sin(u): e = 1 is an ellipse, e < 1 squarer, e > 1 pointier."""
    S = [(1.611, 0.016, 0.070, 0.040, 1.0), (1.618, 0.030, 0.080, 0.030, 1.1), (1.628, 0.043, 0.089, 0.006, 1.1),
         (1.642, 0.053, 0.088, -0.016, 1.0), (1.655, 0.057, 0.086, -0.018, 1.0), (1.668, 0.059, 0.087, -0.016, 1.05),
         (1.684, 0.062, 0.092, -0.014, 1.0), (1.698, 0.066, 0.094, -0.014, 0.95), (1.712, 0.069, 0.094, -0.014, 0.85),
         (1.727, 0.070, 0.092, -0.014, 0.8), (1.742, 0.071, 0.094, -0.014, 0.75), (1.760, 0.070, 0.092, -0.014, 0.85),
         (1.780, 0.067, 0.086, -0.016, 1.0)]
    rings = []; n = 36
    for y, w, zf, zc, e in S:
        rg = []
        for i in range(n):
            u = 2 * pi * i / n; su, cu = math.sin(u), math.cos(u)
            z = zc + ((zf - zc) * abs(cu) ** e if cu > 0 else 0.035 * cu)   # the back half stays inside the cranium and neck
            rg.append(V((w * su, y, z)))
        rings.append(rg)
    return bf.loft(rings, None, name='facemask')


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
    P += limb([((0, 1.470, -0.034), 0.062, 0.062), ((0, 1.560, -0.020), 0.058, 0.058), ((0, 1.648, -0.022), 0.052, 0.052)], 'neck', hint=V((1, 0, 0)), caps=False)
    for s in (1, -1):
        P.append(ellipsoid((0.075 * s, 1.488, -0.045), (0.085, 0.030, 0.050), V((0, 0, 1)), hint=V((s * 0.95, -0.3, 0)), name='trap'))
    # head: the cranium, then a face mask lofted from horizontal slices (chin to brow). Each slice is round at the back and, in front,
    # an arc that falls back toward the cheeks the way a real face does from above (a face-front ellipsoid read as flat and pudgy)
    P.append(ellipsoid((0, 1.738, -0.008), (0.077, 0.098, 0.099), V((0, 0, 1)), name='cranium'))
    P.append(face_mask())
    P.append(ellipsoid((0, 1.668, -0.050), (0.044, 0.034, 0.040), V((0, 0, 1)), name='nape'))   # skull base into the neck
    P.append(ellipsoid((0, 1.629, 0.081), (0.017, 0.012, 0.011), V((0, 0, 1)), name='chin'))          # chin point
    for s in (1, -1):
        P.append(ellipsoid((0.044 * s, 1.711, 0.056), (0.013, 0.009, 0.012), V((0, 0, 1)), name='cheek'))   # cheekbone
        P.append(ellipsoid((0.028 * s, 1.752, 0.0885), (0.022, 0.0105, 0.0068), V((0, 0, 1)), hint=V((1, -0.12 * s, 0)), name='brow'))   # brow ridge over each eye
        P.append(ellipsoid((EYE_X * s, EYE_Y + 0.0005, EYE_Z), (0.0172, 0.0150, 0.0152), V((0, 0, 1)), name='lids'))   # lid shell round the eyeball: the almond opening is cut after the remesh
        P.append(ellipsoid((0.078 * s, 1.718, -0.010), (0.009, 0.029, 0.018), V((0, 0, 1)), name='ear'))
        P.append(ellipsoid((0.083 * s, 1.722, -0.008), (0.004, 0.022, 0.013), V((0, 0, 1)), name='earrim'))
    P += limb([((0, 1.738, 0.091), 0.0058, 0.006), ((0, 1.722, 0.100), 0.0064, 0.007), ((0, 1.708, 0.108), 0.0078, 0.008)], 'nose', n=16, hint=V((1, 0, 0)))
    P.append(ellipsoid((0, 1.703, 0.1085), (0.0095, 0.0090, 0.0090), V((0, 0, 1)), name='nosetip'))
    P.append(ellipsoid((0, 1.7025, 0.0985), (0.0145, 0.0085, 0.0090), V((0, 0, 1)), name='nosebase'))   # fills the nose's lower half so the wings join it
    for s in (1, -1): P.append(ellipsoid((0.0112 * s, 1.6995, 0.0962), (0.0074, 0.0060, 0.0076), V((0, 0, 1)), name='nosewing'))
    # lips: tubes along the mouth's arc, thinning to the corners, which sit back on the curve of the face (straight lip ovals stuck out as boxes)
    for yc, ydrop, zc, hw, ry, rz in ((1.6750, -0.0030, 0.0858, 0.0205, 0.0044, 0.0066), (1.6660, 0.0040, 0.0842, 0.0185, 0.0052, 0.0066)):
        pts = []
        for i in range(9):
            t = -1 + i / 4; x = hw * t
            pts.append(((x, yc + ydrop * t * t, zc - 0.0105 * t * t), ry * (1 - 0.65 * t * t), rz * (1 - 0.55 * t * t)))
        P += limb(pts, 'lip', n=16, hint=V((0, 1, 0)))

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
    for v in body.data.vertices: vg.add([v.index], (0.5 if v.co.y > 1.74 else 0.4 if v.co.y > 1.69 else 0.6) if (v.co.y > 1.62 and v.co.z > 0.03) else 1.0, 'REPLACE')
    sm = body.modifiers.new('sm', 'LAPLACIANSMOOTH'); sm.lambda_factor = 0.6; sm.iterations = 6; sm.use_volume_preserve = True; sm.vertex_group = 'smooth'
    bf.apply_mods(body); body.vertex_groups.remove(body.vertex_groups['smooth'])
    # eye openings: an almond cut through the lid masses shows the eyeball behind (upper lid a touch lower than the lower lid is high)
    for s in (1, -1):
        c = ellipsoid((EYE_X * s, EYE_Y - 0.0008, 0.097), (0.0132, 0.0053, 0.0105), V((0, 0, 1)), hint=V((1, -0.08 * s, 0)), name='eyecut')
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


APOSE = float(os.environ.get('APOSE', 40))   # v70: bind the rider with the arms this many degrees below level


def _apose_w(x, y):
    ax = abs(x) - 0.172
    t = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(min(1.0, max(0.0, (v - a) / (b - a))))
    return t(-0.01, 0.07, ax) * max(t(1.36, 1.42, y), t(0.24, 0.28, abs(x)) * t(1.05, 1.15, y))


def apose(objs):
    """v70 (shoulders read muscular with the arms down): everything was sculpted, draped and bound with the arms straight out (T-pose),
    so bringing them down 70-80 deg in the game crushed the shoulder and bulged the deltoid (linear blend skinning). Before rigging, bend
    the arms (and the sleeves round them) APOSE deg down about each shoulder joint with a smooth falloff across the shoulder, and move the
    arm joints with them: the rig binds in this A-pose, so the game only bends them the last 30-40 deg."""
    A = math.radians(APOSE)
    if A <= 0: return
    def rot(co, w):
        s = 1 if co.x >= 0 else -1; px, py = 0.192 * s, 1.479
        a = -s * A * w; c, sn = math.cos(a), math.sin(a); dx, dy = co.x - px, co.y - py
        return V((px + dx * c - dy * sn, py + dx * sn + dy * c, co.z))
    for o in objs:
        me = o.data
        for v in me.vertices:
            w = _apose_w(v.co.x, v.co.y)
            if w > 0: v.co = rot(v.co, w)
        me.update()
    for k in list(J):
        if any(t in k for t in ('Arm', 'Hand')) and 'Shoulder' not in k:
            J[k] = tuple(rot(V(J[k]), 1.0))


def unapose(co):
    """where an A-posed point sat in the T-pose (the coordinates the weight rules are written in): solve p = bend(q, w(q)) by iteration"""
    A = math.radians(APOSE)
    if A <= 0: return co
    q = V(co)
    for _ in range(6):
        w = _apose_w(q.x, q.y); s = 1 if co.x >= 0 else -1; px, py = 0.192 * s, 1.479
        a = s * A * w; c, sn = math.cos(a), math.sin(a); dx, dy = co.x - px, co.y - py
        q = V((px + dx * c - dy * sn, py + dx * sn + dy * c, co.z))
    return q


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
          'LeftArm': [((0, 0, 1), -62 + APOSE), ((0, 1, 0), -28)], 'RightArm': [((0, 0, 1), 62 - APOSE), ((0, 1, 0), 28)],
          'LeftForeArm': ((0, 1, 0), -55), 'RightForeArm': ((0, 1, 0), 55)}


# ------------------------------------------------------------------ garments
# Each garment starts as an inflated volume around the body (voxel union, so seams and shoulders blend), is opened at
# the hem, cuffs, collar and waist, then dropped onto the body with Blender cloth: gravity, a little shrink and the body
# as a collider give it real hanging folds. The settled shape is the garment's rest (bind) shape in the game.
HEM_DIRS = ['F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR']     # jacket tail chains, by angle round the hips (+z = front, +x = left)
HEM_ANG = {d: i * pi / 4 for i, d in enumerate(HEM_DIRS)}   # angle from +z toward +x
HEM_Y = (1.00, 0.875, 0.75)                                  # chain joints: root, middle, hem
JACKET_HEM = 0.755
# v91 outfit variants (every customizer style is a real Blender drape now, not a shell grown off the body):
# jacket style -> (hem height, torso ease, sleeve ease); the game shows BFJacket<Style> for the picked style (tall = BFJacket)
JSTY = {'tall': (0.755, 1.00, 1.00), 'shell': (0.800, 1.03, 1.02), 'anorak': (0.780, 1.05, 1.04), 'puffer': (0.820, 1.07, 1.12)}   # cut heights: the drape rides up ~4 cm
STYLE = 'tall'
SLV_K = 1.0                                                        # sleeve cap scale for the current style (puffer sleeves are fatter)
# pant fit -> leg radius scale below the hips (regular = BFPants, slim = BFPantsSlim, baggy = BFPantsBaggy)
PSTY = {'regular': 1.00, 'slim': 0.80, 'baggy': 1.12}
JNAME = {'tall': 'BFJacket', 'shell': 'BFJacketShell', 'anorak': 'BFJacketAnorak', 'puffer': 'BFJacketPuffer'}
PNAME = {'regular': 'BFPants', 'slim': 'BFPantsSlim', 'baggy': 'BFPantsBaggy'}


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


def jacket_volume(ease=1.0, sl=1.0):
    P = []
    T = [(0.700, 0.236, 0.182, -0.022), (0.800, 0.224, 0.172, -0.022), (0.900, 0.212, 0.162, -0.022), (1.000, 0.202, 0.154, -0.018),
         (1.080, 0.188, 0.144, -0.006), (1.180, 0.192, 0.148, 0.000), (1.300, 0.212, 0.158, -0.004), (1.400, 0.214, 0.150, -0.016),
         (1.460, 0.196, 0.128, -0.030), (1.505, 0.140, 0.104, -0.032), (1.530, 0.100, 0.092, -0.028)]
    # ease: roomier styles grow the torso below the chest (the shoulders and collar stay put so the pack straps and hood still fit)
    ek = lambda y: 1.0 + (ease - 1.0) * min(1.0, max(0.0, (1.42 - y) / 0.25))
    rings = [[V((q.x, y, q.z + zc)) for q in ring((0, y, 0), (0, 1, 0), rx * ek(y), rz * ek(y), 40, 2.25, hint=V((1, 0, 0)))] for y, rx, rz, zc in T]
    P.append(bf.loft(rings, None, name='jtorso'))
    # standing collar round the neck, a touch higher at the back
    P += limb([((0, 1.49, -0.030), 0.090, 0.092), ((0, 1.56, -0.024), 0.082, 0.084), ((0, 1.64, -0.020), 0.080, 0.082)], 'collar', n=32, hint=V((1, 0, 0)), caps=False)
    # rolled-down hood lying on the upper back
    P.append(ellipsoid((0, 1.515, -0.120), (0.125, 0.060, 0.070), V((0, 0, 1)), name='hood'))
    P.append(ellipsoid((0, 1.465, -0.145), (0.105, 0.065, 0.050), V((0, 0, 1)), name='hood2'))
    for s in (1, -1):
        y, z = 1.479, -0.055
        P += limb([((0.12 * s, y + 0.01, z), 0.105, 0.110), ((0.21 * s, y, z), 0.094 * sl, 0.094 * sl), ((0.34 * s, y - 0.006, z), 0.086 * sl, 0.084 * sl),
                   ((0.48 * s, y - 0.008, z), 0.080 * sl, 0.080 * sl), ((0.60 * s, y - 0.006, z), 0.076 * sl, 0.076 * sl), ((0.735 * s, y - 0.004, z), 0.072 * sl, 0.072 * sl)],
                  'sleeve', n=32, hint=V((0, 1, 0)))
        P.append(ellipsoid((0.19 * s, 1.475, -0.05), (0.10, 0.098, 0.10), name='shoulder'))
    o = volume(P, 'Jacket', 0.010 if not FAST else 0.013)
    return cut(o, [((0, JACKET_HEM, 0), (0, -1, 0)), ((0, 1.625, 0), (0, 1, 0)), ((0.700, 0, 0), (1, 0, 0)), ((-0.700, 0, 0), (-1, 0, 0))])


PANTS_TOP, PANTS_CUFF = 1.060, 0.200


def pants_volume(k=1.0):
    P = []
    lk = lambda y: 1.0 + (k - 1.0) * min(1.0, max(0.0, (0.90 - y) / 0.14))   # fit scale fades in below the seat
    T = [(0.840, 0.150, 0.120, -0.030), (0.900, 0.188, 0.136, -0.028), (0.980, 0.192, 0.134, -0.022), (1.040, 0.172, 0.122, -0.012),
         (1.080, 0.160, 0.116, -0.008)]
    rings = [[V((q.x, y, q.z + zc)) for q in ring((0, y, 0), (0, 1, 0), rx, rz, 40, 2.3, hint=V((1, 0, 0)))] for y, rx, rz, zc in T]
    P.append(bf.loft(rings, None, name='ptorso'))
    for s in (1, -1):
        # elliptical legs (narrow across, deep front-to-back) so a gap stays between them; they flare and stack at the boots
        L = [((0.096, 0.940, -0.012), 0.100, 0.122), ((0.099, 0.820, 0.000), 0.090, 0.114), ((0.100, 0.680, 0.004), 0.084, 0.104),
             ((0.101, 0.550, 0.002), 0.082, 0.098), ((0.103, 0.420, -0.010), 0.086, 0.106), ((0.105, 0.300, -0.006), 0.090, 0.112),
             ((0.107, 0.200, -0.002), 0.095, 0.120), ((0.108, 0.150, 0.000), 0.097, 0.124)]
        # legs keep their gap: a wider fit grows outward (x) and front-to-back, the inner edge stays where it was
        sh = lambda d: d * 1.25 if d > 0 else d * 0.2   # a slim leg narrows about its own centre (pulled in, the legs fused into one tube)
        L = [(((c[0] + sh(a * lk(c[1]) - a)) * s, c[1], c[2]), a * (1 + (lk(c[1]) - 1) * 0.6), b * lk(c[1])) for c, a, b in L]
        P += limb(L, 'leg', n=36, hint=V((1, 0, 0)))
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


def level_hem(o, y_top=0.34, band=0.07, iters=25):
    """v84: the pants hems came out of the drape ragged (a saw-tooth edge stacked on the boots). Per leg: set the open hem edge to one
    smooth height (a touch lower at the back, where pants break over the boot heel), then relax the band above it so it meets that line."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    hem = [v for e in bm.edges if e.is_boundary and e.verts[0].co.y < y_top for v in e.verts]
    hem = list({v.index: v for v in hem}.values())
    for sd in (-1, 1):
        H = [v for v in hem if (v.co.x > 0) == (sd > 0)]
        if not H: continue
        ys = sorted(v.co.y for v in H); y0 = ys[len(ys) // 2]
        cz = sum(v.co.z for v in H) / len(H)
        for v in H: v.co.y = y0 - 0.012 * max(0.0, min(1.0, (cz - v.co.z) / 0.06))
    hs = {v.index for v in hem}
    band_v = [v for v in bm.verts if v.index not in hs and v.co.y < y_top + band and v.co.y > 0.02]
    for _ in range(iters):
        new = {}
        for v in band_v:
            nb = [e.other_vert(v).co for e in v.link_edges]
            if nb: new[v] = sum(nb, V((0, 0, 0))) / len(nb)
        for v, c in new.items(): v.co = v.co.lerp(c, 0.5)
    bm.to_mesh(o.data); bm.free(); print('level_hem', len(hem), 'hem verts,', len(band_v), 'relaxed')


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
    arm_ok = lambda P: all((lambda q: abs(q.x) > 0.20 and q.y > 1.33)(unapose(p)) for p in P)   # v70: rules in T-pose coordinates
    trunk_ok = lambda P: all(abs(unapose(p).x) < 0.24 for p in P) and all(p.y > 0.95 for p in P)
    leg_ok = lambda P: all(p.y < 1.08 for p in P)
    if kind == 'jacket':
        TA = _bvh(body, arm_ok); TT = _bvh(body, trunk_ok)
    else:
        TL = _bvh(body, leg_ok)
    res = []
    for v in g.data.vertices:
        co = v.co
        if kind == 'jacket':
            ax = abs(unapose(co).x)
            if ax > 0.25: w, _ = _interp(*TA, W, co)
            elif ax < 0.17: w, _ = _interp(*TT, W, co)
            else:
                k = (ax - 0.17) / 0.08; wa, _ = _interp(*TA, W, co); wt, _ = _interp(*TT, W, co)
                w = {n: wa.get(n, 0) * k + wt.get(n, 0) * (1 - k) for n in set(wa) | set(wt)}
            # the tail below the hips hangs from the chains, not from the thighs
            # a wide hand-over from the body's weights to the tail's (1.18 down to 0.88): the old 10 cm band (1.06 to 0.96) creased the
            # back of the tail into a ridge right where the chase camera looks, standing and worse in a tuck or in the air
            if co.y < 1.18 and ax < 0.30:
                t = min(1.0, max(0.0, (1.18 - co.y) / 0.30)); t = t * t * (3 - 2 * t)
                ang = math.atan2(co.x, co.z + 0.02) % (2 * pi); seg = ang / (pi / 4); i0 = int(seg) % 8; f = seg - int(seg)
                # along the chain: segment 1 from the root to the middle joint, segment 2 below it
                u = min(1.0, max(0.0, (HEM_Y[0] - co.y) / (HEM_Y[0] - HEM_Y[1])))
                s2 = min(1.0, max(0.0, (HEM_Y[1] + 0.06 - co.y) / 0.12)); s2 = s2 * s2 * (3 - 2 * s2)   # a wide, eased hand-over to the lower links, so they don't crease the cloth along one line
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
    def cap4(w):
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; t = sum(x for _, x in top) or 1
        return {k: x / t for k, x in top if x / t > 1e-3}
    tail = [kind == 'jacket' and v.co.y < 1.12 for v in g.data.vertices]
    for it in range(12):   # the tail gets more passes, each capped to the 4 influences the game keeps, so the cap itself leaves no seams
        new = []
        for i, w in enumerate(res):
            if it >= 3 and not tail[i]: new.append(w); continue
            acc = dict((k, x * 0.5) for k, x in w.items())
            if nb[i]:
                k2 = 0.5 / len(nb[i])
                for j in nb[i]:
                    for k, x in res[j].items(): acc[k] = acc.get(k, 0) + x * k2
            new.append(cap4(acc) if it >= 3 and tail[i] else acc)
        res = new
    for gname in {k for w in res for k in w}:
        if gname not in g.vertex_groups: g.vertex_groups.new(name=gname)
    for i, w in enumerate(res):
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; t = sum(x for _, x in top) or 1
        for k, x in top:
            if x / t > 1e-3: g.vertex_groups[k].add([i], x / t, 'REPLACE')


def tuck_under(o, y0, y1, d, body=None, keep=0.003):
    """pull a band of a garment in along its normals (it is hidden under the next layer); with body given, never closer than keep to the skin"""
    from mathutils.bvhtree import BVHTree
    me = o.data; tree = None
    if body is not None:
        body.data.calc_loop_triangles(); tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [tuple(t.vertices) for t in body.data.loop_triangles])
    for v in me.vertices:
        if y0 < v.co.y < y1:
            k = min(1.0, (v.co.y - y0) / 0.03, (y1 - v.co.y) / 0.03); nv = v.co - v.normal * d * k
            if tree is not None:
                loc, nrm, idx, dist = tree.find_nearest(nv)
                if loc is not None:
                    if nrm.dot(v.normal) < 0: nrm = -nrm
                    if (nv - loc).dot(nrm) < keep: nv = nv + nrm * (keep - (nv - loc).dot(nrm))
            v.co = nv
    me.update()


def separate(outer, inner, gap):
    """push `outer` clear of `inner` by gap where it is closer, straight out from the hip axis. The pushes are spread to the neighbouring
    vertices (each keeps at least its own), so a vertex that dips toward a lump in the layer under it moves out with its neighbours.
    The clearance is measured along that same horizontal ray to the outermost surface of `inner` (it used to push along the normal of
    the nearest point of the crumpled pants, which pointed every which way, so neighbours moved apart and tore spikes in the tail)."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); tree = BVHTree.FromObject(inner, dg)
    me = outer.data; nv = len(me.vertices); req = [None] * nv; n = 0
    for v in me.vertices:
        if v.co.y > 1.08: continue
        r = V((v.co.x, 0, v.co.z + 0.02)); rl = r.length
        if rl < 1e-4: continue
        r /= rl; ax = V((0, v.co.y, -0.02)); hit = tree.ray_cast(ax + r * 0.6, -r, 0.6)[0]
        need = 0.0 if hit is None else (hit - ax).dot(r) + gap - rl            # clearance along the ray
        if need > 0: req[v.index] = r * need; n += 1
    nb = [[] for _ in range(nv)]
    for e in me.edges:
        a_, b_ = e.vertices; nb[a_].append(b_); nb[b_].append(a_)
    zero = V((0, 0, 0)); disp = [r.copy() if r is not None else zero for r in req]
    for _ in range(10):
        new = list(disp)
        for i in range(nv):
            if me.vertices[i].co.y > 1.10 or not nb[i]: continue
            avg = sum((disp[j] for j in nb[i]), V((0, 0, 0))) / len(nb[i]); x = disp[i] * 0.5 + avg * 0.5
            if req[i] is not None and x.dot(req[i]) < req[i].length_squared: x = x + req[i] * (1 - x.dot(req[i]) / req[i].length_squared)
            new[i] = x
        disp = new
    for i, v in enumerate(me.vertices): v.co += disp[i]
    me.update(); print('separate', outer.name, 'moved', n)


def smooth_region(o, body, pred, iters=12, keep=0.007):
    """even out a draped garment where the cloth crumpled into small facets (the sleeves, which sag and bunch in the T-pose drape):
    Taubin smoothing (keeps the volume) on the vertices pred(co) picks, faded in at the region's edge, then nothing is left closer than keep to the skin"""
    from mathutils.bvhtree import BVHTree
    me = o.data; n = len(me.vertices); co = [v.co.copy() for v in me.vertices]
    w = [pred(c) for c in co]; nb = [[] for _ in range(n)]
    for e in me.edges:
        a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for it in range(2 * iters):   # Taubin: alternate a smoothing step and a slightly bigger inflating one, so the sleeve keeps its volume
        lam = 0.5 if it % 2 == 0 else -0.53; new = list(co)
        for i in range(n):
            if w[i] <= 0 or not nb[i]: continue
            avg = sum((co[j] for j in nb[i]), V((0, 0, 0))) / len(nb[i]); new[i] = co[i] + (avg - co[i]) * (lam * w[i])
        co = new
    body.data.calc_loop_triangles(); tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [tuple(t.vertices) for t in body.data.loop_triangles])
    moved = 0
    for i, v in enumerate(me.vertices):
        if w[i] <= 0: continue
        c = co[i]; loc, nrm, idx, d = tree.find_nearest(c)
        if loc is not None:
            if nrm.dot(v.co - loc) < 0: nrm = -nrm   # outward = toward where the cloth settled
            s = (c - loc).dot(nrm)
            if s < keep: c = c + nrm * (keep - s)
        v.co = c; moved += 1
    me.update(); print('smooth_region', o.name, moved, 'verts')


def refit_tail(o, under, y0=0.76, y1=1.18, gap=0.026):
    """the jacket tail (hips to hem) drapes over the untucked pants and the seat, and comes out dented and folded into itself, with the hem
    riding up at the back; once the pants are tucked and the tail pushed clear of them, the dents showed as dark slits and specks at the hip.
    Rebuild it as a clean tube: level the hem, then set every tail vertex's distance from the hip axis to a smoothed profile of the drape
    (radius by angle and height), never closer than gap to whatever is under it (the skin and the tucked pants), faded out toward the chest"""
    import bmesh as _bm
    from mathutils.bvhtree import BVHTree
    me = o.data; ZC = -0.02; NT, DY = 72, 0.01; NY = int(round((y1 - y0) / DY)) + 1
    ang = lambda c: math.atan2(c.x, c.z - ZC)
    tb = lambda a: (a + math.pi) / (2 * math.pi) * NT
    bm = _bm.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    hem = {v.index for e in bm.edges if e.is_boundary for v in e.verts if v.co.y < 1.0}; bm.free()

    def circ_smooth(row, rad, passes):
        for _ in range(passes):
            row = [sum(row[(k + d) % NT] for d in range(-rad, rad + 1)) / (2 * rad + 1) for k in range(NT)]
        return row

    def fill(row):   # empty bins take their nearest filled neighbours round the circle
        idx = [k for k in range(NT) if row[k] is not None]
        if not idx: return None
        out = []
        for k in range(NT):
            if row[k] is not None: out.append(row[k]); continue
            l = next(k - d for d in range(1, NT) if row[(k - d) % NT] is not None); r = next(k + d for d in range(1, NT) if row[(k + d) % NT] is not None)
            t = (k - l) / (r - l); out.append(row[l % NT] * (1 - t) + row[r % NT] * t)
        return out
    # 1. level the hem: the measured hem line, and a target with the ride-up at the back taken out
    hy = [[] for _ in range(NT)]
    for i in hem: hy[int(tb(ang(me.vertices[i].co))) % NT].append(me.vertices[i].co.y)
    cur = fill([sorted(h)[len(h) // 2] if h else None for h in hy]); cur = circ_smooth(cur, 1, 2)
    med = sorted(cur)[NT // 2]; tgt = circ_smooth([min(max(h, med - 0.008), med + 0.008) for h in cur], 3, 3)
    for v in me.vertices:
        c = v.co
        if c.y > 1.05: continue
        k = tb(ang(c)); k0 = int(k) % NT; t = k - int(k); hc = cur[k0] * (1 - t) + cur[(k0 + 1) % NT] * t; ht = tgt[k0] * (1 - t) + tgt[(k0 + 1) % NT] * t
        u = max(0.0, 1.0 - (c.y - hc) / 0.12)
        if u > 0: c.y += (ht - hc) * min(1.0, u)
    # 2. the radius profile
    R = [[[] for _ in range(NT)] for _ in range(NY)]
    for v in me.vertices:
        c = v.co
        if not (y0 <= c.y <= y1): continue
        j = int(round((c.y - y0) / DY)); R[j][int(tb(ang(c))) % NT].append(math.hypot(c.x, c.z - ZC))
    grid = [fill([max(r) if r else None for r in row]) for row in R]   # the outer layer of each bin: folds tucked inside don't pull it in
    for j in range(NY):
        if grid[j] is None: grid[j] = grid[j - 1] if j else None
    for j in range(NY - 2, -1, -1):
        if grid[j] is None: grid[j] = grid[j + 1]
    def blur(g, passes):
        g = [circ_smooth(row, 2, passes) for row in g]
        for _ in range(passes + 1):   # and along the height
            g = [[(g[max(j - 1, 0)][k] + 2 * g[j][k] + g[min(j + 1, NY - 1)][k]) / 4 for k in range(NT)] for j in range(NY)]
        return g
    grid = blur(grid, 3); clear = [[0.0] * NT for _ in range(NY)]
    trees = []
    for u in under:
        u.data.calc_loop_triangles(); trees.append(BVHTree.FromPolygons([v.co for v in u.data.vertices], [tuple(t.vertices) for t in u.data.loop_triangles]))
    for j in range(NY):
        y = y0 + j * DY
        for k in range(NT):
            a = (k + 0.5) / NT * 2 * math.pi - math.pi; d = V((math.sin(a), 0, math.cos(a))); org = V((0, y, ZC))
            for tree in trees:
                h = tree.ray_cast(org, d, 0.6); far = None
                while h[0] is not None:   # the last surface out along this ray
                    far = (h[0] - org).length; h = tree.ray_cast(h[0] + d * 0.001, d, 0.6)
                if far is not None: clear[j][k] = max(clear[j][k], far + gap)
    # the pants under the tail are lumpy: spread each clearance to its neighbours, soften it, and only then lift the profile over it,
    # so the jacket clears the lumps as one smooth surface instead of copying them
    clear = [[max(clear[jj][(k + d) % NT] for jj in range(max(j - 2, 0), min(j + 3, NY)) for d in range(-3, 4)) for k in range(NT)] for j in range(NY)]
    clear = blur(clear, 2)
    grid = blur([[max(grid[j][k], clear[j][k]) for k in range(NT)] for j in range(NY)], 1)
    # 3. untangle: the drape's folds would land on the new surface as flipped triangles (dark specks), so first spread the tail's vertices
    # evenly over the surface (smoothing their angle and height, the hem keeps its height, the chest above is held), then set their radius
    nv = len(me.vertices); nb = [[] for _ in range(nv)]
    for e in me.edges:
        a_, b_ = e.vertices; nb[a_].append(b_); nb[b_].append(a_)
    W = [min(1.0, max(0.0, (y1 - v.co.y) / 0.08)) if y0 <= v.co.y <= y1 else 0.0 for v in me.vertices]
    th = [ang(v.co) for v in me.vertices]; yy = [v.co.y for v in me.vertices]; RM = 0.2
    for _ in range(60):
        nth, nyy = list(th), list(yy)
        for i in range(nv):
            if W[i] <= 0 or not nb[i]: continue
            dth = sum((th[j] - th[i] + math.pi) % (2 * math.pi) - math.pi for j in nb[i]) / len(nb[i])
            nth[i] = th[i] + dth * 0.7 * W[i]
            if i not in hem: nyy[i] = yy[i] + (sum(yy[j] for j in nb[i]) / len(nb[i]) - yy[i]) * 0.7 * W[i]
        th, yy = nth, nyy
    n = 0
    for i, v in enumerate(me.vertices):
        c = v.co
        if W[i] <= 0: continue
        r0 = math.hypot(c.x, c.z - ZC); c.y = min(max(yy[i], y0), y1); w = min(1.0, max(0.0, (y1 - c.y) / 0.08))
        a = th[i]; k = tb(a) - 0.5; k0 = math.floor(k); t = k - k0; jf = (c.y - y0) / DY; j0 = min(int(jf), NY - 2); s = jf - j0
        g = lambda jj: grid[jj][k0 % NT] * (1 - t) + grid[jj][(k0 + 1) % NT] * t
        r = g(j0) * (1 - s) + g(j0 + 1) * s; rn = r0 + (r - r0) * w
        c.x, c.z = math.sin(a) * rn, ZC + math.cos(a) * rn; n += 1
    me.update(); print('refit_tail', o.name, n, 'verts, hem levelled to', round(med, 3))


def sleeve_tube(o, x0=0.21, x1=0.27):
    """v70: the drape hugged the sculpted deltoid and biceps, so the sleeve read as a muscular arm. A ski jacket sleeve is a loose tube:
    each sleeve vertex's distance from the arm's axis is pushed out (never in) to a smooth envelope of the drape, the largest radius
    nearby along the arm (dilated over +-7 cm, then blurred along the arm and round it), so the bulges fill and the sleeve tapers evenly.
    T-pose coordinates (runs before apose)."""
    me = o.data; NX, NA = 32, 24; X0, X1 = 0.19, 0.76
    sm = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(min(1.0, max(0.0, (v - a) / (b - a))))
    data = []
    for v in me.vertices:
        c = v.co; ax = abs(c.x); w = sm(x0, x1, ax) * sm(1.30, 1.36, c.y)
        if w <= 0: data.append(None); continue
        dy, dz = c.y - 1.479, c.z + 0.055; r = math.hypot(dy, dz); ph = math.atan2(dz, dy)
        i = min(NX - 1, max(0, int((ax - X0) / (X1 - X0) * NX))); j = int((ph + math.pi) / (2 * math.pi) * NA) % NA
        data.append((w, r, ph, i, j, 1 if c.x >= 0 else 0))
    for side in (0, 1):
        E = [[0.0] * NA for _ in range(NX)]
        for d in data:
            if d and d[5] == side: E[d[3]][d[4]] = max(E[d[3]][d[4]], d[1])
        for j in range(NA):   # empty bins: nearest filled one along the arm
            col = [E[i][j] for i in range(NX)]
            for i in range(NX):
                if col[i] == 0:
                    for k in range(1, NX):
                        for ii in (i - k, i + k):
                            if 0 <= ii < NX and col[ii] > 0: E[i][j] = col[ii]; break
                        if E[i][j] > 0: break
        dil = max(1, int(0.07 / ((X1 - X0) / NX)))
        D = [[max(E[ii][j] for ii in range(max(0, i - dil), min(NX, i + dil + 1))) for j in range(NA)] for i in range(NX)]
        for _ in range(3):
            D = [[(D[max(0, i - 1)][j] + 2 * D[i][j] + D[min(NX - 1, i + 1)][j]) / 4 for j in range(NA)] for i in range(NX)]
            D = [[(D[i][(j - 1) % NA] + 2 * D[i][j] + D[i][(j + 1) % NA]) / 4 for j in range(NA)] for i in range(NX)]
        for v, d in zip(me.vertices, data):
            if not d or d[5] != side: continue
            w, r, ph, i, j = d[:5]; t = max(r, D[i][j] * 0.97 + 0.004)
            # v84 (Kyle 11-28 "keep working on the quality of the character"): the envelope carried the shoulder's radius down the whole arm,
            # so the sleeves read as huge padded tubes. Cap it to a tapering sleeve (SLV_CAP at the shoulder -> at the cuff) and let the
            # fabric come in to it, never closer than SLV_MIN to the arm's axis (clear of the skin)
            s_ = min(1.0, max(0.0, (X0 + (i + 0.5) / NX * (X1 - X0) - 0.21) / 0.50))
            cap = (SLV_CAP[0] + (SLV_CAP[1] - SLV_CAP[0]) * s_) * SLV_K; flo = SLV_MIN[0] + (SLV_MIN[1] - SLV_MIN[0]) * s_
            t = min(t, max(cap, flo)) if SLV_CAP[0] > 0 else t; t = max(t, flo)
            nr = r + (t - r) * w; v.co.y = 1.479 + nr * math.cos(ph); v.co.z = -0.055 + nr * math.sin(ph)
    me.update(); print('sleeve_tube', sum(1 for d in data if d), 'verts')


def fill_hollows(o, pred, iters=30, rate=0.8):
    """fabric bridges the hollows of what's under it: each vertex picked by pred(co) (faded by its value) moves toward the average of its
    neighbours, but only outward along its normal, so the jacket stops showing the body's muscles (pecs, abs, biceps) without shrinking
    anywhere it sits on a high point"""
    me = o.data; n = len(me.vertices); w = [pred(v.co) for v in me.vertices]; nb = [[] for _ in range(n)]
    for e in me.edges:
        a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    moved = 0
    for it in range(iters):
        me.update(); co = [v.co.copy() for v in me.vertices]; nr = [v.normal.copy() for v in me.vertices]
        for i, v in enumerate(me.vertices):
            if w[i] <= 0 or not nb[i]: continue
            avg = sum((co[j] for j in nb[i]), V((0, 0, 0))) / len(nb[i]); d = (avg - co[i]).dot(nr[i])
            if d > 0: v.co = co[i] + nr[i] * d * rate * w[i]; moved += it == 0
    me.update(); print('fill_hollows', o.name, moved, 'verts lifted on the first pass')


def follow_outer(inner, outer, y0, y1):
    """the band of `inner` hidden under `outer` (the pants top under the jacket) takes the jacket's own skinning, blended in from y0 to y1,
    so the two layers bend together at the hips and seat instead of the thigh bones pushing the pants out through the jacket"""
    from mathutils.kdtree import KDTree
    OW = body_weights(outer); kd = KDTree(len(outer.data.vertices))
    for v in outer.data.vertices: kd.insert(v.co, v.index)
    kd.balance(); IW = body_weights(inner); n = 0
    for v in inner.data.vertices:
        if callable(y0): a_, b_ = y0(v.co), y1(v.co)
        else: a_, b_ = y0, y1
        u = min(1.0, max(0.0, (v.co.y - a_) / (b_ - a_)))
        if u <= 0: continue
        u = u * u * (3 - 2 * u); near = kd.find_n(v.co, 4); ws = [1 / (d + 1e-3) for _, _, d in near]; t = sum(ws)
        ow = {}
        for (_, j, _), wi in zip(near, ws):
            for k, x in OW[j].items(): ow[k] = ow.get(k, 0) + x * wi / t
        w = {k: IW[v.index].get(k, 0) * (1 - u) + ow.get(k, 0) * u for k in set(IW[v.index]) | set(ow)}
        for g in list(v.groups): inner.vertex_groups[g.group].remove([v.index])
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; s_ = sum(x for _, x in top) or 1
        for k, x in top:
            if x / s_ > 1e-3: (inner.vertex_groups.get(k) or inner.vertex_groups.new(name=k)).add([v.index], x / s_, 'REPLACE')
        n += 1
    print('follow_outer', inner.name, n, 'verts')


def clamp_body_weights(body):
    """keep 4 influences per vertex (glTF), renormalized"""
    names = {gr.index: gr.name for gr in body.vertex_groups}
    for v in body.data.vertices:
        gs = sorted([(gr.group, gr.weight) for gr in v.groups], key=lambda x: -x[1])
        keep = gs[:4]; t = sum(x for _, x in keep) or 1
        for gi, _ in gs[4:]: body.vertex_groups[names[gi]].remove([v.index])
        for gi, x in keep: body.vertex_groups[names[gi]].add([v.index], x / t, 'REPLACE')


def cut_lines(o, cuts):
    """crisp printed lines (zips, seams) on a decimated garment: each cut is (plane point, plane normal, pred(face centre)), and the faces
    pred picks are split along that plane, so the vertex colours that paint() puts on either side of the line change within 2 mm instead
    of smearing over a whole 2 cm triangle. The new vertices sit on the old edges, so the shape doesn't change."""
    bm = bmesh.new(); bm.from_mesh(o.data); n0 = len(bm.verts)
    for co, no, pred in cuts:
        fs = [f for f in bm.faces if pred(f.calc_center_median())]
        if not fs: continue
        es = list({e for f in fs for e in f.edges}); vs = list({v for f in fs for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=fs + es + vs, plane_co=co, plane_no=no, dist=0.0004)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(o.data); o.data.update(); print('cut_lines', o.name, len(bm.verts) - n0, 'verts added'); bm.free()


def zip_cuts():
    """the jacket's centre zip and storm flap edge, the hand pocket zips and the chest pocket zips (the lines jacket_tint draws)"""
    zb = 1.30 if STYLE == 'anorak' else JACKET_HEM + 0.05            # the anorak is a pullover: a half zip from the chest up
    front = lambda c: c.z > 0.04 and zb < c.y < 1.58 and abs(c.x) < 0.04
    cuts = [(V((x, 0, 0)), V((1, 0, 0)), front) for x in (-0.0175, -0.016, -0.0145, -0.005, -0.003, 0.003, 0.005, 0.0145, 0.016, 0.0175)]
    if STYLE == 'anorak':   # kangaroo pocket: its top zip, sides and bottom seam
        kp = lambda c: c.z > 0.03 and abs(c.x) < 0.17 and 0.97 < c.y < 1.23
        cuts += [(V((0, y, 0)), V((0, 1, 0)), kp) for y in (0.998, 1.002, 1.198, 1.200, 1.204, 1.206)]
        cuts += [(V((x, 0, 0)), V((1, 0, 0)), kp) for x in (-0.152, -0.148, 0.148, 0.152)]
    if STYLE == 'puffer':   # quilting stitch lines across the torso (the baffles between them are pushed out in quilt())
        qt = lambda c: abs(c.x) < 0.25 and JACKET_HEM + 0.02 < c.y < 1.42
        cuts += [(V((0, y + d, 0)), V((0, 1, 0)), qt) for y in quilt_lines() for d in (-0.002, 0.002)]
    for s in (1, -1):
        if STYLE in ('anorak', 'puffer'): break   # no hand or chest pocket zips on these
        hp = lambda c, s=s: c.z > 0.0 and 0.05 < c.x * s < 0.16 and abs(c.y - 0.93) < 0.03
        cuts += [(V((0, y, 0)), V((0, 1, 0)), hp) for y in (0.925, 0.927, 0.933, 0.935)]
        cp = lambda c, s=s: c.z > 0.0 and 0.06 < c.x * s < 0.11 and 1.26 < c.y < 1.42
        cuts += [(V((x * s, 0, 0)), V((1, 0, 0)), cp) for x in (0.0815, 0.0835, 0.0865, 0.0885)]
    # the sleeve top seam and the yoke seam: smeared over the big triangles they read as soft shadows along the arm and across the chest,
    # like the muscles under the jacket showing through
    sl = lambda c: abs(c.x) > 0.24 and c.y > 1.44 and abs(c.z + 0.055) < 0.03
    cuts += [(V((0, 0, z)), V((0, 0, 1)), sl) for z in (-0.059, -0.057, -0.053, -0.051)]
    yk = lambda c: 0.11 < abs(c.x) < 0.25 and abs(c.y - 1.425) < 0.03
    cuts += [(V((0, y, 0)), V((0, 1, 0)), yk) for y in (1.421, 1.423, 1.427, 1.429)]
    return cuts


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
    if co.y > line and ((ax - 0.079) / 0.012) ** 2 + ((co.y - 1.719) / 0.034) ** 2 + ((co.z + 0.009) / 0.023) ** 2 > 1: c = _mix(c, hair, (co.y - line) / 0.010)
    # brows: an arch over each eye
    bx = ax - EYE_X; by = 1.7555 + 0.004 * (1 - (bx / 0.02) ** 2)
    if co.z > 0.07 and abs(bx) < 0.024:   # soft edges: the brow thins toward its tail and fades out at the rims
        k = sstep(0.0060 + 0.0015 * (bx < 0), 0.0025, abs(co.y - by)) * sstep(0.024, 0.016, abs(bx)) * sstep(0.070, 0.078, co.z)
        c = _mix(c, (0.24, 0.18, 0.15), k)
    # lips: each lip an oval that fades at its rim (they follow the lip shapes), and a soft line between them
    if co.z > 0.080 and ax < 0.026:
        up = math.hypot(ax / 0.0205, (co.y - 1.6748) / (0.0048 * (1 - 0.35 * (ax / 0.0205) ** 2)))
        lo = math.hypot(ax / 0.0175, (co.y - 1.6660) / 0.0055)
        c = _mix(c, (0.80, 0.58, 0.55), sstep(1.15, 0.80, min(up, lo)))
        c = _mix(c, (0.46, 0.31, 0.30), sstep(0.0017, 0.0004, abs(co.y - 1.6712)) * sstep(0.0215, 0.016, ax))
    # warmth: cheeks, nose tip, ears
    for (cx, cy, cz, r, k) in ((0.046, 1.693, 0.070, 0.022, 0.07), (0.0, 1.704, 0.112, 0.012, 0.06), (0.08, 1.718, -0.006, 0.03, 0.08)):
        d = math.sqrt((ax - cx) ** 2 + (co.y - cy) ** 2 + (co.z - cz) ** 2)
        if d < r: c = tuple(x * (1 - k * (1 - d / r) * w) for x, w in zip(c, (0.2, 1.0, 1.0)))
    return c


def jacket_tint(co, n, r):
    ax = abs(co.x); arm = ax > 0.24
    if r == 0: return 0.52
    if r <= 2: return 0.70 if (co.y < JACKET_HEM + 0.05 or ax > 0.6 or co.y > 1.55) else 0.92   # hem band, cuffs, collar
    # the lines below sit on the edge loops cut_lines() adds (2 mm transitions), so they read as crisp print, not smears
    if STYLE == 'puffer' and not arm and co.y < 1.42 and any(abs(co.y - y) < 0.0022 for y in quilt_lines()): return 0.62   # stitch lines
    if STYLE == 'anorak' and not arm and co.z > 0.03:
        if 1.198 < co.y < 1.206 and ax < 0.15: return 0.35                                            # kangaroo pocket zip
        if (0.998 < co.y < 1.002 and ax < 0.15) or (0.148 < ax < 0.152 and 1.0 < co.y < 1.2): return 0.74   # pocket seams
        if co.y < 1.30 and ax < 0.0165: return 1.0                                                     # no zip below the half zip
    if not arm and co.z > 0.04 and co.y < 1.58:
        if ax < 0.0035: return 0.28                                                                    # centre zip
        if ax < 0.0150: return 0.90                                                                    # storm flap
        if ax < 0.0165: return 0.62                                                                    # the flap's edge shadow
    if STYLE in ('tall', 'shell') and not arm and co.z > 0.0 and 0.06 < ax < 0.15 and abs(co.y - 0.93) < 0.0035: return 0.45         # hand pocket zips
    if STYLE in ('tall', 'shell') and not arm and co.z > 0.0 and abs(ax - 0.085) < 0.002 and 1.28 < co.y < 1.40: return 0.45          # chest pocket zips
    if arm and abs(co.z + 0.055) < 0.0025 and co.y > 1.45: return 0.80                                # sleeve top seam (on cut_lines loops)
    if not arm and abs(co.y - 1.425) < 0.0025 and ax > 0.12: return 0.80                              # yoke seam (on cut_lines loops)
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
    tris = [tuple(t.vertices) for t in me.loop_triangles]; tree = BVHTree.FromPolygons(jv, tris)
    hit = tree.ray_cast(V((0, 1.31, -0.6)), V((0, 0, 1)))[0]; zb = hit.z if hit else -0.15   # the jacket's back at the pack's middle
    parts = []
    # v60 pack shape: a lofted body (rounded superellipse rings), wider across the shoulder blades and tapering to the hips, deepest in the
    # upper half like a loaded freeride pack, domed top and bottom (was a bevelled box). Panels, zips and binding are painted per vertex.
    Y0, Y1, RR = 1.10, 1.535, 0.035
    def prof(y):   # half width, depth at height y
        t = (y - Y0) / (Y1 - Y0)
        return 0.118 + 0.022 * math.sin(math.pi * min(1.0, t * 1.15)), 0.085 + 0.06 * math.sin(math.pi * (0.25 + 0.6 * t))
    def sup(a, d, zc, th, p=3.2):   # a point on a superellipse ring round (0, zc); th=-pi/2 is the front (-z), +pi/2 the back
        c, s_ = math.cos(th), math.sin(th)
        return (a * math.copysign(abs(c) ** (2 / p), c), zc + d / 2 * math.copysign(abs(s_) ** (2 / p), s_))
    def loft(rings, NS, name, col_fn, close_ends=True):
        bm = bmesh.new(); vr = []
        for (y, a, d, zc) in rings:
            vr.append([bm.verts.new(V((*(lambda xz: (xz[0], y, xz[1]))(sup(a, d, zc, 2 * math.pi * k / NS)),))) for k in range(NS)])
        for r0, r1 in zip(vr, vr[1:]):
            for k in range(NS): bm.faces.new((r0[k], r0[(k + 1) % NS], r1[(k + 1) % NS], r1[k]))
        if close_ends:
            for r, up in ((vr[0], False), (vr[-1], True)):
                c = bm.verts.new(sum((v.co for v in r), V((0, 0, 0))) / NS)
                for k in range(NS):
                    f = (r[k], r[(k + 1) % NS], c) if up else (r[(k + 1) % NS], r[k], c)
                    bm.faces.new(f)
        m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bf.link(bpy.data.objects.new(name, m))
        ca = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, v in enumerate(m.vertices): ca.data[i].color = (*col_fn(v.co), 1.0)
        m.color_attributes.active_color = ca
        return o
    def body_rings(grow=0.0, y0=Y0, y1=Y1, r=RR, n=34, ncap=6):
        out = []
        def ring(y, sh):
            a, d = prof(min(Y1, max(Y0, y))); a, d = a + grow - sh, d + 2 * grow - 2 * sh
            return (y, max(0.004, a), max(0.004, d), zb - 0.004 - (d - 2 * grow + 2 * sh) / 2 + 0.0)
        for k in range(ncap):   # bottom dome
            ph = -math.pi / 2 + math.pi / 2 * k / ncap; out.append(ring(y0 + r + r * math.sin(ph), r * (1 - math.cos(ph))))
        for k in range(n + 1): out.append(ring(y0 + r + (y1 - y0 - 2 * r) * k / n, 0.0))
        for k in range(1, ncap + 1):   # top dome
            ph = math.pi / 2 * k / ncap; out.append(ring(y1 - r + r * math.sin(ph), r * (1 - math.cos(ph))))
        return out
    CHAR, TOP, BASE, ZIP = (0.045, 0.048, 0.055), (0.062, 0.065, 0.074), (0.028, 0.029, 0.033), (0.012, 0.012, 0.014)
    def front_z(y): a, d = prof(y); return zb - 0.004 - d
    def body_col(c):
        a, d = prof(min(Y1, max(Y0, c.y))); front = c.z < zb - 0.004 - d * 0.55
        if c.y < Y0 + 0.045: return BASE                                              # abrasion base
        if c.y > Y1 - 0.075: return ZIP if abs(c.y - (Y1 - 0.075)) < 0.0045 else TOP   # lid panel and the zip round it
        if front and abs(abs(c.x) - (a - 0.016)) < 0.003 and c.y > 1.30: return ZIP   # the back-panel zips down the front sides
        if not front and abs(abs(c.x) - a) < 0.004: return (0.03, 0.031, 0.036)       # side seam piping
        return CHAR
    body = loft(body_rings(), 48, 'packbody', body_col); parts.append(body)
    # the shovel pocket on the front, lower half: its own little loft sunk into the body, bright so the pack reads from the chase cam
    PK = []
    for k in range(13):
        y = 1.135 + 0.20 * k / 12; e = min(1.0, k / 2, (12 - k) / 2) if 0 < k < 12 else 0.0; e = math.sin(e * math.pi / 2)
        a = 0.098 * (0.75 + 0.25 * e); dd = 0.045 * (0.3 + 0.7 * e); zf = front_z(y)
        PK.append((y, a, dd, zf + 0.012 - dd / 2))
    pk = loft(PK, 32, 'packpocket', lambda c: ZIP if abs(c.y - 1.315) < 0.004 else (0.30, 0.10, 0.03)); parts.append(pk)
    # two compression straps across the front and round the sides, a haul loop on top
    for yb in (1.26, 1.43):
        a, d = prof(yb); zc = zb - 0.004 - d / 2; NS = 24
        bm = bmesh.new(); rr = []
        for k in range(NS + 1):
            th = math.pi * (0.92 + 1.16 * k / NS)   # front arc, wrapping onto the sides
            ring_ = []
            for (dy, gr) in ((-0.011, 0.0), (0.011, 0.0), (0.011, 0.004), (-0.011, 0.004)):
                x, z = sup(a + gr + 0.0015, d + 2 * (gr + 0.0015), zc, th); ring_.append(bm.verts.new(V((x, yb + dy, z))))
            rr.append(ring_)
        for r0, r1 in zip(rr, rr[1:]):
            for j in range(4): bm.faces.new((r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]))
        bm.faces.new(rr[0][::-1]); bm.faces.new(rr[-1])
        m = bpy.data.meshes.new('compress'); bm.to_mesh(m); bm.free(); cs = bf.link(bpy.data.objects.new('compress', m)); _colour(cs, (0.02, 0.02, 0.022)); parts.append(cs)
        bk = _rbox(V((0.0, yb, sup(a, d, zc, -math.pi / 2)[1] - 0.006)), (0.036, 0.026, 0.008), 0.003, 'buckle'); _colour(bk, (0.16, 0.16, 0.17)); parts.append(bk)
    bm = bmesh.new(); rr = []
    for k in range(13):   # haul loop: a flat webbing arch over the top, front to back
        ph = math.pi * k / 12; ring_ = []
        cz = zb - 0.004 - prof(Y1 - 0.02)[1] / 2
        for (dx, rad) in ((-0.012, 0.03), (0.012, 0.03), (0.012, 0.034), (-0.012, 0.034)):
            ring_.append(bm.verts.new(V((dx, Y1 - 0.004 + rad * math.sin(ph) * 0.7, cz - rad * math.cos(ph)))))
        rr.append(ring_)
    for r0, r1 in zip(rr, rr[1:]):
        for j in range(4): bm.faces.new((r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]))
    m = bpy.data.meshes.new('haul'); bm.to_mesh(m); bm.free(); hl = bf.link(bpy.data.objects.new('haul', m)); _colour(hl, (0.02, 0.02, 0.022)); parts.append(hl)
    lid = None
    # the pack's body side hugs the jacket: anything that would sink into it sits 4 mm proud
    for o in (body,):
        for v in o.data.vertices:
            loc, nrm, idx, d = tree.find_nearest(v.co)
            if loc is None: continue
            if nrm.z > 0: nrm = -nrm
            if (v.co - loc).dot(nrm) < 0.004: v.co = loc + nrm * 0.004
    # straps: a flat band swept along a path that is projected onto the jacket surface
    def sweep(ctrl, w, th, name, col, web=False):
        pts = []
        for i in range(len(ctrl) - 1):
            p0, p1, p2, p3 = ctrl[max(0, i - 1)], ctrl[i], ctrl[i + 1], ctrl[min(len(ctrl) - 1, i + 2)]
            for k in range(8):
                t = k / 8; pts.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        pts.append(ctrl[-1])
        sp, ns = [], []
        for p in pts:   # onto the jacket's OUTER surface, cast in from outside (nearest-point could land on the inside of the shell)
            dr = (p - V((0, min(p.y, 1.40), -0.03))).normalized(); o_ = p + dr * 0.09; loc = None
            for _ in range(4):
                h = tree.ray_cast(o_, -dr, 0.3)
                if h[0] is None: break
                if h[1].dot(dr) > 0 or -h[1].dot(dr) > 0.999: loc, nrm = h[0], (h[1] if h[1].dot(dr) > 0 else -h[1]); break
                o_ = h[0] - dr * 0.001   # the far side of something (a sleeve): look past it
            if loc is None:
                loc, nrm, idx, d = tree.find_nearest(p)
                if nrm.dot(V((loc.x, 0, loc.z))) < 0: nrm = -nrm   # face outward from the torso's axis
            sp.append(loc + nrm * (0.0045 + th / 2)); ns.append(nrm)
        # the band drapes across its width: each column is cast onto the jacket's outermost surface from outside, so a wide strap
        # follows the shoulder's curve and the collar's rise instead of cutting through them as a flat plank
        nc = 7 if w > 0.03 else 3
        bm = bmesh.new(); rings = []
        for i, (p, n) in enumerate(zip(sp, ns)):
            t = (sp[min(i + 1, len(sp) - 1)] - sp[max(i - 1, 0)]).normalized(); side = t.cross(n).normalized()
            lo_, hi_ = [], []
            for j in range(nc):
                q = p + side * (j / (nc - 1) - 0.5) * w
                h = tree.ray_cast(q + n * 0.04, -n, 0.09)   # starts close: a longer cast could land on a sleeve
                base = h[0] if h[0] is not None else q - n * (0.005 + th / 2)
                lo_.append(bm.verts.new(base + n * 0.0045)); hi_.append(bm.verts.new(base + n * (0.0045 + th)))
            rings.append(lo_ + hi_[::-1])   # a closed loop: underside left to right, top right to left
        m_ = 2 * nc
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(m_): bm.faces.new((r0[j], r0[(j + 1) % m_], r1[(j + 1) % m_], r1[j]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
        m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bf.link(bpy.data.objects.new(name, m)); _colour(o, col)
        o.vertex_groups.new(name='_strap').add(list(range(len(m.vertices))), 1.0, 'REPLACE')   # straps skin from the jacket, even where they reach the pack
        if web: o.vertex_groups.new(name='_web').add(list(range(len(m.vertices))), 1.0, 'REPLACE')
        return o
    for s in (1, -1):
        up = [V((0.075 * s, 1.47, zb - 0.02)), V((0.095 * s, 1.545, -0.075)), V((0.10 * s, 1.55, 0.02)), V((0.105 * s, 1.48, 0.10)),
              V((0.105 * s, 1.36, 0.135)), V((0.11 * s, 1.24, 0.13)), V((0.125 * s, 1.17, 0.115))]
        lo = [V((0.125 * s, 1.17, 0.115)), V((0.165 * s, 1.15, 0.05)), V((0.175 * s, 1.15, -0.05)), V((0.135 * s, 1.16, zb - 0.01))]
        parts.append(sweep(up, 0.050, 0.009, 'strap', (0.022, 0.022, 0.025)))
        parts.append(sweep(lo, 0.025, 0.004, 'webbing', (0.03, 0.03, 0.033), web=True))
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
    groups = {}; sg = pack.vertex_groups.get('_strap'); wg = pack.vertex_groups.get('_web'); res = []
    for v in pack.data.vertices:
        c = v.co
        strap = sg is not None and any(g.group == sg.index for g in v.groups)
        if c.z < zb + 0.01 and abs(c.x) < 0.15 and not strap:
            w = {'Spine2': 0.55, 'Spine1': 0.30, 'Spine': 0.15} if c.y < 1.46 else {'Spine2': 0.8, 'Spine1': 0.2}
        else:   # the exact point of the jacket under it (barycentric on its triangle), so the strap moves in lockstep with the cloth
            w = {}; loc, nrm, idx, d = tree.find_nearest(c)
            if loc is not None:
                tri = tris[idx]; a_, b_, c_ = (jv[k] for k in tri)
                n0 = (b_ - a_).cross(c_ - a_); ar = n0.length or 1e-12
                bc = [((c_ - b_).cross(loc - b_)).dot(n0) / ar ** 2, ((a_ - c_).cross(loc - c_)).dot(n0) / ar ** 2]; bc.append(1 - bc[0] - bc[1])
                for k, bw in zip(tri, bc):
                    for g in me.vertices[k].groups:
                        n = names[g.group]
                        if n.startswith('Hem') or g.weight < 1e-4: continue
                        w[n] = w.get(n, 0) + g.weight * max(0.0, bw)
            if not w:
                for co, i, d in kd.find_n(c, 4):
                    for g in me.vertices[i].groups:
                        n = names[g.group]
                        if n.startswith('Hem') or g.weight < 1e-4: continue
                        w[n] = w.get(n, 0) + g.weight / (d + 0.003)
        t = sum(w.values()) or 1.0; res.append({n: x / t for n, x in w.items()})
    # the hip webbing is a stiff band: copied point for point from the jacket it kinked into a zig-zag wherever the jacket folds at the
    # side (carving, tucking). Its weights are smoothed along its own length, so it bends in one sweep over the folds
    web = [wg is not None and any(g.group == wg.index for g in v.groups) for v in pack.data.vertices]
    nb = [[] for _ in pack.data.vertices]
    for e in pack.data.edges:
        a_, b_ = e.vertices
        if web[a_] and web[b_]: nb[a_].append(b_); nb[b_].append(a_)
    for it in range(int(os.environ.get('WEB_IT', 60))):
        new = list(res)
        for i in range(len(res)):
            if not nb[i]: continue
            acc = {k: x * 0.5 for k, x in res[i].items()}; k2 = 0.5 / len(nb[i])
            for j in nb[i]:
                for k, x in res[j].items(): acc[k] = acc.get(k, 0) + x * k2
            new[i] = acc
        res = new
    for v, w in zip(pack.data.vertices, res):
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; t = sum(x for _, x in top) or 1.0
        for n, x in top:
            g = groups.get(n) or pack.vertex_groups.get(n) or pack.vertex_groups.new(name=n); groups[n] = g
            g.add([v.index], x / t, 'REPLACE')
    if sg is not None: pack.vertex_groups.remove(sg)
    if wg is not None: pack.vertex_groups.remove(wg)
    print('pack tris', bf.tris(pack))
    return pack


# ------------------------------------------------------------------ helmet and goggles
# A ski helmet (hard shell with a face opening that drops behind the goggles at the temples, over the ears, vent recesses, ear pads)
# and goggles (a frame whose foam is fitted to this face by raycasting, a wrap lens in two styles, a strap round the helmet).
# All rigid on the Head bone. Colours are multipliers: the helmet's white takes the customizer's helmet colour.
HEL_C, HEL_R = V((0, 1.740, -0.010)), V((0.101, 0.118, 0.124))   # shell outer surface (ellipsoid)
GOG_Y, GOG_HW, GOG_HH = 1.731, 0.086, 0.031                        # goggle outline: centre height, half width, half height
GOG_A, GOG_B, GOG_ZF, GOG_C = 0.098, 0.100, 0.125, 0.16            # goggle front surface: wrap half width, depth, front z, vertical radius


def _hel_pt(th, ph, grow=0.0):
    return V((HEL_C.x + (HEL_R.x + grow) * math.sin(th) * math.sin(ph), HEL_C.y + (HEL_R.y + grow) * math.cos(th),
              HEL_C.z + (HEL_R.z + grow) * math.sin(th) * math.cos(ph)))


def _hel_edge(ph):
    """rim height round the head (ph = 0 in front): above the goggles in front, a steep drop behind their ends, over the ears, the nape"""
    a = abs(math.degrees(math.atan2(math.sin(ph), math.cos(ph))))
    K = [(0, 1.768), (40, 1.766), (57, 1.761), (61, 1.745), (66, 1.704), (75, 1.680), (95, 1.666), (125, 1.670), (155, 1.677), (180, 1.680)]
    for (a0, y0), (a1, y1) in zip(K, K[1:]):
        if a <= a1:
            u = (a - a0) / (a1 - a0); u = u * u * (3 - 2 * u); return y0 + (y1 - y0) * u
    return K[-1][1]


def _gog_front(x, y, sph=1.0):
    """z of the goggle front surface (a wrap round the face, curved a little top to bottom too)"""
    q = 1 - (x / GOG_A) ** 2 - sph * ((y - GOG_Y) / GOG_C) ** 2
    return GOG_ZF - GOG_B + GOG_B * math.sqrt(max(q, 0.0))


def _gog_outline(hw, hh, n=72):
    """front-view outline (x, y): a rounded rectangle with a notch over the nose"""
    out = []
    for i in range(n):
        t = 2 * pi * i / n; c, s = math.cos(t), math.sin(t)
        x = hw * math.copysign(abs(s) ** (2 / 3.4), s); y = GOG_Y + hh * math.copysign(abs(c) ** (2 / 3.4), c)
        if c < 0 and abs(x) < 0.026: y += 0.015 * (1 - (x / 0.026) ** 2) ** 1.6   # nose notch (bottom middle)
        out.append((x, y))
    return out


def _face_paint(o, fn):
    """per-corner colour from fn(face centre, face normal) -> (r, g, b): crisp edges between parts"""
    me = o.data; ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        col = fn(p.center, p.normal)
        for li in p.loop_indices: ca.data[li].color = (*col, 1.0)
    me.color_attributes.active_color = ca


def make_gear(body):
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); tree = BVHTree.FromObject(body, dg)
    # ---- helmet shell: rows from the crown down to the rim, every column ending exactly on the rim curve
    NPH, NT = 72, 20
    bm = bmesh.new(); top = bm.verts.new(_hel_pt(0, 0)); rows = []
    for j in range(1, NT + 1):
        row = []
        for i in range(NPH):
            ph = 2 * pi * i / NPH; the = math.acos(max(-1, min(1, (_hel_edge(ph) - HEL_C.y) / HEL_R.y)))
            row.append(bm.verts.new(_hel_pt(the * (j / NT) ** 0.9, ph)))
        rows.append(row)
    for i in range(NPH): bm.faces.new((top, rows[0][i], rows[0][(i + 1) % NPH]))
    for a, b2 in zip(rows, rows[1:]):
        for i in range(NPH): k = (i + 1) % NPH; bm.faces.new((a[i], b2[i], b2[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hel = bf._new('BFHelmet', bm, None)
    so = hel.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.016; so.offset = -1.0; so.use_rim = True; so.use_even_offset = True
    bv = hel.modifiers.new('bv', 'BEVEL'); bv.width = 0.0035; bv.segments = 1; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(50)
    bf.apply_mods(hel)
    # vent recesses: two over the forehead, two behind; slots running front to back, half the shell deep
    for ph, th, L in ((0.30, 0.55, 0.050), (-0.30, 0.55, 0.050), (pi - 0.32, 0.62, 0.042), (pi + 0.32, 0.62, 0.042)):
        c = _hel_pt(th, ph); n = (c - _hel_pt(th, ph, -0.01)).normalized()
        along = (_hel_pt(th + 0.05, ph) - _hel_pt(th - 0.05, ph)).normalized(); side = along.cross(n).normalized()   # right-handed (side, along, n): a mirrored cutter turns inside out and cuts nothing
        cut = _rbox(V((0, 0, 0)), (0.008, L, 0.012), 0.0032, 'vent')
        M4 = Matrix.Identity(4); M4.col[0] = (*side, 0); M4.col[1] = (*along, 0); M4.col[2] = (*n, 0); M4.col[3] = (*(c - n * 0.002), 1)
        cut.data.transform(M4)
        bo = hel.modifiers.new('cut', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cut; bo.solver = 'EXACT'
        bf.apply_mods(hel); bpy.data.objects.remove(cut)
    # ear pads: soft fleece under the shell over each ear, showing below the rim
    pads = []
    for sx in (1, -1):
        pads.append(ellipsoid((0.079 * sx, 1.682, -0.012), (0.010, 0.026, 0.032), V((0, 0, 1)), name='earpad'))
        _face_paint(pads[-1], lambda c, n: (0.10, 0.10, 0.11))

    def hel_col(c, n):
        q = V(((c.x - HEL_C.x) / HEL_R.x, (c.y - HEL_C.y) / HEL_R.y, (c.z - HEL_C.z) / HEL_R.z)).length
        if q < 0.975: return (0.13, 0.13, 0.14)                                       # liner inside, rim, vent floors
        return (1.0, 1.0, 1.0)
    _face_paint(hel, hel_col); hel = bf.join([hel] + pads, 'BFHelmet')
    # ---- goggles: outer and inner outline; front on the wrap surface, back pressed to the face (raycast) with foam
    def contact(x, y):
        f = V((x, y, _gog_front(x, y)))
        d = (V((0, y, -0.01)) - f); d.y = 0; d.normalize()
        hit = tree.ray_cast(f - d * 0.02, d, 0.2)
        if hit[0] is None or (hit[0] - f).length > 0.036: return f + d * 0.030
        return hit[0] - d * 0.0035
    OUT = _gog_outline(GOG_HW, GOG_HH); INN = _gog_outline(GOG_HW - 0.009, GOG_HH - 0.0075)
    fo = [V((x, y, _gog_front(x, y) + 0.0015)) for x, y in OUT]; bo_ = [contact(x, y) for x, y in OUT]
    fi = [V((x, y, _gog_front(x, y) + 0.0015)) for x, y in INN]; bi = [contact(x, y) for x, y in INN]
    # the frame's front lip rolls round to the lens: a mid ring a touch forward
    mid = [(a + b2) / 2 + V((0, 0, 0.0025)) for a, b2 in zip(fo, fi)]
    gog = bf.loft([fo, bo_, bi, fi, mid, fo], None, cap0=False, cap1=False, name='BFGoggles')
    # strap: from the frame ends round the back of the helmet, over its surface
    sb = bmesh.new(); SR = []
    a0 = math.atan2(GOG_HW - 0.003, _gog_front(GOG_HW - 0.003, GOG_Y) - HEL_C.z)
    NS = 64
    for j, hy in enumerate((-0.0175, 0.0175)):
        ring = []
        for i in range(NS + 1):
            ph = a0 + (2 * pi - 2 * a0) * i / NS; y = GOG_Y + 0.002 + hy
            the = math.acos(max(-1, min(1, (y - HEL_C.y) / (HEL_R.y + 0.004))))
            ring.append(sb.verts.new(_hel_pt(the, ph, 0.0045)))
        SR.append(ring)
    for i in range(NS): sb.faces.new((SR[0][i], SR[0][i + 1], SR[1][i + 1], SR[1][i]))
    bmesh.ops.recalc_face_normals(sb, faces=sb.faces)
    st = bf._new('strap', sb, None)
    so = st.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.0028; so.offset = 0.0
    clip = _rbox(_hel_pt(math.acos((GOG_Y - HEL_C.y) / HEL_R.y), pi, 0.007), (0.034, 0.022, 0.006), 0.0025, 'clip')   # strap clip on the back
    gog = bf.join([gog, st, clip], 'BFGoggles')

    def gog_col(c, n):
        if abs(c.x) > GOG_HW + 0.004 or c.z < 0.0:                       # strap: dark with two pale woven lines near its edges
            e = abs(c.y - (GOG_Y + 0.002))
            return (0.55, 0.57, 0.60) if 0.010 < e < 0.0135 else (0.06, 0.06, 0.07)
        if c.z < _gog_front(min(abs(c.x), GOG_A * 0.999), c.y) - 0.006: return (0.20, 0.20, 0.21)   # foam against the face
        return (0.05, 0.05, 0.055)                                          # frame
    _face_paint(gog, gog_col)
    # lenses: the cylinder style sits flush in the frame, the spherical one bulges out
    lenses = []
    for nm, bulge in (('BFLensCyl', 0.0), ('BFLensSph', 0.0075)):
        lb = bmesh.new(); ctr = lb.verts.new((0, GOG_Y, _gog_front(0, GOG_Y) + bulge)); R2 = []
        RL = _gog_outline(GOG_HW - 0.004, GOG_HH - 0.003)
        for k in range(1, 9):
            u = k / 8; ring = []
            for x, y in RL:
                xx, yy = x * u, GOG_Y + (y - GOG_Y) * u
                ring.append(lb.verts.new((xx, yy, _gog_front(xx, yy) + bulge * (1 - u * u))))
            R2.append(ring)
        n = len(RL)
        for i in range(n): lb.faces.new((ctr, R2[0][i], R2[0][(i + 1) % n]))
        for a, b2 in zip(R2, R2[1:]):
            for i in range(n): k = (i + 1) % n; lb.faces.new((a[i], b2[i], b2[k], a[k]))
        bmesh.ops.recalc_face_normals(lb, faces=lb.faces)
        for f in lb.faces:
            if f.normal.z < 0: f.normal_flip()
        lo = bf._new(nm, lb, None); lenses.append(lo)
    hel.data.materials.append(bf.mat('HelmetM', (0.9, 0.92, 0.95), 0.35))
    gog.data.materials.append(bf.mat('GogM', (1, 1, 1), 0.6))
    for lo in lenses: lo.data.materials.append(bf.mat('LensM', (0.9, 0.45, 0.1), 0.05, metal=0.6))
    for o in [hel, gog] + lenses:
        for p in o.data.polygons: p.use_smooth = True
    print('gear tris', [(o.name, bf.tris(o)) for o in [hel, gog] + lenses])
    return [hel, gog] + lenses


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
    # Fix list 1.6.4: shrink it losslessly (meshopt, every vertex bit-exact) with tools/models/compress.mjs --lossless.
    # Needs node and `cd tools/models && npm ci`; without them the file stays uncompressed (still loads), so run it by hand then.
    import subprocess
    tool = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'compress.mjs')
    try:
        subprocess.run(['node', tool, '--lossless', path], check=True)
    except Exception as e:
        print('WARNING rider not compressed (%s): run node tools/models/compress.mjs --lossless %s' % (e, path))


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


def quilt_lines():
    """puffer stitch heights: every 9.5 cm from just above the hem to the chest"""
    return [JACKET_HEM + 0.035 + 0.095 * i for i in range(8) if JACKET_HEM + 0.035 + 0.095 * i < 1.40]


def quilt(o, amp=0.011):
    """puffer baffles: push the fabric out between the stitch lines (torso: horizontal bands, sleeves: rings round the arm), in along them"""
    me = o.data; me.update(); L = quilt_lines(); n = 0
    for v in me.vertices:
        c = v.co; ax = abs(c.x)
        if ax > 0.24 and c.y > 1.30:                       # sleeve (T-pose): rings every 8.5 cm along the arm
            u = (ax - 0.24) / 0.085; w = min(1.0, max(0.0, (0.70 - ax) / 0.04))
        elif ax < 0.26 and JACKET_HEM + 0.01 < c.y < 1.42:   # torso: between the stitch lines
            k = [y for y in L if y <= c.y]; lo = k[-1] if k else JACKET_HEM; hi = next((y for y in L if y > c.y), lo + 0.095)
            u = (c.y - lo) / max(hi - lo, 1e-3); w = min(1.0, (c.y - JACKET_HEM) / 0.03, (1.42 - c.y) / 0.03)
        else: continue
        f = abs(math.sin(math.pi * (u % 1.0))) ** 0.55
        c += v.normal * (amp * f - 0.002) * w; n += 1
    me.update(); print('quilt', o.name, n, 'verts')


def make_hood_up():
    """v91 hood up: a roomy hood pulled over the helmet (how freeriders wear it in a storm), face opening round the goggles, a stiff peak,
    the neck running down into the collar. Rides the head bone (its lowest rows ease onto the neck in the game's skinning)."""
    G = 0.022; rows = []; NPH = 56
    for j in range(0, 19):
        t = j / 18
        if t <= 0.72:   # over the helmet: its ellipsoid grown by G (a little looser at the back), crown to below the ears
            th = math.radians(4 + 116 * t / 0.72)
            rr = [_hel_pt(th, 2 * pi * i / NPH, G + 0.012 * max(0.0, -math.cos(2 * pi * i / NPH))) for i in range(NPH)]
        else:           # the neck of the hood narrowing into the collar
            u = (t - 0.72) / 0.28; y = 1.668 - 0.12 * u
            rr = [V((math.sin(2 * pi * i / NPH) * (0.118 - 0.012 * u), y, -0.028 + math.cos(2 * pi * i / NPH) * (0.128 - 0.004 * u) - 0.02 * u)) for i in range(NPH)]
        rows.append(rr)
    bm = bmesh.new(); VV = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b2 in zip(VV, VV[1:]):
        for i in range(NPH): k = (i + 1) % NPH; bm.faces.new((a[i], b2[i], b2[k], a[k]))
    # face opening: an oval round the goggles and mouth
    dead = [f for f in bm.faces if (lambda c: c.z > 0.02 and (c.x / 0.094) ** 2 + ((c.y - 1.700) / 0.100) ** 2 < 1.0)(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ho = bf._new('BFHoodUp', bm, None)
    for _ in range(2):
        sd = ho.modifiers.new('sd', 'SUBSURF'); sd.levels = 1
    so = ho.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.007; so.offset = -1.0; so.use_rim = True
    bf.apply_mods(ho)
    # peak: the opening's top edge stands out a little, the sides roll back
    for v in ho.data.vertices:
        c = v.co
        if c.z > 0.05 and c.y > 1.74: c.z += 0.012 * min(1.0, (c.y - 1.74) / 0.04)
    bf.decimate_to(ho, 3000); bf.box_uv(ho)
    for p_ in ho.data.polygons: p_.use_smooth = True
    paint(ho, lambda co, n, r: 0.70 if r <= 1 else (0.92 if abs(co.x) < 0.004 and co.z < 0 else 1.0))   # rim band, back seam
    ho.data.materials.append(bf.mat('JacketM', (0.12, 0.30, 0.45), 0.8))
    print('hood up tris', bf.tris(ho)); return ho


GLV_CUFF, GLV_WRIST = 0.600, 0.722      # v91 gauntlet: open cuff end and wrist (T-pose x)
GLV_RINGS = [(0.778, 0.026, 0.046), (0.765, 0.040, 0.056), (0.750, 0.062, 0.067), (0.735, 0.068, 0.070), (0.70, 0.070, 0.072),
             (0.665, 0.072, 0.074), (0.635, 0.075, 0.077), (0.615, 0.073, 0.075), (GLV_CUFF, 0.066, 0.068)]   # cinched shut on the sleeve at the cuff   # (x, half height, half width) round the forearm axis


def tuck_sleeves(jk, gap=0.012):
    """the sleeve end goes inside the gauntlet: from just inside the cuff to the hand, pull the sleeve in to the gauntlet's radius minus gap
    (in the chest cam the sleeve's edge stood out past the gauntlet and its cuff showed as a hoop sticking out of the sleeve)"""
    AY, AZ = 1.479, -0.058; xs = [r[0] for r in GLV_RINGS][::-1]; n = 0
    def rad(x):
        R = GLV_RINGS[::-1]
        for (x0, a0, b0), (x1, a1, b1) in zip(R, R[1:]):
            if x0 <= x <= x1: t = (x - x0) / (x1 - x0); return min(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t)
        return None
    for v in jk.data.vertices:
        ax = abs(v.co.x)
        if ax < GLV_CUFF + 0.025 or v.co.y < 1.35: continue
        R = rad(min(ax, 0.77)); d = V((0, v.co.y - AY, v.co.z - AZ)); r0 = d.length
        if R is None or r0 < 1e-5: continue
        k = sstep(GLV_CUFF + 0.025, GLV_CUFF + 0.06, ax); rt = min(r0, R - gap)
        r = r0 + (rt - r0) * k
        if r < r0: v.co.y, v.co.z = AY + d.y / r0 * r, AZ + d.z / r0 * r; n += 1
    jk.data.update(); print('tuck_sleeves', jk.name, n)


def make_gloves(b):
    """v91 Blender gauntlet gloves (the game grew them off the skin before: thin, with the cuffs stretching into blades in the chest cam).
    The body's hands and forearms are copied and grown out: insulated fingers (6 mm, the gaps between them filled a little), a padded back of
    the hand, and a gauntlet cuff that flares over the jacket sleeve's end to GLV_CUFF, with a cinch strap, a leather palm and seams."""
    import bmesh as _bm
    from mathutils.kdtree import KDTree
    g = b.copy(); g.data = b.data.copy(); bpy.context.scene.collection.objects.link(g); g.name = g.data.name = 'BFGloves'
    g.modifiers.clear(); g.vertex_groups.clear()
    for a_ in list(g.data.color_attributes): g.data.color_attributes.remove(a_)
    g.data.materials.clear()
    bm = _bm.new(); bm.from_mesh(g.data)
    dead = [v for v in bm.verts if abs(v.co.x) < GLV_CUFF - 0.01 or v.co.y < 1.30]
    _bm.ops.delete(bm, geom=dead, context='VERTS'); bm.to_mesh(g.data); bm.free()
    # keep the hand (from just past the wrist): the gauntlet is its own clean tube, so its cuff edge is a smooth ring (grown off the
    # body's forearm the cut edge followed the skin triangles and rolled into a sawtooth of flaps)
    bm = _bm.new(); bm.from_mesh(g.data)
    dead = [v for v in bm.verts if abs(v.co.x) < GLV_WRIST + 0.03]
    _bm.ops.delete(bm, geom=dead, context='VERTS'); bm.normal_update()
    for v in bm.verts:                  # insulation along the normal, more on the back of the hand
        n = v.normal; back = max(0.0, n.y)
        v.co += n * (0.0055 + 0.004 * back * sstep(0.84, 0.80, abs(v.co.x)))
    bm.to_mesh(g.data); bm.free()
    AY, AZ = 1.479, -0.058
    # gauntlet rings (x, half height, half width): hugging the hand, then over the sleeve's end (which reaches 0.735 at 6.2 cm) to the cuff
    GR = GLV_RINGS
    tubes = []
    for sx in (1, -1):
        rings = []
        for x, ry, rz in GR:
            rings.append([V((x * sx, AY + ry * math.sin(2 * pi * k / 36) - 0.004 * (x > 0.76), AZ + rz * math.cos(2 * pi * k / 36))) for k in range(36)])
        t = bf.loft(rings, None, cap0=False, cap1=False, name='gaunt')
        for f in t.data.polygons:       # outward normals
            c = f.center
            if V((0, c.y - AY, c.z - AZ)).dot(f.normal) < 0: f.flip()
        t.data.update(); tubes.append(t)
        sub = t.modifiers.new('sd', 'SUBSURF'); sub.levels = 1; bf.apply_mods(t)
    g = bf.join([g] + tubes, 'BFGloves'); g.data.name = 'BFGloves'
    hem_roll(g, depth=0.012, inset=0.004)
    bf.decimate_to(g, 7000); bf.box_uv(g)
    for p_ in g.data.polygons: p_.use_smooth = True

    def gtint(co, n, r):
        ax = abs(co.x)
        if r <= 1: return 0.45                                                     # cuff rim
        if abs(ax - (GLV_CUFF + 0.035)) < 0.009: return 0.30                       # cinch strap
        if abs(ax - (GLV_CUFF + 0.047)) < 0.003 and n.y > 0: return 0.55           # strap buckle edge
        if ax > GLV_WRIST + 0.02 and n.y < -0.35: return 0.62                      # leather palm (palm faces down in the T-pose)
        if ax > GLV_WRIST + 0.02 and abs(n.y) < 0.35 and ax < 0.84: return 0.78    # palm wrap round the sides
        if abs(ax - (GLV_WRIST + 0.03)) < 0.003: return 0.70                       # wrist seam
        return 1.0
    paint(g, gtint)
    g.data.materials.append(bf.mat('GlovesM', (0.05, 0.05, 0.06), 0.7))
    print('gloves tris', bf.tris(g)); return g


def copy_weights(g, body):
    """skin a close-fitting piece (the gloves) with the weights of the nearest body vertices (inverse-distance mix of 4)"""
    from mathutils.kdtree import KDTree
    W = body_weights(body); kd = KDTree(len(body.data.vertices))
    for v in body.data.vertices: kd.insert(v.co, v.index)
    kd.balance()
    for v in g.data.vertices:
        near = kd.find_n(v.co, 4); ws = [1 / (d + 1e-3) for _, _, d in near]; t = sum(ws); w = {}
        for (_, j, _), wi in zip(near, ws):
            for k, x in W[j].items(): w[k] = w.get(k, 0) + x * wi / t
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]; s_ = sum(x for _, x in top) or 1
        for k, x in top:
            if x / s_ > 1e-3: (g.vertex_groups.get(k) or g.vertex_groups.new(name=k)).add([v.index], x / s_, 'REPLACE')
    print('copy_weights', g.name, len(g.data.vertices))


def jacket_variant(style, b, pa, NF):
    """drape and finish one jacket style over the body and the widest pants (T-pose coordinates, before apose)"""
    global STYLE, JACKET_HEM, SLV_K
    STYLE = style; JACKET_HEM, ease, sl = JSTY[style]; SLV_K = sl
    jk = jacket_volume(ease, sl)
    drape(jk, [b, pa], lambda c: 1.0 if c.y > 1.43 and abs(c.x) < 0.32 else (0.5 if c.y > 1.40 and abs(c.x) < 0.30 else 0.0), NF, shrink=0.05, bend=0.12)
    # the sleeves crumple into small facets in the T-pose drape; they show once the arms come down
    smooth_region(jk, b, lambda c: min(1.0, max(0.0, (abs(c.x) - 0.19) / 0.06)) * min(1.0, max(0.0, (c.y - 1.22) / 0.06)), 20)
    if os.environ.get('TUBE', '1') == '1': sleeve_tube(jk)   # v70: sleeves as loose tubes, not hugging the deltoid and biceps
    tuck_sleeves(jk)
    # the torso above the tail crumples too, worst at the sides under the arms where the pack's hip webbing runs: a lighter pass
    smooth_region(jk, b, lambda c: min(1.0, max(0.0, (c.y - 1.02) / 0.06)) * min(1.0, max(0.0, (0.24 - abs(c.x)) / 0.04)) * min(1.0, max(0.0, (1.50 - c.y) / 0.05)), 8)
    # the drape hugs the sculpted body, so pecs, abs, shoulder blades and biceps showed through the jacket: let the fabric bridge them
    fill_hollows(jk, lambda c: min(1.0, max(0.0, (c.y - 1.12) / 0.08)) * min(1.0, max(0.0, (1.58 - c.y) / 0.04)), int(os.environ.get("FH_IT", 250)))
    refit_tail(jk, [b, pa], y0=JACKET_HEM + 0.005)
    if style == 'puffer': quilt(jk)
    hem_roll(jk)
    bf.decimate_to(jk, 11000 if style == 'tall' else 9500); bf.box_uv(jk)
    for p_ in jk.data.polygons: p_.use_smooth = True
    jk.name = jk.data.name = JNAME[style]
    cut_lines(jk, zip_cuts())   # the zips were blurry dark smears: 2 cm triangles can't hold a 1 cm line in vertex colour
    paint(jk, jacket_tint)
    jk.data.materials.append(bf.mat('JacketM', (0.12, 0.30, 0.45), 0.8))
    STYLE, JACKET_HEM, SLV_K = 'tall', JSTY['tall'][0], 1.0
    return jk


def pants_drape(fit, b, NF):
    pa = pants_volume(PSTY[fit])
    drape(pa, [b], lambda c: 1.0 if c.y > PANTS_TOP - 0.05 else 0.0, NF, shrink=0.04, bend=0.15)
    return pa


def pants_finish(fit, pa, b):
    tuck_under(pa, 0.89, 1.075, 0.016, body=b)   # v90: from above the shortest jacket's hem (puffer 0.86); the pants top is hidden under the jacket: pull it in (to 3 mm off the skin) so hips and seat can't push it through
    if os.environ.get('LEVEL_HEM', '0') == '1': level_hem(pa)   # v84 experiment: levelled pant hems (decimation still ruffles them; off by default)
    hem_roll(pa); bf.decimate_to(pa, 9000 if fit == 'regular' else 8000); bf.box_uv(pa)
    for p_ in pa.data.polygons: p_.use_smooth = True
    pa.name = pa.data.name = PNAME[fit]; paint(pa, pants_tint)
    pa.data.materials.append(bf.mat('PantsM', (0.18, 0.18, 0.2), 0.85))
    return pa


def build(previews=True):
    t0 = time.time()
    bf.reset(7)
    b = build_body(); retopo_body(b, 18000); bf.box_uv(b); paint_rgb(b, body_tint)
    b.data.materials.append(bf.mat('Skin', (0.72, 0.52, 0.42), 0.55))
    print('body', bf.tris(b), round(time.time() - t0, 1), 's')
    NF = 24 if FAST else 36
    fits = [f for f in ('regular', 'slim', 'baggy') if f in os.environ.get('FITS', 'regular,slim,baggy')]
    styles = [x for x in ('tall', 'shell', 'anorak', 'puffer') if x in os.environ.get('STYLES', 'tall,shell,anorak,puffer')]
    PA = {f: pants_drape(f, b, NF) for f in fits}; pa = PA['regular']; pw = PA.get('baggy', pa)   # the widest pants: every jacket clears them
    # the jackets drape over a copy of the raw (untucked, undecimated) widest pants: over the finished ones (tucked top, rolled hems,
    # 2 cm decimated triangles) the cloth caught and rode up to the waist at full resolution
    col = pw.copy(); col.data = pw.data.copy(); bpy.context.scene.collection.objects.link(col)
    for f in fits: pants_finish(f, PA[f], b)
    JK = {st: jacket_variant(st, b, col, NF) for st in styles}; jk = JK['tall']
    bpy.data.objects.remove(col)
    hood = make_hood_up()
    gl = make_gloves(b)
    ey = eyes(); gear = make_gear(b)
    apose([b, gl] + list(JK.values()))   # v70: bind in an A-pose (after the drape, cuts and paint, which all work in T-pose coordinates)
    arm = build_rig(); skin_auto(b, arm); clamp_body_weights(b)
    add_hem_bones(arm)
    for j_ in JK.values(): separate(j_, pw, 0.03)   # the jacket tail sits a clear layer outside the pants, so skinning can't push the pants through it
    for p_ in PA.values(): garment_weights(p_, b, 'pants')
    copy_weights(gl, b)
    for j_ in JK.values(): garment_weights(j_, b, 'jacket', under=pw)
    # at the back the tail hangs over the seat from the chains while the thigh bones swing the seat out: there the pants under it follow
    # the jacket right down to its hem, or the seat showed through as a dark patch above the hem when standing
    bk = lambda c: (lambda t: t * t * (3 - 2 * t))(min(1.0, max(0.0, -math.cos(math.atan2(c.x, c.z + 0.02)) / 0.6)))
    for p_ in PA.values(): follow_outer(p_, jk, lambda c: 0.90 - 0.08 * bk(c), lambda c: 0.98 - 0.10 * bk(c))
    pk = make_pack(jk)
    for o in list(JK.values()) + list(PA.values()) + [pk, gl]:
        o.parent = arm; md = o.modifiers.new('arm', 'ARMATURE'); md.object = arm
    # hood up: rigid on the head, its neck rows ease onto Neck and Spine2 so turning the head doesn't tear it off the collar
    hood.parent = arm; md = hood.modifiers.new('arm', 'ARMATURE'); md.object = arm
    gH, gN, gS = (hood.vertex_groups.new(name=n) for n in ('Head', 'Neck', 'Spine2'))
    for v in hood.data.vertices:
        u = min(1.0, max(0.0, (1.64 - v.co.y) / 0.09))
        gH.add([v.index], 1 - u, 'REPLACE')
        if u > 0: gN.add([v.index], u * 0.7, 'REPLACE'); gS.add([v.index], u * 0.3, 'REPLACE')
    for o in [ey] + gear:   # eyes, helmet, goggles and lenses ride the head bone rigidly
        o.vertex_groups.new(name='Head').add(list(range(len(o.data.vertices))), 1.0, 'REPLACE'); o.parent = arm
        md = o.modifiers.new('arm', 'ARMATURE'); md.object = arm
    print('rigged', round(time.time() - t0, 1), 's')
    export_rider([b, ey] + list(JK.values()) + list(PA.values()) + [pk, hood, gl] + gear, arm, os.path.join(OUTDIR, 'bf_rider.json'))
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
    build(previews=os.environ.get('NOPREV') != '1')
