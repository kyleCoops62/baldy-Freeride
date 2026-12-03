# Real lodges -> game: runs each 1:1 lodge script, then writes models/<file>.json + _lod1.json (glTF with the buffer embedded
# as base64, the form the artifact can serve) without the collision mesh, and prints each footprint (wall outline, world
# frame x east / z south, metres from the model origin) for src/js/25c_real_lodges.js.
#   python3 tools/blender/lodges_to_game.py          (pip bpy)   or   Blender -b -P tools/blender/lodges_to_game.py
import base64, json, math, os, runpy, struct, sys, tempfile
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
LODGES = [('make_river_run_lodge.py', 'RiverRunLodge', 'river_run_lodge'),
          ('make_seattle_ridge_lodge.py', 'SeattleRidgeLodge', 'seattle_ridge_lodge'),
          ('make_roundhouse.py', 'Roundhouse', 'roundhouse'),
          ('make_tamarack_lodge.py', 'TamarackLodge', 'tamarack_lodge'),
          ('make_kentwood_lodge.py', 'KentwoodLodge', 'kentwood_lodge'),
          ('make_mountain_valley_lodge.py', 'MountainValleyLodge', 'mountain_valley_lodge'),
          ('make_sun_valley_lodge.py', 'SunValleyLodge', 'sun_valley_lodge'),
          ('make_limelight_hotel.py', 'LimelightHotel', 'limelight_hotel')]


def glb_to_json(glb_path, out_path):
    b = open(glb_path, 'rb').read()
    assert b[:4] == b'glTF'
    off, doc, binc = 12, None, b''
    while off < len(b):
        ln, kind = struct.unpack_from('<II', b, off); chunk = b[off + 8:off + 8 + ln]; off += 8 + ln
        if kind == 0x4E4F534A: doc = json.loads(chunk.decode('utf8'))
        elif kind == 0x004E4942: binc = chunk
    doc['buffers'] = [{'byteLength': len(binc), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(binc).decode()}]
    json.dump(doc, open(out_path, 'w'), separators=(',', ':'))
    return os.path.getsize(out_path)


def export_col(colname, path):
    bpy.ops.object.select_all(action='DESELECT')
    objs = [o for o in bpy.data.collections[colname].all_objects if o.type == 'MESH']
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)


def footprint(g, name):
    if 'P' in g:                       # lodge_kit scripts
        L = g['lodge_kit'].Lodge(g['P']); pts = L.outline(0); rot = g['P']['ROT_DEG']
    else:                              # River Run (standalone)
        pts = g['wall_polygon'](0); rot = g['ROT_DEG']
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    return [[round(p[0] * c - p[1] * s, 2), round(-(p[0] * s + p[1] * c), 2)] for p in pts]   # z = -north


tmp = tempfile.mkdtemp()
ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []   # e.g. -- tamarack_lodge
for script, name, file in LODGES:
    if ONLY and file not in ONLY:
        continue
    sys.argv = ['blender', '--', tmp]
    g = runpy.run_path(os.path.join(HERE, script), run_name='__main__')
    for suf, col in (('', name + '_LOD0'), ('_lod1', name + '_LOD1')):
        glb = os.path.join(tmp, file + suf + '.glb')
        export_col(col, glb)
        n = glb_to_json(glb, os.path.join(REPO, 'models', file + suf + '.json'))
        print('wrote models/%s%s.json (%d KB)' % (file, suf, n // 1024))
    print('FOOTPRINT', file, json.dumps(footprint(g, name)))
