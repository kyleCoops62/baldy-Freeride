# What "working" means: acceptance checks for each version

These run on Kyle's Mac in real Chrome (real GPU, headful, 1280×720 window, Ultra quality, default settings), driven by real keyboard input through `tools/mac-test/run.mjs`. Every check has a number and a pass line. Targets marked "video" come from `reference/videos/VIDEO_NOTES.md` (branch ref/physics-videos).

## Performance
| ID | Check | Pass |
|---|---|---|
| P1 | Carving down from the summit, third-person cam | avg ≥ 58 fps and 1%-low ≥ 45 fps |
| P2 | Same run in helmet cam | avg ≥ 58, 1%-low ≥ 45 |
| P3 | Park kicker plus spin (air, particles, spray) | avg ≥ 55, 1%-low ≥ 40 |
| P4 | Driving the car | avg ≥ 58 |
| P5 | Editor (F4) open | avg ≥ 50 |

## Physics vs the videos
| ID | Check | Pass |
|---|---|---|
| F1 | Linked carving: heading flips side every half-cycle; full cycle with A/D swapped every 0.6 s | 0.8–1.5 s cycle and speed held (no stall), heading swing ≥ 25° |
| F2 | Ski–snow contact while grounded: ski base height above H() | 95% of frames within −0.10…+0.04 m (no hover, no deep sink) |
| F3 | Park kicker air time (medium kicker, released at lip) | 0.9–2.0 s (video: park 1–1.5 s) |
| F4 | Spin rate in the air holding a spin key | 300–650 °/s (video: 360–450 park) |
| F5 | Landing absorption: hip drop at touchdown | ≥ 15% of standing hip height, back to within 5% in ≤ 0.6 s (video: ⅓–½ drop, ≈0.4 s recovery) |
| F6 | Carving again after landing | speed > 5 m/s and grounded 0.6 s after touchdown |

## Cameras
| ID | Check | Pass |
|---|---|---|
| C1 | Helmet cam during a 720: nothing of the rider's own torso/head/helmet/pack within 0.12 m of the camera, or filling the view | 0 clipping frames |
| C2 | First-person cam during a 720 | 0 clipping frames |
| C3 | Third-person cam horizon | camera roll ≤ 3° on 99% of frames |
| C4 | Third-person distance | 4–10 m from the rider on 95% of frames |

## World and features (regression course)
| ID | Check | Pass |
|---|---|---|
| W1 | Trees, towers and rocks are not floating | ≤ 2% of trees and towers sampled with base > 0.3 m above the drawn snow |
| W2 | NPC skiers on the mountain | ≥ 20 NPCs moving on runs; ≥ 1 within 600 m of the summit start |
| W3 | Bootpack (B) | skis go on the back; walking moves you; B again puts the skis on |
| W4 | Car (G) | gets in and drives ≥ 20 m in 4 s; wheels within 0.15 m of the snow; G gets out |
| W5 | Editor (F4) | opens; kicker placement preview visible before the click; Esc/F4 closes |
| W6 | Heli map (H) | opens and draws; Esc closes |
| W7 | Start menu → summit, park, powder | each start loads without console errors |
| W8 | Console | no uncaught errors during the whole course |
