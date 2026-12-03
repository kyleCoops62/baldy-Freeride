# Freeride feel loop (v91)

Kyle 11-29: "create a feedback loop for the physics until it looks like real freeride athletes".
A repeatable measure → compare → fix loop for rider physics and animation, run on the Mac in real Chrome on Ultra.

## The loop
1. **Ride** (`tools/feel/feel_ride.mjs <root> <out> [scenarios] [cams]`): loads the test map, rides each scenario with a closed-loop rider
   (in-page key events, so the game reads them like a player), logs every frame from what is drawn (bones + ski meshes), snaps frames.
   - scenarios: `carve` (black 30°, big round turns), `blue` (20°), `pow` (deep powder 26°), `cliffs` (3/6/10 m test cliffs from a fixed start), `drop` (straight down the cliffs lane)
   - cams: `chase` (game chase cam) and `film` (a filmer 22 m below with a 2.6x long lens, like the FWT/pow footage)
   - `FEELSET='{"bodyTilt":0.95}'` A/Bs any FEEL value without a rebuild; `SNAP=0` = no screenshots (clean fps), `SNAP=300` = frame every 300 ms
2. **Score** (`tools/feel/feel_score.mjs <out>`): turns the telemetry into athlete numbers and PASS/FAILs them against `tools/feel/targets.json`:
   - turns: edge change time, turn-in (edge flip → 70% of the new arc's yaw rate), speed, radius, lateral g, ski edge angle, body inclination,
     angulation (legs vs upper trunk), counter-rotation, hip height at apex / crossover, hands fwd/up, pole plants per turn and timing
   - landings: stuck (no bounce), hips mid-air, legs reaching before touchdown, hands in the air, deepest compression, time to it, recovery
   - fps (≥ 58)
3. **Compare** (`tools/feel/feel_sbs.sh out.jpg <scenario_cam> "<frame idx>" <beforeDir> <afterDir> [ref.jpg]`): reference row + before + after.
   Before = a dir with origin/main's baldy.html and symlinks to the rest of the repo.
4. Fix the root cause, expose the number in Settings, re-run 1-3, run the regression set (tests/node: simpace holdrot staples airspin
   kicklanding trickdepth crash skieject coach challenges skitune on MAP=test, plus kicklanding on Baldy+Dollar).

## Reference footage (local only: ~/Baldy-Freeride/reference-videos/athletes, not committed)
- FWT YETI Xtreme Verbier winning runs: Marcus Goguen 2024 (Y6_2ZpKcEm4), Ben Richards 2026 (p1c3WG7a9Yc)
- Markus Eder, The Ultimate Run (fbqHK8i-HdA)
- Ted Ligety GS slow motion (gz-irSJGehY): carving angles
- Slow-motion powder: vQdSOb1MUDE, u5j_1kpkQ68
- Kyle's game refs P3HyVD6gqVA, RBqQ1jU90tU: reference-videos/VIDEO_NOTES.md
Reference only: nothing from them goes in the game.

## Iteration 1 (v91): before (main) → after, chase cam, Ultra on the Air
| scenario | main | v91 | fps |
|---|---|---|---|
| blue groomer carve | 12/16 | 14/16 | 60 |
| black groomer carve | 13/16 | 15/16 | 60 |
| deep powder | 11/16 | 14/16 | 60 |
| cliffs 3/6/10 m | 19/25 | 24/25 | 60 |

Root causes fixed:
- The chest banked INTO every turn (angulation -16° to -22°; real carvers +8..26°): 31 poseRider's angulation roll had the wrong sign on the drawn rider. Now +11..14°.
- The body tipped only 33° in a 1.7-2 g carve (physics needs ~55°): new FEEL.bodyTilt 0.9 (was a fixed 0.75); skis keep the physics edge (edgeRoll takes the tilt).
- Hands rode beside the hips (0.15 m in front of the chest): FEEL.handsFwd/handsDrop; in the air FEEL.handsUpAir brings them to the chest.
- Powder carved like a groomer (59° edge, 2.2 g, 20.6 m/s): FEEL.powTilt/powGrip/powSmear/powDrag/powCrouch: 38° edge, 1.5 g, 13.5 m/s, lower stance.
- Drops: stood tall with arms spread mid-air, legs not reaching for the snow: FEEL.airTuck/airArms/landReach/reachC; landing legs soak up the knoll below (FEEL.landStick).

## Still weak (next iterations)
- Turn-in ~0.45 s passes but sits at the slow end; pace is tied to Kyle's Sim pace setting, so check with him before speeding it up.
- Counter-rotation reads 44° on the blue (real 8-35°).
- Short airs (0.5 s) can't fully extend the legs before touchdown (hips 0.75 of standing).
- Pow hips sit at 0.78 of standing (real 0.58-0.76) even with powCrouch.
- No pole plant check against the footage beyond timing; no head/eye-line metric yet; carving spray and pow face shots aren't scored.
