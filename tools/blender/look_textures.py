# Look check for the Blender map textures (no browser needed): Cycles renders of the baked maps on a groomer/off-piste
# snowfield, a cliff face, a bark trunk and a branch-card tree under the baked sky, roughly as the game lays them out.
#   python3 tools/blender/look_textures.py [outdir]     (after make_textures.py; reads tex/ and tools/blender/out/textures/sky.exr)
import bpy, os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); TEX = os.path.join(ROOT, 'tex')
OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else os.path.join(HERE, 'out', 'textures')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', '48')); sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.view_settings.view_transform = 'AgX'


def img(name, data=True):
    im = bpy.data.images.load(os.path.join(TEX, name)); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im


def material(name, color, rough, nmap=None, scale=(1, 1), strength=1.0, uvmap='UVMap', alpha=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = rough
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale[0], scale[1], 1)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    if alpha:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(alpha, False); nt.links.new(mp.outputs[0], t.inputs[0])
        nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha'])
    else:
        bs.inputs['Base Color'].default_value = (*color, 1)
    if nmap:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(nmap); nt.links.new(mp.outputs[0], t.inputs[0])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = strength
        nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    return m


def plane(name, size, loc, rot, mat, uv_m):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name
    o.scale = (size[0], size[1], 1); bpy.ops.object.transform_apply(scale=True)
    for l in o.data.uv_layers.active.data: pass
    uv = o.data.uv_layers.active.data
    for poly in o.data.polygons:
        for li in poly.loop_indices:
            v = o.data.vertices[o.data.loops[li].vertex_index].co; uv[li].uv = (v.x / uv_m[0], v.y / uv_m[1])
    o.data.materials.append(mat); return o


# world: the baked sky
wd = bpy.data.worlds.new('w'); wd.use_nodes = True; sc.world = wd; nt = wd.node_tree
et = nt.nodes.new('ShaderNodeTexEnvironment'); et.image = bpy.data.images.load(os.path.join(HERE, 'out', 'textures', 'sky.exr'))
nt.links.new(et.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = 0.35
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.0; sun.angle = math.radians(0.6); so = bpy.data.objects.new('sun', sun)
so.rotation_euler = (math.radians(68), 0, math.radians(-35)); sc.collection.objects.link(so)

snow = (0.92, 0.94, 0.97)
plane('cord', (24, 30), (-12, 0, 0), (0, 0, 0), material('cord', snow, 0.75, 'n_cord.webp', strength=1.0), (1, 1))
plane('ripple', (24, 30), (12, 0, 0), (0, 0, 0), material('ripple', snow, 0.8, 'n_ripple.webp', strength=1.0), (11.1, 11.1))
plane('cliff', (14, 9), (8, 14, 4.2), (math.radians(80), 0, 0), material('rock', (0.13, 0.125, 0.12), 0.9, 'n_rock.webp', strength=1.0), (8.3, 8.3))
# trunk + card tree (Douglas fir strip)
bpy.ops.mesh.primitive_cylinder_add(radius=0.35, depth=12, location=(-4, 9, 6)); tr = bpy.context.active_object
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.cylinder_project(); bpy.ops.object.mode_set(mode='OBJECT')
tr.data.materials.append(material('bark', (0.22, 0.15, 0.11), 0.95, 'n_bark.webp', scale=(2, 8), strength=1.2))
for sp, x in ((0, -9), (1, -4), (2, 1)):
    m = material('ndl%d' % sp, (1, 1, 1), 0.8, alpha='needles.webp')
    for k in range(10):
        y = 2.5 + k * 0.85; L = 3.2 * (1 - k / 11) + 0.5; a = k * 2.4
        bpy.ops.mesh.primitive_plane_add(size=1); c = bpy.context.active_object; c.data.materials.append(m)
        uv = c.data.uv_layers.active.data
        for poly in c.data.polygons:
            for li in poly.loop_indices:
                v = c.data.vertices[c.data.loops[li].vertex_index].co; uv[li].uv = (0.02 + 0.96 * (v.x + 0.5), (sp + 0.5 + v.y * 0.94) / 3)
        c.scale = (L, L * 0.9, 1); c.location = (x + math.cos(a) * L / 2, 9 + math.sin(a) * L / 2, y)
        c.rotation_euler = (0, 0.25, a)
cam = bpy.data.cameras.new('cam'); cam.lens = 30; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
for nm, loc, rot in (('wide', (0, -16, 3.2), (82, 0, 0)), ('close', (-2, -2, 1.1), (70, 0, -8))):
    co.location = loc; co.rotation_euler = tuple(math.radians(r) for r in rot)
    sc.render.filepath = os.path.join(OUT, 'look_%s.png' % nm); bpy.ops.render.render(write_still=True); print('->', sc.render.filepath)
