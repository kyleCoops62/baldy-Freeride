#!/usr/bin/env python3
"""Video -> 3D body pose, fully local and free (Kyle 12-02: "run all of the clips you have through a ai motion software").

  python3 tools/mocap/capture.py <video> <out.npz> [--fps 30] [--start s] [--end s] [--det yolo11s.pt]

Per frame: find the rider (Ultralytics YOLO-pose person detector + ByteTrack, keeps following the same person),
crop round them (so a small rider in a wide FWT shot still fills the pose model), run Google MediaPipe Pose
Landmarker (heavy) on the crop -> 33 joints as 2D image points + 3D metric world points (hip-centred,
camera-aligned, metres). Nothing leaves the machine; models download once to tools/mocap/.models/.

Output npz: t (s), ok (pose found), cut (scene cut before this frame), box (x0,y0,x1,y1 px), vis (33),
p2 (33x2 px, full frame), w3 (33x3 m), fps, size, src. Landmark order = MediaPipe Pose (0 nose, 11/12 shoulders,
13/14 elbows, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles, 29/30 heels, 31/32 toes; odd = rider's left).
"""
import argparse, sys, time, urllib.request
from pathlib import Path
import numpy as np
import cv2

HERE = Path(__file__).resolve().parent
MODELS = HERE / '.models'
POSE_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task'


def pose_model():
    MODELS.mkdir(exist_ok=True)
    p = MODELS / 'pose_landmarker_heavy.task'
    if not p.exists():
        urllib.request.urlretrieve(POSE_URL, p)
    from mediapipe.tasks.python import vision, BaseOptions
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(p)),
                                        running_mode=vision.RunningMode.IMAGE, num_poses=1,
                                        min_pose_detection_confidence=0.3, min_pose_presence_confidence=0.3)
    return vision.PoseLandmarker.create_from_options(opts)


# COCO-17 (YOLO pose) -> MediaPipe index, for the agreement gate: shoulders, hips, knees, ankles
COCO_MP = [(5, 11), (6, 12), (11, 23), (12, 24), (13, 25), (14, 26), (15, 27), (16, 28)]


class Rider:
    """Follow one person with YOLO-pose + ByteTrack: stick with the current track id, else re-acquire the box
    nearest the last one (or the biggest after a cut). Returns box, conf and the 17 COCO keypoints (x, y, conf)."""
    def __init__(self, det):
        from ultralytics import YOLO
        MODELS.mkdir(exist_ok=True)
        w = MODELS / det
        self.m = YOLO(str(w))  # known asset names download straight into .models
        self.id = None; self.last = None
        try:
            import torch; self.dev = 'mps' if torch.backends.mps.is_available() else ('0' if torch.cuda.is_available() else 'cpu')
        except Exception: self.dev = 'cpu'

    def reset(self):
        self.id = None; self.last = None
        try: self.m.predictor.trackers[0].reset()
        except Exception: pass

    def find(self, frame):
        r = self.m.track(frame, persist=True, classes=[0], conf=0.12, verbose=False, tracker='bytetrack.yaml', device=self.dev)[0]
        if r.boxes is None or len(r.boxes) == 0: return None
        b = r.boxes.xyxy.cpu().numpy(); c = r.boxes.conf.cpu().numpy()
        ids = r.boxes.id.cpu().numpy().astype(int) if r.boxes.id is not None else np.full(len(b), -1)
        kp = r.keypoints.data.cpu().numpy() if r.keypoints is not None else np.zeros((len(b), 17, 3))
        pick = None
        if self.id is not None and (ids == self.id).any(): pick = int(np.argmax(ids == self.id))
        elif self.last is not None:
            lc = (self.last[:2] + self.last[2:]) / 2; ls = max(self.last[2] - self.last[0], self.last[3] - self.last[1])
            d = np.linalg.norm((b[:, :2] + b[:, 2:]) / 2 - lc, axis=1) / max(ls, 1)
            if d.min() < 2.5: pick = int(np.argmin(d))
        if pick is None:
            area = (b[:, 2] - b[:, 0]) * (b[:, 3] - b[:, 1]) * c
            pick = int(np.argmax(area))
        self.id = ids[pick] if ids[pick] >= 0 else None; self.last = b[pick]
        return b[pick], float(c[pick]), kp[pick]


def body_angle(kp):
    """Image-plane angle (rad) that turns the rider upright: from hips-mid to shoulders-mid vs straight up.
    0 if the keypoints are too unsure (most frames: upright riders)."""
    sh, hp = kp[[5, 6]], kp[[11, 12]]
    if min(sh[:, 2].max(), hp[:, 2].max()) < 0.35: return 0.0
    v = sh[sh[:, 2] > 0.2, :2].mean(0) - hp[hp[:, 2] > 0.2, :2].mean(0)
    return float(np.arctan2(v[0], -v[1]))  # + = leaning right in the image


def cut_score(a, b):
    ha = cv2.calcHist([a], [0, 1], None, [16, 16], [0, 180, 0, 256]); hb = cv2.calcHist([b], [0, 1], None, [16, 16], [0, 180, 0, 256])
    cv2.normalize(ha, ha); cv2.normalize(hb, hb)
    return cv2.compareHist(ha, hb, cv2.HISTCMP_BHATTACHARYYA)


CROP = 384


def pose_on(pose, mp, fr, box, ang, pad=1.6):
    """Crop a square round the box, rotated by -ang so the rider stands upright (MediaPipe's detector expects
    upright people: flips and spins otherwise fail), run the model, map 2D back to the frame and un-rotate 3D."""
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    s = max(box[2] - box[0], box[3] - box[1], 40) * pad
    k = CROP / s
    M = cv2.getRotationMatrix2D((cx, cy), np.degrees(ang), k)  # rotates the image by +ang deg (counter-clockwise)
    M[0, 2] += CROP / 2 - cx; M[1, 2] += CROP / 2 - cy
    cr = cv2.warpAffine(fr, M, (CROP, CROP), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    res = pose.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cr, cv2.COLOR_BGR2RGB)))
    if not res.pose_landmarks: return None
    L = res.pose_landmarks[0]; G = res.pose_world_landmarks[0]
    Mi = cv2.invertAffineTransform(M)
    q = np.array([[l.x * CROP, l.y * CROP, 1] for l in L]); p2 = q @ Mi.T
    vis = np.array([min(l.visibility or 0, l.presence or 1) for l in L])
    w3 = np.array([[g.x, g.y, g.z] for g in G])
    # crop was rotated by +ang (CCW on screen); undo in the camera-aligned world frame (x right, y down): rotate by -ang about z
    c, sn = np.cos(-ang), np.sin(-ang)
    w3[:, :2] = w3[:, :2] @ np.array([[c, sn], [-sn, c]])
    return p2, vis, w3


def agree(p2, vis, kp, box):
    """Mean distance between MediaPipe and YOLO-pose on the 8 big joints, / box size. NaN if too few shared joints."""
    s = max(box[2] - box[0], box[3] - box[1], 1); d = []
    for c, m in COCO_MP:
        if kp[c, 2] > 0.4 and vis[m] > 0.3: d.append(np.linalg.norm(p2[m] - kp[c, :2]) / s)
    return float(np.mean(d)) if len(d) >= 4 else np.nan


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video'); ap.add_argument('out')
    ap.add_argument('--fps', type=float, default=0, help='sample rate cap (0 = every frame)')
    ap.add_argument('--start', type=float, default=0); ap.add_argument('--end', type=float, default=0)
    ap.add_argument('--det', default='yolo11m-pose.pt')
    ap.add_argument('--gate', type=float, default=0.25, help='max MediaPipe vs YOLO-pose disagreement (x box size)')
    a = ap.parse_args()
    import mediapipe as mp
    cap = cv2.VideoCapture(a.video)
    vfps = cap.get(cv2.CAP_PROP_FPS) or 30; n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    step = max(1, int(round(vfps / a.fps))) if a.fps else 1
    i0 = int(a.start * vfps); i1 = int(a.end * vfps) if a.end else n
    cap.set(cv2.CAP_PROP_POS_FRAMES, i0)
    pose = pose_model(); rider = Rider(a.det)
    R = {k: [] for k in ('t', 'ok', 'cut', 'box', 'vis', 'p2', 'w3', 'k2', 'ang', 'agree')}
    prev_hsv = None; t0 = time.time(); i = i0
    while i < i1:
        ok, fr = cap.read()
        if not ok: break
        if (i - i0) % step: i += 1; continue
        small = cv2.cvtColor(cv2.resize(fr, (160, 90)), cv2.COLOR_BGR2HSV)
        cut = prev_hsv is not None and cut_score(prev_hsv, small) > 0.45
        prev_hsv = small
        if cut: rider.reset()
        found = rider.find(fr)
        vis = np.zeros(33); p2 = np.full((33, 2), np.nan); w3 = np.full((33, 3), np.nan); box = np.full(4, np.nan)
        kp = np.zeros((17, 3)); ang = 0.0; ag = np.nan; okp = False
        if found is not None:
            box, _, kp = found
            ang = body_angle(kp)
            out = pose_on(pose, mp, fr, box, ang)
            if out is not None:
                p2, vis, w3 = out; ag = agree(p2, vis, kp, box)
                okp = not (ag > a.gate)  # NaN (too few shared joints) = keep, metrics weigh by vis
        for k, v in (('t', (i - i0) / vfps + a.start), ('ok', okp), ('cut', cut), ('box', box), ('vis', vis), ('p2', p2),
                     ('w3', w3), ('k2', kp), ('ang', ang), ('agree', ag)): R[k].append(v)
        if len(R['t']) % 300 == 0:
            print(f'  {Path(a.video).name}: {len(R["t"])} frames, {np.mean(R["ok"]):.0%} posed, {len(R["t"]) / (time.time() - t0):.1f} fps', flush=True)
        i += 1
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    dt = dict(t=np.float32, box=np.float32, vis=np.float16, p2=np.float32, w3=np.float32, k2=np.float32, ang=np.float32, agree=np.float32)
    np.savez_compressed(a.out, **{k: np.array(v, dt.get(k)) for k, v in R.items()}, fps=vfps / step, size=np.array([W, H]), src=str(a.video))
    pose.close()
    ok = np.mean(R['ok']) if R['ok'] else 0
    print(f'{Path(a.video).name}: {len(R["t"])} frames, {ok:.0%} posed, {time.time() - t0:.0f} s')


if __name__ == '__main__':
    main()
