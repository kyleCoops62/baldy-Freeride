# Shared toolkit for the Baldy Freeride hero models (headless Blender 5.x).
#
# Convention: models are authored directly in GAME axes inside Blender (Blender Y = up, +Z = forward / line
# of the lift, +X = left when facing +Z) and exported with export_yup=False, so the glTF needs no axis flip.
# Units are meters; origin = ground point under the model's center.
#
# Pipeline per model:  build parts (bevel modifiers on hard edges)  ->  finish(): apply modifiers, join by node,
# weighted normals, box-mapped UVs  ->  export(): .gltf with embedded base64 buffers/images + .json copy
# ->  lod(): ~25 % triangle LOD1 (detail parts dropped, rest decimated)  ->  preview(): Eevee 3/4 render.
import bpy, bmesh, math, os, sys, json, base64, random, tempfile, shutil
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'models')
TEX = 512   # texture size (brief: 1K max; 512 keeps the embedded files small)


def reset(seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed); np.random.seed(seed)


def link(o):
    bpy.context.scene.collection.objects.link(o); return o


# ------------------------------------------------------------------ procedural tileable textures (numpy)
def fnoise(n=TEX, beta=2.0, aniso=(1.0, 1.0), seed=None):
    """Tileable fractal noise in [0,1] via 1/f^beta spectral filtering. aniso stretches features (x, y)."""
    rng = np.random.default_rng(seed)
    w = rng.standard_normal((n, n))
    fy = np.fft.fftfreq(n)[:, None] * aniso[1]; fx = np.fft.fftfreq(n)[None, :] * aniso[0]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    a = np.real(np.fft.ifft2(np.fft.fft2(w) / f ** (beta / 2)))
    a -= a.min(); return a / (a.max() + 1e-9)


def voronoi(n=TEX, cells=24, seed=None, jitter_rows=None):
    """Tileable Voronoi: returns (F1, F2-F1, cell id) arrays."""
    rng = np.random.default_rng(seed)
    if jitter_rows:   # masonry: points on loose courses
        rows = jitter_rows; pts = []
        for r in range(rows):
            k = max(2, cells // rows); off = rng.random() / k
            for c in range(k): pts.append(((c + 0.5) / k + off + rng.normal(0, 0.12 / k), (r + 0.5) / rows + rng.normal(0, 0.1 / rows)))
        pts = np.array(pts) % 1.0
    else:
        pts = rng.random((cells, 2))
    y, x = np.mgrid[0:n, 0:n] / n
    f1 = np.full((n, n), 9.0); f2 = np.full((n, n), 9.0); idx = np.zeros((n, n), int)
    for i, (px, py) in enumerate(pts):
        dx = np.abs(x - px); dx = np.minimum(dx, 1 - dx)
        dy = np.abs(y - py); dy = np.minimum(dy, 1 - dy)
        d = np.sqrt(dx * dx * (1.0 if not jitter_rows else 0.55) + dy * dy)
        m1 = d < f1; f2 = np.where(m1, f1, np.minimum(f2, d)); idx = np.where(m1, i, idx); f1 = np.where(m1, d, f1)
    return f1, f2 - f1, idx


def normal_from_height(h, strength=4.0):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h); l = np.sqrt(gx * gx + gy * gy + 1)
    return np.stack([(-gx / l) * 0.5 + 0.5, (gy / l) * 0.5 + 0.5, (nz / l) * 0.5 + 0.5], -1)


def _img(name, arr, data=False):
    h, w = arr.shape[:2]
    if arr.ndim == 2: arr = np.repeat(arr[:, :, None], 3, 2)
    rgba = np.concatenate([np.clip(arr, 0, 1), np.ones((h, w, 1))], -1).astype(np.float32)
    im = bpy.data.images.new(name, w, h, alpha=False)
    if data: im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    return im


def lerp3(a, b, t): t = t[..., None]; return np.array(a) * (1 - t) + np.array(b) * t


def tex_wood_siding(seed=3, boards=8):
    """Horizontal ship-lap timber boards, weathered brown."""
    n = TEX; y = np.mgrid[0:n, 0:n][0] / n
    grain = fnoise(beta=2.2, aniso=(0.08, 1.0), seed=seed)
    fine = fnoise(beta=1.2, aniso=(0.15, 1.0), seed=seed + 1)
    row = np.floor(y * boards).astype(int); fr = (y * boards) % 1.0
    tint = np.random.default_rng(seed).random(boards)[row]
    groove = np.clip(fr / 0.06, 0, 1) * np.clip((1 - fr) / 0.03, 0, 1)
    t = np.clip(0.35 * grain + 0.25 * fine + 0.3 * tint, 0, 1)
    col = lerp3((0.20, 0.11, 0.055), (0.42, 0.26, 0.14), t) * (0.55 + 0.45 * groove)[..., None]
    h = groove * 0.6 + fr * 0.25 + grain * 0.15            # lap: each board leans out at its bottom
    return dict(col=col, rough=0.72 + 0.2 * fine, nrm=normal_from_height(h, 6.0))


def tex_stone(seed=5):
    """Irregular dry-stack river stone masonry with recessed mortar."""
    f1, edge, idx = voronoi(cells=26, seed=seed, jitter_rows=5)
    rng = np.random.default_rng(seed); tone = rng.random(idx.max() + 1)[idx]
    n1 = fnoise(beta=1.8, seed=seed + 2); n2 = fnoise(beta=1.0, seed=seed + 3)
    mortar = np.clip(edge / 0.025, 0, 1)
    dome = np.clip(1 - f1 * 6, 0, 1) ** 0.5
    stone = lerp3((0.30, 0.29, 0.27), (0.58, 0.55, 0.50), np.clip(0.6 * tone + 0.3 * n1 + 0.1 * n2, 0, 1))
    stone = stone * (0.85 + 0.15 * lerp3((1, 0.92, 0.85), (1, 1, 1), tone))
    col = lerp3((0.42, 0.40, 0.37), (0, 0, 0), np.zeros_like(mortar)) * (1 - mortar)[..., None] + stone * mortar[..., None]
    h = mortar * (0.5 + 0.35 * dome + 0.15 * n2)
    return dict(col=col, rough=0.8 + 0.15 * n2, nrm=normal_from_height(h, 7.0))


def tex_concrete(seed=7):
    n1 = fnoise(beta=2.0, seed=seed); n2 = fnoise(beta=0.8, seed=seed + 1)
    pits = (fnoise(beta=0.3, seed=seed + 2) > 0.82).astype(float)
    col = lerp3((0.50, 0.50, 0.48), (0.66, 0.65, 0.62), 0.7 * n1 + 0.3 * n2) * (1 - 0.25 * pits)[..., None]
    return dict(col=col, rough=0.85 + 0.1 * n2, nrm=normal_from_height(n2 * 0.3 - pits * 0.3 + n1 * 0.2, 3.0))


def tex_granite(seed=11, lichen=0.35):
    """Speckled grey granite with patches of brown/ochre lichen."""
    n1 = fnoise(beta=2.2, seed=seed); n2 = fnoise(beta=0.6, seed=seed + 1); n3 = fnoise(beta=1.6, seed=seed + 2)
    dark = (n2 > 0.72).astype(float); light = (n2 < 0.25).astype(float)
    base = lerp3((0.36, 0.36, 0.35), (0.55, 0.54, 0.52), n1) * (1 - 0.45 * dark + 0.18 * light)[..., None]
    lm = np.clip((n3 - (1 - lichen)) / 0.08, 0, 1) * (0.6 + 0.4 * n2)
    lcol = lerp3((0.36, 0.28, 0.16), (0.55, 0.46, 0.26), n1)
    col = base * (1 - lm[..., None]) + lcol * lm[..., None]
    h = n1 * 0.4 + n2 * 0.25 + lm * 0.15
    return dict(col=col, rough=0.75 + 0.15 * n2 + 0.08 * lm, nrm=normal_from_height(h, 5.0))


def tex_snow(seed=13):
    n1 = fnoise(beta=2.4, seed=seed); n2 = fnoise(beta=0.5, seed=seed + 1)
    col = lerp3((0.86, 0.89, 0.95), (0.97, 0.98, 1.0), n1)
    return dict(col=col, rough=0.55 + 0.25 * n2, nrm=normal_from_height(n1 * 0.6 + n2 * 0.08, 3.0))


def tex_tread(seed=17):
    """Tire tread (u = around the tire, v = across): staggered blocks + sipes, dark rubber."""
    n = TEX; y, x = np.mgrid[0:n, 0:n] / n
    blocks = 12; bu = (x * blocks) % 1.0
    shift = np.where(y > 0.5, 0.5, 0.0); bu2 = (x * blocks + shift) % 1.0
    lane = np.abs(y - 0.5)
    groove = (np.minimum(bu2, 1 - bu2) < 0.12) | (np.abs(lane - 0.18) < 0.025) | (lane < 0.02)
    sipe = np.abs(((x * blocks * 3 + shift + y * 0.6) % 1.0) - 0.5) < 0.04
    shoulder = lane > 0.40
    h = np.where(groove, 0.0, 1.0) - 0.4 * sipe * (~groove)
    h = np.where(shoulder, 0.6 + 0.4 * (np.minimum(bu, 1 - bu) > 0.15), h)
    n1 = fnoise(beta=1.0, seed=seed)
    col = np.full((n, n, 3), 0.035) * (0.8 + 0.3 * n1[..., None]) * (0.7 + 0.3 * h[..., None])
    return dict(col=col, rough=0.9 - 0.05 * h, nrm=normal_from_height(h * 1.0, 3.0))


def tex_fabric(seed=19):
    n = TEX; y, x = np.mgrid[0:n, 0:n] / n
    weave = (np.sin(x * n * 0.8) * np.sin(y * n * 0.8)) * 0.5 + 0.5
    n1 = fnoise(beta=1.4, seed=seed)
    col = lerp3((0.06, 0.065, 0.075), (0.15, 0.16, 0.18), 0.6 * n1 + 0.4 * weave)
    return dict(col=col, rough=0.95 + 0 * n1, nrm=normal_from_height(weave * 0.3, 2.0))


def tex_metal_worn(seed=23, color=(0.30, 0.32, 0.35)):
    n1 = fnoise(beta=2.0, seed=seed); n2 = fnoise(beta=0.7, seed=seed + 1)
    col = np.array(color) * (0.85 + 0.25 * n1[..., None])
    return dict(col=col, rough=0.35 + 0.35 * n2, nrm=normal_from_height(n2 * 0.08, 2.0))


# ------------------------------------------------------------------ materials
def mat(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, tex=None, tile=1.0, alpha=1.0, emit=None, coat=0.0):
    """Principled material. tex = dict(col, rough, nrm) numpy maps (embedded in the glTF). tile = meters per repeat."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 2.0
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    m['tile'] = tile
    if tex:
        ic = nt.nodes.new('ShaderNodeTexImage'); ic.image = _img(name + '_col', tex['col'])
        nt.links.new(ic.outputs['Color'], b.inputs['Base Color'])
        if 'rough' in tex:
            r = tex['rough']; mr = np.stack([np.zeros_like(r), r, np.full_like(r, metal)], -1)
            ir = nt.nodes.new('ShaderNodeTexImage'); ir.image = _img(name + '_mr', mr, data=True)
            sep = nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(ir.outputs['Color'], sep.inputs['Color']); nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
        if 'nrm' in tex:
            ino = nt.nodes.new('ShaderNodeTexImage'); ino.image = _img(name + '_nrm', tex['nrm'], data=True)
            nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
            nt.links.new(ino.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


# ------------------------------------------------------------------ geometry helpers (all in game axes)
def _new(name, bm, m, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me))
    if m is not None: me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    return o


def bevel(o, width=0.02, segs=2, angle=30):
    md = o.modifiers.new('bevel', 'BEVEL'); md.width = width; md.segments = segs
    md.limit_method = 'ANGLE'; md.angle_limit = math.radians(angle); md.use_clamp_overlap = True
    return o


def box(size, center, m, bev=0.02, segs=2, rot=None, name='box', detail=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if rot: bmesh.ops.rotate(bm, matrix=Matrix(rot).to_3x3() if not isinstance(rot, Matrix) else rot.to_3x3(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    o = _new(name, bm, m)
    if bev: bevel(o, bev, segs)
    if detail: o['detail'] = 1
    return o


def eul(x=0, y=0, z=0):
    from mathutils import Euler
    return Euler((x, y, z)).to_matrix().to_4x4()


AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}


def cyl(r, h, center, m, axis='y', verts=16, bev=0.0, segs=2, r2=None, name='cyl', detail=False, cap=True):
    """Cylinder (or cone with r2) along a game axis or arbitrary vector."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    d = AX[axis] if isinstance(axis, str) else Vector(axis).normalized()
    q = Vector((0, 0, 1)).rotation_difference(d)
    bmesh.ops.rotate(bm, matrix=q.to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    o = _new(name, bm, m)
    if bev: bevel(o, bev, segs)
    if detail: o['detail'] = 1
    return o


def bar(a, b, r, m, verts=8, bev=0.0, name='bar', detail=False):
    a, b = Vector(a), Vector(b)
    return cyl(r, (b - a).length, (a + b) / 2, m, axis=b - a, verts=verts, bev=bev, name=name, detail=detail)


def beam(a, b, w, h, m, up=(0, 1, 0), bev=0.015, name='beam', detail=False):
    """Rectangular section beam from a to b (w across, h along 'up')."""
    a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d.normalize()
    u = Vector(up); s = d.cross(u)
    if s.length < 1e-4: s = d.cross(Vector((1, 0, 0)))
    s.normalize(); u = s.cross(d).normalized()
    M = Matrix((s, u, d)).transposed().to_4x4(); M.translation = (a + b) / 2
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((w, h, L)), verts=bm.verts); bm.transform(M)
    o = _new(name, bm, m)
    if bev: bevel(o, bev, 2)
    if detail: o['detail'] = 1
    return o


def tube(pts, r, m, verts=8, closed=False, name='tube', res=4, detail=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, verts // 4 - 1)
    cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    sp.use_cyclic_u = closed
    o = link(bpy.data.objects.new(name, cu)); o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(x == o)
    bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    if detail: o['detail'] = 1
    return o


def lathe(profile, m, segs=32, center=(0, 0, 0), axis='y', name='lathe', closed_top=False, detail=False):
    """Revolve a (radius, height) polyline around a game axis. Profile from bottom to top."""
    bm = bmesh.new(); rings = []
    for i in range(segs):
        a = i / segs * math.tau; c, s = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((r * c, h, r * s)) for r, h in profile])
    for i in range(segs):
        A, Bq = rings[i], rings[(i + 1) % segs]
        for j in range(len(profile) - 1):
            bm.faces.new((A[j], A[j + 1], Bq[j + 1], Bq[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    d = AX[axis] if isinstance(axis, str) else Vector(axis)
    bmesh.ops.rotate(bm, matrix=Vector((0, 1, 0)).rotation_difference(d).to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _new(name, bm, m)
    if detail: o['detail'] = 1
    return o


def loft(rings, m, cap0=True, cap1=True, name='loft', closed=True):
    """rings: list of lists of 3D points (same count). Builds a skin, optional poked caps."""
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in ring] for ring in rings]; n = len(rings[0])
    for a, b in zip(R, R[1:]):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    for flag, ring in ((cap0, R[0]), (cap1, R[-1])):
        if flag:
            f = bm.faces.new(ring); bmesh.ops.poke(bm, faces=[f])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _new(name, bm, m)


def hexbolts(points, normal, m, r=0.018, h=0.02):
    out = []
    for p in points:
        out.append(cyl(r, h, Vector(p) + Vector(normal).normalized() * h / 2, m, axis=normal, verts=6, name='bolt', detail=True))
    return out


def snow_cap(o, m, thick=0.12, min_up=0.55, inset=0.0, name='snow', subdiv=1, droop=0.0):
    """A soft snow layer on every upward-facing face of o (call after o's modifiers are applied)."""
    apply_mods(o)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y < min_up], context='FACES')
    if not bm.faces: bm.free(); return None
    bmesh.ops.translate(bm, vec=Vector((0, 0.004, 0)), verts=bm.verts)
    if inset: bmesh.ops.inset_region(bm, faces=bm.faces[:], thickness=inset, use_even_offset=True)
    ex = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    top = [v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0, thick, 0)), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    s = _new(name, bm, m)
    bevel(s, thick * 0.45, 3, angle=40)
    if subdiv:
        md = s.modifiers.new('sub', 'SUBSURF'); md.levels = subdiv
    if droop:
        n = fnoise(64, 2.0)
    return s


# ------------------------------------------------------------------ finishing / UV / export
def apply_mods(o):
    if o.type != 'MESH' and o.type != 'CURVE': return o
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(x == o)
    if o.type == 'CURVE': bpy.ops.object.convert(target='MESH'); return bpy.context.object
    for md in list(o.modifiers):
        try: bpy.ops.object.modifier_apply(modifier=md.name)
        except Exception as e: print('modifier', o.name, md.name, e); o.modifiers.remove(md)
    return o


def box_uv(o):
    """World-scale box mapping in game axes, scaled by each material's 'tile' (m per repeat)."""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active; bm.normal_update()
    M = o.matrix_world
    for f in bm.faces:
        t = 1.0
        if f.material_index < len(me.materials) and me.materials[f.material_index]:
            if me.materials[f.material_index].get('own_uv'): continue
            t = me.materials[f.material_index].get('tile', 1.0)
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = M @ l.vert.co
            if ax == 1: u, v = p.x, p.z
            elif ax == 0: u, v = p.z * (1 if n.x > 0 else -1), p.y
            else: u, v = p.x * (-1 if n.z > 0 else 1), p.y
            if l[uv].uv.length == 0 or o.get('box_uv_all', 1):
                l[uv].uv = (u / t, v / t)
    bm.to_mesh(me); bm.free()


def join(objs, name):
    objs = [apply_mods(o) for o in objs if o is not None]
    objs = [o for o in objs if o.type == 'MESH']
    for x in bpy.context.scene.objects: x.select_set(x in objs)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.data.name = name
    return o


def weighted(o):
    for p in o.data.polygons: p.use_smooth = True
    md = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 50; md.mode = 'FACE_AREA'
    apply_mods(o)


def finish(o, uv_keep=()):
    """Box UVs (except objects that set their own), merge near verts lightly, weighted normals."""
    weighted(o)
    return o


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def _embed(src_gltf, dst_gltf):
    d = json.load(open(src_gltf)); base = os.path.dirname(src_gltf)
    for b in d.get('buffers', []):
        if 'uri' in b and not b['uri'].startswith('data:'):
            raw = open(os.path.join(base, b['uri']), 'rb').read()
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(raw).decode()
    for im in d.get('images', []):
        if 'uri' in im and not im['uri'].startswith('data:'):
            raw = open(os.path.join(base, im['uri']), 'rb').read()
            mime = 'image/jpeg' if im['uri'].lower().endswith(('.jpg', '.jpeg')) else 'image/png'
            im['uri'] = 'data:%s;base64,' % mime + base64.b64encode(raw).decode(); im['mimeType'] = mime
    s = json.dumps(d, separators=(',', ':'))
    open(dst_gltf, 'w').write(s); open(dst_gltf[:-5] + '.json', 'w').write(s)
    tri = 0
    for mesh in d['meshes']:
        for p in mesh['primitives']:
            tri += d['accessors'][p['indices']]['count'] // 3 if 'indices' in p else 0
    return tri, len(s)


def export(name, objs):
    """objs: meshes/empties to export (parents bring their children). Returns triangle count."""
    os.makedirs(OUT, exist_ok=True)
    keep = set()
    for o in objs:
        keep.add(o); keep.update(o.children_recursive)
    for x in bpy.context.scene.objects: x.select_set(x in keep)
    tmp = tempfile.mkdtemp()
    bpy.ops.export_scene.gltf(filepath=os.path.join(tmp, name + '.gltf'), export_format='GLTF_SEPARATE', use_selection=True,
                              export_yup=False, export_apply=True, export_image_format='JPEG', export_jpeg_quality=88,
                              export_normals=True, export_extras=False, export_vertex_color='NONE')
    t, size = _embed(os.path.join(tmp, name + '.gltf'), os.path.join(OUT, name + '.gltf'))
    shutil.rmtree(tmp)
    print('EXPORT %s tris=%d size=%.1fMB' % (name, t, size / 1e6))
    return t


def decimate_to(o, target):
    t = tris(o)
    if t <= target: return o
    md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = target / t; md.use_collapse_triangulate = True
    apply_mods(o); return o


def ship(name, nodes, empties=(), parents=None, ratio=0.25, view=(1.0, 0.55, 1.2), lens=35, lod_keep_detail=False, preview_target=None, extra_preview=None):
    """nodes: dict nodeName -> list of part objects. Exports <name>.gltf/.json (+ _lod1) and the preview.
    empties: list of (name, location) markers exported with both files. Returns (full_tris, lod_tris)."""
    lodparts = {}
    for k, v in nodes.items():
        v = [apply_mods(p) for p in v if p is not None]; nodes[k] = v
        lodparts[k] = [duplicate(p) for p in v if lod_keep_detail or not p.get('detail')]
        for p in lodparts[k]: p.hide_render = True
    ems = []; E = {}
    for en, loc in empties:
        e = link(bpy.data.objects.new(en, None)); e.location = loc; e.empty_display_size = 0.5; ems.append(e); E[en] = e
    parents = parents or {}
    def reparent(k, o):
        if k in parents:
            e = E[parents[k]]; o.data.transform(Matrix.Translation(-e.location)); o.parent = e; o.location = (0, 0, 0)
    full = {}
    for k, v in nodes.items():
        o = join(v, k); box_uv(o); weighted(o); reparent(k, o); full[k] = o
    ft = export(name, [o for o in full.values() if o.parent is None] + ems)
    preview(name, list(full.values()), view=view, lens=lens, target=preview_target)
    if extra_preview: extra_preview(full)
    for o in full.values(): bpy.data.objects.remove(o)
    lt_raw = sum(tris(p) for v in lodparts.values() for p in v)
    r = min(1.0, ratio * ft / max(1, lt_raw))
    lods = []
    for k, v in lodparts.items():
        if not v: continue
        for p in v: p.hide_render = False
        o = join(v, k); box_uv(o); decimate_to(o, int(tris(o) * r)); weighted(o); reparent(k, o); lods.append(o)
    lt = export(name + '_lod1', [o for o in lods if o.parent is None] + ems)
    return ft, lt


def duplicate(o):
    c = o.copy(); c.data = o.data.copy(); link(c); return c


# ------------------------------------------------------------------ preview render
def look_rot(eye, at):
    """Camera rotation looking from eye to at with game +Y as screen up."""
    f = (Vector(at) - Vector(eye)).normalized(); r = f.cross(Vector((0, 1, 0))).normalized(); u = r.cross(f)
    return Matrix((r, u, -f)).transposed().to_euler()


def preview(name, objs, view=(1.0, 0.55, 1.2), lens=35, target=None, margin=1.15, res=(1400, 900), ground=True, dist=None):
    sc = bpy.context.scene
    pts = []
    for o in objs:
        for x in [o] + list(o.children_recursive):
            if x.type == 'MESH': pts += [x.matrix_world @ Vector(c) for c in x.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (lo + hi) / 2 if target is None else Vector(target); rad = (hi - lo).length / 2
    if ground:
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=max(60, rad * 8))
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'), verts=bm.verts)
        g = _new('Ground', bm, mat('PreviewSnow', (0.93, 0.95, 0.99), 0.55, tex=tex_snow(), tile=3.0)); box_uv(g)
    d = Vector(view).normalized(); dist = dist or rad * margin / math.tan(math.atan(18 / lens))
    cam_d = bpy.data.cameras.new('cam'); cam_d.lens = lens; cam_d.clip_end = 2000
    cam = link(bpy.data.objects.new('cam', cam_d)); cam.location = c + d * dist
    cam.rotation_euler = look_rot(cam.location, c); sc.camera = cam
    sun_d = bpy.data.lights.new('sun', 'SUN'); sun_d.energy = 4.5; sun_d.angle = math.radians(2)
    sun = link(bpy.data.objects.new('sun', sun_d))
    sun.rotation_euler = look_rot(Vector((0.6, 1.0, 0.5)), Vector((0, 0, 0)))
    w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.52, 0.68, 0.95, 1); bg.inputs['Strength'].default_value = 1.0
    if os.environ.get('BF_ENGINE', '').upper() == 'CYCLES':   # headless boxes with no GPU/OpenGL: CPU path tracing
        sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get('BF_SAMPLES', '48'))
        sc.cycles.use_denoising = True
    else:
        sc.render.engine = 'BLENDER_EEVEE'
        try:
            sc.eevee.use_raytracing = True; sc.eevee.use_shadows = True; sc.eevee.taa_render_samples = 64
        except Exception as e: print('eevee', e)
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [l.identifier for l in sc.view_settings.bl_rna.properties['look'].enum_items] else 'None'
    sc.render.resolution_x, sc.render.resolution_y = res
    os.makedirs(os.path.join(OUT, 'preview'), exist_ok=True)
    sc.render.filepath = os.path.join(OUT, 'preview', name + '.png')
    bpy.ops.render.render(write_still=True)
    for o in [cam, sun] + ([g] if ground else []): bpy.data.objects.remove(o)

new_obj = _new
img = _img
