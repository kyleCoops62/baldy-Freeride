# Lodge kit: builds a 1:1 lodge from a measurement table (see make_seattle_ridge_lodge.py for the parameter format).
# Shared by the real-structure scripts that came after make_river_run_lodge.py (which is standalone).
#   Roof   = union of rectangular wings (ridge along local x or y, each end 'gable' or 'hip'), shelled to ROOF_T.
#            FLAT_TOP_Z (optional) cuts the slopes at that height with a flat deck (mansard / flat-topped roofs), on every
#            wing or only the wing indices in FLAT_WINGS.
#   Walls  = the roof outline inset by the overhang, log walls split into quads around their openings, mitred corners.
#   Extras = glazed gable infills, chimneys, terrace slab, collision mesh, LOD1, verification kit (aerial + cameras).
# Frame: 1 unit = 1 m, +X east, +Y true north, +Z up, origin at ground at the footprint centre. glTF export is Y-up.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix


class Lodge:
    def __init__(self, P):
        self.P = P
        self.WARN = []
        self.tanp = math.tan(math.radians(P['PITCH_DEG']))
        self.tv = P['ROOF_T'] / math.cos(math.radians(P['PITCH_DEG']))
        self.wall_h = P['ROOF_EDGE_H'] + P['OVERHANG'] * self.tanp - self.tv
        self.M = {}

    # ------------------------------------------------------------ scene
    def clean(self):
        name = self.P['NAME']
        col = bpy.data.collections.get(name)
        if col:
            def walk(c):
                for ch in list(c.children):
                    walk(ch)
                for o in list(c.objects):
                    bpy.data.objects.remove(o, do_unlink=True)
                if c is not col:
                    bpy.data.collections.remove(c)
            walk(col)
        else:
            col = bpy.data.collections.new(name)
            bpy.context.scene.collection.children.link(col)
        for m in list(bpy.data.meshes):
            if m.users == 0:
                bpy.data.meshes.remove(m)
        return col

    @staticmethod
    def sub(parent, name):
        c = bpy.data.collections.new(name)
        parent.children.link(c)
        return c

    def mat(self, key, rgb, rough, metal=0.0):
        name = self.P['PREFIX'] + '_' + key
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        if not m.node_tree:
            m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = (*rgb, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        m.diffuse_color = (*rgb, 1)
        self.M[key] = m

    def obj(self, bm, name, key, col):
        me = bpy.data.meshes.new(name)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.to_mesh(me)
        bm.free()
        if key:
            me.materials.append(self.M[key])
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        return o

    # ------------------------------------------------------------ primitives
    @staticmethod
    def quad(bm, pts, flip=False):
        vs = [bm.verts.new(p) for p in pts]
        if flip:
            vs.reverse()
        return bm.faces.new(vs)

    @staticmethod
    def box(bm, c, s):
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        v = [bm.verts.new(Vector(c) + Vector((x, y, z))) for z in (-hz, hz) for y in (-hy, hy) for x in (-hx, hx)]
        for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            bm.faces.new([v[i] for i in f])

    @staticmethod
    def beam(bm, a, b, w):
        a, b = Vector(a), Vector(b)
        ax = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
        s1 = ax.cross(up).normalized() * (w / 2); s2 = ax.cross(s1).normalized() * (w / 2)
        v = [bm.verts.new(p + i * s1 + j * s2) for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        fs = [bm.faces.new([v[0], v[3], v[2], v[1]]), bm.faces.new([v[4], v[5], v[6], v[7]])]
        for i in range(4):
            k = (i + 1) % 4
            fs.append(bm.faces.new([v[i], v[k], v[4 + k], v[4 + i]]))
        bmesh.ops.recalc_face_normals(bm, faces=fs)

    def poly_solid(self, bm, pts, drop=0.0):
        """Hipped roof solid over a CONVEX outline (CCW): every edge rises inward at the pitch (lower envelope)."""
        z0 = self.P['ROOF_EDGE_H'] - self.P['FASCIA'] - drop
        ze = self.P['ROOF_EDGE_H'] - drop
        pts = [Vector((x, y)) for x, y in pts]
        bot = [bm.verts.new((p.x, p.y, z0)) for p in pts]
        top = [bm.verts.new((p.x, p.y, ze + 60)) for p in pts]
        bm.faces.new(list(reversed(bot))); bm.faces.new(top)
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([bot[i], bot[j], top[j], top[i]])
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            e = (b - a).normalized(); nout = Vector((e.y, -e.x))
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(a.x, a.y, ze),
                                       plane_no=(nout.x * self.tanp, nout.y * self.tanp, 1.0), clear_outer=True)
            cut = [g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
            if cut:
                bmesh.ops.holes_fill(bm, edges=cut, sides=0)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_limit(bm, angle_limit=0.001, verts=bm.verts, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    def prism(self, bm, w, drop=0.0, edge_h=None):
        """Closed roof solid for wing w = (axis, c, half, a0, a1, end0, end1), or ('poly', convex_pts)."""
        if w[0] == 'poly':
            return self.poly_solid(bm, w[1], drop)
        axis, c, half, a0, a1, end0, end1 = w
        z_edge = self.P['ROOF_EDGE_H'] if edge_h is None else edge_h
        fascia = self.P['FASCIA']
        z0, ze = z_edge - fascia - drop, z_edge - drop
        zr = z_edge + half * self.tanp - drop
        r0 = a0 + (half if end0 == 'hip' else 0)
        r1 = a1 - (half if end1 == 'hip' else 0)
        if r1 < r0:   # short hipped wing: ridge collapses to a point
            r0 = r1 = (a0 + a1) / 2
            zr = z_edge + min(half, (a1 - a0) / 2) * self.tanp - drop
        P = (lambda a, b, z: Vector((a, c + b, z))) if axis == 'x' else (lambda a, b, z: Vector((c + b, a, z)))
        V = lambda *p: bm.verts.new(P(*p))
        b0 = [V(a0, -half, z0), V(a1, -half, z0), V(a1, half, z0), V(a0, half, z0)]
        e0 = [V(a0, -half, ze), V(a1, -half, ze), V(a1, half, ze), V(a0, half, ze)]
        r = [V(r0, 0, zr), V(r1, 0, zr)]
        F = lambda *vs: bm.faces.new(vs)
        F(b0[0], b0[3], b0[2], b0[1])
        F(b0[0], b0[1], e0[1], e0[0]); F(b0[2], b0[3], e0[3], e0[2])
        F(e0[0], e0[1], r[1], r[0]); F(e0[2], e0[3], r[0], r[1])
        if end0 == 'hip':
            F(b0[3], b0[0], e0[0], e0[3]); F(e0[3], e0[0], r[0])
        else:
            F(b0[3], b0[0], e0[0], r[0], e0[3])
        if end1 == 'hip':
            F(b0[1], b0[2], e0[2], e0[1]); F(e0[1], e0[2], r[1])
        else:
            F(b0[1], b0[2], e0[2], r[1], e0[1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    def roof_z(self, x, y):
        best = None
        for wi, w in enumerate(self.P['WINGS']):
            if w[0] == 'poly':
                pts = [Vector(p) for p in w[1]]; ds = []
                for i in range(len(pts)):
                    a_, b_ = pts[i], pts[(i + 1) % len(pts)]
                    e = (b_ - a_).normalized()
                    ds.append((Vector((x, y)) - a_).dot(Vector((-e.y, e.x))))
                if min(ds) >= 0:
                    z = self.P['ROOF_EDGE_H'] + min(ds) * self.tanp
                    if self.flat(wi): z = min(z, self.P['FLAT_TOP_Z'])
                    best = z if best is None else max(best, z)
                continue
            axis, c, half, a0, a1, e0, e1 = w
            a, b = (x, y - c) if axis == 'x' else (y, x - c)
            if not (a0 <= a <= a1 and abs(b) <= half):
                continue
            d = half - abs(b)
            if e0 == 'hip': d = min(d, a - a0)
            if e1 == 'hip': d = min(d, a1 - a)
            z = self.P['ROOF_EDGE_H'] + d * self.tanp
            if self.flat(wi): z = min(z, self.P['FLAT_TOP_Z'])
            best = z if best is None else max(best, z)
        return best

    def flat(self, i):
        return bool(self.P.get('FLAT_TOP_Z')) and (self.P.get('FLAT_WINGS') is None or i in self.P['FLAT_WINGS'])

    @staticmethod
    def clip_top(obj, z):
        bm = bmesh.new(); bm.from_mesh(obj.data)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=True)
        cut = [g for g in res['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
        if cut:
            bmesh.ops.holes_fill(bm, edges=cut, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data); bm.free()

    @staticmethod
    def boolean(target, cutter, op):
        md = target.modifiers.new('bool', 'BOOLEAN')
        md.operation = op
        md.object = cutter
        md.solver = 'EXACT'
        bpy.context.view_layer.objects.active = target
        bpy.ops.object.modifier_apply(modifier=md.name)

    # ------------------------------------------------------------ roof
    def build_roof(self, col, scratch):
        pre = self.P['PREFIX']
        def solid(name, drop):
            objs = []
            for i, w in enumerate(self.P['WINGS']):
                b = bmesh.new(); self.prism(b, w, drop=drop)
                objs.append(self.obj(b, f'{name}_{i}', 'Roof', scratch))
                if self.flat(i):   # mansard / flat-topped wing: its slopes stop at FLAT_TOP_Z, a flat deck over it
                    self.clip_top(objs[-1], self.P['FLAT_TOP_Z'] - (self.P['ROOF_T'] if drop else 0.0))
            base = objs[0]
            for o in objs[1:]:
                self.boolean(base, o, 'UNION')
                bpy.data.objects.remove(o, do_unlink=True)
            base.name = name; base.data.name = name
            return base
        roof = solid(pre + '_Roof', 0.0)
        keep = roof.copy(); keep.data = roof.data.copy(); keep.name = 'roof_solid'
        scratch.objects.link(keep)
        cut = solid('roof_cut', self.tv)
        self.boolean(roof, cut, 'DIFFERENCE')
        bpy.data.objects.remove(cut, do_unlink=True)
        scratch.objects.unlink(roof); col.objects.link(roof)
        return roof, keep

    # ------------------------------------------------------------ walls
    def outline(self, off):
        """Roof outline inset by the overhang, then offset by `off` (+ outward). CCW, any corner angle (mitred)."""
        P = [Vector(p) for p in self.P['ROOF_OUTLINE']]
        d = -self.P['OVERHANG'] + off
        n = len(P); out = []
        for i in range(n):
            a, b, c = P[i - 1], P[i], P[(i + 1) % n]
            n1 = Vector(((b - a).y, -(b - a).x)).normalized(); n2 = Vector(((c - b).y, -(c - b).x)).normalized()
            out.append(b + (n1 + n2) * (d / (1 + n1.dot(n2))))
        return out

    def openings(self, idx, L, facing):
        P = self.P
        ops = []
        g = P.get('GLAZED', {}).get(idx)
        rows = P['WIN_ROWS']
        top = self.wall_h - 0.35
        if g:   # full-height glazed centre: g = width
            cols = P.get('GLAZE_COLS', 4); post = P.get('GLAZE_POST', 0.4)
            cw = (g - (cols - 1) * post) / cols
            s = (L - g) / 2
            for i in range(cols):
                a = s + i * (cw + post)
                ops.append((a, a + cw, 0.45, top, 'glaze'))
        else:
            n = int((L - 2.0) // P['WIN_BAY'])
            if n >= 1:
                s0 = (L - n * P['WIN_BAY']) / 2 + (P['WIN_BAY'] - P['WIN_W']) / 2
                for i in range(n):
                    a = s0 + i * P['WIN_BAY']
                    for sill, head in rows:
                        ops.append((a, a + P['WIN_W'], sill, min(head, top), 'win'))
        if idx in P.get('DOORS', ()):   # replace the ground-row opening(s) at the centre with doors
            c = L / 2; dw, dh = P['DOOR_W'], P['DOOR_H']
            ops = [o for o in ops if not (o[2] < dh and o[1] > c - dw / 2 - 0.3 and o[0] < c + dw / 2 + 0.3)]
            ops.append((c - dw / 2, c + dw / 2, 0.0, dh, 'door'))
        return ops

    def build_wall(self, idx, o0, o1, i0, i1, col):
        P = self.P; H = self.wall_h; T = P['WALL_T']
        L = (o1 - o0).length
        d = (o1 - o0) / L
        nin = Vector((-d.y, d.x))
        brg = (math.degrees(math.atan2(-nin.x, -nin.y)) + 360) % 360   # outward facing, local frame
        facing = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][int((brg + 22.5) // 45) % 8]
        name = f"{P['PREFIX']}_Wall_{idx:02d}_{facing}"
        ops = self.openings(idx, L, facing)
        S = sorted({0.0, L, *[o[0] for o in ops], *[o[1] for o in ops]})
        Z = sorted({0.0, H, *[o[2] for o in ops], *[o[3] for o in ops]})
        outer = lambda s, z: (lambda p: Vector((p.x, p.y, z)))(o0 + d * s)
        def inner(s, z):
            p = i0 if s <= 1e-6 else i1 if s >= L - 1e-6 else o0 + d * s + nin * T
            return Vector((p.x, p.y, z))
        hole = lambda sa, sb, za, zb: any(o[0] - 1e-6 <= sa and sb <= o[1] + 1e-6 and o[2] - 1e-6 <= za and zb <= o[3] + 1e-6 for o in ops)
        bm = bmesh.new(); q = self.quad
        for a, b in zip(S, S[1:]):
            for za, zb in zip(Z, Z[1:]):
                if not hole(a, b, za, zb):
                    q(bm, [outer(a, za), outer(b, za), outer(b, zb), outer(a, zb)])
                    q(bm, [inner(b, za), inner(a, za), inner(a, zb), inner(b, zb)])
            q(bm, [outer(a, H), outer(b, H), inner(b, H), inner(a, H)])
            q(bm, [outer(b, 0), outer(a, 0), inner(a, 0), inner(b, 0)])
        for sa, sb, za, zb, kind in ops:
            q(bm, [outer(sa, za), outer(sa, zb), inner(sa, zb), inner(sa, za)], flip=True)
            q(bm, [outer(sb, za), inner(sb, za), inner(sb, zb), outer(sb, zb)], flip=True)
            q(bm, [outer(sa, zb), outer(sb, zb), inner(sb, zb), inner(sa, zb)], flip=True)
            if za > 0:
                q(bm, [outer(sa, za), inner(sa, za), inner(sb, za), outer(sb, za)], flip=True)
        out = [self.obj(bm, name, 'Log', col)]
        gb, db = bmesh.new(), bmesh.new()
        for sa, sb, za, zb, kind in ops:
            p = lambda s, z: outer(s, z) + Vector((nin.x, nin.y, 0)) * 0.12
            q(db if kind == 'door' else gb, [p(sa, za), p(sb, za), p(sb, zb), p(sa, zb)])
        for b_, key, tag in ((gb, 'Glass', 'Glass'), (db, 'Door', 'Door')):
            if len(b_.verts):
                out.append(self.obj(b_, name.replace('_Wall_', f'_{tag}_'), key, col))
            else:
                b_.free()
        # stone base course, skipping door spans
        pb = bmesh.new(); ph, pp = P['PLINTH_H'], P['PLINTH_PROUD']
        nout = Vector((-nin.x, -nin.y))
        gaps = sorted((o[0], o[1]) for o in ops if o[2] == 0.0)
        spans, s = [], 0.0
        for a, b in gaps:
            spans.append((s, a)); s = b
        spans.append((s, L))
        pt = lambda s_, z, off: (lambda v: Vector((v.x, v.y, z)))(o0 + d * s_ + nout * off)
        for a, b in spans:
            if b - a < 0.05:
                continue
            a2 = a - (pp if a <= 1e-6 else 0); b2 = b + (pp if b >= L - 1e-6 else 0)
            q(pb, [pt(a2, 0, pp), pt(b2, 0, pp), pt(b2, ph, pp), pt(a2, ph, pp)])
            q(pb, [pt(a2, ph, pp), pt(b2, ph, pp), pt(b, ph, 0), pt(a, ph, 0)])
            if a > 1e-6: q(pb, [pt(a, 0, 0), pt(a2, 0, pp), pt(a2, ph, pp), pt(a, ph, 0)])
            if b < L - 1e-6: q(pb, [pt(b2, 0, pp), pt(b, 0, 0), pt(b, ph, 0), pt(b2, ph, pp)])
        out.append(self.obj(pb, name.replace('_Wall_', '_Plinth_'), 'Stone', col))
        return out

    def build_chimneys(self, col):
        P = self.P; out = []
        bm = bmesh.new()
        for ch in P.get('CHIMNEYS', ()):   # (x, y) or (x, y, top_z) for a free-standing one
            x, y = ch[0], ch[1]
            z = self.roof_z(x, y)
            base = self.wall_h if z is not None else 0.0
            top = ch[2] if len(ch) > 2 else (z if z is not None else P['ROOF_EDGE_H']) + P['CHIMNEY_ABOVE']
            self.box(bm, (x, y, (base + top) / 2), (P['CHIMNEY_W'], P['CHIMNEY_D'], top - base))
            self.box(bm, (x, y, top + 0.1), (P['CHIMNEY_W'] + 0.2, P['CHIMNEY_D'] + 0.2, 0.2))
        if len(bm.verts):
            out.append(self.obj(bm, P['PREFIX'] + '_Chimneys', 'Stone', col))
        else:
            bm.free()
        return out

    def build_terrace(self, col):
        T = self.P.get('TERRACE')
        if not T:
            return []
        poly, h = T[0], T[1]
        key, name = (T[2], T[3]) if len(T) > 3 else ('Stone', 'Terrace')
        bm = bmesh.new()
        bot = [bm.verts.new((x, y, 0)) for x, y in poly]; top = [bm.verts.new((x, y, h)) for x, y in poly]
        bm.faces.new(top); bm.faces.new(list(reversed(bot)))
        n = len(poly)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([bot[i], bot[j], top[j], top[i]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return [self.obj(bm, self.P['PREFIX'] + '_' + name, key, col)]

    def build_collision(self, col, roof_solid):
        bm = bmesh.new()
        P = self.outline(0)
        bot = [bm.verts.new((p.x, p.y, 0)) for p in P]; top = [bm.verts.new((p.x, p.y, self.wall_h)) for p in P]
        bm.faces.new(list(reversed(bot))); bm.faces.new(top)
        for i in range(len(P)):
            j = (i + 1) % len(P)
            bm.faces.new([bot[i], bot[j], top[j], top[i]])
        w = self.obj(bm, 'col_walls', None, col)
        self.boolean(w, roof_solid, 'UNION')
        bpy.data.objects.remove(roof_solid, do_unlink=True)
        w.name = self.P['NAME'] + '_COL'; w.data.name = w.name
        w.display_type = 'WIRE'
        return w

    # ------------------------------------------------------------ finishing
    @staticmethod
    def tris(o):
        return sum(len(p.vertices) - 2 for p in o.data.polygons)

    def finish(self, objs):
        R = Matrix.Rotation(math.radians(self.P['ROT_DEG']), 4, 'Z')
        for o in objs:
            o.data.transform(R); o.data.update()
            o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1)
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            if not o.data.polygons:
                continue
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
            bpy.ops.object.mode_set(mode='OBJECT')
            o.select_set(False)

    def lod1(self, objs, col):
        out = []
        for o in objs:
            c = o.copy(); c.data = o.data.copy(); c.name = o.name + '_LOD1'; c.data.name = c.name
            col.objects.link(c)
            if self.tris(o) > 40 and not any(k in o.name for k in self.P.get('LOD1_KEEP', ())):
                md = c.modifiers.new('dec', 'DECIMATE'); md.ratio = self.P.get('LOD1_RATIO', 0.5)
                bpy.context.view_layer.objects.active = c
                bpy.ops.object.modifier_apply(modifier=md.name)
            out.append(c)
        return out

    def verification(self, col, here):
        P = self.P
        vcol = self.sub(col, P['NAME'] + '_Verify')
        path = P['AERIAL_FILE'] if os.path.isabs(P['AERIAL_FILE']) else os.path.join(here, P['AERIAL_FILE'])
        mpx, npx, (ox, oy) = P['AERIAL_M_PX'], P['AERIAL_PX'], P['ORIGIN_PX']
        size = npx * mpx
        cx, cy = (npx / 2 - ox) * mpx, (oy - npx / 2) * mpx
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((cx + sx * size / 2, cy + sy * size / 2, -0.05)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        uv = bm.loops.layers.uv.new()
        for l, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            l[uv].uv = t
        m = bpy.data.materials.get('Verify_' + P['NAME']) or bpy.data.materials.new('Verify_' + P['NAME'])
        if not m.node_tree:
            m.use_nodes = True
        nt = m.node_tree
        if os.path.exists(path):
            tex = nt.nodes.get('aerial') or nt.nodes.new('ShaderNodeTexImage'); tex.name = 'aerial'
            tex.image = bpy.data.images.load(path, check_existing=True)
            b = nt.nodes.get('Principled BSDF')
            nt.links.new(tex.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1.0
        else:
            self.WARN.append('aerial reference not found at ' + path)
        me = bpy.data.meshes.new('Verify_AerialPlane'); bm.to_mesh(me); bm.free(); me.materials.append(m)
        plane = bpy.data.objects.new('Verify_AerialPlane', me); vcol.objects.link(plane)
        cam = bpy.data.cameras.new('Verify_TopCam'); cam.type = 'ORTHO'; cam.ortho_scale = size
        co = bpy.data.objects.new('Verify_TopCam', cam); co.location = (cx, cy, 300); vcol.objects.link(co)
        for name, loc, look, lens in P.get('CAMERAS', ()):
            c = bpy.data.cameras.new(name); c.lens = lens; c.sensor_width = 36
            o = bpy.data.objects.new(name, c); o.location = loc
            o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
            vcol.objects.link(o)
        sc = bpy.context.scene
        sc.camera = co
        sc.render.resolution_x = sc.render.resolution_y = npx

    def self_check(self, parts, colm):
        P = self.P
        Rinv = Matrix.Rotation(-math.radians(P['ROT_DEG']), 3, 'Z')
        roof = bpy.data.objects[P['PREFIX'] + '_Roof']
        rp = [Rinv @ v.co for v in roof.data.vertices]
        pts = [v.co for o in parts for v in o.data.vertices]
        rows = [('roof length along local x (m)', max(p.x for p in rp) - min(p.x for p in rp)) + P['CHECK_X'],
                ('roof length along local y (m)', max(p.y for p in rp) - min(p.y for p in rp)) + P['CHECK_Y'],
                ('highest ridge (m)', max(p.z for p in rp)) + P['CHECK_RIDGE'],
                ('min z (origin at ground)', min(p.z for p in pts), 0.0, 0.01)]
        t0 = sum(self.tris(o) for o in parts)
        print('\n==== %s summary ====' % P['NAME'])
        bb = [o.matrix_world @ Vector(c) for o in parts for c in o.bound_box]
        print('bbox (world, m): X %.2f  Y %.2f  Z %.2f' % tuple(max(p[i] for p in bb) - min(p[i] for p in bb) for i in range(3)))
        print('triangles LOD0 %d (target < %d), collision %d' % (t0, P['TRI_TARGET'], self.tris(colm)))
        if t0 > P['TRI_TARGET']:
            self.WARN.append('LOD0 over the triangle target')
        for label, got, want, tol in rows:
            ok = abs(got - want) <= tol
            print('  %-32s %8.2f  table %6.2f +-%.2f  %s' % (label, got, want, tol, 'OK' if ok else 'DEVIATION'))
            if not ok:
                self.WARN.append('deviation beyond tolerance: ' + label)
        for o in parts + [colm]:
            bm = bmesh.new(); bm.from_mesh(o.data)
            if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0:
                self.WARN.append(o.name + ' has inward normals')
            bm.free()
        print('north: mesh baked with %+.1f deg about Z; +Y = true north' % P['ROT_DEG'])
        print('ASSUMED values still in use:', ', '.join(P['ASSUMED']))
        print('warnings:', '; '.join(self.WARN) if self.WARN else 'none')

    @staticmethod
    def export(objs, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)

    # ------------------------------------------------------------ run
    def run(self, here, out_dir):
        P = self.P
        if bpy.context.object and bpy.context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
        col = self.clean()
        for key, rgb, r, mt in P['MATERIALS']:
            self.mat(key, rgb, r, mt)
        scratch = self.sub(col, P['NAME'] + '_tmp')
        lcol = self.sub(col, P['NAME'] + '_LOD0')
        roof, roof_solid = self.build_roof(lcol, scratch)
        parts = [roof]
        O, I = self.outline(0), self.outline(-P['WALL_T'])
        for i in range(len(O)):
            j = (i + 1) % len(O)
            parts += self.build_wall(i, O[i], O[j], I[i], I[j], lcol)
        parts += self.build_chimneys(lcol) + self.build_terrace(lcol)
        if 'EXTRA' in P:
            parts += P['EXTRA'](self, lcol)
        ccol = self.sub(col, P['NAME'] + '_Collision')
        colm = self.build_collision(ccol, roof_solid)
        bpy.data.collections.remove(scratch)
        self.finish(parts + [colm])
        l1 = self.sub(col, P['NAME'] + '_LOD1'); l1.hide_render = True
        lod = self.lod1(parts, l1)
        self.verification(col, here)
        self.self_check(parts, colm)
        print('triangles LOD1 %d' % sum(self.tris(o) for o in lod))
        self.export(parts + [colm], os.path.join(out_dir, P['FILE'] + '.glb'))
        self.export(lod, os.path.join(out_dir, P['FILE'] + '_LOD1.glb'))
        print('exported', os.path.join(out_dir, P['FILE'] + '.glb'), '+ _LOD1.glb')


def script_dir(g):
    """Folder of the running script, also when run from Blender's Scripting tab."""
    f = g.get('__file__')
    if f and os.path.exists(f):
        return os.path.dirname(os.path.abspath(f))
    try:
        t = bpy.context.space_data.text
        if t and t.filepath:
            return os.path.dirname(bpy.path.abspath(t.filepath))
    except Exception:
        pass
    return os.getcwd()


def out_dir(here):
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if argv:
        return os.path.abspath(argv[0])
    if bpy.data.filepath:
        return bpy.path.abspath('//exports')
    repo = os.path.abspath(os.path.join(here, '..', '..'))
    if os.path.isdir(os.path.join(repo, 'src')):
        return os.path.join(repo, 'exports')
    return os.path.expanduser('~/Baldy-Freeride/exports')
