# Map textures for Baldy Freeride, built in headless Blender (Kyle 11-26: "remake all of the textures for the map on blender").
#
# Each texture is a procedural shader-node material (4D Noise / Voronoi on a torus so every map tiles seamlessly) that
# Cycles bakes to images: height (and albedo / alpha where needed). Tangent-space normal maps (OpenGL, +Y up, as three.js
# reads them) are made from the baked height with a periodic central difference, in real units (metres of height over
# metres of tile), so each map's bumps have a physical size. No photos or downloaded textures.
#
#   python3 -m pip install bpy        (Blender 5.3 as a Python module)
#   python3 tools/blender/make_textures.py [name ...]      (no names = all; RES=n halves/doubles the bake size)
#   -> tex/*.webp, tools/blender/out/textures/*.png previews (lit spheres + flat lit tiles)
import bpy, os, sys, math, time
import numpy as np
try: from PIL import Image
except ImportError:   # Blender without Pillow (the Mac): numpy + ffmpeg stand-in
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import img_ffmpeg as Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TEXD = os.path.join(ROOT, 'tex')
PREV = os.path.join(HERE, 'out', 'textures')
TAU = 2 * math.pi


# ------------------------------------------------------------------ scene + bake
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 4
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 0
    bpy.ops.mesh.primitive_plane_add(size=1)
    return bpy.context.active_object


class NG:
    """Small helper to wire shader nodes from Python."""
    def __init__(self, mat):
        mat.use_nodes = True
        self.mat = mat; self.nt = mat.node_tree; self.nt.nodes.clear(); self.x = 0

    def n(self, kind, *ins, **kw):
        nd = self.nt.nodes.new(kind); nd.location = (self.x, 0); self.x += 30
        for k, v in kw.items():
            if hasattr(nd, k) and not isinstance(v, (bpy.types.NodeSocket,)): setattr(nd, k, v)
        for i, v in enumerate(ins): self.set(nd.inputs[i], v)
        return nd

    def set(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket): self.nt.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): self.nt.links.new(v.outputs[0], sock)
        elif v is not None: sock.default_value = v

    def m(self, op, a, b=0.0, c=0.0):
        nd = self.nt.nodes.new('ShaderNodeMath'); nd.operation = op; nd.location = (self.x, 0); self.x += 30
        self.set(nd.inputs[0], a); self.set(nd.inputs[1], b)
        if len(nd.inputs) > 2: self.set(nd.inputs[2], c)
        return nd.outputs[0]

    # arithmetic sugar
    def add(self, *xs):
        o = xs[0]
        for x in xs[1:]: o = self.m('ADD', o, x)
        return o
    def mul(self, a, b): return self.m('MULTIPLY', a, b)
    def sub(self, a, b): return self.m('SUBTRACT', a, b)
    def mix(self, a, b, t): return self.add(a, self.mul(self.sub(b, a), t))
    def clamp01(self, a): return self.m('MINIMUM', self.m('MAXIMUM', a, 0.0), 1.0)
    def smooth(self, e0, e1, x):
        t = self.clamp01(self.m('DIVIDE', self.sub(x, e0), e1 - e0))
        return self.mul(self.mul(t, t), self.sub(3.0, self.mul(t, 2.0)))

    def uv(self):
        tc = self.n('ShaderNodeTexCoord'); sp = self.n('ShaderNodeSeparateXYZ', tc.outputs['UV'])
        return sp.outputs[0], sp.outputs[1]

    def torus(self, u, v, ru=1.0, rv=1.0, off=(0, 0, 0, 0)):
        """Seamless 4D coordinates for (u,v) in [0,1): two circles, radius ru (around u) and rv (around v).
        A noise Scale s then gives s*ru*2pi features across the tile in u (s*rv*2pi in v)."""
        au = self.mul(u, TAU); av = self.mul(v, TAU)
        x = self.add(self.mul(self.m('COSINE', au), ru), off[0]); y = self.add(self.mul(self.m('SINE', au), ru), off[1])
        z = self.add(self.mul(self.m('COSINE', av), rv), off[2]); w = self.add(self.mul(self.m('SINE', av), rv), off[3])
        vec = self.n('ShaderNodeCombineXYZ', x, y, z).outputs[0]
        return vec, w

    def noise(self, vec, w, scale, detail=4.0, rough=0.5, lac=2.0, dist=0.0, ntype='FBM'):
        nd = self.nt.nodes.new('ShaderNodeTexNoise'); nd.noise_dimensions = '4D'; nd.noise_type = ntype; nd.normalize = True
        nd.location = (self.x, 0); self.x += 30
        self.set(nd.inputs['Vector'], vec); self.set(nd.inputs['W'], w); self.set(nd.inputs['Scale'], scale)
        self.set(nd.inputs['Detail'], detail); self.set(nd.inputs['Roughness'], rough); self.set(nd.inputs['Lacunarity'], lac)
        self.set(nd.inputs['Distortion'], dist)
        return nd.outputs['Fac']

    def voronoi(self, vec, w, scale, feature='F1', metric='EUCLIDEAN', rand=1.0, out='Distance'):
        nd = self.nt.nodes.new('ShaderNodeTexVoronoi'); nd.voronoi_dimensions = '4D'; nd.feature = feature; nd.distance = metric
        nd.location = (self.x, 0); self.x += 30
        self.set(nd.inputs['Vector'], vec); self.set(nd.inputs['W'], w); self.set(nd.inputs['Scale'], scale); self.set(nd.inputs['Randomness'], rand)
        return nd.outputs[out]

    def emit(self, sock):
        em = self.n('ShaderNodeEmission'); self.set(em.inputs['Color'], sock); em.inputs['Strength'].default_value = 1.0
        out = self.n('ShaderNodeOutputMaterial'); self.nt.links.new(em.outputs[0], out.inputs['Surface'])
        return em


def bake(plane, build, res, channels=('h',), samples=4):
    """build(g) -> dict channel -> socket (float or colour). Returns dict channel -> np array top-down (res,res[,3])."""
    mat = bpy.data.materials.new('bake'); g = NG(mat)
    socks = build(g)
    em = g.emit(None)
    plane.data.materials.clear(); plane.data.materials.append(mat)
    img_node = g.nt.nodes.new('ShaderNodeTexImage'); g.nt.nodes.active = img_node
    bpy.context.scene.cycles.samples = samples
    out = {}
    for ch in channels:
        s = socks[ch]
        if s.type == 'VALUE':
            cv = g.n('ShaderNodeCombineXYZ', s, s, s); g.nt.links.new(cv.outputs[0], em.inputs['Color'])
        else:
            g.nt.links.new(s, em.inputs['Color'])
        im = bpy.data.images.new('b_' + ch, res, res, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        img_node.image = im
        t = time.time()
        bpy.ops.object.bake(type='EMIT')
        a = np.empty(res * res * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(res, res, 4)[::-1, :, :3]
        out[ch] = a[..., 0].copy() if s.type == 'VALUE' else a.copy()
        print('   baked', ch, res, '%.1fs' % (time.time() - t), 'range', round(float(out[ch].min()), 3), round(float(out[ch].max()), 3))
        bpy.data.images.remove(im)
    bpy.data.materials.remove(mat)
    return out


# ------------------------------------------------------------------ image helpers
def normal_map(h, tile_m, amp_m=1.0, tile_v=None):
    """h: top-down height (any units) * amp_m = metres. Tile covers tile_m (u) x tile_v (v) metres. OpenGL tangent normal."""
    tile_v = tile_v or tile_m
    r, c = h.shape; hm = h * amp_m
    dhdu = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) / (2 * tile_m / c)
    dhdv = -(np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) / (2 * tile_v / r)  # rows run down = -v
    n = np.stack([-dhdu, -dhdv, np.ones_like(hm)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def norm01(a):
    a = a - a.min(); return a / (a.max() + 1e-9)


def save(name, rgb, q=90, lossless=False, size=None, mode='RGB'):
    """.jpg = JPEG with full-resolution colour (4:4:4): lossy WebP always halves colour resolution, and its decoder can't wrap
    that at the image edge, so a tiling RGB map (every normal map) got a faint line along each tile seam (11-27: 1.5-2x the
    normal step between neighbouring pixels). Greyscale and alpha planes aren't halved, so lossy WebP is fine for those."""
    a = np.clip(rgb, 0, 1)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8), mode if a.ndim == 3 else 'L')
    if size and im.size != (size, size): im = im.resize((size, size), Image.LANCZOS)
    p = os.path.join(TEXD, name)
    if name.endswith('.jpg'): im.save(p, quality=q, subsampling=0, optimize=True)
    else: im.save(p, quality=q, method=6, lossless=lossless, exact=True)   # exact: keep RGB where alpha is 0
    print('  ->', name, im.size, os.path.getsize(p) // 1024, 'KB')
    return p


def lit_preview(nrm, name, albedo=None, tiles=2):
    """Flat lit tile (low sun from the upper left) + 2x2 tiling check, for the eye."""
    n = nrm * 2 - 1; L = np.array([-0.55, 0.45, 0.70]); L /= np.linalg.norm(L)
    d = np.clip((n * L).sum(-1), 0, 1) * 0.85 + 0.15
    rgb = (albedo if albedo is not None else np.full(n.shape, 0.92)) * d[..., None]
    rgb = np.tile(rgb, (tiles, tiles, 1))
    os.makedirs(PREV, exist_ok=True)
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save(os.path.join(PREV, name + '.png'))


# ------------------------------------------------------------------ the textures
# Each entry: res, tile size in metres (what one repeat covers in the game), build(g) -> sockets, finish(arrays) -> files.

def t_snow(P):
    """Base snow (18_terrain_mesh normalMap, uv = world/5 -> one tile = 5 m): wind-packed swells a few cm high with
    soft scallops, plus millimetre grain. Replaces the old canvas noise."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        swell = g.noise(vec, w, 0.9, 3, 0.45)                       # ~6 swells across 5 m
        scal = g.voronoi(vec, w, 2.2, 'SMOOTH_F1')                   # soft wind scallops
        grain = g.noise(vec, w, 22.0, 6, 0.6)                        # surface grain
        return {'h': g.add(g.mul(swell, 1.0), g.mul(scal, 0.35), g.mul(grain, 0.08))}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 5.0, 0.05)
    save('n_snow.jpg', n, q=90); lit_preview(n, 'n_snow')


def t_glint(P):
    """Sparkle mask (emissiveMap of the snow, repeat = 5 m): a few hundred ice crystals, each its own brightness.
    (4D Voronoi points rarely sit right on the 2D torus slice, so the crystals are the closest 1.5% of F1, picked after the bake.)"""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        d = g.voronoi(vec, w, 14.0, 'F1')
        r = g.n('ShaderNodeSeparateColor', g.voronoi(vec, w, 14.0, 'F1', out='Color')).outputs[0]
        return {'d': d, 'r': r}
    o = bake(P, build, RES(256), channels=('d', 'r'), samples=16)
    t = np.percentile(o['d'], 1.5)
    dot = np.clip(1 - o['d'] / t, 0, 1) ** 0.5 * (o['r'] > 0.35)
    save('snow_glint.webp', dot * (0.55 + 0.45 * o['r']), q=95)


def t_cord(P):
    """Groomer corduroy (cuv = world metres -> one tile = 1 m): 16 tiller ribs per metre running along +z, rounded crests and
    sharp finger-cut troughs about 1 cm deep, a slight meander, tiller comb scratches and grain."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        mean = g.mul(g.sub(g.noise(vec, w, 0.6, 2, 0.4), 0.5), 0.16)        # gentle meander (in rib widths)
        ph = g.add(g.mul(u, 16.0), mean)
        s = g.m('SINE', g.mul(ph, TAU))
        rib = g.m('POWER', g.mul(g.add(s, 1.0), 0.5), 0.4)                  # broad crest, narrow trough
        rid = g.m('FRACT', g.mul(g.m('SINE', g.mul(g.m('FLOOR', g.add(ph, 0.5)), 12.9898)), 437.585))
        rib = g.mul(rib, g.add(0.8, g.mul(rid, 0.35)))                   # each tiller finger cuts its own depth
        comb = g.mul(g.m('SINE', g.mul(g.add(g.mul(u, 128.0), g.mul(mean, 8.0)), TAU)), 0.025)
        crumb = g.mul(g.noise(vec, w, 30.0, 5, 0.55), 0.18)                 # set-up snow crumbs
        wear = g.mul(g.noise(vec, w, 2.0, 3, 0.5), 0.25)                    # ridges flattened in places
        return {'h': g.add(g.mul(rib, g.sub(1.0, wear)), comb, crumb)}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 1.0, 0.011)
    save('n_cord.jpg', n, q=90); lit_preview(n, 'n_cord')


def t_ripple(P):
    """Wind ripples / sastrugi off-piste (tile = 11.1 m): asymmetric drift ridges (gentle windward side, steep lee) bent by
    the wind, 4-8 cm, with a second smaller set across them and fine grain."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        bend = g.mul(g.sub(g.noise(vec, w, 0.7, 3, 0.5, dist=0.6), 0.5), 2.2)
        ph = g.add(g.mul(v, 7.0), g.mul(u, 2.0), bend)                     # ridges ~1.5 m apart, slanted
        f = g.m('FRACT', ph)
        saw = g.sub(0.5, g.mul(g.m('COSINE', g.mul(g.m('POWER', f, 1.9), TAU)), 0.5))   # slow windward rise, steeper lee, no seam
        ridge = g.mul(saw, g.add(0.5, g.mul(g.noise(vec, w, 1.4, 2, 0.5), 0.9)))
        ph2 = g.add(g.mul(v, 23.0), g.mul(u, -5.0), g.mul(bend, 1.6))
        small = g.mul(g.sub(0.5, g.mul(g.m('COSINE', g.mul(g.m('POWER', g.m('FRACT', ph2), 1.6), TAU)), 0.5)), 0.15)
        grain = g.mul(g.noise(vec, w, 40.0, 5, 0.55), 0.05)
        return {'h': g.add(ridge, small, grain)}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 11.1, 0.07)
    save('n_ripple.jpg', n, q=90); lit_preview(n, 'n_ripple')


def t_crust(P):
    """Wind crust / refrozen snow (tile 4 m): polygonal crust plates with raised cracked rims and pitted sun cups."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        e = g.voronoi(vec, w, 1.6, 'DISTANCE_TO_EDGE')
        rim = g.sub(1.0, g.smooth(0.0, 0.06, e))
        cup = g.noise(vec, w, 7.0, 3, 0.5)
        grain = g.noise(vec, w, 28.0, 6, 0.6)
        return {'h': g.add(g.mul(rim, 0.35), g.mul(cup, 0.6), g.mul(grain, 0.12), g.mul(g.noise(vec, w, 1.2, 3), 0.5))}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 4.0, 0.03)
    save('n_crust.jpg', n, q=90); lit_preview(n, 'n_crust')


def _facets(n, cells, seed, tilt=1.0, stretch=1.0):
    """Tileable angular facets: periodic Voronoi in numpy where every cell is a flat plane tilted its own way (a fractured
    block face). Returns (height, gap) where gap = F2 - F1 (0 on a joint). stretch > 1 makes cells long in x."""
    R = np.random.default_rng(seed); pts = R.random((cells, 2)); grad = R.normal(0, tilt, (cells, 2)); lift = R.random(cells)
    y, x = np.mgrid[0:n, 0:n] / n
    f1 = np.full((n, n), 9.0); f2 = np.full((n, n), 9.0); h = np.zeros((n, n))
    for i, (px, py) in enumerate(pts):
        dx = x - px; dx -= np.round(dx); dy = y - py; dy -= np.round(dy)
        d = np.sqrt((dx / stretch) ** 2 + dy * dy)
        m1 = d < f1; f2 = np.where(m1, f1, np.minimum(f2, d))
        h = np.where(m1, grad[i, 0] * dx + grad[i, 1] * dy + lift[i] * 0.25 / math.sqrt(cells), h); f1 = np.where(m1, d, f1)
    return h, f2 - f1


def t_rock(P):
    """Cliff faces (snow shader: world/5*0.6, projected straight down -> one tile = 8.3 m; also the boulders' fallback).
    Bald Mountain's Milligen / Wood River argillite and quartzite breaks into sharp angular blocks: big tilted facets (~1.5 m),
    a finer set on top (~40 cm), open joints between them, then grit and weathering pits baked from Blender noise nodes.
    The facets are a tileable numpy Voronoi (Blender's own Voronoi can't tile flat planes); bedding bands come from the terrain
    colour, which already stripes rock by height (a top-down projection can't draw horizontal beds)."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        return {'h': g.add(g.noise(vec, w, 16.0, 7, 0.62), g.mul(g.noise(vec, w, 3.0, 4, 0.55), 0.8))}
    res = RES(512)
    grit = norm01(bake(P, build, res)['h'])
    big, gb = _facets(res, 34, 5, 0.9, 1.6)
    small, gs = _facets(res, 260, 6, 0.6, 1.3)
    jb = np.clip(gb / 0.012, 0, 1) ** 0.6; js = np.clip(gs / 0.006, 0, 1) ** 0.6
    h = (big + small * 0.2) * jb + (jb - 1) * 0.03 + (js - 1) * 0.0025 + grit * 0.01
    n = normal_map(h, 1.0, 1.0)                       # facets are already in tile units: slopes of ~0.9 = 40-45 deg block faces
    save('n_rock.jpg', n, q=90); lit_preview(n, 'n_rock', albedo=np.full(n.shape, 0.45))


def t_bark(P):
    """Conifer bark (trunk uv: u around half the trunk, v = 1.5 m up): Douglas fir's thick corky plates split by deep
    vertical furrows that branch and rejoin, plates cross-checked and flaking."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 0.35)
        wob = g.mul(g.sub(g.noise(vec, w, 1.0, 3, 0.5, dist=0.4), 0.5), 1.4)
        ph = g.add(g.mul(u, 7.0), wob)
        f = g.m('FRACT', ph)
        furrow = g.m('POWER', g.m('SINE', g.mul(f, math.pi)), 0.45)             # ridge 1, furrow floor 0
        cvec, cw = g.torus(u, v, 1, 0.22, off=(1.3, 2.2, 0.4, 0.9))
        chk = g.voronoi(cvec, cw, 2.2, 'DISTANCE_TO_EDGE')
        plates = g.smooth(0.0, 0.08, chk)
        flake = g.noise(vec, w, 9.0, 6, 0.6)
        return {'h': g.add(g.mul(furrow, g.add(0.65, g.mul(plates, 0.35))), g.mul(flake, 0.15))}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 1.0, 0.05, tile_v=1.5)
    save('n_bark.jpg', n, q=90); lit_preview(n, 'n_bark', albedo=np.full(n.shape, 0.4))


def t_water(P):
    """River surface (25_towns overrides the uv to world x,z * 0.07 -> one tile = 14.3 m, scrolling downstream): riffles over
    the cobbles, a finer chop on top."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        a = g.noise(vec, w, 2.2, 4, 0.55, dist=0.5)
        b = g.noise(vec, w, 7.0, 4, 0.5)
        return {'h': g.add(a, g.mul(b, 0.35))}
    h = bake(P, build, RES(256))['h']
    n = normal_map(norm01(h), 14.3, 0.12)
    save('n_water.jpg', n, q=90); lit_preview(n, 'n_water', albedo=np.full(n.shape, 0.3))


# ------------------------------------------------------------------ needle branch cards (rendered geometry)
# Card space (22_trees): u 0 at the trunk -> 1 at the tip, v across 0..1 (stem at 0.5). One 512 x 256 strip per species,
# stacked in tex/needles.webp: row 0 (bottom, v 0-1/3) subalpine fir, row 1 Douglas fir, row 2 lodgepole pine.
SPECIES = [
    # subalpine fir: short dense blue-green needles that sweep up and forward, crowded twigs, narrow spray
    dict(name='subalpine fir', seed=11, twigs=60, tw_len=(0.50, 0.12), tw_ang=(0.80, 0.25), n_per=56, n_len=(0.05, 0.012),
         n_w=0.011, n_ang=(0.45, 0.35), tuft=0.0, cols=[(0.10, 0.20, 0.17), (0.13, 0.25, 0.20), (0.16, 0.29, 0.24), (0.08, 0.16, 0.13)],
         stem=(0.24, 0.20, 0.16)),
    # Douglas fir: flat feathery sprays, soft yellow-green to dark green needles all round the twig, long side twigs that branch again
    dict(name='Douglas fir', seed=23, twigs=44, tw_len=(0.62, 0.16), tw_ang=(0.95, 0.25), n_per=60, n_len=(0.055, 0.015),
         n_w=0.011, n_ang=(1.1, 0.35), tuft=0.0, sub=True, cols=[(0.16, 0.25, 0.12), (0.20, 0.31, 0.14), (0.13, 0.21, 0.11), (0.24, 0.33, 0.16)],
         stem=(0.30, 0.22, 0.15)),
    # lodgepole pine: needles in pairs, long and yellow-green, crowded into bottlebrush tufts at the twig ends; bare twig behind
    dict(name='lodgepole pine', seed=37, twigs=26, tw_len=(0.55, 0.12), tw_ang=(0.85, 0.3), n_per=110, n_len=(0.10, 0.02),
         n_w=0.0095, n_ang=(0.9, 0.5), tuft=0.55, cols=[(0.22, 0.30, 0.12), (0.27, 0.35, 0.14), (0.18, 0.26, 0.11), (0.30, 0.37, 0.17)],
         stem=(0.36, 0.27, 0.19)),
]


def _spray(sp):
    """2D geometry for one branch: returns (stem quads, needle quads) as lists of 4 (x, y, z) + colour."""
    R = np.random.default_rng(sp['seed']); stem, ndl = [], []
    def quad(lst, p, d, l, w0, w1, col, z):
        d = d / np.linalg.norm(d); n = np.array([-d[1], d[0]]); q = p + d * l
        if max(abs(p[1]), abs(q[1])) > 0.485 or max(p[0], q[0]) > 1.99: return      # stay inside the card (no straight cut edges)
        lst.append(([(*(p - n * w0 / 2), z), (*(p + n * w0 / 2), z), (*(q + n * w1 / 2), z), (*(q - n * w1 / 2), z)], col))
    def needles_along(a, b, frac0, count, side_scale=1.0):
        d = b - a; L = np.linalg.norm(d); dn = d / L; nrm = np.array([-dn[1], dn[0]])
        for _ in range(count):
            t = frac0 + (1 - frac0) * R.random(); p = a + d * t
            s = 1 if R.random() < 0.5 else -1
            ang = sp['n_ang'][0] + R.normal(0, sp['n_ang'][1])
            nd = dn * math.cos(ang) + nrm * s * math.sin(ang) * side_scale
            col = np.array(sp['cols'][R.integers(len(sp['cols']))]) * (0.85 + 0.3 * R.random())
            quad(ndl, p, nd, max(0.012, sp['n_len'][0] + R.normal(0, sp['n_len'][1])), sp['n_w'], sp['n_w'] * 0.35, col, R.random() * 0.02)
    # main stem: base (x=0) to tip (x=1.96), a slight bow
    pts = [np.array([x, 0.03 * math.sin(x * 1.6)]) for x in np.linspace(0, 1.96, 24)]
    for i in range(len(pts) - 1):
        w = 0.022 * (1 - i / 24) + 0.006; quad(stem, pts[i], pts[i + 1] - pts[i], np.linalg.norm(pts[i + 1] - pts[i]), w, w * 0.92, np.array(sp['stem']), -0.01)
    for i in range(sp['twigs']):
        t = (i + R.random() * 0.6) / sp['twigs']; x0 = 0.06 + t * 1.86; p0 = np.array([x0, 0.03 * math.sin(x0 * 1.6)])
        for s in (-1, 1):
            if R.random() < 0.12: continue
            L = max(0.1, (sp['tw_len'][0] * (1 - t * 0.62)) + R.normal(0, sp['tw_len'][1] * 0.4))
            ang = sp['tw_ang'][0] + R.normal(0, sp['tw_ang'][1] * 0.5)
            d = np.array([math.cos(ang), s * math.sin(ang)]); p1 = p0 + d * L
            quad(stem, p0, d, L, 0.008, 0.004, np.array(sp['stem']) * 0.9, -0.005)
            if sp['tuft'] > 0:
                needles_along(p0, p1, sp['tuft'], sp['n_per'])
                needles_along(p0, p0 + (p1 - p0) * 1.12, 0.92, sp['n_per'] // 3)            # tip brush
            else:
                needles_along(p0, p1, 0.04, sp['n_per'])
                if sp.get('sub'):
                    for k in range(3):                                                   # Douglas fir side twigs
                        tt = 0.25 + 0.22 * k + R.random() * 0.1; q0 = p0 + (p1 - p0) * tt
                        sa = ang + s * (0.7 + R.random() * 0.3) * (1 if R.random() < 0.5 else -1)
                        q1 = q0 + np.array([math.cos(sa), s * abs(math.sin(sa))]) * L * 0.35
                        quad(stem, q0, q1 - q0, np.linalg.norm(q1 - q0), 0.004, 0.002, np.array(sp['stem']) * 0.9, -0.004)
                        needles_along(q0, q1, 0.05, sp['n_per'] // 2)
        # needles on the leader itself
        needles_along(p0, p0 + np.array([0.05, 0]), 0, 4)
    return stem, ndl


def _render_spray(sp, W=1024, Hh=512):
    reset(); bpy.data.objects.remove(bpy.context.active_object)
    sc = bpy.context.scene; sc.cycles.samples = 48; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = W, Hh; sc.view_settings.view_transform = 'Standard'
    stem, ndl = _spray(sp)
    for nm, quads, rough in (('stem', stem, 0.9), ('ndl', ndl, 0.6)):
        verts, faces, cols = [], [], []
        for q, c in quads:
            b = len(verts); verts += q; faces.append((b, b + 1, b + 2, b + 3)); cols += [tuple(c) + (1,)] * 4
        me = bpy.data.meshes.new(nm); me.from_pydata(verts, [], faces); me.update()
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.array(cols, np.float32).ravel())
        ob = bpy.data.objects.new(nm, me); sc.collection.objects.link(ob)
        mt = bpy.data.materials.new(nm); g = NG(mt)
        attr = g.n('ShaderNodeVertexColor'); attr.layer_name = 'col'
        bs = g.n('ShaderNodeBsdfPrincipled'); g.set(bs.inputs['Base Color'], attr.outputs['Color']); bs.inputs['Roughness'].default_value = rough
        out = g.n('ShaderNodeOutputMaterial'); g.nt.links.new(bs.outputs[0], out.inputs['Surface']); ob.data.materials.append(mt)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 2.0
    co = bpy.data.objects.new('cam', cam); co.location = (1.0, 0.0, 5.0); sc.collection.objects.link(co); sc.camera = co
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[1].default_value = 0.9; sc.world = wd
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 1.2; so = bpy.data.objects.new('sun', sun); so.rotation_euler = (0.35, 0.25, 0); sc.collection.objects.link(so)
    path = os.path.join(PREV, 'spray_%d.png' % sp['seed']); os.makedirs(PREV, exist_ok=True)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(path).convert('RGBA').resize((512, 256), Image.LANCZOS)).astype(np.float32) / 255


def t_needles(P):
    rows = [_render_spray(sp) for sp in SPECIES]
    atlas = np.concatenate(rows[::-1], 0)        # image top = last species (v near 1)
    rgb = atlas[..., :3] / np.maximum(atlas[..., 3:], 1e-3)      # un-premultiply so alpha-tested edges keep their colour
    rgb = np.where(atlas[..., 3:] > 0.02, np.clip(rgb, 0, 1), 0.08)
    a = atlas[..., 3]
    im = Image.fromarray((np.dstack([rgb, a]) * 255 + 0.5).astype(np.uint8), 'RGBA')
    p = os.path.join(TEXD, 'needles.webp'); im.save(p, quality=92, method=6)
    print('  -> needles.webp', im.size, os.path.getsize(p) // 1024, 'KB')
    bg = np.ones_like(rgb) * np.array([0.85, 0.9, 0.97]); Image.fromarray(((rgb * a[..., None] + bg * (1 - a[..., None])) * 255).astype(np.uint8)).save(os.path.join(PREV, 'needles.png'))


# ------------------------------------------------------------------ sky light (scene.environment, 16_render_setup)
def _old_sky_level():
    try:
        d = np.asarray(Image.open(os.path.join(TEXD, 'sky_rgbe.png')).convert('RGB')).astype(np.float32)
        H = d.shape[0] // 2; v = d[:H] * (2.0 ** (d[H:, :, 0] - 128) / 255)[..., None]
        sky = v[H // 2:].reshape(-1, 3); lum = sky @ [0.2126, 0.7152, 0.0722]
        return float(np.mean(lum[lum < np.percentile(lum, 99.5)]))
    except Exception: return 1.0


def t_sky(P):
    """Clear winter sky over Sun Valley (multiple-scattering Nishita model at Baldy's 2,500 m, dry air, low haze, sun ~28 deg
    up) over a snowfield, rendered by Cycles through an equirectangular camera. No sun disc: the game's own sun light makes
    the highlight, so reflections don't show a second sun. Stored as RGBE in a PNG (top half mantissa, bottom half exponent,
    rows from straight down to straight up) at the old sky's brightness."""
    target = 0.439       # mean sky-hemisphere radiance of the old Poly Haven sky (by _old_sky_level), so lighting levels stay put
    bpy.data.objects.remove(P)
    sc = bpy.context.scene; sc.cycles.samples = 64
    sc.render.resolution_x, sc.render.resolution_y = 1024, 512; sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; nt = wd.node_tree; sc.world = wd
    sk = nt.nodes.new('ShaderNodeTexSky'); sk.sky_type = 'MULTIPLE_SCATTERING'; sk.sun_disc = False
    sk.sun_elevation = math.radians(28); sk.sun_rotation = math.radians(160); sk.altitude = 2500
    sk.air_density = 0.9; sk.aerosol_density = 0.35; sk.ozone_density = 1.0
    nt.links.new(sk.outputs[0], nt.nodes['Background'].inputs[0])
    # snowfield below the horizon, lit by the same sun, gently rolling so the ground isn't a mirror-flat colour
    bpy.ops.mesh.primitive_plane_add(size=40000); gp = bpy.context.active_object; gp.location.z = -60
    mt = bpy.data.materials.new('snow'); g = NG(mt); bs = g.n('ShaderNodeBsdfPrincipled')
    bs.inputs['Base Color'].default_value = (0.82, 0.86, 0.92, 1); bs.inputs['Roughness'].default_value = 0.8
    out = g.n('ShaderNodeOutputMaterial'); g.nt.links.new(bs.outputs[0], out.inputs['Surface']); gp.data.materials.append(mt)
    # sun on the snow ~3x the skylight (clear day), so the snowfield reads bright and neutral, not sky-blue
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 20.0; sun.color = (1.0, 0.97, 0.92); so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - 28), 0, math.radians(160))
    cam = bpy.data.cameras.new('cam'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
    co = bpy.data.objects.new('cam', cam); co.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(co); sc.camera = co
    path = os.path.join(PREV, 'sky.exr'); os.makedirs(PREV, exist_ok=True); sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); a = np.empty(1024 * 512 * 4, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(512, 1024, 4)[:, :, :3]                      # Blender rows: bottom (down) first = what the game wants
    a = a.reshape(256, 2, 512, 2, 3).mean((1, 3))
    lum = a[128:].reshape(-1, 3) @ [0.2126, 0.7152, 0.0722]; a *= target / max(1e-6, float(lum.mean()))
    m = np.maximum(a.max(-1), 1e-9); E = np.clip(np.ceil(np.log2(m)) + 128, 0, 255)
    mant = np.clip(np.round(a / (2.0 ** (E - 128))[..., None] * 255), 0, 255)
    png = np.concatenate([mant, np.dstack([E, E, E])], 0).astype(np.uint8)
    Image.fromarray(png).save(os.path.join(TEXD, 'sky_rgbe.png'), optimize=True)
    print('  -> sky_rgbe.png', png.shape, 'sky mean', round(target, 3), os.path.getsize(os.path.join(TEXD, 'sky_rgbe.png')) // 1024, 'KB')
    ldr = np.clip(a / (1 + a), 0, 1) ** (1 / 2.2)
    Image.fromarray((ldr[::-1] * 255).astype(np.uint8)).save(os.path.join(PREV, 'sky.png'))


# ------------------------------------------------------------------ hard-surface details for the lift and park models
# The lift towers, chairs, rails and boxes keep their own colours (glTF baseColorFactor); these maps add what real ones
# show up close. Their UVs are Blender's per-part defaults (uneven, box tops have none), so the game lays these on in
# model space, three ways at once (triplanar, 50f_detail_mats): u runs along the model (z) on its sides and top, v is up on
# the sides, so rail and box scratches run along the feature and paint streaks run down.
#   m_<kind>.webp  RGB = colour multiplier (0.5 = unchanged), A = 1 - wear/2 (wear: paint chipped to steel, scratched plastic)
#   mn_<kind>.jpg  RG = tangent normal (OpenGL), B = roughness multiplier (0.5 = unchanged)
def _rgb(g, r, gg, b):
    c = g.n('ShaderNodeCombineColor'); c.inputs[0].default_value, c.inputs[1].default_value, c.inputs[2].default_value = r, gg, b; return c.outputs[0]
def _mixc(g, a, b, t):
    m = g.n('ShaderNodeMix'); m.data_type = 'RGBA'; g.set(m.inputs['Factor'], t); g.set(m.inputs[6], a); g.set(m.inputs[7], b); return m.outputs[2]
def _grey(g, x): return g.n('ShaderNodeCombineXYZ', x, x, x).outputs[0]


def _detail(P, kind, build, res, tile_m, amp_m):
    """m_ is lossless WebP: lossy WebP leaves a line along the tile edge even on grey maps (it can't wrap its block filters)."""
    o = bake(P, build, res, channels=('col', 'mask', 'rough', 'h'))
    col = np.clip(o['col'], 0, 1); mask = np.clip(o['mask'], 0, 1); rough = np.clip(o['rough'], 0, 1)
    n = normal_map(norm01(o['h']), tile_m, amp_m)
    save('m_' + kind + '.webp', np.dstack([col, 1 - 0.5 * mask]), lossless=True, mode='RGBA')   # alpha >= 0.5: a browser may premultiply, which loses the colour under alpha 0
    save('mn_' + kind + '.jpg', np.dstack([n[..., 0], n[..., 1], rough]), q=90)
    lit_preview(n, 'm_' + kind, albedo=np.clip(col * 2 * 0.45 * (1 - mask[..., None]) + mask[..., None] * 0.55, 0, 1))


def t_paint(P):
    """Painted tower and rail-leg steel, 1 m tile: orange-peel enamel, grime and old rust run-off streaking down from
    bolts and seams (v = up), and chips through to grey steel on edges people and chairs knock."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        peel = g.noise(vec, w, 14.0, 4, 0.5)
        tone = g.noise(vec, w, 0.9, 3, 0.5)
        svec, sw = g.torus(u, v, 1, 0.07, off=(2.1, 0.4, 1.7, 0.2))                  # stretched up v: run-off streaks
        streak = g.mul(g.smooth(0.52, 0.72, g.noise(svec, sw, 7.0, 4, 0.55)), g.smooth(0.35, 0.65, g.noise(vec, w, 1.3, 2, 0.5)))
        grime = g.smooth(0.45, 0.8, g.noise(vec, w, 2.2, 5, 0.6))
        cvec, cw = g.torus(u, v, 1, 1, off=(0.7, 3.1, 2.4, 1.1))
        chipn = g.add(g.noise(cvec, cw, 2.2, 2, 0.5), g.mul(g.noise(cvec, cw, 16.0, 3, 0.6), 0.35))
        chip = g.smooth(0.835, 0.85, chipn)                                                 # ~3 % of the surface
        rim = g.mul(g.smooth(0.8, 0.84, chipn), g.sub(1.0, chip))                         # rust ring round each chip
        c = _mixc(g, _grey(g, g.add(0.44, g.mul(tone, 0.12))), _rgb(g, 0.36, 0.34, 0.31), g.mul(grime, 0.75))
        c = _mixc(g, c, _rgb(g, 0.62, 0.42, 0.26), g.mul(streak, 0.8))
        c = _mixc(g, c, _rgb(g, 0.70, 0.38, 0.18), g.mul(rim, 0.8))
        rough = g.add(0.48, g.mul(grime, 0.12), g.mul(streak, 0.1), g.mul(rim, 0.15), g.mul(peel, 0.04))
        h = g.add(g.mul(peel, 0.25), g.mul(chip, -1.0), g.mul(rim, -0.2))
        return {'col': c, 'mask': chip, 'rough': rough, 'h': h}
    _detail(P, 'paint', build, RES(512), 1.0, 0.0012)


def t_metal(P):
    """Hot-dip galvanised steel (sheaves' frames, chair bars, rail tubes, box edges), 0.6 m tile: zinc spangle cells,
    dull white oxide blooms, and fine scratches along u from chairs, skis and edges."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        sp = g.voronoi(vec, w, 5.0, 'F1', out='Color'); spv = g.n('ShaderNodeSeparateColor', sp).outputs[0]
        bloom = g.smooth(0.6, 0.85, g.noise(vec, w, 1.4, 4, 0.6))
        svec, sw = g.torus(u, v, 0.06, 1, off=(1.1, 0.3, 2.7, 0.9))                  # long in u: scratches along u
        scr = g.smooth(0.62, 0.72, g.noise(svec, sw, 30.0, 3, 0.5))
        svec2, sw2 = g.torus(u, v, 0.1, 1, off=(0.4, 2.2, 0.8, 1.9))
        scr2 = g.smooth(0.7, 0.76, g.noise(svec2, sw2, 60.0, 2, 0.5))
        sc = g.m('MAXIMUM', scr, g.mul(scr2, 0.7))
        c = _grey(g, g.add(0.44, g.mul(spv, 0.12), g.mul(bloom, 0.14), g.mul(sc, 0.08)))
        rough = g.add(0.44, g.mul(spv, 0.1), g.mul(bloom, 0.22), g.mul(sc, -0.12))
        h = g.add(g.mul(spv, 0.1), g.mul(sc, -0.6), g.mul(bloom, 0.15))
        return {'col': c, 'mask': g.mul(sc, 0.0), 'rough': rough, 'h': h}
    _detail(P, 'metal', build, RES(256), 0.6, 0.0004)


def t_concrete(P):
    """Tower footings, 2 m tile: board-formed concrete (horizontal form lines, v = up), air pores, a pale efflorescence
    tide line and darker wet staining low down where snow melts against it."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        tone = g.noise(vec, w, 1.2, 5, 0.6)
        board = g.sub(1.0, g.smooth(0.0, 0.05, g.m('ABSOLUTE', g.sub(g.m('FRACT', g.add(g.mul(v, 14.0), g.mul(g.noise(vec, w, 0.6, 2, 0.5), 0.3))), 0.5))))
        pore = g.sub(1.0, g.smooth(0.0, 0.25, g.voronoi(vec, w, 40.0, 'F1')))
        pore = g.mul(pore, g.smooth(0.45, 0.6, g.noise(vec, w, 3.0, 2, 0.5)))
        effl = g.smooth(0.6, 0.8, g.noise(vec, w, 2.0, 4, 0.6))
        grit = g.noise(vec, w, 35.0, 5, 0.6)
        c = _grey(g, g.add(0.4, g.mul(tone, 0.22), g.mul(effl, 0.14), g.mul(board, -0.06), g.mul(pore, -0.2), g.mul(grit, 0.06)))
        c = _mixc(g, c, _rgb(g, 0.34, 0.32, 0.28), g.mul(g.smooth(0.5, 0.75, g.noise(vec, w, 0.8, 3, 0.5)), 0.8))
        rough = g.add(0.5, g.mul(effl, 0.04), g.mul(pore, 0.04))
        h = g.add(g.mul(tone, 0.3), g.mul(board, -0.25), g.mul(pore, -0.6), g.mul(grit, 0.2))
        return {'col': c, 'mask': g.mul(u, 0.0), 'rough': rough, 'h': h}
    _detail(P, 'concrete', build, RES(256), 2.0, 0.004)


def t_hdpe(P):
    """Park box tops, 1 m tile: black HDPE scored with ski-edge scratches running along the box (u = along), pale scuffs
    where people land, and waxy shine that varies."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        svec, sw = g.torus(u, v, 0.03, 1, off=(1.7, 0.2, 0.6, 2.3))                  # long in u
        s1 = g.smooth(0.56, 0.62, g.noise(svec, sw, 45.0, 3, 0.5))
        svec2, sw2 = g.torus(u, v, 0.06, 1, off=(0.3, 1.4, 2.0, 0.5))
        s2 = g.smooth(0.66, 0.7, g.noise(svec2, sw2, 90.0, 2, 0.5))
        land = g.smooth(0.45, 0.75, g.noise(vec, w, 1.0, 3, 0.5))
        scr = g.mul(g.m('MAXIMUM', s1, g.mul(s2, 0.8)), g.add(0.4, g.mul(land, 0.6)))
        scuff = g.mul(g.smooth(0.55, 0.8, g.noise(vec, w, 4.0, 5, 0.6)), land)
        wax = g.noise(vec, w, 2.5, 4, 0.6)
        c = _grey(g, g.add(0.48, g.mul(wax, 0.04)))
        mask = g.clamp01(g.add(scr, g.mul(scuff, 0.5)))
        rough = g.add(0.4, g.mul(wax, 0.12), g.mul(scr, 0.25), g.mul(scuff, 0.2))
        h = g.add(g.mul(scr, -0.6), g.mul(wax, 0.1))
        return {'col': c, 'mask': mask, 'rough': rough, 'h': h}
    _detail(P, 'hdpe', build, RES(512), 1.0, 0.0004)


def t_pad(P):
    """Chair seat and back pads, 0.3 m tile: marine vinyl with a fine leather grain and faint wear along the seat."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        grain = g.voronoi(vec, w, 28.0, 'DISTANCE_TO_EDGE'); gr = g.smooth(0.0, 0.08, grain)
        tone = g.noise(vec, w, 1.0, 3, 0.5)
        wear = g.smooth(0.55, 0.8, g.noise(vec, w, 1.8, 4, 0.6))
        c = _grey(g, g.add(0.47, g.mul(tone, 0.05), g.mul(wear, 0.06)))
        rough = g.add(0.46, g.mul(gr, 0.08), g.mul(wear, -0.1))
        h = g.add(g.mul(gr, 0.5), g.mul(tone, 0.2))
        return {'col': c, 'mask': g.mul(u, 0.0), 'rough': rough, 'h': h}
    _detail(P, 'pad', build, RES(256), 0.3, 0.0006)



# ------------------------------------------------------------------ model materials (used by bf_common for the hero models)
def bake_maps(build, res=512, tile_m=1.0, amp_m=0.01):
    """Bake a node material in the CURRENT scene (no reset): build(g) -> {'col': colour socket, 'rough': float, 'h': float}.
    Returns bf_common's tex dict (numpy col / rough / nrm), so models keep their glTF export path."""
    sc = bpy.context.scene; eng = sc.render.engine; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.render.bake.margin = 0
    act = bpy.context.view_layer.objects.active; sel = [o for o in sc.objects if o.select_get()]
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -5000)); P = bpy.context.active_object
    for o in sc.objects: o.select_set(o == P)
    chans = tuple(k for k in ('col', 'rough', 'h') if k in build.__code__.co_names or True)
    o = bake(P, build, res, channels=('col', 'rough', 'h'))
    bpy.data.objects.remove(P)
    for x in sel: x.select_set(True)
    bpy.context.view_layer.objects.active = act; sc.render.engine = eng
    return dict(col=np.clip(o['col'], 0, 1), rough=np.clip(o['rough'], 0.02, 1), nrm=normal_map(norm01(o['h']), tile_m, amp_m))


# ------------------------------------------------------------------ hero-model materials, node-baked (replace bf_common's numpy tex_*)
# Each returns bf_common's tex dict (col / rough / nrm), absolute colours, for mat(..., tex=...). Called inside a model script's scene.
def model_concrete(seed=7, tone=(0.50, 0.50, 0.48), tone2=(0.66, 0.65, 0.62)):
    """Station footings and decks (tile 2-2.5 m): board-formed concrete, horizontal form lines (v), air pores, pale
    efflorescence, darker damp staining."""
    o = seed * 3.7
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, -o, o * 0.4, 0.3))
        t = g.noise(vec, w, 1.2, 5, 0.6)
        board = g.sub(1.0, g.smooth(0.0, 0.05, g.m('ABSOLUTE', g.sub(g.m('FRACT', g.add(g.mul(v, 14.0), g.mul(g.noise(vec, w, 0.6, 2, 0.5), 0.3))), 0.5))))
        pore = g.mul(g.sub(1.0, g.smooth(0.0, 0.25, g.voronoi(vec, w, 40.0, 'F1'))), g.smooth(0.45, 0.6, g.noise(vec, w, 3.0, 2, 0.5)))
        effl = g.smooth(0.6, 0.8, g.noise(vec, w, 2.0, 4, 0.6)); damp = g.smooth(0.5, 0.75, g.noise(vec, w, 0.8, 3, 0.5))
        c = _mixc(g, _rgb(g, *tone), _rgb(g, *tone2), t)
        c = _mixc(g, c, _rgb(g, 0.74, 0.73, 0.70), g.mul(effl, 0.5))
        c = _mixc(g, c, _rgb(g, 0.38, 0.37, 0.35), g.mul(damp, 0.5))
        c = _mixc(g, c, _rgb(g, 0.30, 0.30, 0.29), g.add(g.mul(pore, 0.7), g.mul(board, 0.25)))
        return {'col': c, 'rough': g.add(0.82, g.mul(effl, 0.06), g.mul(damp, -0.08)), 'h': g.add(g.mul(t, 0.3), g.mul(board, -0.25), g.mul(pore, -0.6))}
    return bake_maps(build, 512, 2.5, 0.004)


def model_metal(color=(0.33, 0.35, 0.38), seed=23):
    """Structural steel (tile 2 m): galvanised spangle, dull oxide blooms, light scratches along u."""
    o = seed * 1.3
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, 0.2, -o, 0.5))
        sp = g.n('ShaderNodeSeparateColor', g.voronoi(vec, w, 14.0, 'F1', out='Color')).outputs[0]
        bloom = g.smooth(0.6, 0.85, g.noise(vec, w, 3.0, 4, 0.6))
        svec, sw = g.torus(u, v, 0.06, 1, off=(1.1, 0.3, 2.7, 0.9)); scr = g.smooth(0.62, 0.72, g.noise(svec, sw, 70.0, 3, 0.5))
        k = g.add(0.88, g.mul(sp, 0.18), g.mul(bloom, 0.22), g.mul(scr, 0.12))
        c = g.n('ShaderNodeVectorMath', _rgb(g, *color), _grey(g, k), operation='MULTIPLY').outputs[0]
        return {'col': c, 'rough': g.add(0.36, g.mul(sp, 0.1), g.mul(bloom, 0.25), g.mul(scr, -0.1)), 'h': g.add(g.mul(sp, 0.1), g.mul(scr, -0.6), g.mul(bloom, 0.15))}
    return bake_maps(build, 512, 2.0, 0.0004)


def model_wood(seed=3, boards=8, dark=(0.20, 0.11, 0.055), light=(0.42, 0.26, 0.14)):
    """Ship-lap timber siding (tile 1.2-1.6 m, boards stacked in v): stained fir with grain and knots along u, each board its
    own tone, a shadow groove under each lap, the stain sun-bleached in patches."""
    o = seed * 2.1
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, 0.7, -o, 0.2))
        row = g.m('FLOOR', g.mul(v, float(boards))); fr = g.m('FRACT', g.mul(v, float(boards)))
        tint = g.noise(g.n('ShaderNodeCombineXYZ', g.mul(row, 1.37), o, 0.0).outputs[0], 0.5, 3.1, 1, 0.5)
        gvec, gw = g.torus(u, v, 0.08, 1, off=(0.4, o, 1.2, 0.8))
        grain = g.noise(gvec, gw, 40.0, 5, 0.6, dist=0.3)
        knot = g.smooth(0.82, 0.86, g.noise(vec, w, 9.0, 2, 0.5))
        groove = g.mul(g.smooth(0.0, 0.06, fr), g.smooth(0.0, 0.03, g.sub(1.0, fr)))
        bleach = g.smooth(0.55, 0.8, g.noise(vec, w, 1.5, 3, 0.5))
        t = g.clamp01(g.add(g.mul(grain, 0.45), g.mul(tint, 0.45), g.mul(knot, -0.4)))
        c = _mixc(g, _rgb(g, *dark), _rgb(g, *light), t)
        c = _mixc(g, c, _rgb(g, 0.52, 0.45, 0.38), g.mul(bleach, 0.35))
        c = g.n('ShaderNodeVectorMath', c, _grey(g, g.add(0.55, g.mul(groove, 0.45))), operation='MULTIPLY').outputs[0]
        return {'col': c, 'rough': g.add(0.68, g.mul(grain, 0.15), g.mul(bleach, 0.1)),
                'h': g.add(g.mul(groove, 0.6), g.mul(fr, 0.25), g.mul(grain, 0.12), g.mul(knot, -0.1))}
    return bake_maps(build, 512, 1.6, 0.006)


def model_stone(seed=5):
    """Dry-stack river stone (tile 2.2 m): rounded Big Wood River cobbles in granite greys and tans, recessed mortar."""
    o = seed * 1.9
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, -o, 0.3, 0.9))
        f1 = g.voronoi(vec, w, 4.2, 'F1'); edge = g.voronoi(vec, w, 4.2, 'DISTANCE_TO_EDGE')
        cell = g.n('ShaderNodeSeparateColor', g.voronoi(vec, w, 4.2, 'F1', out='Color')).outputs[0]
        mortar = g.smooth(0.0, 0.05, edge); dome = g.m('SQRT', g.clamp01(g.sub(1.0, g.mul(f1, 1.6))))
        speck = g.noise(vec, w, 60.0, 4, 0.6); n2 = g.noise(vec, w, 6.0, 4, 0.5)
        st = _mixc(g, _rgb(g, 0.30, 0.29, 0.27), _rgb(g, 0.58, 0.55, 0.50), g.clamp01(g.add(g.mul(cell, 0.7), g.mul(n2, 0.3))))
        st = _mixc(g, st, _rgb(g, 0.55, 0.46, 0.34), g.mul(g.smooth(0.6, 0.9, g.noise(g.n('ShaderNodeCombineXYZ', g.mul(cell, 9.0), 1.0, 0.0).outputs[0], 0.2, 2.0, 1, 0.5)), 0.6))
        st = g.n('ShaderNodeVectorMath', st, _grey(g, g.add(0.85, g.mul(speck, 0.25))), operation='MULTIPLY').outputs[0]
        c = _mixc(g, _rgb(g, 0.40, 0.38, 0.35), st, mortar)
        return {'col': c, 'rough': g.add(0.78, g.mul(n2, 0.12), g.mul(g.sub(1.0, mortar), 0.08)), 'h': g.mul(mortar, g.add(0.5, g.mul(dome, 0.4), g.mul(n2, 0.1)))}
    return bake_maps(build, 512, 2.2, 0.05)


def model_snow(seed=13):
    """Snow on roofs and ledges (tile 3 m): soft wind-packed surface, faint sparkle-free crust."""
    o = seed * 0.7
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, 0.1, -o, 0.4))
        n1 = g.noise(vec, w, 2.5, 6, 0.6); n2 = g.noise(vec, w, 12.0, 4, 0.5)
        c = _mixc(g, _rgb(g, 0.86, 0.89, 0.95), _rgb(g, 0.97, 0.98, 1.0), n1)
        return {'col': c, 'rough': g.add(0.55, g.mul(n2, 0.25)), 'h': g.add(g.mul(n1, 0.6), g.mul(n2, 0.08))}
    return bake_maps(build, 512, 3.0, 0.01)


def model_fabric(seed=19):
    """Car interior cloth (tile 0.35 m): plain-weave upholstery, charcoal with a faint heather."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(seed, 0.3, 0.1, 0.6))
        wu = g.m('SINE', g.mul(u, TAU * 90)); wv = g.m('SINE', g.mul(v, TAU * 90))
        weave = g.add(0.5, g.mul(g.mul(wu, wv), 0.5)); hz = g.noise(vec, w, 20.0, 4, 0.6)
        c = _mixc(g, _rgb(g, 0.06, 0.065, 0.075), _rgb(g, 0.15, 0.16, 0.18), g.add(g.mul(hz, 0.6), g.mul(weave, 0.4)))
        return {'col': c, 'rough': g.add(0.93, g.mul(hz, 0.04)), 'h': g.add(g.mul(weave, 0.3), g.mul(hz, 0.1))}
    return bake_maps(build, 512, 0.35, 0.0006)


def model_tread(seed=17):
    """Winter tire tread (u = around the tire, v = across): staggered blocks with sipes, a centre rib, shoulder blocks, dark rubber."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(seed, 0.2, 0.5, 0.1))
        lane = g.m('ABSOLUTE', g.sub(v, 0.5)); shift = g.mul(g.m('GREATER_THAN', v, 0.5), 0.5)
        bu = g.m('FRACT', g.add(g.mul(u, 12.0), shift)); bu0 = g.m('FRACT', g.mul(u, 12.0))
        gr = g.m('MAXIMUM', g.m('MAXIMUM', g.m('LESS_THAN', g.m('MINIMUM', bu, g.sub(1.0, bu)), 0.12), g.m('LESS_THAN', g.m('ABSOLUTE', g.sub(lane, 0.18)), 0.025)), g.m('LESS_THAN', lane, 0.02))
        sipe = g.mul(g.m('LESS_THAN', g.m('ABSOLUTE', g.sub(g.m('FRACT', g.add(g.mul(u, 36.0), shift, g.mul(v, 0.6))), 0.5)), 0.04), g.sub(1.0, gr))
        shoulder = g.m('GREATER_THAN', lane, 0.40)
        h = g.sub(g.sub(1.0, gr), g.mul(sipe, 0.4))
        h = g.mix(h, g.add(0.6, g.mul(g.m('GREATER_THAN', g.m('MINIMUM', bu0, g.sub(1.0, bu0)), 0.15), 0.4)), shoulder)
        n1 = g.noise(vec, w, 30.0, 3, 0.5)
        k = g.mul(g.add(0.8, g.mul(n1, 0.3)), g.add(0.7, g.mul(h, 0.3)))
        return {'col': _grey(g, g.mul(k, 0.035)), 'rough': g.sub(0.9, g.mul(h, 0.05)), 'h': h}
    return bake_maps(build, 512, 1.0, 0.004)


def rock_local(seed=1):
    """Boulder surface (tile 1.6 m): Bald Mountain's dark Milligen argillite and grey-brown quartzite, thin pale quartz veins,
    rusty iron staining in the cracks, pale green-grey crustose lichen and a few orange Xanthoria spots on top."""
    o = seed * 7.13
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(o, o * 0.3, -o, o * 0.7))
        tone = g.noise(vec, w, 1.6, 4, 0.55)
        quartz = g.smooth(0.55, 0.7, g.noise(vec, w, 0.8, 2, 0.4))                 # quartzite beds vs argillite
        vein = g.sub(1.0, g.smooth(0.0, 0.035, g.m('ABSOLUTE', g.m('SINE', g.mul(g.add(g.mul(v, 9.0), g.mul(g.noise(vec, w, 1.2, 3, 0.5), 3.0)), TAU)))))
        cr = g.voronoi(vec, w, 0.55, 'DISTANCE_TO_EDGE'); crack = g.sub(1.0, g.smooth(0.0, 0.025, cr))
        rust = g.mul(g.smooth(0.55, 0.75, g.noise(vec, w, 2.4, 3, 0.6)), g.add(0.35, g.mul(crack, 0.65)))
        lich = g.smooth(0.56, 0.64, g.noise(vec, w, 3.0, 5, 0.6))
        xan = g.smooth(0.78, 0.8, g.noise(vec, w, 7.0, 3, 0.5, lac=2.4))
        grit = g.noise(vec, w, 30.0, 6, 0.6)
        def rgb(r, gg, b): c = g.n('ShaderNodeCombineColor'); c.inputs[0].default_value, c.inputs[1].default_value, c.inputs[2].default_value = r, gg, b; return c.outputs[0]
        def mixc(a, b, t):
            m = g.n('ShaderNodeMix'); m.data_type = 'RGBA'; g.set(m.inputs['Factor'], t); g.set(m.inputs[6], a); g.set(m.inputs[7], b); return m.outputs[2]
        base = mixc(rgb(0.15, 0.15, 0.16), rgb(0.29, 0.28, 0.27), tone)                      # weathered argillite
        base = mixc(base, rgb(0.42, 0.39, 0.34), quartz)                                       # quartzite
        base = mixc(base, rgb(0.55, 0.53, 0.49), g.mul(vein, 0.85))                            # quartz veins
        base = mixc(base, rgb(0.28, 0.13, 0.05), g.mul(rust, 0.7))                             # iron staining
        base = mixc(base, rgb(0.42, 0.45, 0.38), g.mul(lich, 0.8))                             # crustose lichen
        base = mixc(base, rgb(0.62, 0.30, 0.06), xan)                                          # Xanthoria
        gm = g.n('ShaderNodeMix'); gm.data_type = 'RGBA'; gm.blend_type = 'MULTIPLY'; g.set(gm.inputs['Factor'], 0.25); g.set(gm.inputs[6], base)
        g.set(gm.inputs[7], g.n('ShaderNodeCombineXYZ', grit, grit, grit).outputs[0])
        rough = g.add(0.72, g.mul(quartz, -0.12), g.mul(lich, 0.15), g.mul(grit, 0.08))
        h = g.add(g.mul(tone, 0.5), g.mul(crack, -0.35), g.mul(vein, 0.15), g.mul(lich, 0.08), g.mul(grit, 0.25))
        return {'col': gm.outputs[2], 'rough': rough, 'h': h}
    return bake_maps(build, 512, 1.6, 0.03)


def t_asphalt(P):
    """Town streets (25_towns road shader, world xz / 4 m): worn mountain-town asphalt. Grey-black binder with pale aggregate
    showing where traffic polished it, tar-sealed crack lines in a loose network, a few darker patch repairs, oil-dark and
    grit-pale blotches, and a fine sandy texture from winter sanding. col = albedo, h = height (aggregate up, cracks down)."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        stone = g.sub(1.0, g.smooth(0.0, 0.5, g.voronoi(vec, w, 90.0, 'F1')))                  # aggregate, ~2-4 cm stones
        stone2 = g.sub(1.0, g.smooth(0.0, 0.45, g.voronoi(vec, w, 210.0, 'F1')))
        expo = g.smooth(0.42, 0.7, g.noise(vec, w, 3.0, 4, 0.55))                                 # where the binder wore off
        cvec, cw = g.torus(u, v, 1, 1, off=(1.3, 0.2, 2.2, 0.7))
        warp = g.noise(cvec, cw, 2.0, 3, 0.5)
        ce = g.voronoi(g.n('ShaderNodeVectorMath', vec, g.n('ShaderNodeCombineXYZ', warp, warp, warp).outputs[0]).outputs[0], w, 1.4, 'DISTANCE_TO_EDGE')
        cm = g.smooth(0.5, 0.62, g.noise(cvec, cw, 0.8, 2, 0.5)); crack = g.mul(g.sub(1.0, g.smooth(0.0, 0.008, ce)), cm)   # sealed cracks, not everywhere
        seal = g.mul(g.sub(1.0, g.smooth(0.0, 0.022, ce)), cm)
        pvec, pw = g.torus(u, v, 1, 1, off=(2.9, 1.7, 0.3, 2.4))
        patch = g.mul(g.smooth(0.7, 0.72, g.noise(pvec, pw, 0.9, 1, 0.3)), 0.0)                 # (patches read as blobs: off)
        oil = g.smooth(0.55, 0.8, g.noise(vec, w, 1.6, 4, 0.6))
        sand = g.noise(vec, w, 160.0, 3, 0.6)
        base = g.add(0.13, g.mul(sand, 0.05), g.mul(g.noise(vec, w, 0.7, 3, 0.5), 0.04))
        agg = g.mul(g.m('MAXIMUM', stone, g.mul(stone2, 0.8)), g.add(0.45, g.mul(expo, 0.55)))
        grey = g.add(base, g.mul(agg, 0.14), g.mul(oil, -0.04), g.mul(patch, -0.035), g.mul(seal, -0.07))
        c = _mixc(g, _grey(g, grey), _rgb(g, 0.34, 0.32, 0.29), g.mul(g.mul(agg, g.add(0.3, expo)), 0.55))  # warm granite chips in the aggregate
        rough = g.add(0.82, g.mul(seal, -0.22), g.mul(oil, -0.12), g.mul(agg, -0.08), g.mul(patch, -0.05))
        h = g.add(g.mul(agg, 0.5), g.mul(sand, 0.15), g.mul(crack, -1.0), g.mul(seal, 0.12), g.mul(patch, 0.1))
        return {'col': c, 'mask': g.mul(seal, 1.0), 'rough': rough, 'h': h}
    _detail(P, 'asphalt', build, RES(1024), 4.0, 0.006)


def t_plow(P):
    """Plowed snow banks and roadside berms (25_towns bank shader, world / 3 m): chunks the blade broke off, packed and
    rounded, with sharp-edged clods on top and a fine granular crust. Normal only (the shader dirties the low edge)."""
    def build(g):
        u, v = g.uv(); vec, w = g.torus(u, v, 1, 1)
        f1 = g.voronoi(vec, w, 1.6, 'F1'); ed = g.voronoi(vec, w, 1.6, 'DISTANCE_TO_EDGE')
        chunk = g.add(g.mul(g.sub(1.0, f1), 0.7), g.mul(g.smooth(0.0, 0.25, ed), 0.45))              # rounded clods with creases between
        small = g.smooth(0.0, 0.1, g.voronoi(vec, w, 5.0, 'DISTANCE_TO_EDGE'))
        grain = g.noise(vec, w, 60.0, 5, 0.6)
        return {'h': g.add(g.mul(chunk, 1.0), g.mul(small, 0.07), g.mul(grain, 0.1), g.mul(g.noise(vec, w, 1.5, 3, 0.5), 0.6))}
    h = bake(P, build, RES(512))['h']
    n = normal_map(norm01(h), 3.0, 0.08)
    save('n_plow.jpg', n, q=90); lit_preview(n, 'n_plow')


def _row_hash(g, row, k, o=0.0):
    """a stable pseudo-random 0..1 per integer row (and k): smooth noise sampled far apart reads as random"""
    return g.smooth(0.3, 0.7, g.noise(g.n('ShaderNodeCombineXYZ', g.mul(row, 7.31), g.mul(k, 3.17), o).outputs[0], 0.0, 1.9, 1, 0.5))   # noise sits near 0.5: stretch it to 0..1


def wall_logs(g):
    """round log walls (Wood River cabins, lodges): 8 courses of ~30 cm logs a 2.4 m tile, chinking between. v68 (Kyle: logs looked
    uniform): each log wanders up and down along its length and has its own thickness, the chinking line is uneven, tone changes along
    each log and between logs, dark knots, end checks, and grey rain streaks run down the wall"""
    u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(0.3, 1.1, 2.0, 0.4))
    row0 = g.m('FLOOR', g.mul(v, 8.0))
    lvec, lw = g.torus(u, v, 1.0, 0.02, off=(1.7, 0.2, 0.9, 1.4))
    wander = g.mul(g.sub(g.noise(lvec, g.add(lw, g.mul(row0, 3.1)), 0.9, 2, 0.5), 0.5), 0.5)          # the log's edge drifts along its length
    fr = g.m('FRACT', g.add(g.mul(v, 8.0), wander)); row = g.m('FLOOR', g.add(g.mul(v, 8.0), wander))
    thick = g.add(0.78, g.mul(_row_hash(g, row, 7.0), 0.22))                                            # 78-100% of the course
    y = g.m('DIVIDE', g.sub(g.mul(fr, 2.0), 1.0), thick)
    rnd = g.m('SQRT', g.m('MAXIMUM', g.sub(1.0, g.mul(y, y)), 0.0))
    cw = g.add(0.03, g.mul(g.noise(lvec, g.add(lw, g.mul(row, 1.7)), 1.5, 1, 0.5), 0.12))              # uneven chinking
    def ss(x):   # smoothstep from cw to cw+0.06 (edges are sockets here)
        t_ = g.clamp01(g.m('DIVIDE', g.sub(x, cw), 0.06)); return g.mul(g.mul(t_, t_), g.sub(3.0, g.mul(t_, 2.0)))
    chink = g.sub(1.0, g.mul(ss(fr), ss(g.sub(1.0, fr))))
    tone = _row_hash(g, row, 0.0); along = g.noise(lvec, g.add(lw, g.mul(row, 5.3)), 3.0, 3, 0.55)
    gvec, gw = g.torus(u, v, 0.06, 1.0, off=(0.4, 2.0, 1.2, 0.8))
    grain = g.noise(gvec, gw, 60.0, 5, 0.6, dist=0.4); check = g.smooth(0.78, 0.83, g.noise(gvec, gw, 14.0, 3, 0.5))
    kvec, kw = g.torus(u, v, 1.0, 0.25, off=(2.2, 0.7, 0.1, 1.9))
    knot = g.mul(g.sub(1.0, g.smooth(0.0, 0.12, g.voronoi(kvec, kw, 4.0, 'F1'))), g.smooth(0.45, 0.6, g.noise(kvec, kw, 2.0, 1, 0.5)))
    svec, sw = g.torus(u, v, 1.0, 0.04, off=(0.6, 1.3, 2.4, 0.2))
    streak = g.mul(g.smooth(0.55, 0.8, g.noise(svec, sw, 9.0, 3, 0.6)), 0.5)                            # rain streaks, vertical
    weather = g.smooth(0.4, 0.8, g.noise(vec, w, 2.0, 3, 0.5))
    t = g.clamp01(g.add(g.mul(tone, 0.9), g.mul(along, 0.45), g.mul(grain, 0.25), g.mul(check, -0.3), -0.3))
    c = _mixc(g, _rgb(g, 0.26, 0.15, 0.07), _rgb(g, 0.66, 0.46, 0.27), t)
    c = _mixc(g, c, _rgb(g, 0.48, 0.45, 0.40), g.clamp01(g.add(g.mul(weather, 0.3), streak)))
    h2 = _row_hash(g, row, 11.0)
    c = _mixc(g, c, _rgb(g, 0.55, 0.50, 0.43), g.mul(g.smooth(0.6, 0.85, h2), 0.55))     # a few logs silvered by sun and weather
    c = _mixc(g, c, _rgb(g, 0.72, 0.50, 0.28), g.mul(g.smooth(0.4, 0.15, h2), 0.4))      # a few fresher honey ones
    c = _mixc(g, c, _rgb(g, 0.12, 0.07, 0.04), g.mul(knot, 0.8))
    c = g.n('ShaderNodeVectorMath', c, _grey(g, g.add(0.42, g.mul(rnd, 0.58))), operation='MULTIPLY').outputs[0]
    c = _mixc(g, c, _rgb(g, 0.70, 0.67, 0.60), chink)
    return {'col': c, 'rough': g.add(0.72, g.mul(grain, 0.12), g.mul(chink, 0.1)),
            'h': g.add(g.mul(rnd, g.mul(g.sub(1.0, chink), g.mul(thick, 1.1))), g.mul(chink, 0.1), g.mul(grain, 0.05), g.mul(check, -0.08), g.mul(knot, -0.06))}


def wall_batten(g):
    """board and batten (barns, ranch houses, newer mountain homes): 30 cm vertical boards with 6 cm battens over each joint, a
    2.4 m tile; stained boards weathering grey at the bottom, battens a touch darker"""
    u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(1.3, 0.2, 0.7, 2.1))
    col_ = g.m('FLOOR', g.mul(u, 8.0)); fr = g.m('FRACT', g.mul(u, 8.0))
    bat = g.sub(1.0, g.mul(g.smooth(0.1, 0.13, fr), g.smooth(0.1, 0.13, g.sub(1.0, fr))))
    tone = _row_hash(g, col_, 1.0); gvec, gw = g.torus(u, v, 1.0, 0.05, off=(0.2, 1.3, 0.6, 1.7))
    grain = g.noise(gvec, gw, 60.0, 5, 0.6, dist=0.4); knot = g.smooth(0.84, 0.88, g.noise(vec, w, 8.0, 2, 0.5))
    weather = g.smooth(0.45, 0.75, g.noise(vec, w, 2.0, 3, 0.5))   # (a v ramp left a seam where the tile repeats up the wall)
    t = g.clamp01(g.add(g.mul(tone, 0.5), g.mul(grain, 0.4), g.mul(knot, -0.3)))
    c = _mixc(g, _rgb(g, 0.22, 0.14, 0.09), _rgb(g, 0.44, 0.30, 0.19), t)
    c = _mixc(g, c, _rgb(g, 0.46, 0.44, 0.41), g.add(g.mul(weather, 0.6), 0.08))
    sh = g.mul(g.smooth(0.13, 0.17, fr), g.smooth(0.13, 0.17, g.sub(1.0, fr)))   # soft shadow beside each batten
    c = g.n('ShaderNodeVectorMath', c, _grey(g, g.mul(g.sub(1.0, g.mul(bat, 0.1)), g.add(0.72, g.mul(g.m('MAXIMUM', sh, bat), 0.28)))), operation='MULTIPLY').outputs[0]
    edge = g.mul(g.smooth(0.08, 0.1, fr), g.smooth(0.08, 0.1, g.sub(1.0, fr)))
    return {'col': c, 'rough': g.add(0.74, g.mul(grain, 0.12)),
            'h': g.add(g.mul(bat, 1.0), g.mul(g.sub(1.0, edge), 0.0), g.mul(grain, 0.06), g.mul(knot, -0.05))}


def wall_shingle(g):
    """cedar shingles (cottages, gables): 11 courses of 18 cm exposure a 2 m tile, shingles 10-30 cm wide staggered per course,
    each a different silver-to-honey cedar tone, dark keyways between, the butt of each course casting a shadow line"""
    u, v = g.uv(); vec, w = g.torus(u, v, 1, 1, off=(2.1, 0.6, 1.4, 0.3))
    N = 11.0; row = g.m('FLOOR', g.mul(v, N)); fr = g.m('FRACT', g.mul(v, N))
    shift = _row_hash(g, row, 2.0); uu = g.add(g.mul(u, 14.0), g.mul(shift, 14.0))
    cell = g.m('FLOOR', uu); cf = g.m('FRACT', uu)
    # varying widths: split some cells in two
    split = g.smooth(0.55, 0.6, _row_hash(g, g.add(g.mul(row, 13.0), cell), 3.0))
    cf2 = g.mix(cf, g.m('FRACT', g.mul(cf, 2.0)), split); sub = g.mul(g.m('FLOOR', g.mul(cf, 2.0)), split)
    key = g.sub(1.0, g.mul(g.smooth(0.0, 0.025, cf2), g.smooth(0.0, 0.025, g.sub(1.0, cf2))))
    tone = _row_hash(g, g.add(g.mul(row, 13.0), g.add(cell, g.mul(sub, 0.5))), 4.0)
    gvec, gw = g.torus(u, v, 1.0, 0.08, off=(0.9, 0.2, 1.6, 0.1)); grain = g.noise(gvec, gw, 70.0, 4, 0.6, dist=0.3)
    jit = g.mul(_row_hash(g, g.add(g.mul(row, 17.0), g.add(cell, g.mul(sub, 0.5))), 5.0), 0.12)   # each shingle's butt sits a little higher or lower
    fr = g.m('FRACT', g.sub(g.mul(v, N), jit)); butt = g.smooth(0.0, 0.08, fr)
    wedge = fr   # thicker at the butt (bottom of each course = low fr)
    gr2 = g.noise(gvec, gw, 18.0, 3, 0.6)   # streaky weathering down each shingle
    t = g.clamp01(g.add(g.mul(tone, 0.6), g.mul(grain, 0.25), g.mul(gr2, 0.3), -0.1))
    c = _mixc(g, _rgb(g, 0.40, 0.37, 0.34), _rgb(g, 0.62, 0.42, 0.24), t)
    c = _mixc(g, c, _rgb(g, 0.30, 0.20, 0.13), g.mul(g.smooth(0.75, 0.95, tone), 0.7))   # a few fresh dark-red replacements
    c = g.n('ShaderNodeVectorMath', c, _grey(g, g.mul(g.add(0.4, g.mul(g.smooth(0.0, 0.25, fr), 0.6)), g.sub(1.0, g.mul(key, 0.7)))), operation='MULTIPLY').outputs[0]
    return {'col': c, 'rough': g.add(0.78, g.mul(grain, 0.1)),
            'h': g.add(g.mul(g.sub(1.0, wedge), 0.8), g.mul(key, -0.6), g.mul(grain, 0.06), g.mul(butt, 0.2))}


def wall_ledge(g):
    """stacked ledgestone (Ketchum's stone bases, chimneys, lodges): thin flat stones laid in long courses, dry-stacked with deep
    shadowed joints, tan, grey and rust tones of local quartzite and argillite, a 2 m tile"""
    u, v = g.uv(); vec, w = g.torus(u, v, 1.0, 4.5, off=(0.5, 1.5, 0.2, 0.9))
    f1 = g.voronoi(vec, w, 0.9, 'F1'); ed = g.voronoi(vec, w, 0.9, 'DISTANCE_TO_EDGE')
    cid = g.voronoi(vec, w, 0.9, 'F1', out='Color')
    tone = g.n('ShaderNodeSeparateColor', cid).outputs[0]; tone2 = g.n('ShaderNodeSeparateColor', cid).outputs[1]
    joint = g.sub(1.0, g.smooth(0.02, 0.06, ed)); face = g.smooth(0.0, 0.3, ed)
    pvec, pw = g.torus(u, v, 1, 1, off=(1.0, 0.0, 0.0, 1.0)); pit = g.noise(pvec, pw, 30.0, 5, 0.6)
    c = _mixc(g, _rgb(g, 0.50, 0.45, 0.38), _rgb(g, 0.70, 0.63, 0.52), tone)
    c = _mixc(g, c, _rgb(g, 0.50, 0.33, 0.22), g.mul(g.smooth(0.7, 0.9, tone2), 0.8))
    c = _mixc(g, c, _rgb(g, 0.34, 0.35, 0.36), g.mul(g.smooth(0.0, 0.25, tone2), 0.7))
    c = g.n('ShaderNodeVectorMath', c, _grey(g, g.add(g.mul(g.sub(1.0, joint), 0.7), 0.18, g.mul(face, 0.12), g.mul(pit, 0.1))), operation='MULTIPLY').outputs[0]
    return {'col': c, 'rough': g.add(0.8, g.mul(pit, 0.1)),
            'h': g.add(g.mul(face, 0.8), g.mul(g.sub(1.0, f1), 0.3), g.mul(pit, 0.12), g.mul(joint, -0.4))}


TOWN_WALLS = [('round logs', wall_logs, 2.4, 0.14), ('board and batten', wall_batten, 2.4, 0.03), ('cedar shingles', wall_shingle, 2.0, 0.025), ('ledgestone', wall_ledge, 2.0, 0.06)]


def t_townwalls(P):
    """v62 local wall materials (Kyle: homes in Blender, unique buildings): appended to tex/town_wall_albedo.webp (1024 a layer) and
    town_wall_nrm.webp (512 a layer, RG normal, B roughness) after the 8 ambientCG photo layers; 25_towns WALLMAT 8..11.
    The base 8 layers are kept from tex/town_wall_base_*.webp (made on the first run) so reruns don't stack or re-encode them."""
    base_a, base_n = os.path.join(TEXD, 'town_wall_base_albedo.webp'), os.path.join(TEXD, 'town_wall_base_nrm.webp')
    for src, dst in ((os.path.join(TEXD, 'town_wall_albedo.webp'), base_a), (os.path.join(TEXD, 'town_wall_nrm.webp'), base_n)):
        if not os.path.exists(dst): import shutil; shutil.copy(src, dst)
    A = np.asarray(Image.open(base_a).convert('RGB'))[..., :3]; Nn = np.asarray(Image.open(base_n).convert('RGB'))[..., :3]
    A = A[:8 * 1024]; Nn = Nn[:8 * 512]; LA, LN = [A], [Nn]
    for name, fn, tile, amp in TOWN_WALLS:
        o = bake(P, fn, RES(1024), channels=('col', 'rough', 'h'))
        col = np.clip(o['col'], 0, 1); n = normal_map(norm01(o['h']), tile, amp); r = np.clip(o['rough'], 0, 1)
        LA.append((col * 255 + 0.5).astype(np.uint8))
        nn = np.dstack([n[..., 0], n[..., 1], r]); nn = nn.reshape(512, 2, 512, 2, 3).mean((1, 3)) if nn.shape[0] == 1024 else nn
        LN.append((np.clip(nn, 0, 1) * 255 + 0.5).astype(np.uint8))
        lin = np.clip(col, 0, 1); print('WALL', name, 'mean sRGB', [round(float(x), 3) for x in lin.reshape(-1, 3).mean(0)])
        lit_preview(n, 'wall_' + name.replace(' ', '_'), albedo=col)
    Image.fromarray(np.vstack(LA)).save(os.path.join(TEXD, 'town_wall_albedo.webp'), quality=86, method=6)
    Image.fromarray(np.vstack(LN)).save(os.path.join(TEXD, 'town_wall_nrm.webp'), quality=90, method=6)
    print('  -> town_wall_*.webp', len(LA), 'layers')


TEXTURES = {'snow': t_snow, 'glint': t_glint, 'cord': t_cord, 'ripple': t_ripple, 'crust': t_crust, 'rock': t_rock,
            'bark': t_bark, 'water': t_water, 'needles': t_needles, 'sky': t_sky,
            'paint': t_paint, 'metal': t_metal, 'concrete': t_concrete, 'hdpe': t_hdpe, 'pad': t_pad, 'asphalt': t_asphalt, 'plow': t_plow, 'townwalls': t_townwalls}
SCALE = float(os.environ.get('RES', '1'))
def RES(n): return int(n * SCALE)


if __name__ == '__main__':
    av = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]   # Blender -b -P make_textures.py -- names
    names = [a for a in av if not a.startswith('-') and a in TEXTURES] or list(TEXTURES)
    for nm in names:
        print('==', nm); P = reset(); TEXTURES[nm](P)
