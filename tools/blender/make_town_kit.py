# Town window kit (v56, Kyle: "redo the homes in Blender"): the 3D casing that stands proud of every near window in town, as pieces that
# each stretch along one axis only (so a 0.9 m and a 2.6 m window both keep 9 cm boards): side casing (stretched in y), head trim with a
# small crown and a snow cap (stretched in x), sill with a drip edge and a snow lip (stretched in x), and the sash recess frame (stretched in x
# or y per bar). 25_towns places them from the same window layout the wall shader paints (glass, mullions, night light).
# Game axes: +Y up, +Z out of the wall, X along it; origin on the wall surface. Unit length 1 along the stretch axis.
# Run: Blender -b -P tools/blender/make_town_kit.py  ->  models/town_kit.json (+ _lod1) + models/preview/town_kit.png
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
import bf_common

reset(57)
TRIM = mat('Trim', (0.86, 0.85, 0.81), 0.55)
SNOW = mat('KitSnow', (0.95, 0.96, 0.99), 0.7)
W = 0.09; D = 0.035   # casing board width, how far it stands out

side = [box((W, 1.0, D), (0, 0, D / 2), TRIM, bev=0.006, segs=1),
        box((0.012, 1.0, D * 0.6), (-W / 2 + 0.014, 0, D + 0.002), TRIM, bev=0.002, segs=1, detail=True)]   # a bead along the inner edge
head = [box((1.0, 0.11, D + 0.01), (0, 0.055, (D + 0.01) / 2), TRIM, bev=0.006, segs=1),
        box((1.0, 0.03, 0.07), (0, 0.125, 0.035), TRIM, bev=0.008, segs=1),          # crown cap, stands further out
        box((1.0, 0.012, 0.05), (0, 0.098, 0.05), TRIM, bev=0.003, segs=1, detail=True),  # bed molding under the cap
        box((1.0, 0.05, 0.075), (0, 0.162, 0.034), SNOW, bev=0.02, segs=2)]          # snow on the cap
sill = [box((1.0, 0.045, 0.1), (0, -0.0225, 0.05), TRIM, bev=0.006, segs=1),
        box((1.0, 0.012, 0.01), (0, -0.04, 0.094), TRIM, bev=0.0, detail=True),        # drip edge
        box((1.0, 0.07, 0.04), (0, -0.09, 0.02), TRIM, bev=0.005, segs=1),             # apron under the sill
        box((1.0, 0.035, 0.085), (0, 0.016, 0.045), SNOW, bev=0.015, segs=2)]         # snow lip on the sill
sash = [box((1.0, 0.04, 0.03), (0, 0, -0.015), TRIM, bev=0.004, segs=1)]               # a sash bar set into the opening (stretched along x or y)

# v57 doors: a panel door leaf 1 m wide (stretched in x to the door width) x 2.1 m, its centre on the wall; a sectional garage door 1 m wide
# (stretched in x) x 1 m tall (stretched in y); a porch lantern (not stretched). Door and garage paint is white: 25_towns tints per instance.
PAINT = mat('DoorPaint', (0.92, 0.92, 0.92), 0.5)
GLASS = mat('KitGlass', (0.05, 0.07, 0.09), 0.06, 0.0)
BRASS = mat('Brass', (0.72, 0.56, 0.3), 0.3, 1.0)
LAMPG = mat('LampGlass', (1.0, 0.85, 0.6), 0.2)
door = [box((1.0, 2.1, 0.045), (0, 0, 0.0225), PAINT, bev=0.004, segs=1)]
for (px, py, pw, ph) in [(-0.22, -0.62, 0.34, 0.62), (0.22, -0.62, 0.34, 0.62), (-0.22, 0.12, 0.34, 0.52), (0.22, 0.12, 0.34, 0.52)]:   # four raised panels
    door.append(box((pw, ph, 0.015), (px, py, 0.05), PAINT, bev=0.006, segs=1))
door.append(box((0.74, 0.3, 0.012), (0, 0.72, 0.05), GLASS, bev=0.0))                     # a glass lite at the top
door.append(box((0.8, 0.04, 0.02), (0, 0.55, 0.055), PAINT, bev=0.003, segs=1))            # rail under the lite
door.append(cyl(0.028, 0.06, (0.38, -0.02, 0.075), BRASS, axis='z', verts=10, detail=True)) # knob
door.append(box((0.04, 0.16, 0.012), (0.38, 0.06, 0.05), BRASS, bev=0.002, detail=True))   # escutcheon with the lock
door.append(box((1.0, 0.025, 0.06), (0, -1.06, 0.02), mat('Threshold', (0.35, 0.33, 0.3), 0.6), bev=0.0))   # threshold
garage = [box((1.0, 1.0, 0.04), (0, 0, 0.02), PAINT, bev=0.0)]
for k in range(1, 4):   # sectional joints
    garage.append(box((1.0, 0.018, 0.012), (0, -0.5 + k * 0.25, 0.043), mat('Joint', (0.45, 0.45, 0.45), 0.6), bev=0.0))
garage.append(box((0.9, 0.12, 0.01), (0, 0.32, 0.045), GLASS, bev=0.0))                    # a row of windows in the top section
lamp = [box((0.16, 0.24, 0.03), (0, 0, 0.015), mat('LampMetal', (0.08, 0.08, 0.08), 0.5, 0.6), bev=0.006, segs=1),
        box((0.13, 0.17, 0.12), (0, -0.02, 0.09), LAMPG, bev=0.01, segs=1),
        box((0.17, 0.035, 0.15), (0, 0.08, 0.095), mat('LampMetal', (0.08, 0.08, 0.08), 0.5, 0.6), bev=0.008, segs=1),
        cyl(0.03, 0.03, (0, 0.11, 0.095), mat('LampMetal', (0.08, 0.08, 0.08), 0.5, 0.6), verts=8)]
# v58 unique buildings: louvered shutters (1 m tall, stretched in y; 0.42 m wide) and a flower box with snow and evergreen boughs (1 m, stretched in x)
SHUT = mat('ShutterPaint', (0.92, 0.92, 0.92), 0.55)
shutter = [box((0.42, 1.0, 0.03), (0, 0, 0.02), SHUT, bev=0.004, segs=1)]
for k in range(9):   # louvers
    shutter.append(box((0.34, 0.035, 0.02), (0, -0.42 + k * 0.105, 0.04), SHUT, bev=0.0, rot=eul(x=0.5), detail=k % 2 == 1))
shutter.append(box((0.42, 0.06, 0.035), (0, 0.0, 0.04), SHUT, bev=0.004, segs=1))   # mid rail
fbox = [box((1.0, 0.2, 0.22), (0, 0, 0.11), mat('BoxWood', (0.36, 0.24, 0.15), 0.8), bev=0.01, segs=1),
        box((0.96, 0.06, 0.18), (0, 0.12, 0.11), SNOW, bev=0.025, segs=2)]
for k in range(5):   # evergreen boughs poking out of the snow
    fbox.append(cyl(0.05, 0.18, (-0.4 + k * 0.2, 0.2, 0.12 + 0.03 * (k % 2)), mat('Bough', (0.1, 0.22, 0.12), 0.9), r2=0.0, verts=6, detail=True))
# v59 roof edges: the snow cornice that curls over each eave (1 m, stretched in x; origin at the eave edge, +Z out from the wall) and a
# 1.5 m run of icicles hanging from the gutter (not stretched, placed one after another)
ice = mat('Ice', (0.82, 0.9, 0.97), 0.05, 0.0)
cornice = [cyl(0.11, 1.0, (0, -0.02, 0.08), SNOW, axis='x', verts=10), cyl(0.07, 1.0, (0, -0.1, 0.16), SNOW, axis='x', verts=8)]   # a rolled lip over the eave and its droop
import random as _r
_r.seed(5); icicles = []
x = -0.72
while x < 0.72:
    L = 0.06 + 0.42 * _r.random() ** 2
    icicles.append(cyl(0.018 + 0.012 * _r.random(), L, (x, -L / 2, 0.03), ice, r2=0.002, verts=6, cap=False)); x += 0.06 + 0.1 * _r.random()
ft, lt = ship('town_kit', {'roof_cornice': cornice, 'icicles': icicles, 'win_side': side, 'win_head': head, 'win_sill': sill, 'win_sash': sash, 'door_leaf': door, 'garage_door': garage, 'porch_lamp': lamp, 'shutter': shutter, 'flower_box': fbox},
              view=(1.0, 0.4, 1.3), lens=50, preview_target=(0, 0, 0))
print('KIT', ft, lt)
