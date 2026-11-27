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

# stretch axes: side + sash-y stretch in y, head/sill/sash-x in x; scale each piece group's unit dimension to exactly 1
for o in side: pass
ft, lt = ship('town_kit', {'win_side': side, 'win_head': head, 'win_sill': sill, 'win_sash': sash}, view=(1.0, 0.4, 1.3), lens=50, preview_target=(0, 0, 0))
print('KIT', ft, lt)
