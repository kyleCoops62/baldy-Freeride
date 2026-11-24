# Mac acceptance test: v19 → v20 → v20 + Mac fixes (branch mac/perf-lod)

**Where:** Kyle's Mac (Apple M5, 10-core GPU, 16 GB), real Chrome, headful, real GPU. Retina pixel density (deviceScaleFactor 2), 1280×720 window, Max/Ultra quality, real keyboard input.
**How to re-run:** `cd tools/mac-test && npm i && DSF=2 node run.mjs http://127.0.0.1:<port>/baldy.html <label>`. Checks are defined in `CHECKS.md`.

## What I fixed in baldy.html (root causes, each measured)
| # | Root cause (how I found it) | Fix | Measured |
|---|---|---|---|
| 1 | **The near-terrain patch was never drawn.** An inline comment `// kickers have their own crisp mesh` swallowed the rest of its line in `updatePatch()`, so all 90,601 vertices kept z = 0 (collapsed to a line). Only the 15 m far mesh was ever visible: no 1.5 m detail, no fine snow, no corduroy near the rider. (Found by reading the patch geometry: z range [0,0].) | Move the comment after the statements. | Patch z range now [1471, 1921] around the rider; bumps, grooming and ski shadows on the snow (`shots/near_terrain_before.jpg` vs `_after.jpg`). |
| 2 | **Far trees cost ~23M triangles/frame.** 154k cone trees at 151 triangles each, drawn out to 3.8 km, also in the shadow and AO passes. (WebGL draw-call counter + per-object triangle census.) | New `treeMid` per tier: beyond it trees switch to a 10-triangle silhouette with no shadow. Mid trees cast shadows only near the shadow map. | Ultra: 51M → 26M triangles/frame. |
| 3 | **73 ms hitch every 32 m.** Re-centering the near patch rebuilt 90k vertices plus normals in one frame. (CPU profile + timers.) | Double-buffered patch: built into a hidden mesh ≈3 ms per frame, then swapped. Analytic normals instead of `computeVertexNormals()`. Forced rebuilds (editor, settings) stay immediate. | Per-frame patch work ≤6 ms; the 20 ms normals spike is gone. |
| 4 | **Shader compiles mid-ride** (≈230 ms "(program)" stall). | After the world builds: one hi-detail tree chunk, all hidden LOD meshes made visible, `renderer.compile()` plus one full render (shadow and post passes), then restore. | 87 programs compiled before the ride; 3 small ones remain on first ride. |
| 5 | **GTAO is per-pixel heavy at Retina.** | AO renders at half resolution (upsampled). | — |
| 6 | **Max can't hold 60 at 2560×1440 on this Mac.** | Dynamic resolution: render scale floats between a floor and the tier's pixel ratio to hold the target. New Performance settings: on/off, target fps, lowest scale. All Max effects stay on. | — |

## Before / after (Max quality, Retina, clean fps runs)
| | v19 | v20 + fixes |
|---|---|---|
| Carving, third person | 21.9 fps avg, 1% low 10 | **52.5 fps**, 1% low 29.5 |
| Carving, helmet cam | 18.8 fps, 1% low 8.6 | **54.7 fps**, 1% low 23.7 |
| Park jump + 900 spin | 22.9 fps | **46.6 fps** |
| Medium quality | — | 60 fps, 1% low 47 |

## All checks (v19 / v20 as shipped / v20 + my fixes)
See `table.md` (generated from the three runs). **Regression: every check that passed before still passes. Nothing broke.**

## Still failing, and why (harsh, honest)
- **P1/P2/P3 (60 fps at Max): FAIL** (52–55, 47 on jumps). With resolution already at its floor (1280×720), the frame is now CPU/geometry bound: scene-graph matrix updates (~17% of CPU, ≈2k objects/frame), the GTAO normal pass re-rendering the scene, and lift chairs (1,066 × 448 tris). Next: `matrixAutoUpdate=false` on static objects, chair LOD, GTAO from the main depth/normals instead of a re-render.
- **C1 (helmet cam during a 900): FAIL**, 7 frames. On the deep landing squash the camera sits behind the rider's own knees and legs (`shots/helmet_cam_landing_clip.jpg`). The view is also rolled ~45°, which reads as disorienting. Fix belongs in `helmetCam()`: near-clip push or hide legs while compressed, and cap roll.
- **F5 landing recovery: FAIL**, 0.75–0.93 s (video ≈0.4 s). Hip drop is 71%, deeper than the video's 33–50%.
- **F2 ski contact on groomers: FAIL.** Skis sit ~0.15 m (median) below the physics surface on hard groomed snow. Powder depth is right (K5 0.24 m), but groomers should only bite a few cm.
- **K4 pole push: FAIL.** +0.8 m/s per plant over coasting at 2 m/s (target ≥1).
- **K8 spine snaps: FAIL.** The spine bone turns up to ~500–1700°/s for single frames while linking turns. Pose snaps; needs smoothing on the retarget.
- **K9 lidar DEM: FAIL.** Still 512² (15 m). My 2048² lidar DEM (`baldy_hd.png`, branch mac/lidar-assets-phone) isn't merged yet.
- **W1 trees floating: 2.1–2.2%** of distant trees sit >0.3 m above the drawn snow (target ≤2%), on steep cells where the 15 m far grid cuts corners. Better data (K9) shrinks this.
- **W8: two 404s** on load (a missing resource; the URL isn't captured by the console message).

---
## Round 2 (rebased on main 5fa182a, branch mac/perf-lod-v2): Ultra at full Retina resolution, nothing lowered
Kyle's rule: never lower quality for fps. So auto-resolution is now **off by default** (it stays as an opt-in setting), and every number below is at native 2560×1440, Ultra.

| Change | Measured (Ultra, 2560×1440, M5) |
|---|---|
| Round-1 fixes (tree LOD, near-terrain bug, patch hitch, shader warm-up) | 50–53 fps |
| **GTAO reuses the main render's depth** (shared DepthTexture on the composer targets → `setGBuffer`; no second full-scene draw). AO limited to 120 m around the camera, which removes the speckle that depth-reconstructed normals add on far slopes. | **56.5–58.3 fps** |
| Tried: depth pre-pass for the branch-card trees | Worse (51–53 fps). Dropped. |

The old AO pass also drew the semi-transparent ski-track mesh into its normal buffer, which made tracks look black. Tracks now show in their real light blue-grey (`ao_before_chase.jpg` vs `ao_after3_chase.jpg`).

**Full regression (31 checks + 6 bootpack checks):** same 20/31 pass, bootpack 6/6, nothing broke.
- P1 carving: avg **58.3**, 1% low 29.9.
- P2 helmet cam: 57.4 / 29.4.
- P3 park jump: 56.3 / 23.8.

**Still short of a *steady* 60.** The 1% lows are vsync misses (frames landing at 33 ms because the frame takes just over 16.7 ms). The remaining GPU cost is the close-up branch-card trees: shading their alpha-tested needle cards (60.0 fps with them off; their shadows cost only ~1.5 fps). Next: a quality-neutral fix for that overdraw, such as merging the needle cards into fewer, larger cards per tree, or a crossfaded impostor beyond ~150 m that looks identical at that distance.
