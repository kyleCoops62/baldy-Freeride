# Detachable chairlift line tower (original design) for Baldy Freeride: tapered tubular steel column on a concrete pier, box-beam
# crossarm with gussets, a 4-sheave rocker train each side (rubber-lined sheaves on two sub-rockers, cable catchers outboard),
# a grated catwalk with handrails under the crossarm, a caged ladder up the column, tower number plate, lightning rod.
# Run: Blender -b -P tools/blender/make_lift_tower.py   ->  lift/lift_tower(.gltf|.json) + preview
# Game axes: +Y up, the line runs along Z, origin = ground centre. Rope rests on top of the sheaves at y = ROPE_Y, x = +-GAP.
# Three nodes so the game can fit any tower height without squashing the sheaves (24_lifts liftModels):
#   tower_base   (y < BASE_Y)            drawn as is
#   tower_column (BASE_Y .. HEAD_Y)      stretched in y between BASE_Y and HEAD_Y + (rope height - ROPE_Y)
#   tower_head   (y > HEAD_Y)            moved up by (rope height - ROPE_Y)
# Empties cable_L / cable_R mark the rope (kept from the old model). Materials keep the names 50f_detail_mats wears.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import bf_common

reset(21)
bf_common.OUT = os.path.join(bf_common.ROOT, 'lift')
GAP, ROPE_Y = 2.35, 11.95           # sheave-train centre x (the game stretches x to its 2.4 m rope gap), rope height
BASE_Y, HEAD_Y = 0.9, 10.2          # stretch band
SR = 0.21                           # sheave radius (to the rope groove)
SY = ROPE_Y - SR - 0.02             # sheave axle height
ARM_Y = SY - 0.62                   # crossarm centre

CONC = mat('Concrete', (0.58, 0.58, 0.56), 0.88)
PAINT = mat('TowerPaint', (0.30, 0.33, 0.36), 0.55, 0.35)
SAFE = mat('Safety', (0.86, 0.66, 0.08), 0.5)
STEEL = mat('Steel', (0.42, 0.44, 0.46), 0.42, 0.85)
RUB = mat('Rubber', (0.03, 0.03, 0.03), 0.9)
GRATE = mat('Grate', (0.36, 0.37, 0.38), 0.55, 0.8)
PLATE = mat('Plate', (0.92, 0.92, 0.9), 0.5)
INK = mat('PlateInk', (0.05, 0.08, 0.12), 0.5)

B, C, Hd = [], [], []

# ---- base: concrete pier with chamfered top, base plate, gussets, anchor bolts
B.append(box((1.7, 0.75, 1.7), (0, 0.17, 0), CONC, bev=0.06, segs=2))
B.append(box((1.35, 0.12, 1.35), (0, 0.6, 0), CONC, bev=0.04, segs=2))
B.append(box((1.05, 0.05, 1.05), (0, 0.685, 0), STEEL, bev=0.01))
for a in range(8):
    an = a * math.tau / 8 + math.pi / 8; x, z = math.cos(an) * 0.43, math.sin(an) * 0.43
    B.append(cyl(0.028, 0.1, (x, 0.74, z), STEEL, verts=8, detail=True)); B.append(cyl(0.045, 0.04, (x, 0.725, z), STEEL, verts=6, detail=True))
for a in range(4):   # gusset plates from the base plate up the column
    an = a * math.tau / 4; d = Vector((math.cos(an), 0, math.sin(an))); n = Vector((-d.z, 0, d.x))
    pts = [d * 0.36 + Vector((0, 0.71, 0)), d * 0.52 + Vector((0, 0.71, 0)), d * 0.36 + Vector((0, BASE_Y + 0.25, 0))]
    bm = bmesh.new(); vs = [bm.verts.new(p + n * s) for s in (-0.012, 0.012) for p in pts]
    bm.faces.new(vs[0:3]); bm.faces.new(vs[3:6][::-1])
    for i in range(3):
        j = (i + 1) % 3; bm.faces.new((vs[i], vs[j], vs[3 + j], vs[3 + i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); B.append(bevel(bf_common._new('gusset', bm, PAINT), 0.004, 1))
B.append(lathe([(0.47, 0.705), (0.46, 0.72), (0.43, BASE_Y)], PAINT, segs=28))          # column foot (flared)

# ---- column: tapered round tube, a flange ring at mid height
C.append(lathe([(0.43, BASE_Y), (0.405, HEAD_Y * 0.5), (0.38, HEAD_Y)], PAINT, segs=28))
C.append(lathe([(0.0, 0), (0.447, 0), (0.447, 0.05), (0.0, 0.05)], PAINT, segs=28, center=(0, HEAD_Y * 0.5 - 0.02, 0), detail=True))
for a in range(12):
    an = a * math.tau / 12; C.append(cyl(0.018, 0.08, (math.cos(an) * 0.43, HEAD_Y * 0.5, math.sin(an) * 0.43), STEEL, verts=6, detail=True))

# ---- ladder on the -Z face: rails + rungs (column part), cage hoops from 2.6 m (yellow)
LZ = -0.52
for sx in (-0.21, 0.21):
    C.append(bar((sx, 1.6, LZ), (sx, HEAD_Y, LZ), 0.022, SAFE, verts=8))
    for y in (2.0, 4.5, 7.0, 9.5):   # stand-off brackets to the column
        C.append(bar((sx, y, LZ), (sx * 0.6, y, -0.36), 0.015, SAFE, verts=6, detail=True))
y = 1.9
while y < HEAD_Y - 0.1:
    C.append(bar((-0.21, y, LZ), (0.21, y, LZ), 0.016, SAFE, verts=6)); y += 0.3
y = 2.6
while y < HEAD_Y:
    pts = [(math.cos(a) * 0.36, y, LZ - 0.36 + math.sin(a) * 0.36) for a in [math.pi * (i / 10) for i in range(11)]]
    pts = [(p[0], p[1], LZ - 0.36 - (p[2] - (LZ - 0.36))) for p in pts]   # hoop bulges away from the column
    C.append(tube(pts, 0.014, SAFE, verts=6, res=1)); y += 0.9
for sx in (-0.36, 0.0, 0.36):   # cage straps
    C.append(bar((sx, 2.6, LZ - 0.36 - (0.36 if sx == 0 else 0.0)), (sx, HEAD_Y, LZ - 0.36 - (0.36 if sx == 0 else 0.0)), 0.012, SAFE, verts=6, detail=True))

# ---- head (moves with the rope height)
Hd.append(lathe([(0.38, HEAD_Y), (0.37, ARM_Y + 0.25), (0.0, ARM_Y + 0.27)], PAINT, segs=28))      # column top, capped
for sx in (-0.21, 0.21):
    Hd.append(bar((sx, HEAD_Y, LZ), (sx, ARM_Y + 1.25, LZ), 0.022, SAFE, verts=8))                  # ladder rails up past the catwalk deck
y = HEAD_Y + 0.2
while y < ARM_Y + 0.15:
    Hd.append(bar((-0.21, y, LZ), (0.21, y, LZ), 0.016, SAFE, verts=6)); y += 0.3
# crossarm: box beam across the line with a deeper middle, gussets under it
Hd.append(beam((-(GAP - 0.3), ARM_Y, 0), (GAP - 0.3, ARM_Y, 0), 0.34, 0.42, PAINT, up=(0, 1, 0), bev=0.02))
Hd.append(box((0.9, 0.7, 0.42), (0, ARM_Y - 0.1, 0), PAINT, bev=0.03))
# Chairs hang straight down from the grip under each rope, seats GAP +-1.23 wide from 2.15 m below the rope (riders' heads to ~1.4 m
# below): so nothing of the tower may sit under the rope, and nothing below ROPE_Y - 1.3 within 1.35 m of it. The crossarm stops
# ARM_END inside the rope, the sheave trains are cantilevered off their inner side plates, and the catwalk runs on top of the arm.
ARM_END = GAP - 0.32
CW_Y, CZ0, CZ1, CX = ARM_Y + 0.2, -0.22, -0.92, ARM_END - 0.08
for s in (-1, 1):
    Hd.append(beam((s * 0.3, ARM_Y - 1.35, 0), (s * 1.2, ARM_Y - 0.2, 0), 0.14, 0.16, PAINT, bev=0.012))   # knee braces (kept inside the seats)
    Hd.append(box((0.04, 0.5, 0.48), (s * (ARM_END + 0.02), ARM_Y, 0), STEEL, bev=0.008, detail=True))    # end plates
for s in (-1, 1):   # deck in two halves: the ladder comes up through the opening in the middle
    Hd.append(box((CX - 0.3, 0.05, CZ0 - CZ1), (s * (CX + 0.3) / 2, CW_Y, (CZ0 + CZ1) / 2), GRATE, bev=0.0))
    k = 0.35
    while k < CX:   # grating bars (detail)
        Hd.append(box((0.012, 0.06, CZ0 - CZ1 - 0.02), (s * k, CW_Y + 0.005, (CZ0 + CZ1) / 2), GRATE, bev=0.0, detail=True)); k += 0.1
    Hd.append(beam((s * 0.3, CW_Y - 0.03, -0.2), (s * 0.3, CW_Y - 0.03, CZ1), 0.06, 0.1, PAINT, up=(0, 1, 0), bev=0.004))   # opening trim
# the cage goes on up to just under the deck
y = HEAD_Y + 0.5
while y < CW_Y - 0.4:
    pts = [(math.cos(a) * 0.36, y, LZ - 0.36 - math.sin(a) * 0.36) for a in [math.pi * (i / 10) for i in range(11)]]
    Hd.append(tube(pts, 0.014, SAFE, verts=6, res=1)); y += 0.9
for sx in (-0.36, 0.0, 0.36):
    zz = LZ - 0.36 - (0.36 if sx == 0 else 0.0)
    Hd.append(bar((sx, HEAD_Y, zz), (sx, CW_Y - 0.4, zz), 0.012, SAFE, verts=6, detail=True))
for s in (-1, 1):
    Hd.append(beam((s * 0.2, CW_Y - 0.06, CZ1), (s * CX, CW_Y - 0.06, CZ1), 0.06, 0.12, PAINT, bev=0.006))   # outer stringer
    for x in (0.45, CX * 0.55, CX - 0.05):   # cantilever brackets off the arm's side
        Hd.append(beam((s * x, CW_Y - 0.06, -0.2), (s * x, CW_Y - 0.06, CZ1), 0.05, 0.1, PAINT, up=(0, 1, 0), bev=0.004))
    Hd.append(bar((s * 0.3, CW_Y - 1.0, -0.33), (s * 1.2, CW_Y - 0.08, CZ1 + 0.05), 0.035, PAINT, verts=8))   # strut from the column
    for x in (CX * 0.33, CX * 0.66, CX):
        Hd.append(bar((s * x, CW_Y, CZ1), (s * x, CW_Y + 1.05, CZ1), 0.022, SAFE, verts=8))
    for yy in (0.55, 1.05):
        Hd.append(bar((s * 0.28, CW_Y + yy, CZ1), (s * CX, CW_Y + yy, CZ1), 0.02, SAFE, verts=8))
        Hd.append(bar((s * CX, CW_Y + yy, CZ1), (s * CX, CW_Y + yy, CZ0), 0.02, SAFE, verts=8))
    Hd.append(bar((s * CX, CW_Y, CZ0), (s * CX, CW_Y + 1.05, CZ0), 0.022, SAFE, verts=8))
# sheave trains: a rocker beam along the line, cantilevered off its inner plate, two sub-rockers, four rubber-lined sheaves on stub axles
for s in (-1, 1):
    X = s * GAP; IN = X - s * 0.15   # inner plate
    Hd.append(box((0.26, 0.42, 0.34), (s * (ARM_END - 0.15), ARM_Y + 0.38, 0), PAINT, bev=0.02))   # pedestal on the arm end
    Hd.append(cyl(0.075, 0.34, (IN - s * 0.12, SY - 0.33, 0), STEEL, axis='x', verts=12))           # main pivot (out of the pedestal)
    for sz in (-1, 1):
        zc = sz * 0.62
        Hd.append(beam((IN, SY - 0.33, 0), (IN, SY - 0.12, zc), 0.045, 0.15, PAINT, bev=0.008))     # main rocker plate
        Hd.append(cyl(0.05, 0.12, (IN - s * 0.02, SY - 0.12, zc), STEEL, axis='x', verts=10))       # sub-rocker pivot
        Hd.append(beam((IN + s * 0.03, SY - 0.12, zc - 0.33), (IN + s * 0.03, SY - 0.12, zc + 0.33), 0.035, 0.13, PAINT, bev=0.006))
        for dz in (-0.27, 0.27):
            z = zc + dz
            Hd.append(cyl(SR - 0.01, 0.07, (X, SY, z), RUB, axis='x', verts=24, bev=0.012))               # liner
            Hd.append(cyl(SR - 0.045, 0.1, (X, SY, z), STEEL, axis='x', verts=20, bev=0.01))              # wheel
            Hd.append(cyl(0.04, 0.17, (X - s * 0.07, SY, z), STEEL, axis='x', verts=10, detail=True))     # hub + stub axle to the plate
    # cable catchers just outside the grip's path, below the rope
    for sz in (-1.2, 1.2):
        Hd.append(tube([(IN, SY - 0.4, sz), (X + s * 0.33, SY - 0.4, sz), (X + s * 0.36, SY - 0.05, sz)], 0.025, SAFE, verts=8, res=2))
    Hd.append(bar((X + s * 0.36, SY - 0.12, -1.2), (X + s * 0.36, SY - 0.12, 1.2), 0.025, SAFE, verts=8))
# number plate on the column (both line faces), lightning rod
for sz in (-1, 1):
    Hd.append(box((0.36, 0.26, 0.02), (0, HEAD_Y - 0.6, sz * 0.395), PLATE, bev=0.005))
    Hd.append(box((0.08, 0.16, 0.022), (-0.06, HEAD_Y - 0.6, sz * 0.396), INK, bev=0.0, detail=True))
    Hd.append(box((0.08, 0.16, 0.022), (0.06, HEAD_Y - 0.6, sz * 0.396), INK, bev=0.0, detail=True))
Hd.append(bar((0, ARM_Y + 0.27, 0), (0, ARM_Y + 1.6, 0), 0.015, STEEL, verts=6))
Hd.append(cyl(0.035, 0.08, (0, ARM_Y + 0.3, 0), STEEL, verts=8))

ft, lt = ship('lift_tower', {'tower_base': B, 'tower_column': C, 'tower_head': Hd},
              empties=[('cable_L', (-GAP, ROPE_Y, 0)), ('cable_R', (GAP, ROPE_Y, 0)), ('stretch', (0, BASE_Y, HEAD_Y))],
              view=(1.0, 0.25, 0.85), lens=40, preview_target=(0, 7.0, 0),
              extra_preview=lambda full: preview('lift_tower_head', list(full.values()), view=(0.9, 0.35, -0.8), lens=35, target=(1.2, ARM_Y, 0), dist=6.0, ground=False))
print('TOWER', ft, lt)
