# Headless Blender: original chairlift parts for Baldy Freeride.
# Run: Blender -b -P tools/blender/make_lift.py -- <out_dir>
# lift_tower.glb : origin at ground under the pole; +Y up; line of travel along +Z. Empties cable_L / cable_R mark
#                  where the haul rope sits on the sheaves (game hangs the rope and chairs between towers there).
# lift_chair.glb : detachable quad chair; origin = rope grip point (hang it from the cable); seat faces +Z (uphill travel).
import bpy, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, color, rough=0.5, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def cyl(r, depth, loc, rot=(0, 0, 0), m=None, verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.data.materials.append(m); return o
def box(size, loc, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2
    return o
def bar(a, b, r, m, verts=8):  # cylinder between two points
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    o.data.materials.append(m); return o
def join(name):
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
    o = bpy.context.object; o.name = name; return o
def export(names, fname):
    for o in bpy.context.scene.objects: o.select_set(o.name in names)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, fname), export_format='GLB', use_selection=True)

# Blender axes: Z up, travel along -Y (→ glTF +Z)
STEEL = ('Steel', (0.35, 0.37, 0.4), 0.45, 0.85)
def tower(H=11.0):
    reset()
    steel = mat(*STEEL); paint = mat('TowerPaint', (0.16, 0.2, 0.26), 0.5, 0.4); rubber = mat('Rubber', (0.03, 0.03, 0.03), 0.9)
    yellow = mat('Safety', (0.85, 0.65, 0.1), 0.6); conc = mat('Concrete', (0.55, 0.55, 0.53), 0.95)
    box((1.6, 1.6, 0.6), (0, 0, 0.1), conc, bevel=0.05)                       # footing (sunk 0.2 m)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.42, radius2=0.3, depth=H, location=(0, 0, 0.4 + H / 2))
    bpy.context.object.data.materials.append(paint)                          # tapered pole
    top = 0.4 + H
    box((5.4, 0.35, 0.45), (0, 0, top), paint, bevel=0.03)                    # crossarm
    for sx in (-1, 1):                                                        # ladder rails + rungs up the pole side
        bar((sx * 0.18, 0.45, 0.8), (sx * 0.15, 0.36, top - 0.4), 0.025, yellow)
    for k in range(int((top - 1.2) / 0.35)):
        z = 1.0 + k * 0.35; bar((-0.18, 0.44 - z * 0.008, z), (0.18, 0.44 - z * 0.008, z), 0.015, yellow)
    cable_z = top + 0.55
    for side, sx in (('L', -1), ('R', 1)):
        x = sx * 2.35
        box((0.12, 3.0, 0.12), (x, 0, top + 0.3), steel)                      # sheave train beam
        for j in range(4):                                                    # 4 sheaves (wheels) per side
            y = -1.05 + j * 0.7
            cyl(0.24, 0.1, (x, y, cable_z - 0.24), (0, math.pi / 2, 0), rubber, 20)
            cyl(0.1, 0.12, (x, y, cable_z - 0.24), (0, math.pi / 2, 0), steel, 12)
        bpy.ops.object.empty_add(location=(x, 0, cable_z)); bpy.context.object.name = 'cable_' + side
    box((5.6, 1.0, 0.06), (0, 0, top + 0.05), mat('Grate', (0.25, 0.25, 0.27), 0.7, 0.6))   # maintenance platform
    body = join('lift_tower')
    empties = [o for o in bpy.context.scene.objects if o.type == 'EMPTY']
    for e in empties: e.parent = body
    export({'lift_tower', 'cable_L', 'cable_R'}, 'lift_tower.glb')
    print('PART lift_tower tris', sum(len(p.vertices) - 2 for p in body.data.polygons), 'height', round(body.dimensions.z, 2))

def chair():
    reset()
    steel = mat(*STEEL); seat = mat('SeatPad', (0.08, 0.16, 0.32), 0.7); dark = mat('Grip', (0.1, 0.1, 0.11), 0.5, 0.7)
    W = 2.4                                                                   # quad seat width
    box((0.5, 0.3, 0.35), (0, 0, 0), dark, bevel=0.03)                        # grip on the rope (origin)
    bar((0, 0, -0.1), (0, 0, -1.9), 0.05, steel)                              # hanger arm
    bar((0, 0, -1.9), (0, 0.35, -2.2), 0.05, steel)
    bar((-W / 2, 0.35, -2.2), (W / 2, 0.35, -2.2), 0.045, steel)              # top back bar
    box((W, 0.08, 0.55), (0, 0.42, -2.55), seat, rot=(math.radians(-10), 0, 0), bevel=0.02)   # backrest
    box((W, 0.55, 0.1), (0, 0.12, -2.88), seat, bevel=0.02)                   # seat
    for x in (-W / 2, -W / 4, 0, W / 4, W / 2):
        bar((x, 0.35, -2.2), (x, 0.38, -2.9), 0.025, steel)                   # back frame uprights
    for sx in (-1, 1):
        bar((sx * W / 2, 0.38, -2.9), (sx * W / 2, -0.15, -2.9), 0.03, steel) # side frame
        bar((sx * W / 2, 0.35, -2.2), (sx * W / 2, -0.25, -2.45), 0.03, steel)  # armrest / bar pivot
    bar((-W / 2, -0.25, -2.45), (W / 2, -0.25, -2.45), 0.03, steel)           # safety bar (down position)
    bar((-W / 2 + 0.2, -0.25, -2.45), (-W / 2 + 0.2, -0.3, -2.95), 0.025, steel)
    bar((W / 2 - 0.2, -0.25, -2.45), (W / 2 - 0.2, -0.3, -2.95), 0.025, steel)
    bar((-W / 2 + 0.2, -0.3, -2.95), (W / 2 - 0.2, -0.3, -2.95), 0.025, steel)  # footrest
    c = join('lift_chair'); export({'lift_chair'}, 'lift_chair.glb')
    print('PART lift_chair tris', sum(len(p.vertices) - 2 for p in c.data.polygons))

os.makedirs(out, exist_ok=True)
tower(); chair()

# preview: two towers + rope + chairs
reset()
for i, y in enumerate((0, -24)):
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, 'lift_tower.glb'))
    for o in bpy.context.selected_objects:
        if o.parent is None: o.location.y = y
bpy.context.view_layer.update()
cables = sorted([o for o in bpy.context.scene.objects if o.name.startswith('cable_')], key=lambda o: o.name)
pts = {}
for o in cables: pts.setdefault(o.name.split('.')[0], []).append(o.matrix_world.translation.copy())
rope = mat('Rope', (0.1, 0.1, 0.1), 0.6, 0.5)
for k, v in pts.items():
    if len(v) == 2: bar(v[0], v[1], 0.025, rope)
for k, y in (('cable_R', -8), ('cable_L', -16)):
    if k in pts:
        bpy.ops.import_scene.gltf(filepath=os.path.join(out, 'lift_chair.glb'))
        p = pts[k][0]
        for o in bpy.context.selected_objects:
            if o.parent is None: o.location = (p.x, y, p.z - 0.1)
bpy.ops.mesh.primitive_plane_add(size=120); bpy.context.object.data.materials.append(mat('Snow', (0.93, 0.95, 0.98), 0.6))
bpy.ops.object.camera_add(location=(16, 8, 8)); cam = bpy.context.object; bpy.context.scene.camera = cam
cam.rotation_euler = (Vector((0, -12, 8)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 30
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1200, 760; sc.render.filepath = os.path.join(out, 'lift_preview.png')
bpy.ops.render.render(write_still=True); print('DONE')
