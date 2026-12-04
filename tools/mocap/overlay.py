#!/usr/bin/env python3
"""QA contact sheet: the captured skeleton drawn over the video, so a person can see at a glance whether the
capture sits on the rider.  python3 tools/mocap/overlay.py <pose.npz> <out.jpg> [--n 16] [--cols 4] [--w 360]
Bones are drawn green where the model is confident (vis >= 0.5), orange where it is guessing; frames with no
pose get a red border. Each tile is labelled with the clip time."""
import argparse
from pathlib import Path
import numpy as np
import cv2

BONES = [(11, 12), (11, 23), (12, 24), (23, 24), (11, 13), (13, 15), (12, 14), (14, 16), (23, 25), (25, 27), (24, 26), (26, 28),
         (27, 29), (29, 31), (27, 31), (28, 30), (30, 32), (28, 32), (0, 11), (0, 12)]


def tile(fr, d, i, w):
    H, W = fr.shape[:2]
    ok = bool(d['ok'][i]); box = d['box'][i]
    if ok or not np.isnan(box).any():
        p = d['p2'][i]; v = d['vis'][i].astype(float)
        for a, b in BONES:
            if np.isnan(p[[a, b]]).any(): continue
            col = (60, 220, 60) if min(v[a], v[b]) >= 0.5 else (0, 150, 255)
            cv2.line(fr, tuple(map(int, p[a])), tuple(map(int, p[b])), col, max(2, W // 400), cv2.LINE_AA)
        # crop to the rider so small riders are readable
        if not np.isnan(box).any():
            cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2; s = max(box[2] - box[0], box[3] - box[1]) * 1.8
            s = max(s, 120); x0, y0 = int(max(0, min(W - s, cx - s / 2))), int(max(0, min(H - s, cy - s / 2))); s = int(min(s, W, H))
            fr = fr[y0:y0 + s, x0:x0 + s]
    fr = cv2.resize(fr, (w, w * fr.shape[0] // fr.shape[1]))
    fr = cv2.copyMakeBorder(fr, 0, w - fr.shape[0], 0, 0, cv2.BORDER_CONSTANT) if fr.shape[0] < w else fr[:w]
    if not ok: cv2.rectangle(fr, (0, 0), (w - 1, w - 1), (0, 0, 255), 4)
    cv2.putText(fr, f'{d["t"][i]:.2f}s', (6, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)
    return fr


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('npz'); ap.add_argument('out')
    ap.add_argument('--n', type=int, default=16); ap.add_argument('--cols', type=int, default=4); ap.add_argument('--w', type=int, default=320)
    ap.add_argument('--video', default=None, help='override the source path stored in the npz')
    a = ap.parse_args()
    d = dict(np.load(a.npz, allow_pickle=True))
    src = a.video or str(d['src']); cap = cv2.VideoCapture(src); vf = cap.get(cv2.CAP_PROP_FPS) or 30
    idx = np.linspace(0, len(d['t']) - 1, a.n).astype(int)
    tiles = []
    for i in idx:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(d['t'][i] * vf))); ok, fr = cap.read()
        tiles.append(tile(fr, d, i, a.w) if ok else np.zeros((a.w, a.w, 3), np.uint8))
    while len(tiles) % a.cols: tiles.append(np.zeros_like(tiles[0]))
    rows = [np.hstack(tiles[r:r + a.cols]) for r in range(0, len(tiles), a.cols)]
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(a.out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 82])


if __name__ == '__main__':
    main()
