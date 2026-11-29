# Detachable quad chair (original design) for Baldy Freeride: an outboard grip clamped on the rope, a square-tube hanger that leaves
# the grip on the outboard side (clear of the tower's sheave wheels and cable catchers), slants back in and comes down behind the
# backrest, a tube frame, four padded seats + backrests, armrests, and the restraint bar lowered with its footrests.
# Run: Blender -b -P tools/blender/make_lift_chair.py   ->  lift/lift_chair(.gltf|.json) + _lod1 + lift/preview/lift_chair*.png
# Six-seat detachable (Seattle Ridge, the new Lookout Express): NSEAT=6 Blender -b -P ... -> lift/lift_chair6.json + _lod1.
# Same seat pitch (0.59 m) and seat heights; the frame widens with the seat count (half width 1.2 m quad, 1.79 m six).
# Game axes, chair-local: +Y up, +Z = the way the chair travels (riders face it), grip at the origin = the rope's centre.
# The hanger is on +X ("outboard"); 24_lifts draws a mirrored copy where the outboard side is -X for that lift.
# Seat positions match 59_lift_ride (LSEATX +-0.295/+-0.885, seat pad top y -2.50, ankles over the footrest at y -2.80, z 0.42).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import bf_common

reset(31)
bf_common.OUT = os.path.join(bf_common.ROOT, 'lift')
NSEAT = int(os.environ.get('NSEAT', '4'))
SEATX = tuple(round((i - (NSEAT - 1) / 2) * 0.59, 3) for i in range(NSEAT))   # quad: +-0.295, +-0.885
HW = round(1.2 + (NSEAT - 4) * 0.295, 3)          # frame half width (side frames, armrests)
STRUTX = tuple(round((i - (NSEAT - 2) / 2) * 0.59, 3) for i in range(NSEAT - 1))   # between seats
PAD_Y = -2.50          # seat pad top
GRIP = mat('Grip', (0.10, 0.10, 0.11), 0.5, 0.7)
STEEL = mat('Steel', (0.35, 0.37, 0.40), 0.45, 0.85)
PAD = mat('SeatPad', (0.08, 0.16, 0.32), 0.7)
RUB = mat('Rubber', (0.03, 0.03, 0.03), 0.9)

P = []
# ---- grip: body beside the rope on the outboard side, a jaw over the rope's top, guide wheels + spring stack on top (terminal rails)
P.append(box((0.16, 0.2, 0.46), (0.19, 0.03, 0), GRIP, bev=0.02))
P.append(box((0.14, 0.04, 0.3), (0.07, 0.055, 0), GRIP, bev=0.01))                 # moving jaw over the rope
P.append(box((0.03, 0.055, 0.3), (0.06, 0.03, 0), GRIP, bev=0.006))                 # fixed jaw on the rope's upper outboard side
P.append(box((0.12, 0.12, 0.2), (0.2, 0.17, 0), GRIP, bev=0.015))                  # spring stack
for z in (-0.17, 0.17):
    P.append(cyl(0.055, 0.04, (0.27, 0.2, z), RUB, axis='x', verts=14, bev=0.008, detail=True))   # guide / transfer wheels
    P.append(cyl(0.018, 0.08, (0.25, 0.2, z), STEEL, axis='x', verts=8, detail=True))
P.append(bar((0.2, 0.12, 0.2), (0.2, 0.12, 0.34), 0.015, STEEL, verts=6, detail=True))    # opening lever
# ---- hanger: square tube out from under the grip, down the outboard side, slanting back in behind the backrest
H = [(0.22, -0.08, 0.0), (0.5, -0.17, -0.02), (0.6, -0.5, -0.08), (0.55, -0.95, -0.17), (0.3, -1.45, -0.32), (0.08, -1.85, -0.46), (0.0, -2.1, -0.52)]
def smooth(pts, n=8):   # centripetal-ish Catmull-Rom through the points: one bent tube, no kinks
    Q = [Vector(pts[0]) * 2 - Vector(pts[1])] + [Vector(p) for p in pts] + [Vector(pts[-1]) * 2 - Vector(pts[-2])]; out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    out.append(tuple(Q[-2])); return out
P.append(tube(smooth(H), 0.045, STEEL, verts=12, res=1))
P.append(box((0.18, 0.16, 0.12), (0.0, -2.13, -0.52), STEEL, bev=0.015))     # hanger socket on the frame
# ---- frame: back beam, seat beam, side frames (bent tube), armrests
P.append(bar((-HW + 0.02, -2.18, -0.5), (HW - 0.02, -2.18, -0.5), 0.04, STEEL, verts=12))
P.append(bar((-HW, -2.64, 0.1), (HW, -2.64, 0.1), 0.035, STEEL, verts=12))
P.append(bar((-HW, -2.64, -0.28), (HW, -2.64, -0.28), 0.03, STEEL, verts=10))
for sx in (-HW, HW):
    P.append(tube([(sx, -2.18, -0.5), (sx, -2.6, -0.42), (sx, -2.64, -0.28), (sx, -2.64, 0.36)], 0.032, STEEL, verts=10, res=6))
    P.append(tube([(sx, -2.18, -0.5), (sx * 1.0, -2.2, -0.12), (sx, -2.27, 0.28)], 0.022, STEEL, verts=8, res=6))   # armrest
    P.append(box((0.06, 0.03, 0.34), (sx, -2.19, -0.05), PAD, bev=0.01))                                           # armrest pad
for x in STRUTX:    # struts from the back beam down to the seat frame
    P.append(bar((x, -2.18, -0.5), (x, -2.62, -0.3), 0.022, STEEL, verts=8))
# ---- seats: padded cushions (slight dish) and backrests leaning back
for x in SEATX:
    P.append(box((0.54, 0.09, 0.5), (x, PAD_Y - 0.045, 0.12), PAD, bev=0.035, segs=3))
    P.append(box((0.5, 0.025, 0.46), (x, PAD_Y - 0.1, 0.12), STEEL, bev=0.006, detail=True))      # seat pan
    P.append(box((0.54, 0.48, 0.08), (x, -2.24, -0.2), PAD, bev=0.03, segs=3, rot=eul(x=-0.18)))
    P.append(box((0.5, 0.44, 0.02), (x, -2.24, -0.25), STEEL, bev=0.005, rot=eul(x=-0.18), detail=True))   # backrest shell
# ---- restraint bar, lowered: pivots at the side frames, arms over the laps, a bar across, three drops to the footrests.
# v61: its own node 'chair_bar' (pivot at y -2.22, z -0.45) so 24_lifts raises it on empty chairs and near the terminals
BAR = []; _P = P; P = BAR
for sx in (-HW, HW):
    P.append(cyl(0.045, 0.06, (sx, -2.22, -0.45), STEEL, axis='x', verts=12))
    P.append(tube([(sx, -2.22, -0.45), (sx * 1.03, -2.02, -0.05), (sx * 1.03, -2.0, 0.42), (sx * 0.98, -2.03, 0.56)], 0.025, STEEL, verts=8, res=6))
P.append(tube([(-HW, -2.03, 0.56), (-HW / 2, -2.02, 0.58), (HW / 2, -2.02, 0.58), (HW, -2.03, 0.56)], 0.025, STEEL, verts=8, res=4))
for x in STRUTX[::2] if NSEAT > 4 else STRUTX:
    P.append(bar((x, -2.02, 0.58), (x, -2.84, 0.52), 0.02, STEEL, verts=8))
for x0, x1 in [(SEATX[i] - 0.275, SEATX[i + 1] + 0.275) for i in range(0, NSEAT, 2)]:   # one footrest per pair of seats
    P.append(box((x1 - x0, 0.03, 0.14), ((x0 + x1) / 2, -2.86, 0.5), STEEL, bev=0.008))           # footrest
    P.append(box((x1 - x0 - 0.04, 0.012, 0.1), ((x0 + x1) / 2, -2.84, 0.5), RUB, bev=0.0, detail=True))   # rubber tread

P = _P
ft, lt = ship('lift_chair' + ('' if NSEAT == 4 else str(NSEAT)), {'lift_chair': P, 'chair_bar': BAR}, view=(1.0, 0.35, 1.1), lens=40, preview_target=(0.2, -1.4, 0),
              extra_preview=lambda full: preview('lift_chair' + ('' if NSEAT == 4 else str(NSEAT)) + '_side', list(full.values()), view=(1.0, 0.15, -0.15), lens=40, target=(0.2, -1.4, 0), ground=False))
print('CHAIR', ft, lt)
