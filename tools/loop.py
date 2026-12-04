#!/usr/bin/env python3
"""One-command drivers for the unattended parts of the quality loop (Kyle 12-02: "replace as much of your own
personal work with python scripts ... every place where you don't have to constantly be there and check").
Every command writes full logs under .loop/ and prints only a short summary.

  python3 tools/loop.py build                 build + lint (tools/build.py)
  python3 tools/loop.py feel [opts]           feel loop on Ultra (real Chrome): ride before + after, score vs targets.json,
                                              before/after contact sheets per scenario x cam
      --scen blue,carve,pow,cliffs  --cams chase,film  --before origin/main (git ref, or 'none')
      --set '{"counterMax":14}' (FEEL A/B without a rebuild)  --tag name (output dir)  --snap 250 (ms, 0 = none)
  python3 tools/loop.py tests [--only a,b] [-j 3]   headless regression set in parallel: the MAP=test list + kicklanding on Baldy+Dollar
  python3 tools/loop.py docs                  consistency: every src file in CODEMAP, CODEMAP fresh, handoff docs touched on this branch
  python3 tools/loop.py shipnote [--tag name] ship-note skeleton (scores, fps, tests, changed settings, files) -> .loop/shipnote.md
  python3 tools/loop.py all [feel opts]       build, feel, tests, docs, shipnote
"""
import json, os, re, subprocess, sys, time, shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '.loop'
TEST_SET = ['simpace', 'holdrot', 'staples', 'airspin', 'kicklanding', 'trickdepth', 'crash', 'skieject', 'coach', 'challenges', 'skitune', 'traffic', 'airshape', 'fallhold',
            'detailmats', 'entities', 'farshadow', 'fpslock', 'life', 'playtest', 'powtracks', 'snowstick', 'speedcheck', 'spray', 'slowturn', 'skigap', 'tailcloth', 'steep38', 'mapmem']
BALDY_SET = ['kicklanding']
HANDOFF_DOCS = ['docs/HANDOFF.md', 'GAME_PLAN.md', 'docs/FEEL_LOOP.md']


def sh(cmd, log=None, env=None, cwd=ROOT):
    e = dict(os.environ, **(env or {}))
    with open(log, 'w') if log else open(os.devnull, 'w') as f:
        p = subprocess.run(cmd, cwd=cwd, env=e, stdout=f if log else subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    return p.returncode, (p.stdout or '') if not log else Path(log).read_text()


def opt(args, name, default=None):
    return args[args.index(name) + 1] if name in args else default


def git(*a):
    return subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True).stdout


# ---------------- build ----------------
def build(args=()):
    OUT.mkdir(exist_ok=True)
    rc, out = sh(['python3', 'tools/build.py'], OUT / 'build.log')
    errs = [l for l in out.splitlines() if re.search(r'error|Error|FAIL', l)]
    print(f"build {'OK' if rc == 0 else 'FAIL'}" + ('' if rc == 0 else '\n  ' + '\n  '.join(errs[:12] or out.splitlines()[-12:])))
    return rc == 0


# ---------------- feel loop ----------------
def before_root(ref):
    """A dir of symlinks to this repo with <ref>'s built baldy.html (assets shared), cached by commit."""
    sha = git('rev-parse', '--short', ref).strip()
    d = OUT / 'roots' / f'before_{sha}'
    if not (d / 'baldy.html').exists():
        d.mkdir(parents=True, exist_ok=True)
        for f in ROOT.iterdir():
            if f.name in ('baldy.html', '.loop', '.git'): continue
            t = d / f.name
            if not t.exists() and not t.is_symlink(): t.symlink_to(f)
        (d / 'baldy.html').write_text(git('show', f'{ref}:baldy.html'))
    return d, sha


def ride(root, out, scen, cams, snap, feelset=None):
    out.mkdir(parents=True, exist_ok=True)
    env = {'SNAP': str(snap)}
    if feelset: env['FEELSET'] = feelset
    rc, log = sh(['node', 'tools/feel/feel_ride.mjs', str(root), str(out), scen, cams], out / 'ride.log', env)
    errs = [l for l in log.splitlines() if 'pageerror' in l or 'Error' in l]
    return rc, errs


def score(out):
    rc, txt = sh(['node', 'tools/feel/feel_score.mjs', str(out)], out / 'score.txt')
    res = {}
    for blk in re.split(r'\n(?===)', txt):
        m = re.match(r'== (\w+)\.json\s+fps ([\d.]+) \(1% ([\d.]+)\)(?: drops (\S+))?', blk.strip())
        if not m: continue
        s = re.search(r'score (\d+)/(\d+)', blk)
        fails = re.findall(r'FAIL\s+(\S+)\s+(\S+)\s+target (\S+)', blk)
        res[m.group(1)] = {'fps': float(m.group(2)), 'low1': float(m.group(3)), 'drops': m.group(4) or '-', 'pass': int(s.group(1)), 'n': int(s.group(2)),
                           'fails': [f'{k} {v} ({t})' for k, v, t in fails]}
    return res


def sheets(bdir, adir, out, keys):
    made = []
    for k in keys:
        n = len(list(adir.glob(f'{k}_*.jpg')))
        nb = len(list(bdir.glob(f'{k}_*.jpg'))) if bdir else 0
        m = min(n, nb) if bdir else n
        if m < 4: continue
        idx = ' '.join(str(int(m * f)) for f in (0.2, 0.4, 0.6, 0.8))
        o = out / f'sbs_{k}.jpg'
        rc, _ = sh(['bash', 'tools/feel/feel_sbs.sh', str(o), k, idx, str(bdir or adir), str(adir)], out / f'sbs_{k}.log', {'CROP': '360:270:460:200'} if k.endswith('_film') else None)  # film: the long lens keeps the rider mid-frame, crop tight
        if rc == 0: made.append(o.name)
    return made


def feel(args):
    scen = opt(args, '--scen', 'blue,carve,pow,cliffs'); cams = opt(args, '--cams', 'chase,film')
    ref = opt(args, '--before', 'origin/main'); tag = opt(args, '--tag', time.strftime('%m%d-%H%M'))
    snap = int(opt(args, '--snap', '250')); fs_ = opt(args, '--set')
    out = OUT / 'feel' / tag; out.mkdir(parents=True, exist_ok=True)
    res = {'tag': tag, 'scen': scen, 'cams': cams, 'set': fs_, 'before_ref': ref}
    bdir = None
    if ref != 'none':
        root, sha = before_root(ref); res['before_sha'] = sha
        bdir = OUT / 'feel' / f'before_{sha}_{scen.replace(",", "-")}_{cams.replace(",", "-")}'
        if not (bdir / 'score.txt').exists():  # same ref + scenarios = reuse the earlier before run
            rc, errs = ride(root, bdir, scen, cams, snap)
            if rc: print('before ride FAILED, see', bdir / 'ride.log'); return False
        res['before'] = score(bdir)
    rc, errs = ride(ROOT, out / 'after', scen, cams, snap, fs_)
    if rc: print('after ride FAILED, see', out / 'after' / 'ride.log'); return False
    res['after'] = score(out / 'after'); res['page_errors'] = errs[:5]
    res['sheets'] = sheets(bdir, out / 'after', out, list(res['after'].keys())) if snap else []
    (out / 'summary.json').write_text(json.dumps(res, indent=1))
    (OUT / 'feel' / 'last').unlink(missing_ok=True); (OUT / 'feel' / 'last').symlink_to(tag)
    print(f'feel {tag}{"  set " + fs_ if fs_ else ""}  (logs + sheets: {out})')
    print(f"  {'scenario':14} {'before':>7} {'after':>7} {'fps':>5} {'1%':>5} {'drop':>4}  after FAILs")
    ok = True
    for k, a in res['after'].items():
        b = (res.get('before') or {}).get(k)
        print(f"  {k:14} {(str(b['pass']) + '/' + str(b['n'])) if b else '-':>7} {a['pass']}/{a['n']:<5} {a['fps']:>5} {a['low1']:>5} {a.get('drops', '-'):>4}  {'; '.join(a['fails']) or '-'}")
        ok &= a['fps'] >= 58
    if errs: print('  page errors:', *errs[:3], sep='\n    ')
    return ok


# ---------------- headless regression ----------------
def tests(args):
    only = opt(args, '--only'); j = int(opt(args, '-j', '3'))
    jobs = [(t, 'test') for t in TEST_SET] + [(t, 'baldy') for t in BALDY_SET]
    if only: jobs = [x for x in jobs if x[0] in only.split(',') or f'{x[0]}:{x[1]}' in only.split(',')]
    d = OUT / 'tests'; d.mkdir(parents=True, exist_ok=True)

    def run(x):
        t, m = x; env = {'GEN_TAG': f'{t}_{m}'}
        if m == 'test': env['MAP'] = 'test'
        t0 = time.time()
        rc, log = sh(['node', '--max-old-space-size=8000', 'tests/node/run.mjs', f'tests/node/{t}.mjs'], d / f'{t}_{m}.log', env)
        (ROOT / 'tests/node' / f'game.gen.{t}_{m}.mjs').unlink(missing_ok=True)
        fails = [l.strip() for l in log.splitlines() if re.search(r'\bFAIL', l)]
        last = [l for l in log.splitlines() if l.strip()][-1:] or ['']
        return {'test': t, 'map': m, 'ok': rc == 0, 'sec': round(time.time() - t0), 'fails': fails[:4], 'last': last[0][:120]}

    small = [x for x in jobs if x[1] == 'test']; big = [x for x in jobs if x[1] != 'test']
    with ThreadPoolExecutor(j) as ex: res = list(ex.map(run, small))
    res += [run(x) for x in big]  # Baldy+Dollar needs ~8 GB: alone, after the rest
    (d / 'results.json').write_text(json.dumps(res, indent=1))
    npass = sum(r['ok'] for r in res)
    print(f'tests {npass}/{len(res)} pass  (logs: {d})')
    for r in res:
        print(f"  {'PASS' if r['ok'] else 'FAIL'} {r['test'] + ':' + r['map']:24} {r['sec']:>4}s  {'' if r['ok'] else ('; '.join(r['fails']) or r['last'])}")
    return npass == len(res)


# ---------------- docs consistency ----------------
def docs(args=()):
    cm = (ROOT / 'CODEMAP.md').read_text()
    srcs = sorted(p.name for p in (ROOT / 'src/js').glob('*.js'))
    missing = [s for s in srcs if s not in cm]
    base = git('merge-base', 'HEAD', 'origin/main').strip()
    changed = set(git('diff', '--name-only', base).split()) | set(git('diff', '--name-only', base, 'HEAD').split())
    built = (ROOT / 'baldy.html').stat().st_mtime >= max(p.stat().st_mtime for p in (ROOT / 'src').rglob('*') if p.is_file())
    src_changed = any(c.startswith('src/') for c in changed)
    print(f"docs: {len(srcs) - len(missing)}/{len(srcs)} src files in CODEMAP{'' if not missing else ' (missing: ' + ', '.join(missing) + ')'}")
    print(f"  baldy.html + CODEMAP {'fresh' if built else 'STALE: run tools/loop.py build'}")
    for f in HANDOFF_DOCS:
        print(f"  {'touched' if f in changed else ('NOT touched' if src_changed else 'unchanged')}: {f}")
    return not missing and built and (not src_changed or all(f in changed for f in HANDOFF_DOCS[:2]))


# ---------------- ship note ----------------
def feel_def(src):
    m = re.search(r'const FEEL_DEF=\{(.*?)\};', src, re.S)
    return dict(re.findall(r'(\w+):([-\d.]+)', m.group(1))) if m else {}


def shipnote(args):
    tag = opt(args, '--tag', 'last'); fd = OUT / 'feel' / tag
    lines = ['# Ship note (skeleton: fill in What\'s new / What to test / Still weak / Kyle notes)', '']
    s = fd / 'summary.json'
    if s.exists():
        r = json.loads(s.read_text())
        lines += [f"## Feel loop ({r['tag']}, before = {r.get('before_ref')} {r.get('before_sha', '')}){'  set ' + r['set'] if r.get('set') else ''}", '',
                  '| scenario | before | after | fps (1%) | still failing |', '|---|---|---|---|---|']
        for k, a in r['after'].items():
            b = (r.get('before') or {}).get(k)
            lines.append(f"| {k} | {str(b['pass']) + '/' + str(b['n']) if b else '-'} | {a['pass']}/{a['n']} | {a['fps']} ({a['low1']}) | {'; '.join(a['fails']) or '-'} |")
        lines += ['', 'Sheets: ' + ', '.join(str(fd.resolve() / x) for x in r.get('sheets', [])), '']
    t = OUT / 'tests' / 'results.json'
    if t.exists():
        res = json.loads(t.read_text())
        lines += [f"## Headless tests: {sum(x['ok'] for x in res)}/{len(res)} pass", ''] + [f"- {'PASS' if x['ok'] else 'FAIL'} {x['test']}:{x['map']} {'' if x['ok'] else '; '.join(x['fails'])}" for x in res] + ['']
    base = git('merge-base', 'HEAD', 'origin/main').strip()
    old = feel_def(git('show', f'{base}:src/js/36_state_feel.js')); new = feel_def((ROOT / 'src/js/36_state_feel.js').read_text())
    ch = [f'- {k}: {old.get(k, "(new)")} -> {v}' for k, v in new.items() if old.get(k) != v]
    lines += ['## Changed FEEL settings', ''] + (ch or ['- none']) + ['']
    files = sorted(set(git('diff', '--name-only', base).split()) | set(git('diff', '--name-only', base, 'HEAD').split()))
    lines += ['## Changed files', ''] + [f'- {f}' for f in files if f not in ('baldy.html', 'CODEMAP.md')]
    lines += ['', '## What\'s new', '', '## What to test', '', '## Still weak', '', '## Kyle\'s notes / weak items fixed', '']
    o = OUT / 'shipnote.md'; o.write_text('\n'.join(lines)); print('shipnote ->', o)
    return True


if __name__ == '__main__':
    a = sys.argv[1:] or ['-h']
    cmd = {'build': build, 'feel': feel, 'tests': tests, 'docs': docs, 'shipnote': shipnote}
    if a[0] == 'all':
        ok = build() and feel(a[1:]); ok = tests(a[1:]) and ok; ok = docs() and ok; shipnote(a[1:]); sys.exit(0 if ok else 1)
    if a[0] not in cmd: print(__doc__); sys.exit(0)
    sys.exit(0 if cmd[a[0]](a[1:]) else 1)
