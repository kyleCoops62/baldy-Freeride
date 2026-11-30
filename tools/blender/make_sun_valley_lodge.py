# Sun Valley Lodge (1936), Sun Valley Road, Sun Valley ID: a 1:1 game asset (resort landmark).
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_sun_valley_lodge.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline's box
# (lon -114.354420, lat 43.694849). The wings run at several angles, so each roof section is a convex polygon written
# straight in the north-up frame (ROT_DEG 0).
#
# Source: 2025 NAIP aerial, tools/blender/ref/sun_valley_lodge_naip2025.jpg (pack file block_-10184_4334, OSM "Sun Valley
# Resort"), EPSG:3857, 0.6104 web-m/px x cos(43.695 N) = 0.4413 ground m/px. The brown roof was segmented by colour
# (HSV 3-26 / 20-85 / 70-190); the sections below were fitted to that mask by hand (IoU 0.78 without the north wing,
# which the shadow cuts off the mask). Tags:
#   MEASURED  = section corner in source px, +-1.5 m (3 px: 0.44 m/px, roof blur, dormers)
#   ASSUMED   = no source; flagged in the console summary
import os, sys, math

try:
    _here = os.path.dirname(os.path.abspath(__file__))
except NameError:
    import bpy
    _t = bpy.context.space_data.text if bpy.context.space_data else None
    _here = os.path.dirname(bpy.path.abspath(_t.filepath)) if _t and _t.filepath else os.getcwd()
sys.path.insert(0, _here)
import importlib, lodge_kit
importlib.reload(lodge_kit)

S = 0.4413                      # MEASURED ground m per px
OPX = (202.9, 671.05)           # MEASURED origin in source px (centre of the outline's box)
def XY(pts): return [((x - OPX[0]) * S, -(y - OPX[1]) * S) for x, y in pts]
def ccw(pts):
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return pts if a > 0 else pts[::-1]

# ---- plan (MEASURED, source px): hipped sections. NW = the hipped pavilion at the west end, W / SW = the two west wings
# (at right angles), C = the centre block, N = the north wing (entrance side), NE / SE = the two east wings, J = the
# east junction (fills the gap between C, NE and SE).
SECTIONS = {
    'NW': [(35, 616.2), (47.5, 583.3), (73.3, 580), (90.8, 597.5), (90.8, 618.3), (73.3, 644.2), (47.5, 644.2)],
    'W': [(86.7, 606.7), (180.4, 657.9), (160.8, 700.8), (61.7, 653.8)],
    'SW': [(136.7, 681.7), (175, 699.6), (129.2, 762.1), (95, 748.3)],
    'C': [(160, 658.3), (286.7, 658.3), (286.7, 700), (160, 700)],
    'N': [(192.9, 610.8), (240.8, 610.8), (240.8, 660), (192.9, 660)],
    'NE': [(283.3, 659.2), (316.7, 593.3), (349.2, 609.2), (313.8, 676.7)],
    'SE': [(307.5, 658.3), (370.8, 720.4), (349.2, 744.2), (280.4, 696.7)],
    'J': [(284, 658.3), (312, 658.3), (312, 700), (284, 700)],
}
OUTLINE_PX = [(61.7, 653.8), (133, 687.6), (95, 748.3), (129.2, 762.1), (174.7, 700), (285.2, 700), (349.2, 744.2), (370.8, 720.4), (318, 668.6), (349.2, 609.2), (316.7, 593.3), (283.8, 658.3), (240.8, 658.3), (240.8, 610.8), (192.9, 610.8), (192.9, 658.3), (180.2, 658.3), (90.8, 608.9), (90.8, 597.5), (73.3, 580), (47.5, 583.3), (35, 616.2), (47.5, 644.2), (66.8, 644.2)]

ROOF_EDGE_H = 12.0     # ASSUMED  four storeys, +-2 m
PITCH_DEG = 30.0       # ASSUMED  +-8 deg

WINGS = [('poly', ccw(XY(v))) for v in SECTIONS.values()]
for _n, _w in zip(SECTIONS, WINGS):   # the hip solver needs convex sections
    _p = _w[1]
    assert all((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-9
               for a, b, c in zip(_p[-1:] + _p[:-1], _p, _p[1:] + _p[:1])), _n + ' is not convex'
ROOF_OUTLINE = ccw(XY(OUTLINE_PX))
_E = list(zip(ROOF_OUTLINE, ROOF_OUTLINE[1:] + ROOF_OUTLINE[:1]))
def _edge(a, b):   # wall index of the outline edge between source px a and b
    A, B = XY([a, b])
    for i, (p, q) in enumerate(_E):
        if (abs(p[0] - A[0]) + abs(p[1] - A[1]) < 0.05 and abs(q[0] - B[0]) + abs(q[1] - B[1]) < 0.05) or \
           (abs(p[0] - B[0]) + abs(p[1] - B[1]) < 0.05 and abs(q[0] - A[0]) + abs(q[1] - A[1]) < 0.05):
            return i
    raise ValueError((a, b))

P = dict(
    NAME='SunValleyLodge', PREFIX='SVL', FILE='sun_valley_lodge', ROT_DEG=0.0,
    WINGS=WINGS, ROOF_OUTLINE=ROOF_OUTLINE,
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG,
    OVERHANG=0.8, ROOF_T=0.35, FASCIA=0.35, WALL_T=0.40,                        # ASSUMED
    WIN_ROWS=[(0.9, 2.4), (3.9, 5.4), (6.9, 8.4), (9.6, 11.0)], WIN_BAY=3.2, WIN_W=1.4,   # ASSUMED four rows of rooms
    GLAZED={}, DOORS={_edge((240.8, 610.8), (192.9, 610.8)), _edge((174.7, 700.0), (285.2, 700.0))},   # ASSUMED entry + terrace
    DOOR_W=2.4, DOOR_H=2.7, PLINTH_H=0.6, PLINTH_PROUD=0.05,
    CHIMNEYS=[],
    MATERIALS=[('Roof', (0.36, 0.31, 0.27), 0.75, 0.1), ('Log', (0.62, 0.54, 0.44), 0.85, 0.0),
               ('Stone', (0.48, 0.45, 0.41), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.20, 0.12), 0.6, 0.0)],
    TRI_TARGET=20000, LOD1_RATIO=0.5,
    AERIAL_FILE='ref/sun_valley_lodge_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=2048, ORIGIN_PX=OPX,
    CAMERAS=[('Verify_Cam_N_entry', (0, 60, 1.6), (0, 0, 8), 28),
             ('Verify_Cam_S_rink', (5, -60, 1.6), (0, 0, 8), 28),
             ('Verify_Cam_W_pool', (-85, -10, 1.6), (-40, 15, 8), 28)],
    CHECK_X=((370.8 - 35.0) * S, 1.0), CHECK_Y=((762.1 - 580.0) * S, 1.0),
    CHECK_RIDGE=(ROOF_EDGE_H + 55 * S / 2 * math.tan(math.radians(PITCH_DEG)), 1.0),   # widest section (N, 48 x 49 px)
    ASSUMED=['ROOF_EDGE_H', 'PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'DOORS', 'PLINTH',
             'one eave height for every wing', 'roof dormers not modelled', 'low terrace roofs south of the centre not modelled',
             'aerial is 0.44 m/px: corners +-1.5 m'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
