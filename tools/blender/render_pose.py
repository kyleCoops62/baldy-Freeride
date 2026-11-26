"""Render a rider pose dumped by tests/riderfit.mjs (the game's own skinning, outfit and tail sim) with Cycles.

    python3 tools/blender/render_pose.py <pose dir with .ply files> <out.png> [view ...]

views: face (head close-up, standing poses), front, side, back, 34, low (default: 34 side back). Each .ply holds one visible mesh of the rider with its colour baked
per vertex (material colour x the garment's vertex colour); _rNN in the name is the material roughness x100.
Game axes: Y up, +Z forward, +X left; Blender here keeps Y up too (the scene is rotated so Blender's Z-up camera math works).
"""
import bpy, sys, os, glob, math, re
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out = args[0], args[1]
views = args[2:] or ['34', 'side', 'back']

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 560, 700
sc.view_settings.view_transform = 'AgX'
root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
root.rotation_euler = (math.pi / 2, 0, 0)  # game Y-up -> Blender Z-up (game +Z forward becomes Blender -Y)

lo = Vector((9, 9, 9)); hi = Vector((-9, -9, -9))
for f in sorted(glob.glob(os.path.join(src, '*.ply'))):
    bpy.ops.wm.ply_import(filepath=f)
    o = bpy.context.selected_objects[0]; o.parent = root
    r = re.search(r'_r(\d+)\.ply$', f); rough = int(r.group(1)) / 100 if r else 0.6
    m = bpy.data.materials.new(os.path.basename(f)); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough
    ca = nt.nodes.new('ShaderNodeVertexColor')
    if o.data.color_attributes: ca.layer_name = o.data.color_attributes[0].name
    nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    for v in o.data.vertices:
        lo = Vector(map(min, lo, v.co)); hi = Vector(map(max, hi, v.co))

bpy.context.view_layer.update()
# centre in Blender space (game x, -z, y)
c = (lo + hi) / 2; ctr = Vector((c.x, -c.z, c.y))
hd = Vector((c.x, hi.y - 0.15, c.z))  # face shots aim at the head (a standing pose)
w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.62, 0.70, 0.82, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = 0.08
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35)); sc.collection.objects.link(sun)
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, lo.y - 0.005))
gm = bpy.data.materials.new('snow'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.86, 0.9, 0.96, 1)
bpy.context.object.data.materials.append(gm)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = 50; sc.collection.objects.link(cam); sc.camera = cam
# camera directions in game space (x left, y up, z forward) -> Blender (x, -z, y)
VIEW = {'face': (0.35, 0.05, 1), 'face2': (-0.9, 0.05, 0.45), 'front': (0, 0.15, 1), 'side': (-1, 0.12, 0), 'back': (0.25, 0.25, -1), '34': (-0.8, 0.3, 0.75), 'low': (-0.6, -0.1, 0.8)}
shots = []
for vname in views:
    gx, gy, gz = VIEW[vname]; d = Vector((gx, -gz, gy)).normalized()
    tg = ctr if vname[:4] != 'face' else Vector((hd.x, -hd.z, hd.y))   # face: a close-up of the head
    cam.location = tg + d * (4.6 / float(os.environ.get('ZOOM', 1)) if vname[:4] != 'face' else 0.75)   # ZOOM=2 frames the rider twice as close
    cam.rotation_euler = (tg - cam.location).to_track_quat('-Z', 'Y').to_euler()
    fp = out.replace('.png', '_%s.png' % vname); sc.render.filepath = fp; bpy.ops.render.render(write_still=True); shots.append(fp)
try:
    from PIL import Image
    ims = [Image.open(f) for f in shots]; s = Image.new('RGB', (sum(i.width for i in ims), ims[0].height)); x = 0
    for i in ims: s.paste(i, (x, 0)); x += i.width
    s.save(out); [os.remove(f) for f in shots]
except ImportError:
    pass
print('rendered', out)
