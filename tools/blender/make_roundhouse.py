# The Roundhouse, mid-mountain on Bald Mountain (Roundhouse gondola top), Ketchum ID: a 1:1 game asset.
# Kyle 2026-11-29: "take your assumptions". The roof plan is measured; the eave height is estimated from the roof
# shadow; everything else is ASSUMED (no wall photo reached this run).
#
# Run either way:
#   Blender 4.x/5.x Scripting tab -> open this file -> Run Script   (needs lodge_kit.py next to it)
#   Blender -b -P tools/blender/make_roundhouse.py -- [out_dir]   (default <repo>/exports)
#
# Frame: 1 Blender unit = 1 m, +X east, +Y true north, +Z up. Origin = ground at the centre of the roof outline
# (lon -114.387897, lat 43.662420, ground ~2,350 m). The plan is written in the building's own frame (local +x runs
# SE, bearing 142.7 deg) and ROT_DEG bakes the turn into the meshes. The site slopes; the game should seat the model
# on the terrain at the origin (the deck is drawn on flat ground here).
#
# Source: 2025 NAIP aerial, tools/blender/ref/roundhouse_naip2025.jpg (pack file lift_Roundhouse_Gondola_end_B),
# EPSG:3857, 0.390625 web-m/px x cos(43.662 N) = 0.2826 ground m/px. Edges traced in a frame turned 52.7 deg
# (k-px below, 1 k-px = 1 source px, centred on source px (775, 605)). Tags:
#   MEASURED  = traced roof edge, +-0.85 m (3 px: blur + roof lean)
#   ESTIMATED = derived from the aerial, range given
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

S = 0.28259                 # MEASURED  ground m per px
K0 = (-2.25, -2.5)          # MEASURED  roof-outline centre (k-px) = origin
def X(ku): return (ku - K0[0]) * S        # +x = SE (bearing 142.7)
def Y(kv): return -(kv - K0[1]) * S       # +y = NE (bearing 52.7)
def XY(pts): return [(X(u), Y(v)) for u, v in pts]

# ---- plan (MEASURED, +-0.85 m): roof edge segmented by colour on the aerial, then straightened (tools: rh_seg).
# The roof is three hipped sections whose roofs meet in valleys:
#   MAIN  the faceted "round" south-east block (13.6 x 22.8 m), with the deck tucked into a notch on its east side
#   NORTH a 13.5 m section along the NE side between the deck notch and the north-west shadow notch
#   WEST  a 10.8 x 19.2 m wing with its north-west corner cut off
# Overlaps between sections are inside the roof (each section runs on under its neighbour so the valleys close).
def ccw(pts):
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return pts if a > 0 else pts[::-1]

MAIN_K  = [(-17, -31.8), (24.2, -31.8), (49.4, -3.8), (48.9, 18.4), (27.7, 46.2), (22.2, 48.4), (-13.4, 48.9),
           (-17, 38)]
NORTH_K = [(-17, -57), (30.6, -58.4), (33.2, -50.2), (13.5, -10), (-17, -10)]
WEST_K  = [(-55, -12), (-46, -30), (5, -30), (5, 38), (-55, 38)]
OUTLINE_K = [(-17, -57), (30.6, -58.4), (33.2, -50.2), (24.2, -31.8), (49.4, -3.8), (48.9, 18.4), (27.7, 46.2),
             (22.2, 48.4), (-13.4, 48.9), (-17, 38), (-55, 38), (-55, -12), (-46, -30), (-17, -30)]

WINGS = [('poly', ccw(XY(MAIN_K))), ('poly', ccw(XY(NORTH_K))), ('poly', ccw(XY(WEST_K)))]
ROOF_OUTLINE = ccw(XY(OUTLINE_K))
for _n, _w in (('MAIN', MAIN_K), ('NORTH', NORTH_K), ('WEST', WEST_K)):   # the hip solver needs convex sections
    _p = ccw(XY(_w))
    assert all((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0
               for a, b, c in zip(_p[-1:] + _p[:-1], _p, _p[1:] + _p[:1])), _n + ' is not convex'

ROOF_EDGE_H = 4.2      # ESTIMATED from the 2.8 m roof shadow on the NW side at a 50-60 deg sun: 3.4-4.9 m
PITCH_DEG   = 18.0     # ASSUMED  low hip roof (the aerial shows almost no shading change between roof planes), +-6 deg

# deck: timber deck in the east notch and round the south-east facets (MEASURED outline +-1.5 m, height ASSUMED)
DECK_K = [(33, -50.5), (52, -50), (70, -32), (70, 30), (40, 66), (25, 66), (25, 47), (27.7, 46.2), (48.9, 18.4),
          (49.4, -3.8), (24.2, -31.8)]
DECK_H = 0.6            # ASSUMED  deck top above the ground at the wall
RAIL_K = [(33, -50.5), (52, -50), (70, -32), (70, 30), (40, 66), (25, 66)]   # MEASURED railing line (brown edge)


def extra(L, col):
    import bmesh
    bm = bmesh.new()
    pts = XY(RAIL_K); top = DECK_H + 1.07
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        L.beam(bm, (ax, ay, top), (bx, by, top), 0.12)
        L.beam(bm, (ax, ay, DECK_H + 0.5), (bx, by, DECK_H + 0.5), 0.08)
        n = max(1, int(math.hypot(bx - ax, by - ay) // 2.4))
        for i in range(n + (1 if (bx, by) == pts[-1] else 0)):
            t = i / n
            x, y = ax + (bx - ax) * t, ay + (by - ay) * t
            L.box(bm, (x, y, (DECK_H + top) / 2), (0.14, 0.14, top - DECK_H))
    return [L.obj(bm, 'RH_DeckRail', 'Door', col)]


P = dict(
    NAME='Roundhouse', PREFIX='RH', FILE='roundhouse', ROT_DEG=-52.7,      # MEASURED +-1.5 deg (edge angles)
    WINGS=WINGS, ROOF_OUTLINE=ROOF_OUTLINE,
    ROOF_EDGE_H=ROOF_EDGE_H, PITCH_DEG=PITCH_DEG,
    OVERHANG=1.0, ROOF_T=0.35, FASCIA=0.3, WALL_T=0.40,     # ASSUMED
    WIN_ROWS=[(0.9, 2.9)], WIN_BAY=3.0, WIN_W=1.6,          # ASSUMED
    GLAZED=None, GLAZE_COLS=3, GLAZE_POST=0.3,              # set below from the wall list
    DOORS=None,
    DOOR_W=2.0, DOOR_H=2.4, PLINTH_H=0.6, PLINTH_PROUD=0.06,
    CHIMNEYS=[(X(3.75), Y(12.5)), (X(-41), Y(-5)), (X(-24), Y(-5))],   # MEASURED roof vents/chimney positions +-1 m
    CHIMNEY_W=1.4, CHIMNEY_D=1.4, CHIMNEY_ABOVE=1.0,        # ESTIMATED size, ASSUMED height
    TERRACE=(ccw(XY(DECK_K)), DECK_H, 'Log', 'Deck'),
    EXTRA=extra,
    MATERIALS=[('Roof', (0.33, 0.29, 0.26), 0.8, 0.2), ('Log', (0.55, 0.40, 0.25), 0.75, 0.0),
               ('Stone', (0.46, 0.43, 0.40), 0.9, 0.0), ('Glass', (0.06, 0.08, 0.10), 0.05, 0.0),
               ('Door', (0.32, 0.20, 0.11), 0.6, 0.0)],
    TRI_TARGET=15000, LOD1_RATIO=0.5, LOD1_KEEP=('DeckRail',),   # loose posts don't decimate cleanly
    AERIAL_FILE='ref/roundhouse_naip2025.jpg', AERIAL_M_PX=S, AERIAL_PX=1152, ORIGIN_PX=(775.63, 601.70),
    CAMERAS=[('Verify_Cam_E_deck', (40, -30, 1.6), (0, 0, 3), 24),
             ('Verify_Cam_N_gondola', (-20, 45, 1.6), (0, 0, 3), 24),
             ('Verify_Cam_W_wing', (-45, -15, 1.6), (0, 0, 3), 24)],
    CHECK_X=(X(49.4) - X(-55), 1.0), CHECK_Y=(Y(-58.4) - Y(48.9), 1.0),
    CHECK_RIDGE=(ROOF_EDGE_H + 33 * S * math.tan(math.radians(PITCH_DEG)), 0.8),   # ~33 k-px from MAIN's edges
    ASSUMED=['PITCH_DEG', 'OVERHANG', 'ROOF_T', 'FASCIA', 'WALL_T', 'WIN_*', 'GLAZED', 'DOORS', 'PLINTH',
             'chimney heights', 'DECK_H', 'one eave height for both parts', 'flat ground (site slopes)',
             'section split of the roof (valleys) inferred, not seen'],
)
# walls are numbered along ROOF_OUTLINE (CCW). Glazing on the deck facets, doors at the deck, NE side and west end.
_K = OUTLINE_K if ROOF_OUTLINE[0] == XY(OUTLINE_K)[0] else OUTLINE_K[::-1]
_E = list(zip(_K, _K[1:] + _K[:1]))
_idx = lambda a, b: _E.index((a, b)) if (a, b) in _E else _E.index((b, a))
P['GLAZED'] = {_idx((24.2, -31.8), (49.4, -3.8)): 6.0, _idx((49.4, -3.8), (48.9, 18.4)): 4.0,
               _idx((48.9, 18.4), (27.7, 46.2)): 6.0}
P['DOORS'] = {_idx((49.4, -3.8), (48.9, 18.4)), _idx((-17, -57), (30.6, -58.4)), _idx((-55, 38), (-55, -12))}

if __name__ == '__main__' or 'bpy' in sys.modules:
    here = lodge_kit.script_dir(globals())
    lodge_kit.Lodge(P).run(here, lodge_kit.out_dir(here))
