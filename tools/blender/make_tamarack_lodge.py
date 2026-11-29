# Tamarack Lodge, Sun Valley Road and Walnut Avenue, Ketchum ID: a 1:1 game asset (town landmark).
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_tamarack_lodge.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.361613, lat 43.682198). The plan is in the building's own frame (local +x runs SE, bearing 136 deg);
# ROT_DEG bakes the turn into the meshes.
#
# Source: 2025 NAIP aerial, tools/blender/ref/tamarack_lodge_naip2025.jpg (pack file landmark_Tamarack_Lodge),
# EPSG:3857, 0.390625 web-m/px x cos(43.682 N) = 0.2825 ground m/px. The pink metal roof was segmented by colour
# (hue <= 13 or >= 170, sat 35-90) and its edges straightened in the building frame. Tags:
#   MEASURED  = segmented roof edge, +-0.85 m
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
O = (-2.1, 0.75)                 # roof-outline centre in the traced frame (m) = origin
def XY(pts): return [(u - O[0], w - O[1]) for u, w in pts]

# ---- plan (MEASURED, +-0.85 m, traced frame metres): an L of two wings at right angles
NE_WING = (-18.2, 14.0, 8.5, 21.5)     # u from..to, w from..to: 32.2 x 13.0 m, along Sun Valley Road
W_WING  = (-18.2, -6.5, -20.0, 21.5)   # 11.7 x 41.5 m, along Walnut Avenue
ANNEX   = (-9.0, 9.4, -17.0, -8.0)    # SE annex off the south end of the W wing (runs on under the W wing roof)
OUTLINE = [(-18.2, -20.0), (-6.5, -20.0), (-6.5, -17.0), (9.4, -17.0), (9.4, -8.0), (-6.5, -8.0), (-6.5, 8.5),
           (14.0, 8.5), (14.0, 21.5), (-18.2, 21.5)]

def wing_x(k, e0, e1):
    u0, u1, w0, w1 = k; (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('x', (c0 + c1) / 2, (c1 - c0) / 2, a0, a1, e0, e1)
def wing_y(k, e0, e1):
    u0, u1, w0, w1 = k; (a0, c0), (a1, c1) = XY([(u0, w0), (u1, w1)])
    return ('y', (a0 + a1) / 2, (a1 - a0) / 2, c0, c1, e0, e1)

P = dict(
    NAME='TamarackLodge', PREFIX='TAM', FILE='tamarack_lodge', ROT_DEG=-46.0,   # MEASURED +-1 deg
    WINGS=[wing_x(NE_WING, 'hip', 'hip'), wing_y(W_WING, 'hip', 'hip'), wing_x(ANNEX, 'gable', 'hip')],
    ROOF_OUTLINE=XY(OUTLINE),
    ROOF_EDGE_H=9.0,     # ASSUMED three storeys (the game's landmark table has 12 m to the ridge), +-1.5 m
    PITCH_DEG=20.0,      # ASSUMED low metal roof, +-6 deg
    OVERHANG=0.8, ROOF_T=0.3, FASCIA=0.3, WALL_T=0.35,                        # ASSUMED
    WIN_ROWS=[(0.9, 2.4), (3.9, 5.4), (6.9, 8.3)], WIN_BAY=3.4, WIN_W=1.5,    # ASSUMED three rows of hotel rooms
    GLAZED={}, DOORS={0, 5},                                                  # ASSUMED Walnut Ave entry + courtyard door
    DOOR_W=2.0, DOOR_H=2.4, PLINTH_H=0.5, PLINTH_PROUD=0.04,
    CHIMNEYS=[],
    MATERIALS=[('Roof', (0.62, 0.43, 0.41), 0.5, 0.6), ('Log', (0.55, 0.47, 0.38), 0.8, 0.0),
               ('Stone', (0.45, 0.42, 0.39), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.20, 0.12), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5,
    AERIAL_FILE='ref/tamarack_lodge_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=1152, ORIGIN_PX=(572.75, 568.82),
    CAMERAS=[('Verify_Cam_N_street', (10, 45, 1.6), (0, 0, 5), 24),
             ('Verify_Cam_W_walnut', (-45, -5, 1.6), (0, 0, 5), 24),
             ('Verify_Cam_S_court', (8, -30, 1.6), (0, 0, 5), 24)],
    CHECK_X=(32.2, 1.0), CHECK_Y=(41.5, 1.0),
    CHECK_RIDGE=(9.0 + 6.5 * math.tan(math.radians(20.0)), 0.3),
    ASSUMED=['ROOF_EDGE_H', 'PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'DOORS', 'PLINTH',
             'hip ends', 'SE annex at full height (likely lower)', 'flat light roof SE of the annex not modelled'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
