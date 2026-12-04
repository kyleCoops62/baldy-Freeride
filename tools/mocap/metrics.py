#!/usr/bin/env python3
"""Captured pose -> the athlete numbers the feel loop scores (tools/feel/targets.json, docs/FEEL_LOOP.md).

  python3 tools/mocap/metrics.py <pose.npz> [--json out.json]

Everything is measured on the body itself, so it holds whatever the camera does:
  hip      hips-above-feet / standing height (standing = 0.94 x the clip's straight leg, like targets.json standK)
  knee     knee flexion, deg (0 = straight)
  angul    angulation: lower body (ankles->hips) vs upper trunk (hips->shoulders) in the frontal plane, deg
  counter  shoulders vs skis (heel->toe) about the leg axis, deg (0 = square to the skis)
  hipCtr   hips vs skis, same way
  handFwd/handUp  wrists from the chest (Spine2 ~ 75% hips->shoulders) along the skis / the leg axis, in the GAME
           rider's metres (scaled by game leg 0.84 m / this skier's leg)
  lean     whole-body lean in the image (ankles->shoulders vs image vertical), deg, signed: only meaningful when the
           camera is level and roughly behind/in front of the skier (used for turn timing + inclination estimate)
  yaw      chest heading in the camera frame (deg, unwrapped) -> spin rate
Events: turns (lean sign flips -> edge change time, apex/crossover hip height, angulation, counter, hands at apex)
and compressions (landing-like hip drops: pre-land height, deepest, time to it, recovery).
Frames are smoothed (centred 5-frame median) and only used where the leg/torso joints are visible (vis >= 0.5).
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
import cv2

STAND_K = 0.94
GAME_LEG = 0.79 / STAND_K   # default rider straight leg (targets.json: standing 0.79 m = 0.94 x leg)
L_SH, R_SH, L_HIP, R_HIP, L_KN, R_KN, L_AN, R_AN = 11, 12, 23, 24, 25, 26, 27, 28
L_HEEL, R_HEEL, L_TOE, R_TOE, L_WR, R_WR = 29, 30, 31, 32, 15, 16
CORE = [L_SH, R_SH, L_HIP, R_HIP, L_KN, R_KN, L_AN, R_AN]


def nrm(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n > 1e-9, n, np.nan)


def proj(v, n):
    return v - (v * n).sum(-1, keepdims=True) * n


def ang(a, b):
    return np.degrees(np.arccos(np.clip((nrm(a) * nrm(b)).sum(-1), -1, 1)))


def medfilt(x, k=5):
    if len(x) < k: return x
    pad = np.pad(x, [(k // 2, k // 2)] + [(0, 0)] * (x.ndim - 1), mode='edge')
    return np.nanmedian(np.stack([pad[i:i + len(x)] for i in range(k)]), 0)


def segments(d):
    """Runs of usable frames, split at scene cuts and gaps > 0.25 s."""
    ok = d['ok'] & (d['vis'][:, CORE].astype(float).min(1) >= 0.3)
    t = d['t']; segs = []; s = None
    for i in range(len(t)):
        brk = d['cut'][i] or (s is not None and i > 0 and t[i] - t[i - 1] > 0.25)
        if s is not None and (not ok[i] or brk):
            segs.append((s, i)); s = None
        if ok[i] and s is None: s = i
    if s is not None: segs.append((s, len(t)))
    return [(a, b) for a, b in segs if t[b - 1] - t[a] >= 0.5], ok


def frame_metrics(w3, p2):
    hip = (w3[:, L_HIP] + w3[:, R_HIP]) / 2; sh = (w3[:, L_SH] + w3[:, R_SH]) / 2; an = (w3[:, L_AN] + w3[:, R_AN]) / 2
    legL = np.linalg.norm(w3[:, L_HIP] - w3[:, L_KN], axis=1) + np.linalg.norm(w3[:, L_KN] - w3[:, L_AN], axis=1)
    legR = np.linalg.norm(w3[:, R_HIP] - w3[:, R_KN], axis=1) + np.linalg.norm(w3[:, R_KN] - w3[:, R_AN], axis=1)
    up = nrm(hip - an)                              # leg axis ~ slope normal while riding
    ski = nrm((w3[:, L_TOE] - w3[:, L_HEEL]) + (w3[:, R_TOE] - w3[:, R_HEEL]))
    fwd = nrm(proj(ski, up))
    lat = nrm(np.cross(up, fwd))
    trunk = sh - hip
    # angulation: trunk vs leg axis seen along the skis (frontal plane)
    tf = proj(trunk, fwd)
    angul = np.degrees(np.arctan2((tf * lat).sum(-1), (tf * up).sum(-1)))
    def yaw_vs_ski(a, b):
        v = nrm(proj(w3[:, a] - w3[:, b], up))      # left -> right across the body
        x = np.degrees(np.arctan2((v * fwd).sum(-1), -(v * lat).sum(-1)))
        return (x + 90) % 180 - 90                  # fold: a line has no direction
    counter = yaw_vs_ski(R_SH, L_SH); hipCtr = yaw_vs_ski(R_HIP, L_HIP)
    chest = hip + 0.75 * trunk
    wr = (w3[:, L_WR] + w3[:, R_WR]) / 2 - chest
    knee = np.stack([180 - ang(w3[:, L_HIP] - w3[:, L_KN], w3[:, L_AN] - w3[:, L_KN]),
                     180 - ang(w3[:, R_HIP] - w3[:, R_KN], w3[:, R_AN] - w3[:, R_KN])], 1)
    # image-space lean (y down): ankles -> shoulders vs straight up
    a2 = (p2[:, L_AN] + p2[:, R_AN]) / 2; s2 = (p2[:, L_SH] + p2[:, R_SH]) / 2; v2 = s2 - a2
    lean = np.degrees(np.arctan2(v2[:, 0], -v2[:, 1]))
    # chest heading in the camera frame (x right, z depth): spin rate source
    sv = w3[:, R_SH] - w3[:, L_SH]
    yaw = np.degrees(np.arctan2(sv[:, 2], sv[:, 0]))
    return dict(hipD=np.linalg.norm(hip - an, axis=1), leg=(legL + legR) / 2,
                knee=knee.mean(1), angul=angul, counter=counter, hipCtr=hipCtr,
                handFwd=(wr * fwd).sum(-1), handUp=(wr * up).sum(-1), lean=lean, yaw=yaw)


def zero_cross_turns(t, lean, min_amp=8):
    """Turns from the lean signal: a flip is a sign change where both neighbouring apexes pass min_amp deg.
    edge change = time from leaving 50% of the old apex to reaching 50% of the new one (like feel_score's edge flip)."""
    s = np.sign(lean); idx = np.where(np.diff(s) != 0)[0]
    apex, flips = [], []
    bounds = [0] + list(idx + 1) + [len(t)]
    for a, b in zip(bounds[:-1], bounds[1:]):
        if b - a < 3: continue
        j = a + int(np.argmax(np.abs(lean[a:b])))
        if abs(lean[j]) >= min_amp and t[b - 1] - t[a] >= 0.3: apex.append(j)  # one apex per lean side (cut clips often hold one turn)
    for j0, j1 in zip(apex[:-1], apex[1:]):
        if np.sign(lean[j0]) == np.sign(lean[j1]) or t[j1] - t[j0] > 10: continue
        h0, h1 = abs(lean[j0]) / 2, abs(lean[j1]) / 2
        k0 = next((k for k in range(j0, j1) if abs(lean[k]) < h0 or np.sign(lean[k]) != np.sign(lean[j0])), None)
        k1 = next((k for k in range(j1, j0, -1) if abs(lean[k]) < h1 or np.sign(lean[k]) != np.sign(lean[j1])), None)
        x = j0 + int(np.argmin(np.abs(lean[j0:j1 + 1])))
        if k0 is None or k1 is None: continue
        flips.append(dict(j0=j0, j1=j1, x=x, edgeChange=float(t[k1] - t[k0]), half=float(t[j1] - t[j0])))
    return apex, flips


def compressions(t, hip, pre=0.85, deep=0.75):
    """Landing-like events: hips go from >= pre to a local minimum <= deep within 0.6 s.
    tToMin = from the drop start (last frame >= pre) to the minimum; recover = minimum back to 0.8."""
    ev = []; i = 1
    while i < len(t) - 1:
        if hip[i] <= deep and hip[i] <= hip[i - 1] and hip[i] <= hip[i + 1]:
            k = i
            while k > 0 and hip[k] < pre and t[i] - t[k] < 0.6: k -= 1
            if hip[k] >= pre and t[i] - t[k] <= 0.6:
                r = next((m for m in range(i, len(t)) if hip[m] >= 0.8), None)
                win = (t >= t[k] - 0.3) & (t <= t[k])
                ev.append(dict(t=float(t[i]), hipPreLand=float(np.nanmedian(hip[win])), landMin=float(hip[i]),
                               tToMin=float(t[i] - t[k]), recover=float(t[r] - t[i]) if r is not None else None))
                i = (r or i) + 1; continue
        i += 1
    return ev


def spins(t, yaw, min_rate=200, min_turn=150):
    """Sustained chest rotation in the camera frame (unwrapped), e.g. a 360 = ~360 deg. Pose models can flip
    front/back on spins, so this is a rough upper-level read, not a precise rate."""
    y = np.degrees(np.unwrap(np.radians(yaw))); out = []
    if len(t) < 5: return out
    r = np.gradient(y, t); r = medfilt(r, 5)
    on = np.abs(r) > min_rate; i = 0
    while i < len(t):
        if on[i]:
            j = i
            while j < len(t) and on[j] and np.sign(r[j]) == np.sign(r[i]): j += 1
            tot = abs(y[j - 1] - y[i])
            if tot >= min_turn and t[j - 1] - t[i] >= 0.2:
                out.append(dict(t=float(t[i]), dur=float(t[j - 1] - t[i]), deg=float(tot), rate=float(tot / max(t[j - 1] - t[i], 1e-3))))
            i = j
        else: i += 1
    return out


JOINTS = dict(head=0, lSh=11, rSh=12, lEl=13, rEl=14, lWr=15, rWr=16, lHip=23, rHip=24, lKn=25, rKn=26, lAn=27, rAn=28, lToe=31, rToe=32)


def body_pose(w, scale):
    """One frame's joints in a ski-aligned body frame for the rider rig (31_rider_pose IK targets):
    origin = between the ankles, y = leg axis (up), z = along the skis (forward), x = rider's left; game-rider metres."""
    hip = (w[L_HIP] + w[R_HIP]) / 2; an = (w[L_AN] + w[R_AN]) / 2
    up = nrm(hip - an); ski = (w[L_TOE] - w[L_HEEL]) + (w[R_TOE] - w[R_HEEL])
    fwd = nrm(ski - (ski @ up) * up); x = np.cross(up, fwd)
    return {k: [round(float(v), 3) for v in (np.array([(w[i] - an) @ x, (w[i] - an) @ up, (w[i] - an) @ fwd]) * scale)] for k, i in JOINTS.items()}


def med(x):
    x = np.array([v for v in x if v is not None and np.isfinite(v)], float)
    return float(np.median(x)) if len(x) else None


def snow_under_feet(cap, vf, t, box):
    """Fraction of snow-like pixels (bright, low saturation) in a strip just under the rider's feet."""
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(t * vf))); ok, fr = cap.read()
    if not ok or np.isnan(box).any(): return np.nan
    H, W = fr.shape[:2]; w = box[2] - box[0]; h = box[3] - box[1]
    x0, x1 = int(max(0, box[0] - 0.3 * w)), int(min(W, box[2] + 0.3 * w)); y0, y1 = int(max(0, box[3] - 0.1 * h)), int(min(H, box[3] + 0.2 * h))
    if x1 - x0 < 4 or y1 - y0 < 4: return np.nan
    hsv = cv2.cvtColor(fr[y0:y1, x0:x1], cv2.COLOR_BGR2HSV)
    return float(((hsv[..., 2] > 140) & (hsv[..., 1] < 70)).mean())


def riding(d, fm, a, b, cap, vf):
    """Is this a segment of someone skiing (not an interview, start gate, finish area or leader's chair)?
    Skiers bend their knees (median flex >= 15 deg) and stand on snow (>= 35% snow pixels under the feet, 5 samples)."""
    knee = np.nanmedian(fm['knee'][a:b])
    if not knee >= 15: return False, f'knee {knee:.0f}'
    if cap is None: return True, 'no video'
    idx = np.linspace(a, b - 1, 5).astype(int)
    sn = np.nanmedian([snow_under_feet(cap, vf, d['t'][i], d['box'][i]) for i in idx])
    return bool(sn >= 0.35), f'snow {sn:.2f}'


def analyse(npz, slow=1.0, cat='carve', video=None):
    """slow = slow-motion factor of the footage (timings are divided by it; 0 = unknown, timings dropped)."""
    d = dict(np.load(npz, allow_pickle=True))
    segs, ok = segments(d)
    slow_ = slow or 1.0
    t = d['t']; w3 = d['w3'].astype(float); p2 = d['p2'].astype(float)
    fm = frame_metrics(w3, p2)
    leg_ref = np.nanpercentile(fm['leg'][ok], 90) if ok.any() else np.nan
    stand = STAND_K * leg_ref; scale = GAME_LEG / leg_ref
    turns, flipl, comps, spin, frames = [], [], [], [], []
    src = video or str(d['src']); cap = cv2.VideoCapture(src) if Path(src).exists() else None
    vf = (cap.get(cv2.CAP_PROP_FPS) or 30) if cap is not None else 30
    kept, dropped = [], []
    for a, b in segs:
        r, why = riding(d, fm, a, b, cap, vf)
        (kept if r else dropped).append((a, b, why))
    segs = [(a, b) for a, b, _ in kept]
    for a, b in segs:
        tt = t[a:b]
        m = {k: medfilt(v[a:b]) for k, v in fm.items()}
        hip = m['hipD'] / stand
        apex, flips = zero_cross_turns(tt, m['lean'])
        def at(j):
            return dict(hipApex=float(hip[j]), angulation=float(abs(m['angul'][j])), counter=float(abs(m['counter'][j])),
                        hipCounter=float(abs(m['hipCtr'][j])), incl2d=float(abs(m['lean'][j])), knee=float(m['knee'][j]),
                        handFwd=float(m['handFwd'][j] * scale), handUp=float(m['handUp'][j] * scale))
        for j in apex: turns.append(dict(t=float(tt[j]), **at(j), pose=body_pose(w3[a + j], scale)))
        for f in flips:
            flipl.append(dict(t=float(tt[f['x']]), edgeChange=f['edgeChange'] / slow_ if slow else None, half=f['half'] / slow_ if slow else None, hipCross=float(hip[f['x']])))
        cs = compressions(tt, hip) if cat in ('freeride', 'park') else []  # carving/pow hip drops are turns, not landings
        for c in cs: c['pose'] = body_pose(w3[a + int(np.argmin(np.abs(tt - c['t'])))], scale)
        comps += [dict(c, tToMin=c['tToMin'] / slow, recover=(c['recover'] / slow) if c['recover'] else None) for c in cs] if slow else [dict(c, tToMin=None, recover=None) for c in cs]
        spin += [dict(x, rate=x['rate'] / slow) for x in spins(tt, m['yaw'])] if slow else []
        frames += [dict(hip=float(h), knee=float(k), angul=float(abs(g)), counter=float(abs(c))) for h, k, g, c in zip(hip, m['knee'], m['angul'], m['counter'])]
    tot = len(t)
    summary = dict(frames=tot, posed=float(d['ok'].mean()) if tot else 0, usable=float(sum(b - a for a, b in segs) / max(tot, 1)),
                   segments=len(segs), notRiding=len(dropped), legRef=float(leg_ref), turns=len(turns), flips=len(flipl), compressions=len(comps), spins=len(spin),
                   carve={**{k: med(x[k] for x in turns) for k in ('hipApex', 'angulation', 'counter', 'hipCounter', 'incl2d', 'knee', 'handFwd', 'handUp')},
                          **{k: med(x[k] for x in flipl) for k in ('edgeChange', 'half', 'hipCross')}},
                   landing={k: med(x[k] for x in comps) for k in ('hipPreLand', 'landMin', 'tToMin', 'recover')},
                   spin={'rate': med(x['rate'] for x in spin), 'deg': med(x['deg'] for x in spin)},
                   body={k: {'p10': float(np.percentile([f[k] for f in frames], 10)), 'p50': float(np.percentile([f[k] for f in frames], 50)),
                             'p90': float(np.percentile([f[k] for f in frames], 90))} for k in ('hip', 'knee', 'angul', 'counter')} if frames else {})
    return dict(src=str(d['src']), fps=float(d['fps']), slow=slow, summary=summary, turns=turns, flips=flipl, compressions=comps, spins=spin)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('npz'); ap.add_argument('--json'); ap.add_argument('--slow', type=float, default=1.0)
    a = ap.parse_args()
    r = analyse(a.npz, a.slow)
    s = r['summary']
    print(f"{Path(a.npz).stem}: {s['frames']} frames, posed {s['posed']:.0%}, usable {s['usable']:.0%}, {s['turns']} turn apexes, {s['flips']} edge changes, {s['compressions']} compressions, {s['spins']} spins")
    for grp in ('carve', 'landing', 'spin'):
        print('  ' + grp + ': ' + ', '.join(f'{k} {v:.2f}' for k, v in s[grp].items() if v is not None))
    if a.json:
        Path(a.json).parent.mkdir(parents=True, exist_ok=True); Path(a.json).write_text(json.dumps(r, indent=1))


if __name__ == '__main__':
    main()
