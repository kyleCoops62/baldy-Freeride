# Headless Blender: modular mountain-lodge building kit for Baldy Freeride (original design).
# Run: Blender -b -P tools/blender/make_lodge_kit.py -- <out_dir>
# Grid: 4 m wide modules, 3.2 m storey. Every piece: origin at its bottom-left-front corner on the grid,
#   width along +X, depth along +Z (glTF), +Y up, so pieces snap on a 4 m grid and a 3.2 m storey.
# Pieces (kit/*.glb): wall_solid, wall_window, wall_door, wall_glass, wall_stone, wall_stone_window, corner_post,
#   floor, roof_slope, roof_ridge, gable_glass, gable_timber, deck, deck_rail, stairs, chimney.
# Also: lodge_a.glb (a 3×4-module lodge assembled from the kit) + kit_preview.png.
import bpy, bmesh, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
M, S = 4.0, 3.2           # module width, storey height
T = 0.3                   # wall thickness
PITCH = math.radians(35)  # roof pitch

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, color, rough=0.6, metal=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m
def MATS():
    return dict(wood=mat('Timber', (0.13, 0.075, 0.04), 0.75), log=mat('LogEnds', (0.2, 0.12, 0.06), 0.8),
                stone=mat('Stone', (0.2, 0.19, 0.18), 0.95), glass=mat('Glass', (0.12, 0.18, 0.22), 0.05, 0.3, 0.6),
                trim=mat('Trim', (0.08, 0.08, 0.08), 0.6), roof=mat('RoofMetal', (0.12, 0.2, 0.16), 0.45, 0.6),
                snow=mat('Snow', (0.93, 0.95, 0.98), 0.6), warm=mat('WarmLight', (1.0, 0.8, 0.5), 0.4))
# Blender: X width, -Y depth (→ glTF +Z), Z up. Helpers place boxes by min-corner in "kit space" (x, depth, up).
def box(x0, d0, z0, w, d, h, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x0 + w / 2, -(d0 + d / 2), z0 + h / 2)); o = bpy.context.object
    o.scale = (w, d, h); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2
    return o
def join_export(name):
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # origin = kit grid corner, no leftover rotation
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'kit', name + '.glb'), export_format='GLB', use_selection=True)
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

def logs(x0, z0, w, h, Mt, d0=0):    # horizontal log courses with darker gaps (reads as a timber lodge from far away)
    n = int(h / 0.32)
    for k in range(n):
        box(x0, d0, z0 + k * h / n, w, T, h / n - 0.03, Mt['wood'], bevel=0.04)
        box(x0, d0 + 0.03, z0 + k * h / n + h / n - 0.03, w, T - 0.06, 0.03, Mt['trim'])
def window(x0, z0, w, h, Mt, d0=0):   # frame + glass + sill
    box(x0 - 0.08, d0 - 0.05, z0 - 0.08, w + 0.16, 0.12, 0.08, Mt['trim']); box(x0 - 0.08, d0 - 0.05, z0 + h, w + 0.16, 0.12, 0.08, Mt['trim'])
    box(x0 - 0.08, d0 - 0.05, z0, 0.08, 0.12, h, Mt['trim']); box(x0 + w, d0 - 0.05, z0, 0.08, 0.12, h, Mt['trim'])
    box(x0 + w / 2 - 0.03, d0 - 0.04, z0, 0.06, 0.1, h, Mt['trim'])
    box(x0, d0 + T / 2 - 0.02, z0, w, 0.04, h, Mt['glass'])
    box(x0, d0 + T / 2 + 0.05, z0, w, 0.02, h, Mt['warm'])   # lit interior plane: windows glow at night

def wall(kind):
    reset(); Mt = MATS()
    if kind == 'wall_solid': logs(0, 0, M, S, Mt)
    elif kind == 'wall_window':
        logs(0, 0, M, 0.9, Mt); logs(0, 2.4, M, S - 2.4, Mt); logs(0, 0.9, 1.0, 1.5, Mt); logs(3.0, 0.9, 1.0, 1.5, Mt)
        window(1.0, 0.9, 2.0, 1.5, Mt)
    elif kind == 'wall_door':
        logs(0, 0, 1.3, S, Mt); logs(2.7, 0, 1.3, S, Mt); logs(1.3, 2.4, 1.4, S - 2.4, Mt)
        box(1.3, T / 2 - 0.03, 0, 1.4, 0.06, 2.4, Mt['wood']); box(2.4, -0.02, 1.1, 0.06, 0.06, 0.25, Mt['trim'])
        box(1.2, -0.06, 2.4, 1.6, 0.14, 0.1, Mt['trim'])
    elif kind == 'wall_glass':
        box(0, 0, 0, M, T, 0.4, Mt['stone']); window(0.15, 0.45, M - 0.3, S - 0.6, Mt)
    elif kind == 'wall_stone':
        box(0, 0, 0, M, T + 0.1, S, Mt['stone'], bevel=0.03)
        for k in range(6): box(0, -0.02, k * S / 6, M, 0.03, 0.03, Mt['trim'])
    elif kind == 'wall_stone_window':
        box(0, 0, 0, M, T + 0.1, 0.9, Mt['stone']); box(0, 0, 2.4, M, T + 0.1, S - 2.4, Mt['stone'])
        box(0, 0, 0.9, 1.0, T + 0.1, 1.5, Mt['stone']); box(3.0, 0, 0.9, 1.0, T + 0.1, 1.5, Mt['stone']); window(1.0, 0.9, 2.0, 1.5, Mt)
    return join_export(kind)

def simple(kind):
    reset(); Mt = MATS()
    if kind == 'corner_post':
        box(-0.2, -0.2, 0, 0.4, 0.4, S, Mt['log'], bevel=0.05)
    elif kind == 'floor':
        box(0, 0, -0.25, M, M, 0.25, Mt['wood'])
    elif kind == 'roof_slope':   # one 4×4 m slope panel rising from front edge (low) toward back (high)
        run = M; rise = math.tan(PITCH) * run; L = math.hypot(run, rise)
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (M, L, 0.18); bpy.ops.object.transform_apply(scale=True)
        o.rotation_euler.x = -PITCH; o.location = (M / 2, -run / 2, rise / 2 + 0.09); o.data.materials.append(Mt['roof'])
        bpy.ops.mesh.primitive_cube_add(size=1); s = bpy.context.object; s.scale = (M, L * 0.92, 0.14); bpy.ops.object.transform_apply(scale=True)
        s.rotation_euler.x = -PITCH; s.location = (M / 2, -run / 2, rise / 2 + 0.25); s.data.materials.append(Mt['snow'])
        for k in range(1, 8): box(k * M / 8 - 0.02, 0, 0.18, 0.04, 0.05, 0.05, Mt['trim'])   # seam caps at the eave
    elif kind == 'roof_ridge':
        box(0, -0.25, 0, M, 0.5, 0.25, Mt['roof']); box(0, -0.3, 0.2, M, 0.6, 0.15, Mt['snow'])
    elif kind in ('gable_glass', 'gable_timber'):
        rise = math.tan(PITCH) * M   # triangle 8 m wide (2 modules) × rise
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in ((0, 0, 0), (2 * M, 0, 0), (M, 0, rise))]
        f = bm.faces.new(vs); ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.y -= T
        me = bpy.data.meshes.new(kind); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(kind, me); bpy.context.scene.collection.objects.link(o)
        if kind == 'gable_timber': o.data.materials.append(Mt['wood'])
        else:
            o.data.materials.append(Mt['glass'])
            for x in (M * 0.5, M, M * 1.5): box(x - 0.05, -0.05, 0, 0.1, 0.12, rise * (1 - abs(x - M) / M), Mt['trim'])
            box(M * 0.45, -0.05, rise * 0.45, M * 1.1, 0.12, 0.08, Mt['trim'])
        o.location.y = 0
    elif kind == 'deck':
        box(0, 0, -0.2, M, M, 0.12, Mt['wood'])
        for x in (0.15, M - 0.15):
            for z in (0.15, M - 0.15): box(x - 0.1, z - 0.1, -3.2, 0.2, 0.2, 3.0, Mt['log'])
    elif kind == 'deck_rail':
        box(0, 0, 0.95, M, 0.08, 0.08, Mt['wood']); box(0, 0, 0.1, M, 0.08, 0.06, Mt['wood'])
        for k in range(9): box(k * M / 8 - 0.03, 0.01, 0.1, 0.06, 0.06, 0.85, Mt['wood'])
    elif kind == 'stairs':
        n = 10
        for k in range(n): box(0, k * 0.3, k * S / n, 1.4, 0.3, 0.06, Mt['wood'])
    elif kind == 'chimney':
        box(0, 0, 0, 1.0, 1.0, 9.0, Mt['stone'], bevel=0.03); box(-0.1, -0.1, 9.0, 1.2, 1.2, 0.2, Mt['trim']); box(0, 0, 9.2, 1.0, 1.0, 0.15, Mt['snow'])
    return join_export(kind)

os.makedirs(os.path.join(out, 'kit'), exist_ok=True)
for k in ('wall_solid', 'wall_window', 'wall_door', 'wall_glass', 'wall_stone', 'wall_stone_window'): print('PART', k, wall(k))
for k in ('corner_post', 'floor', 'roof_slope', 'roof_ridge', 'gable_glass', 'gable_timber', 'deck', 'deck_rail', 'stairs', 'chimney'): print('PART', k, simple(k))

# ---------------- lodge_a: assembled from the kit (2 modules wide × 3 deep, stone ground floor, timber upper, glass gable)
reset()
def put(piece, x, depth, up, rotY=0):
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, 'kit', piece + '.glb'))
    for o in bpy.context.selected_objects:
        if o.parent is None: o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(rotY)); o.location = (x, -depth, up)
W2, D3 = 2, 3
for lvl, (plain, win) in enumerate((('wall_stone', 'wall_stone_window'), ('wall_solid', 'wall_window'))):
    z = lvl * S
    for i in range(W2):            # front (glass on upper floor) and back
        put('wall_glass' if lvl == 1 else ('wall_door' if i == 0 else win), i * M, 0, z)
        put(win, (i + 1) * M, D3 * M, z, 180)
    for j in range(D3):            # sides
        put(win if j == 1 else plain, 0, (j + 1) * M, z, 90)
        put(win if j != 1 else plain, W2 * M, j * M, z, -90)
    for i in range(W2):
        for j in range(D3): put('floor', i * M, j * M, z)
for x in (0, W2 * M):
    for d in (0, D3 * M): put('corner_post', x, d, 0); put('corner_post', x, d, S)
top = 2 * S
put('gable_glass', 0, 0, top); put('gable_timber', 0, D3 * M - T, top)
for j in range(D3):   # roof: left slope rises toward the ridge (x = M), right slope mirrored
    put('roof_slope', -0.6, j * M + M, top - 0.2, 90); put('roof_slope', W2 * M + 0.6, j * M, top - 0.2, -90)
    put('roof_ridge', M, (j + 1) * M, top + math.tan(PITCH) * M - 0.05, 90)
for i in range(W2):
    put('deck', i * M, -M, S); put('deck_rail', i * M, -M, S)
put('stairs', -1.5, -M - 3.0, 0)
put('chimney', W2 * M - 1.6, D3 * M - 1.4, 0)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); lodge = bpy.context.object; lodge.name = 'lodge_a'
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'lodge_a.glb'), export_format='GLB', use_selection=True)
print('LODGE tris', sum(len(p.vertices) - 2 for p in lodge.data.polygons), 'dims', tuple(round(v, 1) for v in lodge.dimensions))

bpy.ops.mesh.primitive_plane_add(size=120, location=(4, -6, 0)); bpy.context.object.data.materials.append(MATS()['snow'])
bpy.ops.object.camera_add(location=(-14, 18, 9)); cam = bpy.context.object; bpy.context.scene.camera = cam
cam.rotation_euler = (Vector((4, -5, 4)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 30
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(-140))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1200, 800; sc.render.filepath = os.path.join(out, 'lodge_preview.png')
bpy.ops.render.render(write_still=True); print('DONE')
