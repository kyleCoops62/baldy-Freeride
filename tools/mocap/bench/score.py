#!/usr/bin/env python3
"""Score video-to-motion models against each other on the same ski clips (Kyle 12-04: "run a test and research to
see which one is the most accurate").

Every model writes the SAME npz layout as capture.py (MediaPipe-33 order, missing joints = NaN), one file per clip:
  mocap-out/bench/<model>/<clip>.npz   keys: t, ok, w3 (T,33,3 m, any body-centred frame), p2 (T,33,2 px full frame),
                                       vis (T,33), fps, src   (box/k2/cut are copied from the baseline capture)
so metrics.py runs unchanged on any model and the feel numbers can be compared directly.

  python3 tools/mocap/bench/score.py --root mocap-out/bench --ref mediapipe [--labels reference-videos/web/clips_web.json]
  python3 tools/mocap/bench/score.py --gt <dir of gt npz: t, j3 (T,12,3 m)> ...   (ground-truth mode, e.g. EPFL Ski-PosePTZ)

Scores per model (higher = better unless noted):
  cover    frames with a pose / frames where YOLO saw the rider
  pck2d    2D joints within 0.1 x rider box height of YOLO-pose keypoints (an independent model), missing pose = miss
  jitter   median root-relative joint acceleration, m/s^2 (lower = steadier; read with pck2d so over-smoothing shows)
  sane     frames with knees 0-160 deg and both legs 0.6-1.3 x the clip's median leg (no folded or stretched limbs)
  events   Gemini-labelled spin / landing windows where metrics.py finds a spin / compression (recall)
  gt mode  MPJPE and PA-MPJPE (mm, lower = better) and knee-angle error (deg) on the 12 shared joints
Writes <root>/BENCH.md + bench.json.
"""
import argparse, json, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

J12 = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]           # shoulders, elbows, wrists, hips, knees, ankles (MP order)
COCO = {11: 5, 12: 6, 13: 7, 14: 8, 15: 9, 16: 10, 23: 11, 24: 12, 25: 13, 26: 14, 27: 15, 28: 16}


def knee(w):
    """Knee flexion (deg, 0 = straight) for left and right, shape (T, 2)."""
    out = []
    for h, k, a in ((23, 25, 27), (24, 26, 28)):
        u = w[:, h] - w[:, k]; v = w[:, a] - w[:, k]
        c = np.sum(u * v, -1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(v, axis=-1) + 1e-9)
        out.append(180 - np.degrees(np.arccos(np.clip(c, -1, 1))))
    return np.stack(out, 1)


def legs(w):
    return np.stack([np.linalg.norm(w[:, h] - w[:, k], axis=-1) + np.linalg.norm(w[:, k] - w[:, a], axis=-1)
                     for h, k, a in ((23, 25, 27), (24, 26, 28))], 1)


def clip_scores(d, base):
    ok = d['ok'].astype(bool) & np.isfinite(d['w3'][:, J12]).all((1, 2))
    seen = np.isfinite(base['box']).all(1) if 'box' in base else np.ones(len(ok), bool)
    n = min(len(ok), len(seen)); ok, seen = ok[:n], seen[:n]
    s = dict(frames=int(n), cover=float((ok & seen).sum() / max(seen.sum(), 1)))
    # 2D agreement with YOLO keypoints
    if 'k2' in base and 'p2' in d:
        k2 = base['k2'][:n]; box = base['box'][:n]; p2 = d['p2'][:n]
        hgt = (box[:, 3] - box[:, 1])[:, None]
        hit, tot = 0, 0
        for mp, co in COCO.items():
            good = seen & (k2[:, co, 2] > 0.5)
            dist = np.linalg.norm(p2[:, mp] - k2[:, co, :2], axis=-1)
            hit += int((good & ok & (dist < 0.1 * hgt[:, 0])).sum()); tot += int(good.sum())
        s['pck2d'] = hit / max(tot, 1)
    w = d['w3'][:n].astype(float)
    root = (w[:, 23] + w[:, 24]) / 2
    rel = w[:, J12] - root[:, None]
    t = d['t'][:n]
    runs = np.split(np.arange(n), np.where(np.diff(ok.astype(int)) != 0)[0] + 1)
    acc = []
    for r in runs:
        if len(r) < 5 or not ok[r[0]]: continue
        dt = np.median(np.diff(t[r]))
        a = (rel[r][2:] - 2 * rel[r][1:-1] + rel[r][:-2]) / dt ** 2
        acc.append(np.linalg.norm(a, axis=-1).ravel())
    s['jitter'] = float(np.median(np.concatenate(acc))) if acc else None
    if ok.any():
        kn = knee(w[ok]); lg = legs(w[ok]); med = np.nanmedian(lg)
        s['sane'] = float(np.mean(((kn >= 0) & (kn <= 160)).all(1) & ((lg > 0.6 * med) & (lg < 1.3 * med)).all(1)))
    return s


def procrustes(p, g):
    """Similarity-align p (J,3) to g (J,3); returns aligned p."""
    mp, mg = p.mean(0), g.mean(0); P, G = p - mp, g - mg
    U, S, Vt = np.linalg.svd(P.T @ G); D = np.eye(3); D[2, 2] = np.sign(np.linalg.det(U @ Vt))
    R = U @ D @ Vt; s = (S * np.diag(D)).sum() / (P ** 2).sum()
    return s * P @ R + mg


def gt_scores(d, g):
    """g: t, j3 (T,12,3) in J12 order. Matched by nearest timestamp, both root-centred (mid-hip)."""
    idx = np.clip(np.searchsorted(d['t'], g['t']), 0, len(d['t']) - 1)
    w = d['w3'][idx][:, J12].astype(float); ok = d['ok'][idx].astype(bool) & np.isfinite(w).all((1, 2))
    G = g['j3'].astype(float)
    w = w - (w[:, 6:7] + w[:, 7:8]) / 2; G = G - (G[:, 6:7] + G[:, 7:8]) / 2
    e = np.linalg.norm(w - G, axis=-1)[ok].mean(1) * 1000
    pa = np.array([np.linalg.norm(procrustes(w[i], G[i]) - G[i], axis=-1).mean() for i in np.where(ok)[0]]) * 1000
    full = np.zeros((len(G), 33, 3)) * np.nan
    full[:, J12] = G; kg = knee(full); full[:, J12] = w; kw = knee(full)
    return dict(gtFrames=int(len(G)), gtCover=float(ok.mean()), mpjpe=float(e.mean()) if len(e) else None,
                paMpjpe=float(pa.mean()) if len(pa) else None, kneeErr=float(np.nanmean(np.abs(kw - kg)[ok])) if ok.any() else None)


def events(path, labels, slow):
    """Recall of Gemini-labelled spin / landing windows via metrics.py on this model's npz."""
    import metrics as M
    cid = path.stem; lab = labels.get(cid)
    if not lab: return {}
    try: r = M.analyse(str(path), slow.get(cid, 1), lab['cat'])
    except Exception as ex: return dict(err=str(ex)[:80])
    out = {}
    for kind, key in (('spin', 'spins'), ('landing', 'compressions')):
        win = [w for w in lab['segs'] if w['move'] == kind or (kind == 'landing' and w['move'] in ('landing', 'drop', 'air'))]
        if not win: continue
        hit = sum(any(w['start'] - 0.5 <= e['t'] <= w['end'] + 0.5 for e in r[key]) for w in win)
        out[kind] = (hit, len(win))
    return out


def load_labels(p):
    """clips_web.json (fetch_clips.py manifest): id -> {cat, segs [{start,end,move}] in clip-local seconds}."""
    if not p or not Path(p).exists(): return {}, {}
    man = json.loads(Path(p).read_text()); lab, slow = {}, {}
    for c in man.get('clips', []):
        segs = c.get('segments') or ([dict(start=0, end=c.get('dur', 1e9), move=c['move'])] if c.get('move') else [])
        lab[c['id']] = dict(cat=c.get('cat', 'freeride'), segs=segs); slow[c['id']] = c.get('slow', 1)
    return lab, slow


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='mocap-out/bench'); ap.add_argument('--ref', default='mediapipe')
    ap.add_argument('--labels'); ap.add_argument('--gt'); ap.add_argument('--timing', help='json {model: seconds per frame on this Mac}')
    a = ap.parse_args()
    root = Path(a.root); models = sorted(p.name for p in root.iterdir() if p.is_dir())
    lab, slow = load_labels(a.labels)
    ref = {p.stem: dict(np.load(p, allow_pickle=True)) for p in (root / a.ref).glob('*.npz')}
    gts = {p.stem: dict(np.load(p)) for p in Path(a.gt).glob('*.npz')} if a.gt else {}
    timing = json.loads(Path(a.timing).read_text()) if a.timing else {}
    res = {}
    for m in models:
        rows, ev, gt = [], {}, []
        for p in sorted((root / m).glob('*.npz')):
            d = dict(np.load(p, allow_pickle=True))
            if p.stem in ref: rows.append(clip_scores(d, ref[p.stem]))
            for k, (h, n) in events(p, lab, slow).items() if lab else []:
                ev.setdefault(k, [0, 0]); ev[k][0] += h; ev[k][1] += n
            if p.stem in gts: gt.append(gt_scores(d, gts[p.stem]))
        def mean(k, rr):
            v = [r[k] for r in rr if r.get(k) is not None]; return float(np.mean(v)) if v else None
        res[m] = dict(clips=len(rows), **{k: mean(k, rows) for k in ('cover', 'pck2d', 'jitter', 'sane')},
                      events={k: f'{h}/{n}' for k, (h, n) in ev.items()},
                      **({k: mean(k, gt) for k in ('mpjpe', 'paMpjpe', 'kneeErr', 'gtCover')} if gt else {}),
                      secPerFrame=timing.get(m))
    (root / 'bench.json').write_text(json.dumps(res, indent=1))
    f = lambda v, p='{:.2f}': '-' if v is None else p.format(v)
    L = ['# Video-to-motion model bench', '', 'Same clips for every model. cover/pck2d/sane higher = better; jitter (m/s^2), MPJPE/PA-MPJPE (mm), knee err (deg), s/frame lower = better.', '',
         '| model | clips | cover | pck2d | sane | jitter | spins found | landings found | MPJPE | PA-MPJPE | knee err | s/frame |', '|' + '---|' * 12]
    for m, r in res.items():
        L.append(f"| {m} | {r['clips']} | {f(r['cover'], '{:.0%}')} | {f(r['pck2d'], '{:.0%}')} | {f(r['sane'], '{:.0%}')} | {f(r['jitter'], '{:.1f}')} | "
                 f"{r['events'].get('spin', '-')} | {r['events'].get('landing', '-')} | {f(r.get('mpjpe'), '{:.0f}')} | {f(r.get('paMpjpe'), '{:.0f}')} | {f(r.get('kneeErr'), '{:.1f}')} | {f(r['secPerFrame'])} |")
    (root / 'BENCH.md').write_text('\n'.join(L) + '\n'); print('\n'.join(L))


if __name__ == '__main__':
    main()
