# Seattle Ridge Lodge, Bald Mountain (top of the Seattle Ridge chair), Ketchum ID: a 1:1 game asset.
# Kyle 2026-11-29: "take your assumptions". Only the roof plan is measured; every height is ASSUMED (no wall photo).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_seattle_ridge_lodge.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.401163, lat 43.643931). The building is turned: its long axis runs ESE (bearing 118.5 deg), so the plan
# below is written in the building's own frame and ROT_DEG bakes the turn into the meshes.
#
# Source: 2025 NAIP aerial, tools/blender/ref/seattle_ridge_lodge_naip2025.jpg (pack file lift_Seattle_Ridge_end_B),
# EPSG:3857, 0.390625 web-m/px x cos(43.644 N) = 0.2827 ground m/px. Roof edges traced in a frame rotated 28.5 deg
# (k-px below, 1 k-px = 1 source px). Tags:
#   MEASURED  = traced roof edge on the aerial, +-0.85 m (3 px: edge blur + roof lean)
#   ESTIMATED = derived from the aerial (shadows, proportions), range given
#   ASSUMED   = typical for a 1990s timber/stone day lodge, no source; flagged in the console summary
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

S = 0.28267                 # MEASURED  ground m per px (world file x cos lat)
K0 = (21, 10)               # MEASURED  roof-outline centre in the traced frame (k-px) = origin
def X(ku): return (ku - K0[0]) * S          # traced frame -> building frame (m), +x = ESE
def Y(kv): return -(kv - K0[1]) * S         # +y = NNE

# ---- plan (MEASURED, +-0.85 m): four hipped arms round a central apex + a small north bay
EW_K   = (-78, 120, -30, 40)    # long ESE-WNW wing: ku from..to, kv from..to  (56.0 x 19.8 m)
UP_K   = (-43, 43, -45, 40)     # NNE arm (24.3 m wide, runs through the long wing to its south eave)
BAY_K  = (-23, 18, -63, -45)    # north entry bay (11.6 m wide, 5.1 m deep)
DN_K   = (-40, 30, 5, 83)       # SSW arm (19.8 m wide) to the south terrace

def wing_x(k, e0, e1):
    u0, u1, v0, v1 = k
    return ('x', (Y(v0) + Y(v1)) / 2, abs(Y(v1) - Y(v0)) / 2, X(u0), X(u1), e0, e1)
def wing_y(k, e0, e1):
    u0, u1, v0, v1 = k
    return ('y', (X(u0) + X(u1)) / 2, abs(X(u1) - X(u0)) / 2, Y(v1), Y(v0), e0, e1)

WINGS = [wing_x(EW_K, 'hip', 'hip'),       # ends: west hip, east hip (aerial: hip lines visible both ends)
         wing_y(UP_K, 'hip', 'hip'),       # NNE arm, hipped both ends (south end hides inside the long wing)
         wing_y(BAY_K, 'gable', 'hip'),    # north bay: gable end buried in the NNE arm, hipped north end
         wing_y(DN_K, 'hip', 'gable')]     # SSW arm: hipped south end, gable end buried in the long wing

def outline():
    e, u, b, d = EW_K, UP_K, BAY_K, DN_K
    k = [(d[0], d[3]), (d[1], d[3]), (d[1], e[3]), (e[1], e[3]), (e[1], e[2]), (u[1], e[2]), (u[1], u[2]),
         (b[1], u[2]), (b[1], b[2]), (b[0], b[2]), (b[0], u[2]), (u[0], u[2]), (u[0], e[2]), (e[0], e[2]),
         (e[0], e[3]), (d[0], e[3])]
    return [(X(a), Y(c)) for a, c in k]     # CCW in the building frame (kv grows to the south)

# ---- heights (all ASSUMED: no photo of the walls reached this run)
ROOF_EDGE_H = 4.5      # ASSUMED  eave (bottom of fascia) above ground: one tall storey, +-1.5 m
PITCH_DEG   = 30.0     # ASSUMED  roof pitch (7:12 is typical for snow country), +-7 deg
OVERHANG    = 1.2      # ASSUMED  eave overhang past the wall face, +-0.6 m
ROOF_T      = 0.35     # ASSUMED  roof build-up (deck + insulation + metal), +-0.1 m
FASCIA      = 0.30     # ASSUMED
WALL_T      = 0.40     # ASSUMED  timber-frame wall with stone veneer

P = dict(
    NAME='SeattleRidgeLodge', PREFIX='SRL', FILE='seattle_ridge_lodge', ROT_DEG=-28.5,   # MEASURED +-1 deg (edge angles)
    WINGS=WINGS, ROOF_OUTLINE=outline(),
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG, OVERHANG=OVERHANG, ROOF_T=ROOF_T, FASCIA=FASCIA, WALL_T=WALL_T,
    WIN_ROWS=[(0.9, 3.6)],          # ASSUMED one tall row of windows (sill, head)
    WIN_BAY=3.2, WIN_W=1.8,         # ASSUMED
    GLAZED={0: 12.0, 3: 12.0, 13: 12.0},   # ASSUMED full-height glazing on the three view ends (S, ESE, WNW)
    GLAZE_COLS=5, GLAZE_POST=0.35,  # ASSUMED
    DOORS={8, 14, 15},              # ASSUMED north entry (bay end) + two terrace doors
    DOOR_W=2.0, DOOR_H=2.4,         # ASSUMED
    PLINTH_H=0.9, PLINTH_PROUD=0.08,   # ASSUMED stone base course
    # MEASURED positions (+-1 m): stone chimney on the north gable (free-standing to 9.5 m, ASSUMED height),
    # roof vent at the apex, roof vent on the ESE wing
    CHIMNEYS=[(X(-13), Y(-65), 9.5), (X(-13), Y(8)), (X(33), Y(9))],
    CHIMNEY_W=2.2, CHIMNEY_D=2.2, CHIMNEY_ABOVE=1.0,   # ESTIMATED from the aerial (2-3 m boxes), height ASSUMED
    # MEASURED (+-1.5 m): stone patio on the WNW end and round the SSW arm, top 0.3 m above grade (ASSUMED)
    TERRACE=([(X(-112), Y(-38)), (X(-74), Y(-38)), (X(-74), Y(35.5)), (X(-35), Y(35.5)), (X(-35), Y(78.5)),
              (X(26), Y(78.5)), (X(26), Y(96)), (X(-72), Y(96)), (X(-72), Y(62)), (X(-112), Y(62))], 0.3),
    MATERIALS=[('Roof', (0.30, 0.27, 0.25), 0.8, 0.3), ('Log', (0.52, 0.38, 0.24), 0.75, 0.0),
               ('Stone', (0.47, 0.44, 0.40), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.30, 0.19, 0.10), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5,
    # verification: the aerial at true scale under the model, and three eye-level cameras
    AERIAL_FILE='ref/seattle_ridge_lodge_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=1152, ORIGIN_PX=(253.7, 768.8),
    CAMERAS=[('Verify_Cam_S_terrace', (-6, -62, 1.6), (-4, 0, 5), 24),
             ('Verify_Cam_E_ridge', (64, -20, 1.6), (0, 0, 5), 28),
             ('Verify_Cam_N_entry', (-18, 52, 1.6), (-4, 10, 4), 24)],
    # self-check against the table (want, tolerance)
    CHECK_X=(X(EW_K[1]) - X(EW_K[0]), 1.0), CHECK_Y=(Y(BAY_K[2]) - Y(DN_K[3]), 1.0),
    CHECK_RIDGE=(ROOF_EDGE_H + (UP_K[1] - UP_K[0]) * S / 2 * math.tan(math.radians(PITCH_DEG)), 0.3),
    ASSUMED=['ROOF_EDGE_H', 'PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'GLAZED', 'DOORS',
             'PLINTH', 'chimney heights', 'terrace height', 'east-end roof step at ku 66 not modelled',
             'small west bay window at ku -90 not modelled'],
)

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
