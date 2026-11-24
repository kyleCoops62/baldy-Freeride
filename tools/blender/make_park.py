# Headless Blender: original terrain-park rails and boxes for Baldy Freeride.
# Run: Blender -b -P tools/blender/make_park.py -- <out_dir>
# Each feature: origin on the snow at the START (in-run end) of the feature, riding direction +Z (glTF), +Y up.
# A node named "slide" (empty) marks the start of the slide surface; the slide line runs along the feature's top centre.
import bpy, bmesh, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, color, rough=0.4, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def MT():
    return dict(rail=mat('RailSteel', (0.78, 0.79, 0.8), 0.25, 1.0), leg=mat('LegPaint', (0.08, 0.09, 0.1), 0.6, 0.3),
                top=mat('BoxTop', (0.05, 0.05, 0.06), 0.35, 0.1), side=mat('BoxSide', (0.85, 0.3, 0.08), 0.5),
                edge=mat('BoxEdge', (0.7, 0.7, 0.72), 0.3, 1.0), stripe=mat('Stripe', (0.95, 0.85, 0.2), 0.5))
# Blender: riding direction -Y (→ glTF +Z). Path = list of (along, height) points.
def tube_along(pts, r, m):
    curve = bpy.data.curves.new('c', 'CURVE'); curve.dimensions = '3D'; curve.bevel_depth = r; curve.bevel_resolution = 4
    sp = curve.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, (a, h) in enumerate(pts): sp.points[i].co = (0, -a, h, 1)
    o = bpy.data.objects.new('tube', curve); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); return o
def leg(a, h, m, r=0.05):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=r, depth=h + 0.6, location=(0, -a, (h - 0.6) / 2)); bpy.context.object.data.materials.append(m)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -a, -0.55)); f = bpy.context.object; f.scale = (0.5, 0.3, 0.1); f.data.materials.append(m)
def box_along(pts, w, h, Mt):   # a box (rectangular section) following a polyline profile; top surface at the given heights
    bm = bmesh.new(); prev = None
    for a, top in pts:
        ring = [bm.verts.new(v) for v in ((-w / 2, -a, top), (w / 2, -a, top), (w / 2, -a, top - h), (-w / 2, -a, top - h))]
        if prev:
            for i in range(4):
                f = bm.faces.new((prev[i], prev[(i + 1) % 4], ring[(i + 1) % 4], ring[i])); f.material_index = 0 if i == 0 else 1
        if prev is None: f = bm.faces.new(list(reversed(ring))); f.material_index = 1   # in-run end cap
        prev = ring
    f = bm.faces.new(prev); f.material_index = 1                                          # out-run end cap
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('box', me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(Mt['top']); o.data.materials.append(Mt['side'])
    for side in (-1, 1):   # steel edge strips along both top edges
        tube_along([(a, t - 0.01) for a, t in pts], 0.02, Mt['edge']).location.x = side * w / 2
    return o
def finish(name, slide_h):
    bpy.ops.object.empty_add(location=(0, 0, slide_h)); e = bpy.context.object; e.name = 'slide'
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); e.parent = o
    for x in bpy.context.scene.objects: x.select_set(x in (o, e))
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', use_selection=True)
    print('PART', name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'len', round(o.dimensions.y, 1))

def rail(name, pts, legs):
    reset(); Mt = MT(); tube_along(pts, 0.045, Mt['rail'])
    for a in legs:
        h = next(h for (aa, h) in reversed(pts) if aa <= a) if a > pts[0][0] else pts[0][1]
        # interpolate the height at a
        for (a0, h0), (a1, h1) in zip(pts, pts[1:]):
            if a0 <= a <= a1: h = h0 + (h1 - h0) * (a - a0) / max(1e-6, a1 - a0)
        leg(a, h - 0.05, Mt['leg'])
    finish(name, pts[0][1])
def box(name, pts, w=0.5, legs=()):
    reset(); Mt = MT(); box_along(pts, w, 0.35, Mt)
    for a in legs:
        for (a0, h0), (a1, h1) in zip(pts, pts[1:]):
            if a0 <= a <= a1: leg(a, h0 + (h1 - h0) * (a - a0) / max(1e-6, a1 - a0) - 0.35, Mt['leg'], 0.07)
    finish(name, pts[0][1])

os.makedirs(out, exist_ok=True)
rail('rail_flat_8m', [(0, 0.55), (8, 0.55)], (0.4, 4, 7.6))
rail('rail_flatdown_10m', [(0, 0.7), (4, 0.7), (4.6, 0.62), (10, -0.6)], (0.4, 3.8, 7, 9.6))
rail('rail_kink_12m', [(0, 0.7), (3.5, 0.7), (4.2, 0.55), (8, -0.3), (8.7, -0.4), (12, -0.4)], (0.4, 3.4, 6, 9, 11.6))
rail('rail_rainbow_9m', [(a, 0.35 + 1.0 * math.sin(math.pi * a / 9)) for a in [i * 0.5 for i in range(19)]], (0.4, 4.5, 8.6))
box('box_flat_8m', [(0, 0.55), (8, 0.55)], 0.5, (1, 4, 7))
box('box_wide_flatdown_12m', [(0, 0.7), (5, 0.7), (5.6, 0.6), (12, -0.6)], 0.9, (1, 4.5, 8, 11))
box('box_rainbow_10m', [(a, 0.3 + 1.1 * math.sin(math.pi * a / 10)) for a in [i * 0.5 for i in range(21)]], 0.6, (1, 5, 9))

# preview lineup
reset()
for i, n in enumerate(['rail_flat_8m', 'rail_flatdown_10m', 'rail_kink_12m', 'rail_rainbow_9m', 'box_flat_8m', 'box_wide_flatdown_12m', 'box_rainbow_10m']):
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, n + '.glb'))
    for o in bpy.context.selected_objects:
        if o.parent is None: o.location.x = (i - 3) * 3.2
bpy.ops.mesh.primitive_plane_add(size=120); bpy.context.object.data.materials.append(mat('Snow', (0.93, 0.95, 0.98), 0.6))
bpy.ops.object.camera_add(location=(14, 8, 7)); cam = bpy.context.object; bpy.context.scene.camera = cam
cam.rotation_euler = (Vector((0, -5, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 28
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1200, 700; sc.render.filepath = os.path.join(out, 'park_preview.png')
bpy.ops.render.render(write_still=True); print('DONE')
