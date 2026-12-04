# tools/mocap: reference clips -> real 3D body motion -> feel-loop numbers

Kyle 12-02: "run all of the clips you have through a ai motion software" and "use Gemini to find and scrub clips off the internet".

Free and fully local (runs on the Mac; nothing is uploaded anywhere):
- **Ultralytics YOLO11-pose + ByteTrack** finds and follows the rider (also gives 2D keypoints used as a cross-check).
- **Google MediaPipe Pose Landmarker (heavy)** gives 33 joints per frame: 2D image points + 3D metric world points.
  The crop is rotated so the rider stands upright first (flips/inverted spins otherwise fail), and frames where
  MediaPipe disagrees with YOLO-pose by more than 25% of the box are dropped (hallucinated skeletons).

## Files
| file | what |
|---|---|
| `capture.py <video> <out.npz>` | video -> per-frame pose (npz) |
| `overlay.py <npz> <out.jpg>` | QA sheet: skeleton drawn on the video (green = confident, orange = guessing, red border = dropped) |
| `metrics.py <npz> [--slow k]` | pose -> hip height / standing height, knee flex, angulation, counter (shoulders and hips vs skis), hands from chest (game metres), image lean, chest yaw; events: turn apexes, edge changes, landing compressions, spins; key poses for the rig |
| `run_all.py` | every clip in `clips.json` (+ `reference-videos/web/clips_web.json`): capture, sheets, metrics, `targets_mocap.json`, `poses.json`, `REPORT.md`, PASS/FAIL summary |
| `fetch_clips.py <candidates.json>` | Gemini's web finds -> yt-dlp download (<=720p) -> keep only segments where one skier is clearly in frame (YOLO check), auto-scrub extra runs Gemini missed -> cut clips + manifest |
| `bvh_metrics.py <clip.bvh>` | DeepMotion (or any) BVH export -> same numbers via forward kinematics, with true gravity for lean; `run_all.py` picks up `mocap-out/deepmotion/*.bvh` (+ `index.json` {file: cat}) as athlete clips |
| `hq_plan.json` | the AI HQ plan for the Gemini clip-finding job (`hq.py plan tools/mocap/hq_plan.json`) |

## Run (Mac)
```
python3 -m venv ~/.venvs/mocap && ~/.venvs/mocap/bin/pip install -r tools/mocap/requirements.txt
~/.venvs/mocap/bin/python tools/mocap/run_all.py --targets-ref origin/<feel-loop branch>   # ~1 h first time, cached after
~/.venvs/mocap/bin/python tools/mocap/fetch_clips.py docs/reports/mocap_web_candidates.json && ~/.venvs/mocap/bin/python tools/mocap/run_all.py
```
Output goes to `~/Baldy-Freeride/mocap-out/` (local only: the footage and anything cut from it belong to their owners).

## How it feeds the game
- **Feel loop targets**: `targets_mocap.json` holds measured athlete p25-p75 per scenario in the same units as
  `tools/feel/targets.json` (hipApex, hipCross, angulation, counter, handFwd, handUp, edgeChange, landMin, tToMin,
  recover, ...). `REPORT.md` lists where today's targets disagree. Only real-athlete clips count; Jibbers/sik.run
  footage is captured for comparison but never sets targets.
- **Rider rig**: `poses.json` = key poses (carve apex per scenario, deepest landing) as joint positions in a
  ski-aligned body frame in game-rider metres, ready to use as IK targets / blend references in 31_rider_pose.
  Per-frame joints for any clip are in `pose/<id>.npz` (w3) if a full motion track is wanted later (e.g. retarget
  to the Mixamo skeleton in 32_rider_mixamo).

## Limits (honest)
- Single-camera 3D: depth is a model estimate. Angles on the body (knee flex, angulation, counter) are good;
  absolute inclination needs a level camera (incl is an image-plane read, rough).
- Slow-motion clips have no reliable time base: their timings are dropped (`slow: 0`), angles kept.
- Stylised game riders at 480p (Jibbers clips) capture poorly (~50% of frames); real footage ~95%+.
- Spin rates come from chest heading in the camera frame; pose models can flip front/back mid-spin, so treat as rough.
- Upgrade path if needed: a SMPL-based world-grounded model (GVHMR / WHAM) for full global trajectories; needs CUDA,
  so not on the Air today.

## Model bench (Kyle 12-04: test free local models, pick the most accurate)
Each candidate model (SAM 3D Body, GVHMR, WHAM, MediaPipe baseline) writes capture.py's npz layout per clip into
mocap-out/bench/<model>/. `python3 tools/mocap/bench/score.py --root mocap-out/bench --labels reference-videos/web/clips_web.json`
writes BENCH.md: coverage, 2D agreement with YOLO-pose, limb sanity, jitter, Gemini-labelled spin/landing recall, and
MPJPE / PA-MPJPE / knee error when a ground-truth dir (--gt, e.g. EPFL Ski-PosePTZ) is given. Numbers only.
