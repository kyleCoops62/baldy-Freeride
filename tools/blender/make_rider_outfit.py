# Headless Blender: layered ski outfit for the current rider (rider.glb, Mixamo-style rig), in the look of
# modern freeski edits: long baggy jacket with hood, baggy pants, helmet, goggles, gloves.
# Every garment is its own skinned mesh on the SAME armature, named "<slot>__<item>" (roadmap item 9 contract),
# so the game can show/hide/tint each layer and the customizer can swap them.
# Run: Blender -b -P tools/blender/make_rider_outfit.py -- <rider.glb> <out_dir>
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = args[0], args[1]
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
body = bpy.data.objects['Body']
for n in ('Icosphere',):
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])

def fabric(name, color, rough=0.85, sheen=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = sheen; return m

def group_weight(v, obj, names):
    idx = {obj.vertex_groups[n].index for n in names if n in obj.vertex_groups}
    return sum(g.weight for g in v.groups if g.group in idx)

def garment(name, groups, offset, extra=None, keep=None, mat=None, smooth=3, src=None):
    """Copy the source verts mostly weighted to `groups`, push them out along normals (baggy fit), keep skin weights."""
    src = src or body
    g = src.copy(); g.data = src.data.copy(); g.name = name; g.data.name = name
    bpy.context.scene.collection.objects.link(g)
    me = g.data; mw = g.matrix_world
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.normal_update()
    dvl = bm.verts.layers.deform.active
    names = {g.vertex_groups[n].index for n in groups if n in g.vertex_groups} if groups else None
    kill = []
    for v in bm.verts:
        w = 1.0 if names is None else sum(wt for gi, wt in v[dvl].items() if gi in names)
        wp = mw @ v.co
        if w < 0.5 or (keep and not keep(wp)): kill.append(v)
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.normal_update()
    for v in bm.verts:
        wp = mw @ v.co
        d = offset + (extra(wp) if extra else 0.0)
        v.co += v.normal * d
    for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    return g

# heights in world space (T-pose, feet on the ground, Z up after import)
zs = [ (body.matrix_world @ v.co).z for v in body.data.vertices ]
H = max(zs)                                   # ≈ 1.8 m
hip = H * 0.53; knee = H * 0.29; ankle = H * 0.06; wrist_x = 0.72

TORSO = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg']
LEGS = ['Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']
HANDS = [n for n in arm.data.bones.keys() if 'Hand' in n]

tops, bottoms = bpy.data.objects['Tops'], bpy.data.objects['Bottoms']
def zr(o): z = [(o.matrix_world @ v.co).z for v in o.data.vertices]; return min(z), max(z)
def xr(o): x = [abs((o.matrix_world @ v.co).x) for v in o.data.vertices]; return max(x)
tz0, tz1 = zr(tops); bz0, bz1 = zr(bottoms); tx = xr(tops)
def join(name, objs):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; objs[0].data.name = name; return objs[0]
JM = fabric('Jacket', (0.55, 0.12, 0.05)); PM = fabric('Pants', (0.1, 0.11, 0.13))
# jacket: the shirt layer pushed out and flared toward the hem + sleeves from the arms + a long hem over the hips/thighs
j1 = garment('j_body', None, 0.04, extra=lambda p: 0.04 * max(0.0, (tz0 + 0.3 - p.z) / 0.3), mat=JM, src=tops)
j2 = garment('j_sleeves', TORSO, 0.04, extra=lambda p: 0.025 * max(0.0, (abs(p.x) - 0.45) / 0.27),
             keep=lambda p: abs(p.x) > tx - 0.03 and abs(p.x) < wrist_x, mat=JM)
j3 = garment('j_hem', None, 0.075, extra=lambda p: 0.03 * max(0.0, (tz0 - p.z) / 0.3),
             keep=lambda p: p.z > tz0 - 0.32, mat=JM, src=bottoms)
jacket = join('jacket__long_01', [j1, j2, j3])
# pants: the pants layer pushed out (baggy) + flared legs down to the boot top
p1 = garment('p_body', None, 0.05, extra=lambda p: 0.04 * max(0.0, (knee - p.z) / 0.35), mat=PM, src=bottoms)
p2 = garment('p_legs', LEGS, 0.05, extra=lambda p: 0.05, keep=lambda p: p.z < bz0 + 0.03 and p.z > ankle, mat=PM)
pants = join('pants__baggy_01', [p1, p2])
gloves = garment('gloves__mitt_01', HANDS, 0.014, mat=fabric('Gloves', (0.05, 0.05, 0.05), 0.6, 0.2), smooth=2)

def rigid(name, mesh_obj, bone, mat):
    """Rigid accessory weighted 100% to one bone."""
    mesh_obj.name = name; mesh_obj.data.materials.clear(); mesh_obj.data.materials.append(mat)
    vg = mesh_obj.vertex_groups.new(name=bone); vg.add(list(range(len(mesh_obj.data.vertices))), 1.0, 'REPLACE')
    mesh_obj.parent = arm; md = mesh_obj.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    for p in mesh_obj.data.polygons: p.use_smooth = True
    return mesh_obj

# head size/centre from the Head-weighted verts
hv = [body.matrix_world @ v.co for v in body.data.vertices if group_weight(v, body, ['Head']) > 0.8]
top_z = max(p.z for p in hv); hv = [p for p in hv if p.z > top_z - 0.24]
xs = [p.x for p in hv]; ys = [p.y for p in hv]
r = max(max(xs) - min(xs), max(ys) - min(ys)) / 2 * 1.05
c = Vector(((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, top_z - r * 0.95))
hood_top = max(p.z for p in hv)
# helmet: shell over the top of the head
bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r * 1.12, location=(c.x, c.y, c.z + r * 0.05))
h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -r * 0.25 or (v.co.y < -r * 0.55 and v.co.z < r * 0.15)], context='VERTS')
bm.to_mesh(h.data); bm.free()
h.modifiers.new('thick', 'SOLIDIFY').thickness = 0.012
bpy.context.view_layer.objects.active = h; bpy.ops.object.modifier_apply(modifier='thick')
helmet = rigid('helmet__std_01', h, 'Head', fabric('Helmet', (0.92, 0.92, 0.9), 0.35, 0.0))
# goggles: wide lens + strap around the helmet
bpy.ops.mesh.primitive_torus_add(major_radius=r * 1.1, minor_radius=0.014, major_segments=40, minor_segments=8, location=(c.x, c.y, c.z + r * 0.05))
strap = rigid('goggles__strap_01', bpy.context.object, 'Head', fabric('Strap', (0.08, 0.08, 0.1), 0.7))
strap.scale.z = 2.2; bpy.context.view_layer.objects.active = strap; bpy.ops.object.transform_apply(scale=True)
front_y = min(p.y for p in hv)   # face points toward -Y in Blender (glTF +Z)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r * 1.1, depth=0.095, location=(c.x, c.y, c.z - r * 0.05))
lens = bpy.context.object; bm = bmesh.new(); bm.from_mesh(lens.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > -r * 0.45], context='VERTS'); bm.to_mesh(lens.data); bm.free()
lensm = bpy.data.materials.new('Lens'); lensm.use_nodes = True; b = lensm.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.9, 0.45, 0.1, 1); b.inputs['Metallic'].default_value = 0.9; b.inputs['Roughness'].default_value = 0.08
goggles = rigid('goggles__lens_01', lens, 'Head', lensm)

# hide hair under the helmet (keep the mesh so the customizer can show it with a beanie later)
if 'Hair' in bpy.data.objects: bpy.data.objects['Hair'].hide_render = True

# export: armature + body + all garments (tops/bottoms base layers stay in the file for layering)
for o in bpy.context.scene.objects: o.select_set(o.type in ('ARMATURE', 'MESH') and o.name != 'Hair')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'rider_outfit.glb'), export_format='GLB', use_selection=True, export_skins=True)
for g in (jacket, pants, gloves, helmet, strap, goggles):
    print('GARMENT', g.name, 'verts', len(g.data.vertices))

# preview: relaxed A-pose, front 3/4
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
for side, s in (('Left', 1), ('Right', -1)):
    pb = arm.pose.bones.get(side + 'Arm')
    if pb: pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.rotation_euler[2] = 0  # reset
bpy.ops.object.mode_set(mode='OBJECT')
for side in ('Left', 'Right'):
    pb = arm.pose.bones.get(side + 'Arm')
    if pb:
        pb.rotation_mode = 'QUATERNION'
        # drop arms ~55° from T-pose toward the body, in the bone's local frame
        axis = Vector((0, 0, 1)) if side == 'Left' else Vector((0, 0, -1))
        pb.rotation_quaternion = Matrix.Rotation(math.radians(55), 4, axis).to_quaternion()
bpy.ops.mesh.primitive_plane_add(size=30); pl = bpy.context.object
snow = bpy.data.materials.new('Snow'); snow.use_nodes = True; snow.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.93, 0.95, 0.98, 1); pl.data.materials.append(snow)
bpy.ops.object.camera_add(location=(1.6, -3.4, 1.35)); cam = bpy.context.object; bpy.context.scene.camera = cam
cam.rotation_euler = (Vector((0, 0, 1.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(25))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 800, 1000; sc.render.filepath = os.path.join(OUT, 'rider_outfit_preview.png')
bpy.ops.render.render(write_still=True); print('DONE')

# ---------------- spring bones for cloth sway (second pass) ----------------
# Four "JacketHem_*" bones under Hips carry the lower jacket. The game springs them (lag + sway against hip motion)
# so the long jacket swings when you carve, land and spin, without a cloth simulation.
def add_hem_bones():
    bpy.ops.object.select_all(action='DESELECT')
    for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0)
    bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones; hips = eb['Hips']; inv = arm.matrix_world.inverted()
    made = []
    for name, sx, sy in (('JacketHem_FL', 1, -1), ('JacketHem_FR', -1, -1), ('JacketHem_BL', 1, 1), ('JacketHem_BR', -1, 1)):
        b = eb.new(name); top = Vector((sx * 0.12, sy * 0.1, tz0 + 0.05)); bot = Vector((sx * 0.14, sy * 0.13, tz0 - 0.3))
        b.head = inv @ top; b.tail = inv @ bot; b.parent = hips; b.use_deform = True; made.append((name, top, bot))
    bpy.ops.object.mode_set(mode='OBJECT')
    # reweight the jacket: below the waist, blend from body weights to the nearest hem bone(s)
    mw = jacket.matrix_world
    for name, _, _ in made:
        if name not in jacket.vertex_groups: jacket.vertex_groups.new(name=name)
    for v in jacket.data.vertices:
        p = mw @ v.co
        t = max(0.0, min(1.0, (tz0 + 0.05 - p.z) / 0.35))   # 0 at the waist → 1 at the hem
        if t <= 0: continue
        for g in v.groups: g.weight *= (1 - t)
        ws = []
        for name, top, bot in made:
            d = (Vector((p.x, p.y)) - Vector((top.x, top.y))).length; ws.append((name, 1 / (d + 0.05) ** 2))
        tot = sum(w for _, w in ws)
        for name, w in ws: jacket.vertex_groups[name].add([v.index], t * w / tot, 'ADD')
    print('HEM bones', [m[0] for m in made])
add_hem_bones()
for o in bpy.context.scene.objects: o.select_set(o.type in ('ARMATURE', 'MESH') and o.name not in ('Hair', 'Plane'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'rider_outfit.glb'), export_format='GLB', use_selection=True, export_skins=True)
print('DONE2')
