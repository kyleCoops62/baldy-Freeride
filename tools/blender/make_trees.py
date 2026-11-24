# Headless Blender: original winter tree set for Baldy Freeride (subalpine fir, Engelmann-style spruce, aspen).
# Run: Blender -b -P tools/blender/make_trees.py -- <out_dir>
# Output per tree: <name>.glb (+ convert with tools/glb2gltf.mjs), plus trees_preview.png lineup.
# Conventions: +Y up (glTF), origin on the ground at the trunk, ~10-14 m tall (scale per instance in game),
# small: low-poly, flat-shaded, plain materials (Bark, Needles, Snow, AspenBark) so the game can tint/instance them.
import bpy, bmesh, math, random, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, rough=0.85):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    return m

def cone(r, h, z, verts, m, jitter=0.0, droop=0.0, seed=0):
    rnd = random.Random(seed)
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0.02, depth=h, location=(0, 0, z + h / 2))
    o = bpy.context.object; o.data.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts:
        d = math.hypot(v.co.x, v.co.y)
        if d > r * 0.5:
            k = 1 + rnd.uniform(-jitter, jitter); v.co.x *= k; v.co.y *= k; v.co.z -= droop * d / r + rnd.uniform(0, droop * 0.4)
    bm.to_mesh(o.data); bm.free(); o.rotation_euler.z = rnd.uniform(0, math.tau)
    return o

def join(name):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); t = bpy.context.object; t.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_flat(); return t

def export(name):
    for o in bpy.context.scene.objects: o.select_set(o.name == name)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', use_selection=True)
    o = bpy.data.objects[name]; tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('TREE', name, 'tris', tris, 'height', round(o.dimensions.z, 2))

def fir(seed=1):   # subalpine fir: narrow spire, short stiff branches, heavy snow caps
    reset(); r = random.Random(seed); H = 12.0
    bark, need, snow = mat('Bark', (0.24, 0.17, 0.12), 0.95), mat('Needles', (0.035, 0.10, 0.055)), mat('Snow', (0.93, 0.95, 0.98), 0.6)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.2, radius2=0.03, depth=H, location=(0, 0, H / 2)); bpy.context.object.data.materials.append(bark)
    tiers = 10
    for i in range(tiers):
        t = i / tiers; rad = 1.9 * (1 - t) ** 1.05 + 0.2; z = 1.4 + t * (H - 2.0); h = (H - 1.5) / tiers * 1.6
        cone(rad, h, z, 9, need, 0.15, 0.15, seed * 31 + i)
        s = cone(rad * 0.9, h * 0.45, z + h * 0.42, 9, snow, 0.12, 0.08, seed * 31 + i); s.scale.z = 1
    join('fir'); export('fir')

def spruce(seed=2):  # spruce: wider, drooping layered skirts, less snow
    reset(); H = 14.0
    bark, need, snow = mat('Bark', (0.26, 0.18, 0.12), 0.95), mat('Needles', (0.03, 0.085, 0.06)), mat('Snow', (0.93, 0.95, 0.98), 0.6)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.28, radius2=0.03, depth=H, location=(0, 0, H / 2)); bpy.context.object.data.materials.append(bark)
    tiers = 12
    for i in range(tiers):
        t = i / tiers; rad = 3.0 * (1 - t) ** 1.2 + 0.25; z = 0.8 + t * (H - 1.6); h = (H - 1.0) / tiers * 1.8
        cone(rad, h, z, 12, need, 0.22, 0.45, seed * 31 + i)
        if i % 2 == 0: cone(rad * 0.8, h * 0.35, z + h * 0.55, 12, snow, 0.12, 0.1, seed * 17 + i)
    join('spruce'); export('spruce')

def aspen(seed=3):   # aspen in winter: white trunk with dark eyes, bare branching crown
    reset(); r = random.Random(seed); H = 11.0
    bark = mat('AspenBark', (0.83, 0.82, 0.76), 0.7); dark = mat('Bark', (0.12, 0.11, 0.1), 0.9); snow = mat('Snow', (0.93, 0.95, 0.98), 0.6)
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.17, radius2=0.04, depth=H, location=(0, 0, H / 2)); bpy.context.object.data.materials.append(bark)
    for k in range(7):   # dark knots ("eyes") on the trunk
        z = 1.0 + k * 1.1; a = r.uniform(0, math.tau); rad = 0.17 - 0.012 * z
        bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=0.06, location=(math.cos(a) * rad, math.sin(a) * rad, z))
        o = bpy.context.object; o.scale = (1, 1, 0.45); o.data.materials.append(dark)
    def branch(p, d, length, rad, depth):
        end = p + d * length
        mid = (p + end) / 2; bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=rad, depth=length, location=mid)
        o = bpy.context.object; o.data.materials.append(bark if depth == 0 else dark)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
        if depth < 2:
            for _ in range(2):
                nd = (d + Vector((r.uniform(-0.6, 0.6), r.uniform(-0.6, 0.6), r.uniform(0.1, 0.6)))).normalized()
                branch(end, nd, length * 0.62, rad * 0.6, depth + 1)
    for k in range(9):
        z = H * (0.5 + 0.45 * k / 9); a = k * 2.4
        d = Vector((math.cos(a), math.sin(a), 0.9)).normalized()
        branch(Vector((0, 0, z)), d, 1.6 - 0.08 * k, 0.045, 1)
    join('aspen'); export('aspen')

os.makedirs(out, exist_ok=True)
fir(); spruce(); aspen()

# lineup preview
reset()
for i, n in enumerate(['fir', 'spruce', 'aspen']):
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, n + '.glb'))
    for o in bpy.context.selected_objects: o.location.x = (i - 1) * 9
snow = mat('Ground', (0.93, 0.95, 0.98), 0.6)
bpy.ops.mesh.primitive_plane_add(size=120); bpy.context.object.data.materials.append(snow)
bpy.ops.object.camera_add(location=(0, -34, 9)); cam = bpy.context.object; bpy.context.scene.camera = cam
cam.rotation_euler = (Vector((0, 0, 6)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 38
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1200, 700; sc.render.filepath = os.path.join(out, 'trees_preview.png')
bpy.ops.render.render(write_still=True)
print('DONE')
