#!/usr/bin/env python3
"""Download + scrub web ski clips for motion capture (Kyle 12-02: "use Gemini to find and scrub clips off the internet").

  python3 tools/mocap/fetch_clips.py <candidates.json> [--root ~/Baldy-Freeride] [--max-min 12] [--dry]

candidates.json is what the Gemini job writes (tools/mocap/gemini_find_clips.md):
  {"candidates": [{"url": "https://www.youtube.com/watch?v=...", "title": "...", "cat": "carve|pow|freeride|park",
                   "slow": 1, "segments": [{"start": 12.0, "end": 19.5, "move": "carve|air|landing|drop|pow|spin", "why": "..."}]}]}

For each candidate: yt-dlp downloads <=720p into reference-videos/web/src/<videoId>.mp4 (whole video, so segments can be
re-cut), then
  - Gemini segments are checked and kept only if a person detector sees ONE clear skier (box >= 10% of the frame
    height) in >= 60% of 2 fps samples, and
  - auto-scrub adds runs Gemini missed: >= 3 s where one skier is clearly in frame (same test), merged, capped at 20 s.
Kept segments are cut to reference-videos/web/<videoId>_<n>.mp4 and listed in reference-videos/web/clips_web.json,
which run_all.py picks up (kind 'athlete'). Prints a short summary. Footage stays on this machine: reference only,
never committed, never in the game.
"""
import argparse, json, re, shutil, subprocess, sys
from pathlib import Path
import numpy as np
import cv2

HERE = Path(__file__).resolve().parent
MODELS = HERE / '.models'


def vid_id(url):
    m = re.search(r'(?:v=|youtu\.be/|shorts/)([\w-]{11})', url)
    return m.group(1) if m else re.sub(r'\W+', '_', url)[-24:]


def safe_url(url):
    # candidates.json is written by another model from web search: only a plain https link goes to yt-dlp, never something it could read as an option
    return isinstance(url, str) and re.fullmatch(r'https://[^\s"\'<>]+', url) is not None


def download(url, dst, max_min):
    if dst.exists(): return True
    if not safe_url(url): print('skipped (not a plain https link):', repr(url)[:80]); return False
    # Prefer the standalone yt-dlp on PATH: YouTube breaks old versions often and the venv copy lags behind.
    ytdlp = [shutil.which('yt-dlp')] if shutil.which('yt-dlp') else [sys.executable, '-m', 'yt_dlp']
    cmd = [*ytdlp, '-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]',
           '--merge-output-format', 'mp4', '--match-filter', f'duration < {max_min * 60}', '--no-playlist', '-o', str(dst), '--', url]  # '--': the link is never read as an option
    r = subprocess.run(cmd, capture_output=True, text=True)
    return dst.exists()


class Det:
    def __init__(self):
        from ultralytics import YOLO
        w = MODELS / 'yolo11m.pt'
        self.m = YOLO(str(w))

    def scan(self, path, fps=2.0):
        """Per sample: (t, n_people_big, biggest box height fraction)."""
        cap = cv2.VideoCapture(str(path)); vf = cap.get(cv2.CAP_PROP_FPS) or 30; n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        out = []; step = max(1, int(round(vf / fps)))
        for i in range(0, n, step):
            cap.set(cv2.CAP_PROP_POS_FRAMES, i); ok, fr = cap.read()
            if not ok: break
            r = self.m(fr, classes=[0], conf=0.3, verbose=False)[0]
            H = fr.shape[0]
            h = ((r.boxes.xyxy[:, 3] - r.boxes.xyxy[:, 1]).cpu().numpy() / H) if r.boxes is not None and len(r.boxes) else np.zeros(0)
            out.append((i / vf, int((h >= 0.10).sum()), float(h.max()) if len(h) else 0.0))
        return np.array(out) if out else np.zeros((0, 3))


def good(s):
    return (s[:, 1] == 1) & (s[:, 2] >= 0.10)


def auto_runs(s, min_len=3.0, cap=20.0):
    runs = []; g = good(s); i = 0
    while i < len(s):
        if g[i]:
            j = i
            while j + 1 < len(s) and (g[j + 1] or (j + 2 < len(s) and g[j + 2])): j += 1  # bridge 1-sample gaps
            a, b = s[i, 0], s[j, 0] + 0.5
            while b - a > min_len:
                runs.append((round(a, 1), round(min(b, a + cap), 1))); a += cap
            i = j + 1
        else: i += 1
    return runs


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cands')
    ap.add_argument('--root', default=str(Path.home() / 'Baldy-Freeride')); ap.add_argument('--max-min', type=float, default=12)
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    root = Path(a.root).expanduser(); web = root / 'reference-videos' / 'web'; (web / 'src').mkdir(parents=True, exist_ok=True)
    man_p = web / 'clips_web.json'
    man = json.loads(man_p.read_text()) if man_p.exists() else {'_about': 'Web clips for mocap (fetch_clips.py). Local reference only.', 'clips': []}
    have = {c['id'] for c in man['clips']}
    cands = json.loads(Path(a.cands).read_text())['candidates']
    det = Det(); stats = dict(videos=0, failed=[], gemini_kept=0, gemini_dropped=0, auto=0)
    for c in cands:
        vid = vid_id(c['url']); src = web / 'src' / f'{vid}.mp4'
        if not download(c['url'], src, a.max_min): stats['failed'].append(vid); continue
        stats['videos'] += 1
        s = det.scan(src)
        if not len(s): continue
        segs = []
        for g in c.get('segments', []):
            try: g = dict(g, start=float(g['start']), end=float(g['end']))
            except (TypeError, ValueError, KeyError): stats['gemini_dropped'] += 1; continue
            m = (s[:, 0] >= g['start']) & (s[:, 0] <= g['end'])
            if m.any() and good(s[m]).mean() >= 0.6: segs.append((g['start'], g['end'], g.get('move', ''), 'gemini')); stats['gemini_kept'] += 1
            else: stats['gemini_dropped'] += 1
        for a0, b0 in auto_runs(s):
            if not any(min(b0, y) - max(a0, x) > 0.5 * (b0 - a0) for x, y, *_ in segs):
                segs.append((a0, b0, 'auto', 'auto')); stats['auto'] += 1
        for n, (x, y, move, how) in enumerate(sorted(segs)):
            cid = f'web_{vid}_{n:02d}'
            if cid in have: continue
            dst = web / f'{vid}_{n:02d}.mp4'
            if not a.dry:
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(x), '-to', str(y), '-i', str(src), '-c:v', 'libx264', '-crf', '18', '-an', str(dst)])
            man['clips'].append(dict(id=cid, path=str(dst.relative_to(root)), kind='athlete', cat=c.get('cat', 'freeride'),
                                     slow=c.get('slow', 1), move=move, found_by=how, provenance='Gemini (found + cut) -> local capture -> Claude (audit + convert)', url=c['url'], title=c.get('title', ''), start=0, end=0))
    if not a.dry: man_p.write_text(json.dumps(man, indent=1))
    print(f"fetch: {stats['videos']}/{len(cands)} videos, gemini segments kept {stats['gemini_kept']} / dropped {stats['gemini_dropped']}, "
          f"auto-scrubbed {stats['auto']}, manifest {len(man['clips'])} clips" + (f", download failed: {stats['failed']}" if stats['failed'] else ''))


if __name__ == '__main__':
    main()
