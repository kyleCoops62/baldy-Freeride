# Best Western Plus Kentwood Lodge, Main Street, Ketchum ID: a 1:1 game asset (town landmark).
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_kentwood_lodge.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.361911, lat 43.679513). The plan is in the building's own frame (local +x runs SE, bearing 134 deg);
# ROT_DEG bakes the turn into the meshes.
#
# Source: 2025 NAIP aerial, tools/blender/ref/kentwood_lodge_naip2025.jpg (pack file landmark_Best_Western_Plus_Kentwood_Lodge),
# EPSG:3857, 0.390625 web-m/px x cos(43.680 N) = 0.2825 ground m/px. Read on a crop turned 44 deg about source px
# (567, 577) with a 10 px grid: a mansard roof, beige sloped bands round a white flat deck, on a U of three wings
# (west wing along Main Street, north wing, short east arm) round the parking court. Tags:
#   MEASURED  = roof edge read on the turned crop, +-0.85 m (3 px)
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

S = 0.2825                       # MEASURED ground m per px
def M(ku, kv): return (ku * S, -kv * S)          # turned-crop px -> traced frame m (+u SE, +w NE)
O = (11.585, 8.475)              # roof-outline centre in the traced frame (m) = origin
def XY(pts): return [(u - O[0], w - O[1]) for u, w in pts]

# ---- plan (MEASURED, +-0.85 m): crop px (ku right/SE, kv down/SW) -> metres
W_WING = (-45, -2, -122, 62)     # ku from..to, kv from..to: 12.1 x 52.0 m along Main Street
N_WING = (-45, 127, -80, 0)      # 48.6 x 22.6 m
E_ARM  = (88, 127, 0, 60)        # 11.0 x 17.0 m, the court's SE side
def box(k):
    (u0, w1), (u1, w0) = M(k[0], k[2]), M(k[1], k[3]); return u0, u1, w0, w1
def wing_x(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('x', (c0 + c1) / 2, (c1 - c0) / 2, a0, a1, e0, e1)
def wing_y(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('y', (a0 + a1) / 2, (a1 - a0) / 2, c0, c1, e0, e1)
OUTLINE_K = [(-45, 62), (-2, 62), (-2, 0), (88, 0), (88, 60), (127, 60), (127, -80), (-2, -80), (-2, -122), (-45, -122)]

ROOF_EDGE_H = 7.0       # ASSUMED  eave over two full storeys, the third inside the mansard (+-1.5 m)
PITCH_DEG = 35.0        # ASSUMED  mansard slope (+-10 deg)
SLOPE_RUN = 4.5         # ESTIMATED width of the beige sloped band on the aerial: 3.7 m (west wing) to 6.5 m (north wing)

P = dict(
    NAME='KentwoodLodge', PREFIX='KWL', FILE='kentwood_lodge', ROT_DEG=-44.0,   # MEASURED +-1 deg (OSM walls 43-45 / 134-136)
    WINGS=[wing_y(W_WING, 'hip', 'hip'), wing_x(N_WING, 'hip', 'hip'), wing_y(E_ARM, 'hip', 'gable')],
    ROOF_OUTLINE=XY([M(*k) for k in OUTLINE_K]),
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG,
    FLAT_TOP_Z=ROOF_EDGE_H + SLOPE_RUN * math.tan(math.radians(PITCH_DEG)),   # the white flat deck
    OVERHANG=0.5, ROOF_T=0.3, FASCIA=0.3, WALL_T=0.35,                         # ASSUMED
    WIN_ROWS=[(0.9, 2.4), (3.9, 5.4)], WIN_BAY=3.6, WIN_W=1.6,                 # ASSUMED two rows of rooms in the walls
    GLAZED={}, DOORS={0, 2, 3},                                                # ASSUMED south-end lobby, court doors
    DOOR_W=2.0, DOOR_H=2.4, PLINTH_H=0.4, PLINTH_PROUD=0.04,
    CHIMNEYS=[],
    MATERIALS=[('Roof', (0.62, 0.57, 0.48), 0.75, 0.0), ('Log', (0.60, 0.52, 0.42), 0.8, 0.0),
               ('Stone', (0.45, 0.42, 0.39), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.20, 0.12), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5,
    AERIAL_FILE='ref/kentwood_lodge_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=1152, ORIGIN_PX=(617.34, 583.91),
    CAMERAS=[('Verify_Cam_W_main', (-45, -5, 1.6), (0, 0, 5), 24),
             ('Verify_Cam_E_court', (35, -15, 1.6), (0, 0, 5), 24),
             ('Verify_Cam_N', (5, 45, 1.6), (0, 0, 5), 24)],
    CHECK_X=((127 + 45) * S, 1.0), CHECK_Y=((62 + 122) * S, 1.0),
    CHECK_RIDGE=(ROOF_EDGE_H + SLOPE_RUN * math.tan(math.radians(PITCH_DEG)), 0.2),
    ASSUMED=['ROOF_EDGE_H', 'PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'DOORS', 'PLINTH',
             'one slope run for every wing (aerial 3.7-6.5 m)', 'third-floor dormers in the mansard not modelled',
             'low entrance canopy at the south end of the west wing not modelled'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
