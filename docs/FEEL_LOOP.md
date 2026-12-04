# Freeride feel loop (v91, v92)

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

## Iteration 2 (v92): before (v91, branch HEAD) → after, Ultra on the Air, `python3 tools/loop.py feel --before HEAD`
| scenario | v91 | v92 | fps (1% low) |
|---|---|---|---|
| blue chase / film | 14/16, 14/16 | 16/16, 16/16 | 60 (54) |
| black carve chase / film | 16/16, 15/16 | 16/16, 15/16 | 60 (54) |
| deep powder chase / film | 16/16, 15/16 | 16/16, 15/16 | 60 (54) |
| cliffs 3/6/10 m chase / film | 20/24, 22/24 | 23/24, 24/24 | 60 (54) |
(v91 scores re-measured with the v92 meter, so the columns compare like for like.)

Root causes fixed:
- Counter-rotation 40-44° on the blue: the shoulder twist was linear in the turn's yaw rate x3.2 (loose), so tight turns wrung the
  shoulders round. 40 counterTw now saturates softly (tanh) at FEEL.counterMax 14° of twist (FEEL.counter scales the build-up):
  measured 21-29° on blue/black/powder (real 8-35). Turn-in untouched (Sim pace).
- Short airs landed with the legs still tucked (hips 0.80 of standing in the last 0.25 s of a 0.5 s drop): the reach target only
  started 0.1 s out and the legs followed it on the slow body spring. Now the reach starts FEEL.reachLead 0.25 s out and the legs push
  out FEEL.reachK 2.5x faster than the body spring (muscle, not a passive spring), to FEEL.reachC 0.2 (soft, not locked): 0.88-0.89
  on the 3 m drop, 0.97-0.98 on the big ones (were up to 1.08 = straight legs). Saved reachC 0 migrates (baldy.feelReach2).
- Landings bottomed out late (0.37-0.42 s): FEEL.landShove 0.42 (was a fixed 0.32): 0.15-0.30 s.
- Powder hips "0.78": a meter bug. Each run was scored against its own tallest frame; deep powder never stands up, cliffs lock the
  legs straight, so every scenario had its own yardstick. feel_ride now logs the leg length and feel_score uses one fixed
  standing height (targets.json standK 0.94 x leg = 0.79 m): powder hips read 0.70 (real 0.58-0.76), with no pose change.
- Harness: 6 s per cliff (5 s cut the 3 m cliff's landing 0.15 s after touchdown), landings cut by a teleport aren't scored,
  the film sheets crop tight on the rider.

## Iteration 3 (v93): before (v92, 257b2d0) → after, Ultra on the Air, `python3 tools/loop.py feel --before 257b2d0`
| scenario | v92 | v93 | fps (1% low, dropped frames) |
|---|---|---|---|
| blue chase / film | 16/16, 16/16 | 15/16, 16/16 | 60 (56.7, 0) |
| black carve chase / film | 16/16, 16/16 | 16/16, 16/16 | 60 / 58.5 (56.5, 0 / 3) |
| deep powder chase / film | 15/16, 15/16 | 16/16, 16/16 | 60 (56.5, 0) |
| cliffs 3/6/10 m chase / film | 23/24, 24/24 | 24/24, 24/24 | 60 (56.5, 0) |
| steep 38° pivot turns (log only) | chest vs fall line 46-50° | 16° (ski swing 62-63°) | 60 (56.5, 0) |
(blue chase 15/16 is plantsPerTurn 1.2 vs 0.7-1.1, run-to-run noise of the scripted rider seen before v93.)

Root causes fixed:
- 10 m cliff face-brush bottomed out at 0.4 s: half meter (tToMin took the exact lowest frame of a long flat bottom; now the first
  frame within 2% of it) and half a slow last 10% of the crouch spring. FEEL.landShove 0.37 + FEEL.landSoft 40 (damps the spring
  only past 90% crouch so it settles instead of creeping): tToMin 0.13-0.18 s on every cliff, landMin 0.51-0.56.
- Steep jump/pivot turns: the shoulders followed the skis (counter capped at 14°), chest 46-50° off the fall line (FWT steeps: chest
  stays down the hill, skis swing across). New fallHoldTw in 40_body_pose: past FEEL.fallHoldFrom 32° of pitch the chest holds the
  fall line, full FEEL.fallHold 0.75 at +FEEL.fallHoldSpan 6°, capped FEEL.fallHoldMax 60°. Groomers/pow under 32° unchanged.
  Deterministic check tests/node/fallhold.mjs (chest vs fall line 24-43° without, 5-11° with).
- Pow hands 0.23 m: FEEL.powHands 0.06 adds reach forward by powder crouch: 0.26-0.28 m.
- 1% low 54: rAF timestamp jitter (±2 ms) in 1-frame lows, not real hitches; 0 dropped frames (>25 ms) on 9 of 10 runs. The
  meter now reports 2-frame 1% lows and dropped frames.
- Old air-trick weak items checked by tests/node/airshape.mjs (M kicker): held backflip legs stay compact (≥0.5, lowest 0.65)
  until the reach, rotation done at ~85% of air (no float-open); legacy landing-assist tuck 0.57 / open 0.99 shows on the body;
  spin held to touchdown lands 720°/741° at ≤513°/s (realistic).

## Iteration 4 (v94): before (v93) → v94 (15da314) → v94b (742f022), Ultra on the Air, real Chrome
| scenario | v93 | v94 | v94b | fps v94b (1% low, dropped) |
|---|---|---|---|---|
| blue chase / film | 16/16, 16/16 | 16/16, 15/16 | 16/16, 16/16 | 60 (56.5-58.3, 0-1) |
| black carve chase / film | 16/16, 15/16 | 16/16, 16/16 | 16/16, 16/16 | 60 (56.5-58.3, 0-1) |
| deep powder chase / film | 16/16, 16/16 | 16/16, 16/16 | 16/16, 16/16 | 60 (56.5-58.3, 0) |
| cliffs 3/6/10 m chase / film | 24/24, 24/24 | 24/24, 24/24 | 23/24, 24/24 | 60 (56.5-58.3, 0) |
| higher ski above snow, p90 (tests/node/skigap) | 10.4 / 9.4 cm | 10.4 / 9.4 cm | 1.2 / 2.3 cm | |
(v94 blue film 15/16 = plantsPerTurn 1.2, the known scripted-rider wobble. v94b cliffs chase 23/24 = hipPreLand 0.83 vs 0.84: hipPreLand
is normalised by the highest grounded hip-above-feet height, and v94 levels the feet to the drawn body tilt on the snow (FEEL.footDrawn),
which shifts that reference; the air pose itself is ground-independent code. Cliffs film passes 24/24 on the same build. Watched, not
fixed. Every number is from a window with no other GPU job running on the Mac.)

Root causes fixed:
- Walking-speed turns slow since Sim pace (Kyle's note): pivot/edge pace applied at 3 m/s, and a slow pivot flipped into a butter once
  gravity passed 5 m/s. simSlow() fades Sim pace in from SIM.slowFree/2 to SIM.slowFree (5 m/s); FEEL.butterLock keeps a pivot a pivot.
  tests/node/slowturn passes.
- Hips barely moved through linked turns (carvepose hip travel 10.7 cm): turn flex now has its own leg spring (SIM.legs) so the body
  spring doesn't damp it. Hip travel 13.4 cm.
- Inside ski floated 10-14 cm through edge changes: footLevel used visLean while the root slerps behind it. drawnLean() reads the
  root's drawn roll (swing-twist), falls back to visLean while a landing still swings the root. Higher ski p90 0.8-2.3 cm.

## Motion capture check (v94, tools/mocap run 1, ~/Baldy-Freeride/mocap-out on the Mac)
22 clips captured; after the riding-only filter only Ligety's GS slow-mo gave usable carving frames (n 63; FWT/Eder broadcast cuts and the
pow clips gave almost none, and no landings). Against targets.json carve: angulation, counter, handUp, hipCross, edgeChange overlap 64-100%.
Differs: hipApex 0.76-0.90 (target 0.50-0.78), handFwd 0.00-0.14 m (0.22-0.45), incl 20-54° (38-56). Not adopted: one GS racer on
long-radius gates stands taller at the apex than freeride carvers, monocular MediaPipe depth puts the hands near the chest plane
(depth is its weakest axis; the two definitions match: feel_ride measures hands from Spine2 along travel, mocap from a chest point 75% hips->shoulders along the skis, and travel = ski heading in a carve), and incl is measured in the image plane (camera-dependent). Revisit when run 2 (close single-skier
web clips, carves + pow + park landings) lands; adopt a target only where 3+ clips of the scenario's own kind agree.

## Still weak (next iterations)
- Turn-in ~0.45 s passes but sits at the slow end; pace is tied to Kyle's Sim pace setting, so check with him before speeding it up (v94: only walking-speed pivots were un-paced, below SIM.slowFree 5 m/s).
- Steep scenario is log-only: the scripted rider can't ski the 38° chute cleanly (17 m/s, falls), so it's not a pass check yet.
- 12-04 (Fix list 1.6.1): the fall came from the carve momentum redirect handing a skidding ski back 92% of its scrubbed speed (kc only looked at edge angle). It now fades out as the ski slides sideways (1.2 to 4 m/s). tests/node/steep38.mjs (CI): 10 linked turns, no crash, chest 17° off the fall line, max 18.3 m/s. Still weak: long arcs, not quick pivots; skidded finishes up to 1.3 s.
- Black carve film run hits 27 m/s (scripted rider's wide turns let it run).
- Blue chase plantsPerTurn wobbles 1.0-1.2 between runs.
- No head/eye-line metric yet; carving spray and pow face shots aren't scored.
