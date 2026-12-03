# Limelight Hotel, Ketchum ID (Main St / Sun Valley Rd): a 1:1 game asset (town landmark).
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_limelight_hotel.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.362787, lat 43.678976). The plan is in the building's own frame (local +x runs SE, bearing 135 deg);
# ROT_DEG bakes the turn into the meshes.
#
# Source: 2025 NAIP aerial, tools/blender/ref/limelight_hotel_naip2025.jpg (pack block -10185_4332), EPSG:3857,
# 0.6104 web-m/px x cos(43.679 N) = 0.4414 ground m/px. Read on a crop turned 45 deg about source px (740, 560) with a
# 10 px grid: a flat white roof on an L of three blocks (west wing along the alley, north wing along Sun Valley Rd,
# east block along Main St) round the pool court. Tags:
#   MEASURED  = roof edge read on the turned crop, +-1.3 m (3 px)
#   ESTIMATED = from the aerial, range given
#   ASSUMED   = no source; flagged in the console summary
# The Observatory (Viceroy) across Main St was still a construction site on the 2025 aerial: not modelled.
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

S = 0.4414                       # MEASURED ground m per px
def M(ku, kv): return (ku * S, -kv * S)          # turned-crop px -> traced frame m (+u SE, +w NE)
O = M(2.5, 23.75)                # roof-outline centre in the traced frame (m) = origin
def XY(pts): return [(u - O[0], w - O[1]) for u, w in pts]

# ---- plan (MEASURED, +-1.3 m): crop px from the turn centre (ku right/SE, kv down/SW) -> metres
W_WING = (-75, -20, -50, 97.5)   # ku from..to, kv from..to: 24.3 x 65.1 m along the alley
N_WING = (-75, 80, -50, 12.5)    # 68.4 x 27.6 m along Sun Valley Rd
E_WING = (30, 80, -50, 38.75)    # 22.1 x 39.2 m along Main St
def box(k):
    (u0, w1), (u1, w0) = M(k[0], k[2]), M(k[1], k[3]); return u0, u1, w0, w1
def wing_x(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('x', (c0 + c1) / 2, (c1 - c0) / 2, a0, a1, e0, e1)
def wing_y(k, e0, e1):
    u0, u1, w0, w1 = box(k); (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('y', (a0 + a1) / 2, (a1 - a0) / 2, c0, c1, e0, e1)
OUTLINE_K = [(-75, 97.5), (-20, 97.5), (-20, 12.5), (30, 12.5), (30, 38.75), (80, 38.75), (80, -50), (-75, -50)]

ROOF_EDGE_H = 14.5      # ASSUMED  four storeys of rooms (+-2 m)
PITCH_DEG = 75.0        # flat roof: a steep 1 m band reads as the parapet
SLOPE_RUN = 0.3

P = dict(
    NAME='LimelightHotel', PREFIX='LLH', FILE='limelight_hotel', ROT_DEG=-45.0,   # MEASURED +-1 deg
    WINGS=[wing_y(W_WING, 'hip', 'hip'), wing_x(N_WING, 'hip', 'hip'), wing_y(E_WING, 'hip', 'hip')],
    ROOF_OUTLINE=XY([M(*k) for k in OUTLINE_K]),
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG,
    FLAT_TOP_Z=ROOF_EDGE_H + SLOPE_RUN * math.tan(math.radians(PITCH_DEG)),   # the white flat roof
    OVERHANG=0.0, ROOF_T=0.3, FASCIA=0.3, WALL_T=0.35,                         # ASSUMED
    WIN_ROWS=[(0.9, 2.6), (4.4, 6.0), (7.8, 9.4), (11.2, 12.8)], WIN_BAY=3.8, WIN_W=1.8,   # ASSUMED four rows
    GLAZED={}, DOORS={0, 4},                                                   # ASSUMED lobby + court door
    DOOR_W=2.4, DOOR_H=2.6, PLINTH_H=0.5, PLINTH_PROUD=0.04,
    CHIMNEYS=[],
    MATERIALS=[('Roof', (0.80, 0.79, 0.76), 0.8, 0.0), ('Log', (0.52, 0.42, 0.33), 0.8, 0.0),
               ('Stone', (0.45, 0.42, 0.39), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.20, 0.12), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5,
    AERIAL_FILE='ref/limelight_hotel_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=2048, ORIGIN_PX=(724.97, 578.56),
    CAMERAS=[('Verify_Cam_N_road', (-20, 95, 1.6), (0, 0, 8), 24),
             ('Verify_Cam_E_main', (95, -10, 1.6), (0, 0, 8), 24),
             ('Verify_Cam_S_court', (15, -55, 1.6), (0, 0, 8), 24)],
    CHECK_X=((80 + 75) * S, 1.5), CHECK_Y=((97.5 + 50) * S, 1.5),
    CHECK_RIDGE=(ROOF_EDGE_H + SLOPE_RUN * math.tan(math.radians(PITCH_DEG)), 0.3),
    ASSUMED=['ROOF_EDGE_H', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'DOORS', 'PLINTH',
             'one roof height (rooftop plant boxes not modelled)', 'wall finish and colour'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
