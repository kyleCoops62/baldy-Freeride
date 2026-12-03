#!/usr/bin/env python3
"""DeepMotion (or any) BVH motion file -> the same feel-loop numbers as metrics.py (Kyle 12-03: DeepMotion turns
Gemini's clips into motion, "then convert into code").

  python3 tools/mocap/bvh_metrics.py <clip.bvh> [--cat carve|pow|freeride|park] [--json out.json] [--npz out.npz]

Parses the BVH, runs forward kinematics for world joint positions, maps the skeleton (DeepMotion *_JNT names,
Mixamo, generic) onto the MediaPipe joint slots metrics.py uses, then runs metrics.analyse. Unlike video pose this
has true gravity: 'lean' is the real lateral inclination (ankles -> shoulders vs vertical, seen along the direction
of travel), not an image-plane read. run_all.py picks up mocap-out/deepmotion/*.bvh automatically.
"""
import argparse, json, re, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import metrics as M  # noqa: E402


def parse_bvh(path):
    txt = Path(path).read_text().split('MOTION')
    joints, stack, cur = [], [], None
    for line in txt[0].splitlines():
        w = line.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT', 'End'):
            j = dict(name=w[1] if w[0] != 'End' else (cur['name'] + '_end'), parent=cur['i'] if cur else -1, off=np.zeros(3), ch=[], end=w[0] == 'End', i=len(joints))
            joints.append(j); cur = j
        elif w[0] == 'OFFSET': cur['off'] = np.array(list(map(float, w[1:4])))
        elif w[0] == 'CHANNELS': cur['ch'] = w[2:]
        elif w[0] == '{': stack.append(cur)
        elif w[0] == '}':
            stack.pop(); cur = stack[-1] if stack else None
    mot = txt[1].strip().splitlines()
    n = int(mot[0].split()[1]); dt = float(mot[1].split()[2])
    data = np.array([list(map(float, l.split())) for l in mot[2:2 + n]])
    return joints, data, dt


def rot(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    R = np.eye(3)
    if axis == 'X': R[1:, 1:] = [[c, -s], [s, c]]
    elif axis == 'Y': R[0, 0], R[0, 2], R[2, 0], R[2, 2] = c, s, -s, c
    else: R[:2, :2] = [[c, -s], [s, c]]
    return R


def fk(joints, data):
    n = len(data); P = np.zeros((n, len(joints), 3))
    for f in range(n):
        col = 0; G = [None] * len(joints)
        for j in joints:
            pos = j['off'].copy(); R = np.eye(3)
            for ch in j['ch']:
                v = data[f, col]; col += 1
                if ch.endswith('position'): pos['XYZ'.index(ch[0])] = v
                else: R = R @ rot(ch[0], v)
            if j['parent'] < 0: G[j['i']] = (R, pos); P[f, j['i']] = pos
            else:
                pr, pp = G[j['parent']]
                G[j['i']] = (pr @ R, pp + pr @ pos); P[f, j['i']] = G[j['i']][1]
    return P


# MediaPipe slot -> name patterns (first match wins). l/r prefixes and Left/Right words both handled.
SLOTS = {0: ['head'], 11: ['{s}_?arm$', '{S}Arm$', '{s}_?shoulder', '{S}Shoulder'], 13: ['{s}_?forearm', '{S}ForeArm'],
         15: ['{s}_?hand$', '{S}Hand$'], 23: ['{s}_?up_?leg', '{S}UpLeg', '{s}_?thigh', '{S}Thigh'], 25: ['{s}_?leg$', '{S}Leg$', '{s}_?calf', '{S}Calf', '{s}_?shin'],
         27: ['{s}_?foot$', '{S}Foot$', '{s}_?ankle'], 31: ['{s}_?toe', '{S}ToeBase', '{S}Toe']}


def map_joints(joints):
    names = [re.sub(r'(_JNT|_jnt|mixamorig:)', '', j['name']) for j in joints]
    out = {}
    for slot, pats in SLOTS.items():
        for side, off in (('l', 0), ('r', 1)):
            if slot == 0 and side == 'r': continue
            S = 'Left' if side == 'l' else 'Right'
            for p in pats:
                rx = re.compile('^' + p.format(s=side, S=S) if p != 'head' else 'head', re.I)
                hit = [i for i, nm in enumerate(names) if rx.search(nm) and not joints[i]['end']]
                if hit: out[slot + (off if slot else 0)] = hit[0]; break
    return out


def to_npz(path, out=None):
    joints, data, dt = parse_bvh(path)
    P = fk(joints, data); m = map_joints(joints)
    need = [11, 12, 23, 24, 25, 26, 27, 28]
    miss = [k for k in need if k not in m]
    if miss: raise SystemExit(f'{path}: skeleton missing MediaPipe slots {miss}; joints: {[j["name"] for j in joints]}')
    n = len(P); w3 = np.full((n, 33, 3), np.nan)
    for k, i in m.items(): w3[:, k] = P[:, i]
    for heel, an, toe in ((29, 27, 31), (30, 28, 32)):     # heel: ankle pushed back along the foot, at toe height
        if toe in m:
            w3[:, heel] = w3[:, an] - 0.35 * (w3[:, toe] - w3[:, an]); w3[:, heel, 1] = w3[:, toe, 1]
        else:
            w3[:, toe] = w3[:, an] + np.array([0, 0, 1.0]) * 0.1 * np.nanmax(np.abs(w3[:, 23] - w3[:, 27])); w3[:, heel] = w3[:, an]
    up = np.array([0, 1.0, 0])
    # 'image' view = looking along the travel direction, so lean = true lateral inclination
    hip = (w3[:, 23] + w3[:, 24]) / 2
    v = np.gradient(hip, dt, axis=0); v[:, 1] = 0; v = M.medfilt(v, 9)
    sp = np.linalg.norm(v, axis=1)
    fwd = np.where(sp[:, None] > 1e-6, v / np.maximum(sp[:, None], 1e-9), np.array([0, 0, 1.0]))
    lat = np.cross(up, fwd)
    p2 = np.stack([(w3 @ np.ones(3)) * 0 + (w3 * lat[:, None]).sum(-1), -w3[..., 1]], -1)
    d = dict(t=np.arange(n) * dt, ok=np.ones(n, bool), cut=np.zeros(n, bool), box=np.full((n, 4), np.nan), vis=np.ones((n, 33)),
             p2=p2, w3=w3, fps=1 / dt, size=np.array([0, 0]), src='none://bvh')
    out = out or str(Path(path).with_suffix('.npz'))
    np.savez_compressed(out, **d)
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('bvh'); ap.add_argument('--cat', default='freeride')
    ap.add_argument('--json'); ap.add_argument('--npz')
    a = ap.parse_args()
    npz = to_npz(a.bvh, a.npz)
    r = M.analyse(npz, 1.0, a.cat)
    s = r['summary']
    print(f"{Path(a.bvh).stem}: {s['frames']} frames, usable {s['usable']:.0%}, {s['turns']} turn apexes, {s['flips']} edge changes, {s['compressions']} compressions, {s['spins']} spins")
    for grp in ('carve', 'landing', 'spin'):
        print('  ' + grp + ': ' + ', '.join(f'{k} {v:.2f}' for k, v in s[grp].items() if v is not None))
    if a.json: Path(a.json).write_text(json.dumps(r, indent=1))


if __name__ == '__main__':
    main()
