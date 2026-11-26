# Five original boulders in Bald Mountain's own rock (argillite / quartzite, Blender node-baked texture) (rock_a .. rock_e) + LOD1s for Baldy Freeride.
# Run: Blender -b -P tools/blender/make_rocks.py
# Sculpted from a dense sphere: ellipsoid squash, fractal displacement, planar fracture cuts (flat cleaved faces),
# fine chipping; decimated to ~3.5-4.5k tris; smooth shaded with area-weighted normals so the big facets read crisp.
# Bounding radius 1 m around the origin; origin = ground center (rock base sunk ~8 cm). Granite + lichen texture.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bf_common import *
from mathutils import noise
import make_textures as MT

SPECS = [  # name, seed, squash (x,y,z), fracture cuts, target tris
    ('rock_a', 101, (1.0, 0.62, 0.85), 7, 4200),
    ('rock_b', 202, (1.0, 0.85, 0.9), 9, 4400),
    ('rock_c', 303, (1.0, 0.45, 0.7), 6, 3800),
    ('rock_d', 404, (0.8, 1.0, 0.75), 8, 4500),   # tall standing block
    ('rock_e', 505, (1.0, 0.55, 1.0), 10, 4000),  # flat slab with many cleaves
]


def rock(name, seed, sq, cuts, target):
    reset(seed)
    rng = random.Random(seed)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    off = Vector((rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(-50, 50)))
    for v in bm.verts:
        p = v.co.copy()
        big = noise.fractal(p * 0.9 + off, 0.5, 2.0, 4, noise_basis='PERLIN_ORIGINAL')
        v.co = Vector((p.x * sq[0], p.y * sq[1], p.z * sq[2])) * (1.0 + 0.22 * big)
    # fracture planes: everything beyond a plane is pushed (almost) onto it -> flat cleaved faces with soft breaks
    for i in range(cuts):
        n = Vector((rng.uniform(-1, 1), rng.uniform(-0.35, 1.0), rng.uniform(-1, 1))).normalized()
        depth = rng.uniform(0.55, 0.85) * max(abs(n.x) * sq[0] + abs(n.y) * sq[1] + abs(n.z) * sq[2], 0.5)
        for v in bm.verts:
            d = v.co.dot(n) - depth
            if d > 0: v.co -= n * d * rng.uniform(0.9, 0.97)
    # chipping + grain: small ridged noise, stronger on edges
    for v in bm.verts:
        p = v.co
        c = noise.ridged_multi_fractal(p * 3.5 + off, 0.8, 2.1, 4, 0.9, 2.0)
        f = noise.fractal(p * 9 + off, 0.6, 2.0, 3)
        v.co += v.normal * (0.025 * c + 0.008 * f) if v.normal.length else Vector()
    bm.normal_update()
    o = new_obj(name, bm, mat('Granite', (0.5, 0.5, 0.48), 0.8, tex=MT.rock_local(seed % 97), tile=1.6))  # name 'Granite' kept for older saves
    decimate_to(o, target)
    # normalize: bounding radius 1 about the center of the bounds, base sunk 8 cm under the origin
    me = o.data
    lo = Vector([min(v.co[i] for v in me.vertices) for i in range(3)]); hi = Vector([max(v.co[i] for v in me.vertices) for i in range(3)])
    c = (lo + hi) / 2
    R = max((v.co - c).length for v in me.vertices)
    for v in me.vertices: v.co = (v.co - c) / R
    ymin = min(v.co.y for v in me.vertices)
    for v in me.vertices: v.co.y -= ymin + 0.08
    o.rotation_euler = (0, rng.uniform(0, 6.28), 0); apply_rot(o)
    return o


def apply_rot(o):
    for x in bpy.context.scene.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


results = {}
for name, seed, sq, cuts, target in SPECS:
    o = rock(name, seed, sq, cuts, target)
    results[name] = ship(name, {name: [o]}, view=(1.0, 0.45, 1.3), lens=50, lod_keep_detail=True)
print('ROCKS', results)
