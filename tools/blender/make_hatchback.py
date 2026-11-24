# Headless Blender: original beat-up '98-style hatchback for Baldy Freeride (the player's starter car).
# Run: /Applications/Blender.app/... -b -P tools/blender/make_hatchback.py -- <out_dir>
# Output: hatchback.glb + hatchback_preview.png
# Conventions (glTF): +Y up, car front faces +Z, origin = ground point under the car's center (wheels touch y=0).
# Nodes: Body (one mesh, several materials), wheel_FL, wheel_FR, wheel_RL, wheel_RR (pivot at hub, spin on local X).
import bpy, bmesh, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

L, W, H = 4.05, 1.70, 1.45      # length, width, height (m)
WR, WW = 0.31, 0.19             # wheel radius, width
WB, TRACK = 2.45, 1.46          # wheelbase, track
CLEAR = 0.17                    # ground clearance under sills

def mat(name, color, rough=0.5, metal=0.0, emit=None, alpha=1.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 3
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m

PAINT = mat('Paint', (0.42, 0.27, 0.15), 0.45, 0.25, coat=0.5)       # faded copper
PAINT_DULL = mat('PaintFaded', (0.36, 0.25, 0.17), 0.75, 0.1)        # sun-bleached hood/roof
GLASS = mat('Glass', (0.05, 0.08, 0.11), 0.05, 0.0, alpha=0.55)
TRIM = mat('Trim', (0.03, 0.03, 0.035), 0.7)
CHROME = mat('Chrome', (0.72, 0.73, 0.75), 0.35, 0.5)
RUBBER = mat('Rubber', (0.02, 0.02, 0.02), 0.95)
HEAD = mat('Headlight', (0.9, 0.9, 0.85), 0.1, 0.0, emit=(1, 0.95, 0.8))
TAIL = mat('Taillight', (0.6, 0.03, 0.02), 0.2, 0.0, emit=(0.8, 0.02, 0.01))
RUST = mat('Rust', (0.28, 0.12, 0.05), 0.95)
RACK = mat('Rack', (0.06, 0.06, 0.07), 0.5, 0.6)

def obj_from_bm(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o

def box(name, size, loc, m, bevel=0.0, segs=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = bevel; mod.segments = segs; mod.limit_method = 'ANGLE'
    o.data.materials.append(m); return o

# ---------------- body shell: lofted side profile (Blender: -Y = front, +Z up, X = width)
# profile points along length (y) → (bottom z, top z) ; hatchback: short hood, steep windshield, long roof, near-vertical hatch
prof = [  # y, z_bottom, z_top
    (-L/2,        0.32, 0.62), (-L/2+0.12, 0.26, 0.74), (-L/2+0.55, CLEAR+0.05, 0.84), (-L/2+1.05, CLEAR, 0.92),
    (-0.15,       CLEAR, 1.00), (0.95, CLEAR, 1.00), (L/2-0.35, CLEAR+0.04, 0.98), (L/2-0.06, 0.28, 0.92), (L/2, 0.36, 0.80),
]
bm = bmesh.new(); rings = []
for y, zb, zt in prof:
    hw = W / 2 - (0.06 if abs(y) > L/2 - 0.2 else 0.0)
    ring = [bm.verts.new((sx * hw * (0.92 if z == zt else 1.0), y, z)) for sx, z in ((-1, zb), (1, zb), (1, zt), (-1, zt))]
    rings.append(ring)
for a, b in zip(rings, rings[1:]):
    for i in range(4): bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
body = obj_from_bm('Body', bm, PAINT)
for f in body.data.polygons: f.use_smooth = True
mod = body.modifiers.new('bevel', 'BEVEL'); mod.width = 0.05; mod.segments = 4; mod.limit_method = 'ANGLE'
mod = body.modifiers.new('sub', 'SUBSURF'); mod.levels = 1; mod.render_levels = 1

# greenhouse (cabin): tapered box with glass, sitting on the beltline
cab_y0, cab_y1, cab_z0, cab_z1 = -0.55, L/2 - 0.22, 0.98, H
bm = bmesh.new()
pts = [(-0.62, 0.9, W/2-0.06), (-0.05, cab_z1, W/2-0.18), (L/2-0.55, cab_z1, W/2-0.18), (L/2-0.16, 0.9, W/2-0.08)]
vs = [[bm.verts.new((sx * hw, y, z)) for (y, z, hw) in pts] for sx in (-1, 1)]
for i in range(4): bm.faces.new((vs[0][i], vs[0][(i + 1) % 4], vs[1][(i + 1) % 4], vs[1][i]))
bm.faces.new(vs[0]); bm.faces.new(list(reversed(vs[1])))
cab = obj_from_bm('Cabin', bm, PAINT)
# windows: inset copies of the cabin's side / front / back faces, pushed out a few mm, glass material
cab.data.materials.append(GLASS)
bm = bmesh.new(); bm.from_mesh(cab.data); bm.normal_update()
centroid = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
for f in list(bm.faces):
    n = f.normal.copy()
    if n.dot(f.calc_center_median() - centroid) < 0: n.negate()   # point outward whatever the winding
    if abs(n.z) > 0.8: continue                      # roof / floor stay painted
    c = f.calc_center_median()
    vs = [bm.verts.new(c + (v.co - c) * 0.84 + n * 0.006) for v in f.verts]
    nf = bm.faces.new(vs); nf.material_index = 1
    if nf.normal.dot(n) < 0: nf.normal_flip()
bm.to_mesh(cab.data); bm.free()
# bumpers, lights, mirrors, trim, rust
box('BumperF', (W - 0.02, 0.16, 0.2), (0, -L/2 + 0.03, 0.4), TRIM, bevel=0.04)
box('BumperR', (W - 0.02, 0.16, 0.2), (0, L/2 - 0.03, 0.42), TRIM, bevel=0.04)
box('Grille', (W * 0.5, 0.04, 0.12), (0, -L/2 + 0.03, 0.6), TRIM, bevel=0.01)
for sx in (-1, 1):
    box('Headlight', (0.34, 0.06, 0.13), (sx * (W/2 - 0.27), -L/2 + 0.07, 0.62), HEAD, bevel=0.02)
    box('Taillight', (0.16, 0.05, 0.3), (sx * (W/2 - 0.14), L/2 - 0.01, 0.72), TAIL, bevel=0.015)
    m = box('Mirror', (0.12, 0.06, 0.09), (sx * (W/2 + 0.07), -0.48, 1.05), TRIM, bevel=0.02)
    box('SideTrim', (0.02, L * 0.62, 0.06), (sx * (W/2 + 0.005), 0.15, 0.48), TRIM)
    box('DoorHandle', (0.02, 0.12, 0.025), (sx * (W/2 + 0.01), -0.05, 0.86), CHROME)
    box('DoorHandle', (0.02, 0.12, 0.025), (sx * (W/2 + 0.01), 0.85, 0.86), CHROME)
    box('Rust', (0.015, 0.35, 0.09), (sx * (W/2 + 0.004), 1.25, 0.3), RUST)   # character: rusty rocker panel
box('Plate', (0.36, 0.01, 0.12), (0, L/2 + 0.06, 0.42), mat('Plate', (0.85, 0.85, 0.8), 0.6))
# roof rack with ski box rails (it's a ski bum car)
for sx in (-1, 1):
    box('RackRail', (0.04, 1.7, 0.04), (sx * 0.55, 0.45, H + 0.1), RACK, bevel=0.01)
    for y in (-0.3, 1.2): box('RackFoot', (0.05, 0.08, 0.1), (sx * 0.55, y, H + 0.04), RACK)
for y in (-0.2, 1.1): box('RackBar', (1.25, 0.04, 0.03), (0, y, H + 0.13), RACK)

# join all body parts
parts = [o for o in scene.objects if o.type == 'MESH']
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join(); body = bpy.context.object; body.name = 'Body'

# ---------------- wheels (separate nodes, pivot at hub)
def wheel(name, x, y):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=WR, depth=WW, location=(0, 0, 0), rotation=(0, math.pi/2, 0))
    tire = bpy.context.object; tire.data.materials.append(RUBBER)
    bev = tire.modifiers.new('b', 'BEVEL'); bev.width = 0.05; bev.segments = 4
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=WR * 0.6, depth=WW + 0.05, location=(0, 0, 0), rotation=(0, math.pi/2, 0))
    rim = bpy.context.object; rim.data.materials.append(CHROME)
    for k in range(5):  # spokes
        a = k / 5 * math.tau
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, math.cos(a) * WR * 0.3, math.sin(a) * WR * 0.3), rotation=(a, 0, 0))
        s = bpy.context.object; s.scale = (WW + 0.07, 0.05, WR * 0.5); s.data.materials.append(TRIM)
    for o in bpy.context.scene.objects: o.select_set(False)
    group = [o for o in bpy.context.scene.objects if o.name not in names_before]
    for o in group: o.select_set(True)
    bpy.context.view_layer.objects.active = tire
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
    w = bpy.context.object; w.name = name; w.location = (x, y, WR)
    return w

wheels = []
# Blender front is -Y, so the car's left is +X
for name, sx, sy in (('wheel_FL', 1, -1), ('wheel_FR', -1, -1), ('wheel_RL', 1, 1), ('wheel_RR', -1, 1)):
    names_before = {o.name for o in scene.objects}
    wheels.append(wheel(name, sx * TRACK / 2, sy * WB / 2))

# parent wheels to body so the glb is one car
for w in wheels: w.parent = body; w.matrix_parent_inverse = body.matrix_world.inverted()
for o in scene.objects: o.select_set(o == body or o in wheels)
os.makedirs(out, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'hatchback.glb'), export_format='GLB', use_selection=True, export_apply=True)

# ---------------- preview render
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0)); g = bpy.context.object; g.data.materials.append(mat('Snow', (0.92, 0.94, 0.98), 0.6))
bpy.ops.object.camera_add(location=(5.4, -6.2, 2.4)); cam = bpy.context.object; scene.camera = cam
cam.rotation_euler = (Vector((0, 0, 0.7)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 40
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(35))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('Sky'); scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.95, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
scene.render.engine = 'CYCLES'; scene.cycles.samples = 64; scene.cycles.device = 'CPU'
scene.render.resolution_x, scene.render.resolution_y = 1200, 760
scene.render.filepath = os.path.join(out, 'hatchback_preview.png')
bpy.ops.render.render(write_still=True)
tris = sum(len(p.vertices) - 2 for o in [body, *wheels] for p in o.data.polygons)
print('DONE', 'triangles≈', tris, 'dims', tuple(round(v, 2) for v in body.dimensions))
