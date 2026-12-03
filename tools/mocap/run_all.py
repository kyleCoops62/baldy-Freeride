#!/usr/bin/env python3
"""One command: every reference clip -> 3D pose -> feel-loop numbers -> proposed targets + rig poses + report.
Prints only a short PASS/FAIL summary; everything else lands in the out dir.

  python3 tools/mocap/run_all.py [--root ~/Baldy-Freeride] [--out ~/Baldy-Freeride/mocap-out] [--only id1,id2]
                                 [-j 2] [--targets tools/feel/targets.json | --targets-ref origin/<branch>] [--redo]

Setup once (Mac): python3 -m venv ~/.venvs/mocap && ~/.venvs/mocap/bin/pip install -r tools/mocap/requirements.txt
Out dir (local only, never committed: the footage belongs to its owners):
  pose/<id>.npz       raw capture (capture.py)        sheets/<id>.jpg  skeleton-over-video QA sheet (overlay.py)
  metrics/<id>.json   per-clip numbers + events       targets_mocap.json  proposed ranges per scenario (athlete clips only)
  poses.json          rig key poses (carve apex per scenario, deepest landing) in the game rider's metres
  REPORT.md           per-clip table + measured vs current targets.json
"""
import argparse, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
sys.path.insert(0, str(HERE))
import metrics as M  # noqa: E402

# measured key -> (targets.json scenario group, key). Carve-type keys go to the clip's own scenario.
CARVE_KEYS = ['hipApex', 'hipCross', 'angulation', 'counter', 'handFwd', 'handUp', 'edgeChange', 'incl']
LAND_KEYS = ['hipPreLand', 'landMin', 'tToMin', 'recover']
PROV_DM = 'Gemini (found + cut the clip) -> DeepMotion (video to motion) -> Claude (audit + convert to feel numbers)'  # Kyle 12-03
PROV_WEB = 'Gemini (found + cut the clip) -> local capture (YOLO + MediaPipe) -> Claude (audit + convert)'
MIN_USABLE = 0.10   # athlete clips with fewer usable riding frames don't set targets (run 1: FWT/Eder edits gave 2% and standing-tall poses)
SCEN = {'carve': 'carve', 'pow': 'pow', 'freeride': 'carve', 'park': None}


def clips(root, extra):
    c = json.loads((HERE / 'clips.json').read_text())['clips']
    web = root / 'reference-videos' / 'web' / 'clips_web.json'
    if web.exists(): c += json.loads(web.read_text()).get('clips', [])
    return [x for x in c if (root / x['path']).exists()], [x for x in c if not (root / x['path']).exists()]


def capture(c, root, out, redo, py):
    npz = out / 'pose' / f"{c['id']}.npz"; sheet = out / 'sheets' / f"{c['id']}.jpg"
    log = out / 'logs' / f"{c['id']}.log"; log.parent.mkdir(parents=True, exist_ok=True)
    src = root / c['path']
    if redo or not npz.exists() or npz.stat().st_mtime < src.stat().st_mtime:
        cmd = [py, str(HERE / 'capture.py'), str(src), str(npz)]
        if c.get('fps'): cmd += ['--fps', str(c['fps'])]
        if c.get('start'): cmd += ['--start', str(c['start'])]
        if c.get('end'): cmd += ['--end', str(c['end'])]
        with open(log, 'w') as f: rc = subprocess.run(cmd, stdout=f, stderr=subprocess.STDOUT).returncode
        if rc or not npz.exists(): return c['id'], f'capture failed (see {log})'
    if redo or not sheet.exists() or sheet.stat().st_mtime < npz.stat().st_mtime:
        subprocess.run([py, str(HERE / 'overlay.py'), str(npz), str(sheet), '--n', '16', '--cols', '8', '--w', '220'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return c['id'], None


def load_targets(a):
    p = Path(a.targets)
    if p.exists(): return json.loads(p.read_text()), str(p)
    for ref in ([a.targets_ref] if a.targets_ref else []) + ['origin/main']:
        r = subprocess.run(['git', 'show', f'{ref}:tools/feel/targets.json'], cwd=REPO, capture_output=True, text=True)
        if r.returncode == 0: return json.loads(r.stdout), f'{ref}:tools/feel/targets.json'
    return {}, None


def iqr(v):
    v = np.array([x for x in v if x is not None and np.isfinite(x)], float)
    if len(v) < 3: return None
    return [round(float(np.percentile(v, 25)), 3), round(float(np.percentile(v, 75)), 3), int(len(v))]


def overlap(a, b):
    lo, hi = max(a[0], b[0]), min(a[1], b[1])
    return max(0.0, hi - lo) / max(a[1] - a[0], 1e-6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default=str(Path.home() / 'Baldy-Freeride'))
    ap.add_argument('--out', default=None); ap.add_argument('--only', default='')
    ap.add_argument('-j', type=int, default=2); ap.add_argument('--redo', action='store_true')
    ap.add_argument('--targets', default=str(REPO / 'tools/feel/targets.json')); ap.add_argument('--targets-ref', default='')
    a = ap.parse_args()
    root = Path(a.root).expanduser(); out = Path(a.out).expanduser() if a.out else root / 'mocap-out'
    out.mkdir(parents=True, exist_ok=True)
    have, missing = clips(root, None)
    if a.only: have = [c for c in have if c['id'] in a.only.split(',')]
    t0 = time.time()
    print(f'mocap: {len(have)} clips ({len(missing)} missing on disk), out {out}', flush=True)
    with ThreadPoolExecutor(a.j) as ex:
        errs = [e for e in ex.map(lambda c: capture(c, root, out, a.redo, sys.executable), have) if e[1]]
    # metrics
    res = {}
    for c in have:
        npz = out / 'pose' / f"{c['id']}.npz"
        if not npz.exists(): continue
        r = M.analyse(npz, c.get('slow', 1), c.get('cat', 'carve'), str(root / c['path'])); r['clip'] = c
        (out / 'metrics').mkdir(exist_ok=True); (out / 'metrics' / f"{c['id']}.json").write_text(json.dumps(r, indent=1))
        res[c['id']] = r
    # DeepMotion BVH exports (mocap-out/deepmotion/*.bvh; cat from deepmotion/index.json {"file.bvh": "park"}, default freeride)
    dm = out / 'deepmotion'
    if dm.exists():
        import bvh_metrics as B
        cats = json.loads((dm / 'index.json').read_text()) if (dm / 'index.json').exists() else {}
        for f in sorted(dm.glob('*.bvh')):
            c = dict(id='dm_' + f.stem, path=str(f), kind='athlete', cat=cats.get(f.name, 'freeride'), slow=1, source='deepmotion', provenance=PROV_DM)
            try:
                r = M.analyse(B.to_npz(f, str(out / 'pose' / f"{c['id']}.npz")), 1.0, c['cat']); r['clip'] = c
                (out / 'metrics' / f"{c['id']}.json").write_text(json.dumps(r, indent=1)); res[c['id']] = r
            except SystemExit as e: errs.append((c['id'], str(e)))
    # aggregate athlete events per scenario
    T, tsrc = load_targets(a)
    agg = {}
    for cid, r in res.items():
        c = r['clip']
        if c['kind'] != 'athlete': continue
        if r['summary']['usable'] < MIN_USABLE: continue  # broadcast/film edits: a few riding frames among interviews and aerials
        sc = SCEN.get(c['cat'])
        if sc:
            g = agg.setdefault(sc, {k: [] for k in CARVE_KEYS})
            for x in r['turns']:
                for k in ('hipApex', 'angulation', 'counter', 'handFwd', 'handUp'): g[k].append(x[k])
                g['incl'].append(x['incl2d'])
            for x in r['flips']:
                g['hipCross'].append(x['hipCross']); g['edgeChange'].append(x['edgeChange'])
        g = agg.setdefault('landing', {k: [] for k in LAND_KEYS})
        for x in r['compressions']:
            for k in LAND_KEYS: g[k].append(x[k])
    prop = {sc: {k: iqr(v) for k, v in g.items()} for sc, g in agg.items()}
    (out / 'targets_mocap.json').write_text(json.dumps({'_about': 'Measured athlete IQR [p25, p75, n] per feel-loop scenario from tools/mocap (MediaPipe 3D pose). incl = image-plane lean (camera-dependent, rough). Compare with tools/feel/targets.json before adopting.', **prop}, indent=1))
    # rig key poses: the event closest to the scenario median
    poses = {}
    for cid, r in res.items():
        if r['clip']['kind'] != 'athlete': continue
        sc = SCEN.get(r['clip']['cat']) or r['clip']['cat']
        for x in r['turns']: poses.setdefault(f'{sc}_apex', []).append((x['hipApex'], x['angulation'], cid, x['t'], x['pose']))
        for x in r['compressions']: poses.setdefault('landing_min', []).append((x['landMin'], 0, cid, x['t'], x['pose']))
    lib = {}
    for k, v in poses.items():
        m0 = np.median([p[0] for p in v]); m1 = np.median([p[1] for p in v])
        best = min(v, key=lambda p: abs(p[0] - m0) * 4 + abs(p[1] - m1) / 30)
        lib[k] = dict(src=best[2], t=best[3], hip=round(best[0], 3), joints=best[4])
    (out / 'poses.json').write_text(json.dumps({'_about': 'Key poses for the rider rig: joints in a ski-aligned frame (x = rider left, y = leg axis up, z = along the skis), origin between the ankles, game-rider metres. Feed to 31_rider_pose as IK targets / pose blend references.', **lib}, indent=1))
    # report
    L = ['# Mocap report', '', f'{len(res)} clips captured in {(time.time() - t0) / 60:.0f} min. Targets compared: {tsrc or "none found"}.', '',
         '| clip | kind | cat | frames | posed | usable | not riding | turns | edge ch. | compr. | spins | hipApex | angul. | counter | landMin |', '|' + '---|' * 15]
    f2 = lambda v: '' if v is None else f'{v:.2f}'
    for cid, r in res.items():
        s = r['summary']; c = r['clip']
        L.append(f"| {cid} | {c['kind']} | {c['cat']} | {s['frames']} | {s['posed']:.0%} | {s['usable']:.0%} | {s['notRiding']} | {s['turns']} | {s['flips']} | {s['compressions']} | {s['spins']} | "
                 f"{f2(s['carve'].get('hipApex'))} | {f2(s['carve'].get('angulation'))} | {f2(s['carve'].get('counter'))} | {f2(s['landing'].get('landMin'))} |")
    L += ['', '## Data sources', '', f'- dm_* clips: {PROV_DM}', f'- web_* clips: {PROV_WEB}', '- ath_* / game_* / kyle_* clips: local capture of the existing reference videos']
    L += ['', '## Real athletes vs current targets.json', '', '| scenario | key | measured p25-p75 (n) | target | overlap |', '|---|---|---|---|---|']
    differs = []
    for sc, g in prop.items():
        for k, v in g.items():
            tk = 'incl' if k == 'incl' else k
            tgt = (T.get(sc) or {}).get(tk)
            if v is None: L.append(f'| {sc} | {k} | too few | {tgt} | |'); continue
            ov = overlap(v, tgt) if tgt else None
            if ov is not None and ov < 0.5: differs.append(f'{sc}.{k} measured {v[0]}..{v[1]} vs target {tgt[0]}..{tgt[1]}')
            L.append(f"| {sc} | {k} | {v[0]}..{v[1]} ({v[2]}) | {tgt or ''} | {'' if ov is None else f'{ov:.0%}'} |")
    L += ['', '## Differs (measured IQR overlaps target < 50%)', ''] + ([f'- {d}' for d in differs] or ['- none'])
    (out / 'REPORT.md').write_text('\n'.join(L) + '\n')
    # pass checks
    ath = {k: r for k, r in res.items() if r['clip']['kind'] == 'athlete'}
    print('  athlete clips setting targets: ' + ', '.join(k for k, r in ath.items() if r['summary']['usable'] >= MIN_USABLE))
    low = [f"{k} {r['summary']['posed']:.0%}" for k, r in ath.items() if r['summary']['posed'] < 0.6]
    n_turn = sum(r['summary']['turns'] for r in ath.values()); n_land = sum(r['summary']['compressions'] for r in ath.values())
    ang = (prop.get('carve') or {}).get('angulation')
    checks = [('every clip captured', not errs and not missing and len(res) == len(have), f'{len(res)}/{len(have)}' + (f'; errors: {errs}' if errs else '') + (f'; missing on disk: {[c["id"] for c in missing]}' if missing else '')),
              ('athlete clips posed >= 60%', not low, ', '.join(low) or 'all'),
              ('athlete turn apexes >= 30', n_turn >= 30, str(n_turn)),
              ('athlete landing compressions >= 5', n_land >= 5, str(n_land)),
              ('carve angulation IQR plausible (5..50 deg)', bool(ang) and 5 <= ang[0] and ang[1] <= 50, str(ang))]
    for name, ok, info in checks: print(f"  {'PASS' if ok else 'FAIL'}  {name}: {info}")
    print(f'  differs from targets.json: {len(differs)}' + ''.join(f'\n    {d}' for d in differs))
    print(f'mocap done in {(time.time() - t0) / 60:.1f} min -> {out}/REPORT.md, targets_mocap.json, poses.json, sheets/')


if __name__ == '__main__':
    main()
