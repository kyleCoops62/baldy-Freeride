# Gondola station (original design) for Baldy Freeride: glass-walled hall with a curved standing-seam roof.
# Run: Blender -b -P tools/blender/make_terminal_gondola.py  ->  models/lift_terminal_gondola(.gltf|.json|_lod1.*)
# Game axes: +Y up, the line leaves toward +Z through the open portal, origin = ground center under the bullwheel.
# Bullwheel center (0, 5.15, 0) (= game TERMH.gond), radius 2.8 (cable gap). The station sits 0.3 m under a graded snow pad
# and the rope runs level through it, so cabins hang 4.55 m under the rope with their floor 0.3 m over the pad: boarding decks
# sit at y = 0.6 on both sides of each rope line and riders board at the loading spot 17 m out (LIFTF.loadS), inside the hall.
# Plan: rounded back (r 6 m around the wheel), straight sides to the portal at z = 19.5.
# Nodes: Station, bullwheel (empty at wheel center) > bullwheel_mesh (spins on local Y).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import make_textures as MT   # node-baked materials (Blender shader nodes baked by Cycles)

reset(11)
WY, GAP = 5.15, 2.8
DY = WY - 6.4                  # structure over the rope sits this much lower than the old 6.4 m station
R, ZF = 6.0, 19.5              # back radius, front (portal) z (past the 17 m loading spot)
PL, BAND0, BAND1 = 1.0, 8.0 + DY, 8.6 + DY
DECK = 0.6

CONC = mat('Concrete', (0.6, 0.6, 0.58), 0.85, tex=MT.model_concrete(), tile=2.5)
STEEL = mat('Steel', (0.32, 0.34, 0.37), 0.45, 0.8, tex=MT.model_metal(color=(0.33, 0.35, 0.38)), tile=2.0)
MULL = mat('Mullion', (0.16, 0.17, 0.18), 0.4, 0.7)
YEL = mat('SafetyYellow', (0.85, 0.62, 0.05), 0.5)
RED = mat('AccentRed', (0.55, 0.08, 0.05), 0.4, 0.2, coat=0.4)
DARK = mat('DarkSteel', (0.06, 0.065, 0.07), 0.5, 0.7)
GLASS = mat('Glass', (0.05, 0.09, 0.12), 0.04, 0.0, alpha=0.35)
RUBBER = mat('Rubber', (0.025, 0.025, 0.025), 0.9)
ROPE = mat('Rope', (0.12, 0.12, 0.12), 0.5, 0.8)
ROOF = mat('RoofMetal', (0.42, 0.44, 0.46), 0.35, 0.8)
SOFFIT = mat('Soffit', (0.55, 0.40, 0.26), 0.6, tex=MT.model_wood(seed=9, boards=10), tile=1.2)
DECKM = mat('Deck', (0.3, 0.3, 0.3), 0.8, tex=MT.model_concrete(seed=21), tile=2.0)
LAMP = mat('Lamp', (1.0, 0.9, 0.7), 0.3, emit=(1.0, 0.85, 0.6))
SNOW = mat('Snow', (0.95, 0.96, 1.0), 0.6, tex=MT.model_snow(), tile=3.0)

T = []; W = []; add = T.append

# outline: front-right -> back semicircle -> front-left (open at the portal)
side = [(R, ZF - i * ZF / 8) for i in range(8)]
arc = [(R * math.cos(a), -R * math.sin(a)) for a in [i / 14 * math.pi for i in range(15)]]
outline = side + arc + [(-R, i * ZF / 8) for i in range(1, 9)]
ENTRY = set(range(1, 3))      # segment indexes (right side, near the portal) left open at platform level for the entry


def seg_beam(a, b, y, w, h, m, ext=0.0, detail=False):
    a = Vector((a[0], y, a[1])); b = Vector((b[0], y, b[1])); d = (b - a).normalized()
    return beam(a - d * ext, b + d * ext, w, h, m, up=(0, 1, 0), detail=detail)


# ------------------------------------------------------------ hall shell
add(box((2 * R + 1.6, 0.3, ZF + R + 1.6), (0, 0.15, (ZF - R) / 2), CONC, bev=0.04))          # ground slab
for i in range(len(outline) - 1):
    a, b = outline[i], outline[i + 1]
    if i in ENTRY:
        add(seg_beam(a, b, 0.2, 0.32, 0.4, CONC, ext=0.16))
    else:
        add(seg_beam(a, b, PL / 2, 0.32, PL, CONC, ext=0.16))                                   # plinth
    add(seg_beam(a, b, (BAND0 + BAND1) / 2, 0.36, BAND1 - BAND0, RED, ext=0.18))              # eave band
    add(seg_beam(a, b, 4.5 + DY, 0.12, 0.16, MULL, ext=0.06))                                       # transom
    add(seg_beam(a, b, BAND0 - 0.06, 0.14, 0.12, MULL, ext=0.06))
    if i not in ENTRY: add(seg_beam(a, b, PL + 0.06, 0.14, 0.12, MULL, ext=0.06))
    # glass panes (two tiers), the lower tier is skipped in the entry bay
    bm = bmesh.new()
    for y0, y1 in ((PL, 4.5 + DY), (4.5 + DY, BAND0)):
        if i in ENTRY and y0 < 3: continue
        vs = [bm.verts.new((a[0], y0, a[1])), bm.verts.new((b[0], y0, b[1])), bm.verts.new((b[0], y1, b[1])), bm.verts.new((a[0], y1, a[1]))]
        bm.faces.new(vs)
    if bm.verts: add(new_obj('glass', bm, GLASS, smooth=False))
    else: bm.free()
for (x, z) in outline:                                                                         # mullions
    n = Vector((x, 0, z if z < 0 else 0)).normalized() if (z < 0) else Vector((math.copysign(1, x), 0, 0))
    add(beam((x, PL, z), (x, BAND0, z), 0.12, 0.24, MULL, up=tuple(n)))
# portal frame at the front
for sx in (-1, 1):
    add(box((0.6, BAND1, 0.6), (sx * R, BAND1 / 2, ZF), RED, bev=0.04))
add(box((2 * R + 0.6, 1.2, 0.6), (0, BAND1 - 0.6, ZF), RED, bev=0.04))
add(box((5.0, 0.7, 0.08), (0, 7.4 + DY, ZF + 0.33), MULL, bev=0.02, detail=True))                   # blank sign panel


# curved roof: loft shell over the plan with 0.8 m overhang
def roof_ring(z, t0=0.0, t1=math.pi, n=26, yoff=0.0, inflate=0.0):
    ov = 0.8; RR = R + ov
    if z < 0: w = math.sqrt(max(RR * RR - z * z, 0.0004))
    else: w = RR
    f = w / RR; rise = 2.1 * f ** 0.6 + inflate
    ring = []
    for j in range(n + 1):
        t = t0 + (t1 - t0) * j / n
        ring.append(((w + inflate) * math.cos(t), BAND1 - 0.05 + rise * max(0.0, math.sin(t)) ** 0.7 + yoff, z))
    return ring


zs = [-(R + 0.8) + 0.02] + [-(R + 0.8) + (ZF + 0.8 + R + 0.8) * i / 36 for i in range(1, 36)] + [ZF + 0.8]
roof = loft([roof_ring(z) for z in zs], ROOF, cap0=False, cap1=False, closed=False, name='roof')
roof.data.materials.append(SOFFIT)
md = roof.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.28; md.offset = -1; md.material_offset = 1; md.material_offset_rim = 0
md = roof.modifiers.new('sub', 'SUBSURF'); md.levels = 1
add(roof)
# glazed lunette closing the front gable between the portal header and the roof
r = [p for p in roof_ring(ZF + 0.1, n=26, yoff=-0.12)]
bm = bmesh.new(); vs = [bm.verts.new(p) for p in r]; bm.faces.new(vs); add(new_obj('lunette', bm, GLASS, smooth=False))
for x in (-3.6, -1.2, 1.2, 3.6):
    ytop = max(p[1] for p in roof_ring(ZF + 0.1, t0=math.acos(max(-1, min(1, x / (R + 0.8)))) - 0.001, t1=math.acos(max(-1, min(1, x / (R + 0.8)))), n=1))
    add(beam((x, BAND1 - 0.1, ZF + 0.1), (x, ytop - 0.1, ZF + 0.1), 0.12, 0.2, MULL, up=(0, 0, 1)))
add(tube(roof_ring(ZF + 0.12, n=26, yoff=-0.12), 0.07, MULL, verts=8))
for z in [-3.0 + i * 1.0 for i in range(int(ZF) + 3)]:                                                   # standing seams
    add(tube(roof_ring(z, t0=0.02, t1=math.pi - 0.02, n=30, yoff=0.05), 0.028, ROOF, verts=6, detail=True))
sn = loft([roof_ring(z, t0=math.radians(32), t1=math.radians(148), n=18, yoff=0.1) for z in zs[3:-2]], SNOW, cap0=False, cap1=False, closed=False, name='roofsnow')
md = sn.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.22; md.offset = 1
md = sn.modifiers.new('sub', 'SUBSURF'); md.levels = 1
add(sn)
# gutters along the straight eaves + downspouts at the portal columns
for sx in (-1, 1):
    add(tube([(sx * (R + 0.85), BAND1 - 0.15, ZF + 0.3), (sx * (R + 0.85), BAND1 - 0.15, 0.0)], 0.08, ROOF, verts=10, detail=True))
    add(tube([(sx * (R + 0.85), BAND1 - 0.2, ZF - 0.6), (sx * (R + 0.45), BAND1 - 0.6, ZF - 0.6), (sx * (R + 0.45), 0.4, ZF - 0.6)], 0.05, ROOF, verts=8, detail=True))

# ------------------------------------------------------------ inside: platforms, structure, drive, rails
for x0, x1 in ((-R + 0.4, -GAP - 1.25), (-GAP + 1.25, GAP - 1.25), (GAP + 1.25, R - 0.4)):
    zb = -1.0 if x0 > -GAP and x1 < GAP else 0.5          # centre island reaches round under the wheel
    add(box((x1 - x0, DECK - 0.3, ZF - 0.4 - zb), ((x0 + x1) / 2, 0.3 + (DECK - 0.3) / 2, (zb + ZF - 0.4) / 2), DECKM, bev=0.03))
    for xe in (x0, x1):
        if abs(xe) < R - 0.5:
            add(box((0.12, 0.012, ZF - 0.5 - zb), (xe - math.copysign(0.08, xe - (x0 + x1) / 2), DECK + 0.005, (zb + ZF - 0.4) / 2), YEL, bev=0, detail=True))
# stairs up to the side platform in the entry bay + outside ramp
add(box((2.4, 0.15, 3.2), (R + 1.2, 0.375, ZF - 3.25), CONC, bev=0.03))                       # entry step (deck is 0.3 m up)
add(box((2.3, 0.1, 3.0), (R + 1.25, 0.47, ZF - 3.25), SNOW, bev=0.04, segs=2, detail=True))
# central support columns + longitudinal girder + cross frames
for z in (4.0, 9.5, 15.0):
    add(box((0.8, 0.3, 0.8), (0, DECK + 0.15, z), DARK, bev=0.02))
    add(beam((0, DECK, z), (0, 7.5 + DY, z), 0.6, 0.6, STEEL, up=(0, 0, 1), bev=0.03))
add(beam((0, 7.75 + DY, -1.2), (0, 7.75 + DY, ZF - 0.4), 1.0, 0.55, STEEL, bev=0.03))
for z in [-0.6 + i * 3.0 for i in range(7)]:
    add(beam((-R + 0.2, BAND0 - 0.1, z), (R - 0.2, BAND0 - 0.1, z), 0.25, 0.4, STEEL))
    for sx in (-1, 1):
        add(bar((sx * GAP, BAND0 - 0.3, z), (sx * GAP, 7.05 + DY, z), 0.04, DARK, detail=True))
    for sx in (-1, 1):
        add(box((0.5, 0.06, 0.25), (sx * 4.6, BAND0 - 0.33, z), LAMP, bev=0.0, detail=True))       # hall lights
add(box((1.8, 1.1, 2.0), (0, 8.55 + DY, 0.0), YEL, bev=0.06))                                          # gearbox
add(cyl(0.45, 1.5, (0, 8.6 + DY, 1.8), DARK, axis='z', verts=24, bev=0.03))                            # motor
for i in range(7):
    add(lathe([(0.45, 0.0), (0.53, 0.0), (0.53, 0.03), (0.45, 0.03)], DARK, segs=24, center=(0, 8.6 + DY, 1.2 + i * 0.19), axis='z', detail=True))
add(cyl(0.24, 1.6, (0, 7.2 + DY, 0), DARK, axis='y', verts=20))
# rope loop + rails + tire conveyors
pts = [(GAP, WY, ZF + 3.0), (GAP, WY, 0.0)] + [(GAP * math.cos(t), WY, -GAP * math.sin(t)) for t in [i / 28 * math.pi for i in range(1, 28)]] + [(-GAP, WY, 0.0), (-GAP, WY, ZF + 3.0)]
add(tube(pts, 0.028, ROPE, verts=8))
RO = GAP + 0.32
add(tube([(RO, 6.9 + DY, ZF - 0.3), (RO, 6.9 + DY, 0.0)] + [(RO * math.cos(t), 6.9 + DY, -RO * math.sin(t)) for t in [i / 28 * math.pi for i in range(1, 28)]] + [(-RO, 6.9 + DY, 0.0), (-RO, 6.9 + DY, ZF - 0.3)], 0.075, STEEL, verts=10))
for sx in (-1, 1):
    add(tube([(sx * (GAP - 0.25), 6.98 + DY, ZF - 0.3), (sx * (GAP - 0.25), 6.98 + DY, 0.0)], 0.045, STEEL, verts=8))
    for i in range(int((ZF - 0.8) / 0.6)):
        add(cyl(0.17, 0.12, (sx * (GAP + 0.05), 7.03 + DY, 0.4 + i * 0.6), RUBBER, axis='x', verts=14, detail=True))
# bullwheel
rr = GAP
W.append(lathe([(rr - 0.26, -0.22), (rr + 0.08, -0.22), (rr + 0.08, -0.12), (rr - 0.01, -0.05), (rr - 0.04, 0.0), (rr - 0.01, 0.05), (rr + 0.08, 0.12), (rr + 0.08, 0.22), (rr - 0.26, 0.22), (rr - 0.26, -0.22)], DARK, segs=80, center=(0, WY, 0), name='rim'))
W.append(cyl(0.55, 0.6, (0, WY, 0), YEL, axis='y', verts=28, bev=0.04))
for i in range(12):
    a = i / 12 * math.tau; d = Vector((math.cos(a), 0, math.sin(a)))
    for dy in (0.09, -0.09):
        W.append(beam(Vector((0, WY + dy, 0)) + d * 0.5, Vector((0, WY + dy, 0)) + d * (rr - 0.26), 0.17, 0.12, YEL, up=(0, 1, 0)))
    W.extend(hexbolts([Vector((0, WY + 0.3, 0)) + d * 0.33], (0, 1, 0), DARK, r=0.03, h=0.04))
# operator booth in the back corner (glass box with a desk) + benches + ticket gates
bx, bz = -R + 1.2, ZF - 2.5   # on the side deck by the loading spot, clear of the cabins swinging past
for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
    add(box((0.08, 2.3, 0.08), (bx + sx * 0.7, DECK + 1.15, bz + sz * 0.9), MULL, bev=0.01, detail=True))
add(box((1.5, 0.12, 1.9), (bx, DECK + 2.35, bz), MULL, bev=0.02))
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=Vector((1.4, 2.2, 1.8)), verts=bm.verts)
bmesh.ops.translate(bm, vec=Vector((bx, DECK + 1.15, bz)), verts=bm.verts); add(new_obj('booth', bm, GLASS, smooth=False))
add(box((0.6, 0.08, 1.2), (bx - 0.3, DECK + 1.0, bz), STEEL, bev=0.01, detail=True))
for z in (6.0, 8.0, 11.0):                                                                              # benches on the side platform
    add(box((0.45, 0.06, 1.6), (-R + 0.9, DECK + 0.45, z), SOFFIT, bev=0.015, detail=True))
    for dz in (-0.65, 0.65): add(box((0.4, 0.42, 0.06), (-R + 0.9, DECK + 0.21, z + dz), DARK, bev=0.01, detail=True))
for k in range(3):                                                                                # gates at the entry
    add(box((0.25, 1.0, 0.9), (R - 0.9 - 0.0, DECK + 0.5, ZF - 5.2 + k * 1.1), STEEL, bev=0.03, detail=True))
# snow drifts along the plinth
for (x, z, s) in ((R + 0.3, 3.0, 1.2), (-R - 0.3, 6.0, 1.4), (-R - 0.2, 11.0, 0.9), (-4.6, -4.4, 1.3), (3.2, -5.6, 1.1)):
    d = cyl(s, 0.45, (x, 0.2, z), SNOW, verts=18, r2=s * 0.55, detail=True)
    d.data.transform(Matrix.Translation((x, 0.2, z)) @ Matrix.Diagonal((1, 1, 0.55, 1)) @ Matrix.Translation((-x, -0.2, -z))); add(d)
T = [o for o in T if o is not None]

ft, lt = ship('lift_terminal_gondola', {'Station': T, 'bullwheel_mesh': W}, empties=[('bullwheel', (0, WY, 0))],
              parents={'bullwheel_mesh': 'bullwheel'}, view=(0.85, 0.45, 1.0), lens=32,
              extra_preview=lambda full: preview('lift_terminal_gondola_inside', list(full.values()), view=(-0.35, 0.12, 1.0), lens=24,
                                                 target=(0, 3.3, 2.0), dist=9.0))
print('GONDOLA', ft, lt)
