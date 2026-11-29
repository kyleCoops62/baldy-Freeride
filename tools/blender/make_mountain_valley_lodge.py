# Mountain Valley Lodge (OSM name), south Hailey, Wood River Valley ID: a 1:1 game asset (town building).
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_mountain_valley_lodge.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.320383, lat 43.528025). The plan is in the building's own frame (local +x runs SSE, bearing 151.7 deg);
# ROT_DEG bakes the turn into the meshes.
#
# Source: 2025 NAIP aerial, tools/blender/ref/mountain_valley_lodge_naip2025.jpg (pack file block_-10181_4314, the only
# aerial of it: coarser), EPSG:3857, 0.6104 web-m/px x cos(43.528 N) = 0.4425 ground m/px. Read on a crop turned 61.7 deg
# about source px (265, 1737) with a 5 px grid: a long wing with a mansard roof (grey sloped bands round a white flat
# deck) and a hipped block on its west side; the OSM outline's edges (61.7 / 151.5 deg) agree. Tags:
#   MEASURED  = roof edge read on the turned crop, +-1.3 m (3 px)
#   ESTIMATED = from the aerial, range given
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

S = 0.4425                       # MEASURED ground m per px
def M(ku, kv): return (ku * S, -kv * S)          # turned-crop px -> traced frame m (+u SSE, +w ENE)
O = (-0.664, 1.328)              # roof-outline centre in the traced frame (m) = origin

# ---- plan (MEASURED, +-1.3 m): crop px (ku right/SSE, kv down/WSW) -> metres
LONG = (-63, 60, -51, -12)       # ku from..to, kv from..to: 54.4 x 17.3 m, mansard
LOW  = (-27, 48, -12, 45)        # 33.2 x 25.2 m hipped block (runs on under the long wing)
def box(k):
    (u0, w1), (u1, w0) = M(k[0], k[2]), M(k[1], k[3]); return u0, u1, w0, w1
def XY(pts): return [(u - O[0], w - O[1]) for u, w in pts]
def wing_x(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('x', (c0 + c1) / 2, (c1 - c0) / 2, a0, a1, e0, e1)
def wing_y(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('y', (a0 + a1) / 2, (a1 - a0) / 2, c0, c1, e0, e1)
OUTLINE_K = [(-27, 45), (48, 45), (48, -12), (60, -12), (60, -51), (-63, -51), (-63, -12), (-27, -12)]

ROOF_EDGE_H = 6.5       # ASSUMED  two storeys under one eave for both parts (the game's table has 7.5 m), +-1.5 m
PITCH_DEG = 25.0        # ASSUMED  +-7 deg
SLOPE_RUN = 5.5         # ESTIMATED width of the long wing's sloped band: 4.4-6.6 m

P = dict(
    NAME='MountainValleyLodge', PREFIX='MVL', FILE='mountain_valley_lodge', ROT_DEG=-61.7,   # MEASURED +-1 deg
    WINGS=[wing_x(LONG, 'hip', 'hip'), wing_x(LOW, 'hip', 'hip')],
    ROOF_OUTLINE=XY([M(*k) for k in OUTLINE_K]),
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG,
    FLAT_TOP_Z=ROOF_EDGE_H + SLOPE_RUN * math.tan(math.radians(PITCH_DEG)), FLAT_WINGS={0},   # only the long wing
    OVERHANG=0.6, ROOF_T=0.3, FASCIA=0.3, WALL_T=0.35,                         # ASSUMED
    WIN_ROWS=[(0.9, 2.3), (3.8, 5.2)], WIN_BAY=3.4, WIN_W=1.5,                 # ASSUMED
    GLAZED={}, DOORS={0, 6},                                                   # ASSUMED entry on the hipped block, wing end
    DOOR_W=2.0, DOOR_H=2.4, PLINTH_H=0.4, PLINTH_PROUD=0.04,
    CHIMNEYS=[],
    MATERIALS=[('Roof', (0.42, 0.42, 0.42), 0.7, 0.2), ('Log', (0.58, 0.52, 0.44), 0.8, 0.0),
               ('Stone', (0.45, 0.42, 0.39), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.20, 0.12), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5,
    AERIAL_FILE='ref/mountain_valley_lodge_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=2048, ORIGIN_PX=(266.93, 1734.26),
    CAMERAS=[('Verify_Cam_W_entry', (-40, 10, 1.6), (0, 0, 4), 24),
             ('Verify_Cam_E_field', (40, 5, 1.6), (0, 0, 4), 24),
             ('Verify_Cam_S_road', (10, -45, 1.6), (0, 0, 4), 24)],
    CHECK_X=((60 + 63) * S, 1.0), CHECK_Y=((45 + 51) * S, 1.0),
    CHECK_RIDGE=(ROOF_EDGE_H + (LOW[3] - LOW[2]) * S / 2 * math.tan(math.radians(PITCH_DEG)), 0.3),
    ASSUMED=['ROOF_EDGE_H', 'PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'DOORS', 'PLINTH',
             'one eave height for both parts', 'small west lobe and SE porch of the OSM outline not modelled',
             'aerial is 0.44 m/px: edges +-1.3 m'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
