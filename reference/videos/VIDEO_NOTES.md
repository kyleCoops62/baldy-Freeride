# Physics reference: Kyle's two videos

Both videos are gameplay of **Jibbers**, an indie freeski game:
- **A**: "Cleanest Clips I've Ever Hit… (Jibbers Gameplay)" by Kodi. https://www.youtube.com/watch?v=P3HyVD6gqVA (8:05, 720p60). Older build: flat lighting, park rails, butters, spins.
- **B**: "The Most Realistic Skiing Game I've Ever Seen" by Jimmy Cruck. https://www.youtube.com/watch?v=RBqQ1jU90tU (6:24, 720p60). Newer build: low sun, carving spray, big park jumps, rock rails. It also cuts in some b-roll from other games: a street skate game (0:20), a bike game (0:25), and a different freeride game with white powder and motion blur (1:15–1:20, 1:46–1:51).

These are only for Kyle's own reference: nothing here is copied into the game, and all art and names stay original.

**Files** (branch `ref/physics-videos`):
- `sheets/`: every frame at 2 fps, in 4×4 tiles with the timestamp burned in (A = 31 sheets, B = 24).
- `overview/`: one frame every 5 s, to find a moment fast.
- `strips/`: 8 fps close-ups of the moments below.
- `clips/`: 8 s 480p clips of the moments below. The full videos are not committed.

Measurements come from frame-by-frame reading at 8 fps, so they are accurate to about ±0.1 s. Rotation speeds are estimates from how far the body turns per frame.

---

## The feel, in one paragraph
Both videos show the same thing:
- **Weight:** the rider feels heavy and planted on the snow, then very light and quick in the air.
- **Carving:** turns link with almost no flat time. The edge change is about 0.25 s, and every carve throws a spray plume off the downhill ski.
- **Pop:** you pre-load (crouch and wind up) for about 0.5 s and release right at the lip.
- **Air:** spins run fast (about 400–720°/s); big airs hang (2–3 s) and the rotation spreads out over the whole flight.
- **Landing:** a hard, deep knee compression (a low crouch for 0.2–0.3 s) with a big spray burst, and you're carving again within about 0.5 s.
- **Camera:** a smooth, wide-angle chase cam that never rolls with the rider.

---

## Moments

### B01: rail hop, spin, landing, straight into carving (B 3:28–3:36, `clips/B01…`, `strips/B_carve.jpg`)
- **3:29.0–3:29.4, on the rail:** arms out wide for balance, upper body square to the fall line, skis across the rail.
- **3:29.5, pop off the end:** no visible pre-crouch on a rail exit. The pop is instant.
- **3:29.5–3:31.0, in the air (≈1.4 s):** about 1½ rotations, roughly 360–450°/s. Arms stay tucked to the chest while spinning.
- **3:31.0–3:31.25, landing:** knees compress hard (hips drop about a third of standing height) for about 0.2 s, and a spray burst shoots out behind.
- **3:31.5 onward, carving:** linked S-turns. The heading changes sides every ≈0.5 s (a full left+right cycle ≈1.0–1.2 s). Spray plume on every turn, inside hand forward, pole tips trailing.
- **Camera:** chase, about 6–8 m back and 2–3 m up, wide FOV (≈75–80°). During the air it rises and pitches down to keep the rider in the center third. Horizon stays level: no roll.

### B02: rock air, big flip, landing (B 2:16–2:24, `strips/B_bigair.jpg`)
- **2:17.0–2:17.9, run-in:** straight, deep twin spray trails, compact stance.
- **2:18.0, takeoff:** off a rock lip.
- **2:18.0–2:20.25, in the air (≈2.25 s):** a flip plus a twist (cork-like), about 360° of flip in about 1.2 s (≈300°/s), then spotting the landing for the last ~0.4 s with the body opened up.
- **2:20.25, landing:** big spray burst, then a hard cut to the next clip.
- **Camera:** very wide FOV; it clips through a tree trunk at 2:18.5 (the black arc), so it doesn't avoid obstacles. It tracks the rider's arc with lag: the rider drifts toward the top of frame on the way up and is re-centered on the way down.

### B03: park kicker run-in, pop, flip, landing (B 2:57–3:04, `strips/B_landing.jpg`, `strips/B_landing2.jpg`)
- **2:57.0–2:59.1, run-in:** straight down the in-run, tucked, steady speed, groomer corduroy visible.
- **2:59.2, pop:** the takeoff is at the very top of the lip. The rider stands tall at the lip; there's no early jump.
- **2:59.3–3:02.3, in the air (≈3.0 s):** a big floaty air. The rider is inverted at about 3:01.4, for about 1½ flips over 3 s (≈180–250°/s, slower than a park spin). Arms reach for a grab around 2:59.9–3:00.4.
- **3:02.25–3:02.6, landing:** a deep compression (hips almost to the boots), a huge white spray burst that fills the lower third of the frame, and the skis slide a little sideways. The next clip starts at 3:02.75.
- **Camera:** stays low near the lip at takeoff and looks *up* at the rider against the sky (2:59.6–3:00.6), then follows down. The rider gets small (10–15 m away) in the air. That reads as "big".

### B04: pure carving with spray (B 4:00–4:08, `strips/B_carve2.jpg`)
- **4:01.0–4:02.25:** a backflip off a feature, about 360° in about 1.2 s (≈300°/s).
- **4:02.4, landing:** a very low crouch and a slight sideways slide (butter-like recovery), with spray.
- **4:02.6 onward, carving:** each turn kicks a long white spray line. The camera swings with the travel direction, lagging about 0.2–0.3 s behind heading changes.

### B05: hop over a feature, then powder freeride (B 1:12–1:20)
- **1:13.0–1:13.9, small hop:** air about 0.6 s, landing absorbed with soft knees, no crouch hold.
- **1:14.0–1:14.75:** carving with a spray plume trailing the downhill ski.
- **1:15.0–1:20 (other game's b-roll):** deep powder. The rider sinks to the boot tops, the trench tracks fill in behind, there's motion blur at the frame edges, and the camera is close (≈4–5 m) and low. **Matches what Kyle described for Baldy powder:** float on top, cut through, snow going aside.

### B06: log rail, 180 out, rock drop (B 1:42–1:50, `strips/B_drop.jpg`)
- **1:43.75–1:44.6, on the log rail:** about 0.85 s, arms out, skis across.
- **1:44.6–1:45.25, off the rail:** a 180 dismount over about 0.6 s (≈300°/s), landing switch and then reverting.
- **1:46.25–1:47.4 (other game's b-roll):** a big rock drop into a scree field with a radial motion blur speed effect. The landing is very low with arms forward.

### B07: rock rail slide (B 4:47–4:55, `strips/B_rail.jpg`)
- **4:48.0–4:50.2, approach:** carving with spray toward the feature, then a straight line in.
- **4:50.3, pop on:** small, about 0.2 s.
- **4:50.3–4:52.4, slide (≈2.1 s):** the body turns 90°, shoulders counter-rotated, arms out for balance with small balance wobbles visible. The skis are perpendicular to the rail.
- **Camera:** behind the rail line, low (about 1–1.5 m above rail height) and wide. The rail runs out of the bottom-center of the frame.

### A01: rail with a mid-rail swap (A 1:59–2:07, `strips/A_railswap.jpg`)
- **2:00.0–2:01.4, approach:** slow and straight, upright stance.
- **2:01.6, pop on:** about 0.25 s of air, turning 90° during the pop, and landing sideways on the rail at 2:01.875.
- **2:01.9–2:03.9, slide (≈2.0 s):** a stance swap at about 2:03.0 (a 180 on the rail in about 0.25 s ≈ 720°/s).
- **2:03.9, exit:** lands at 2:04.25 and the skis come off (crash). The game shows "Respawning" text earlier.
- **Camera:** higher chase (≈8–10 m back, 3–4 m up, FOV ≈60°), centered. It keeps the rail rising from the bottom-center of the frame.

### A02: nose butter 180 into a switch 360 (A 4:26–4:34, `strips/A_butter.jpg`)
- **4:27.75–4:28.25, wind-up:** the arms swing across the body (counter-rotation) for about 0.5 s before release.
- **4:28.4–4:28.9, nose butter 180:** the tails lift and the skis pivot on the tips, about 180° in 0.5 s (≈360°/s). The skis stay in contact with the snow at the tips.
- **4:29.25–4:30.25:** riding switch with the arms winding up again.
- **4:30.3–4:31.4, switch 360 off a small roller:** about 1.0 s of air, about 360°+ (≈400°/s). The landing is sideways and the rider ends up off-balance (sliding, legs flying).
- **Camera:** fixed-distance chase, high, no roll.

### A03: backflip off a roller (A 5:11–5:19, `strips/A_flip.jpg`)
- **5:12.6–5:13.1:** wind-up with arms back (about 0.5 s).
- **5:13.2–5:14.6:** carving and setting up across the slope; the skis visibly flex and slide.
- **5:15.0–5:15.4, flip:** fast flip rotation, about 180° in 0.25 s (≈720°/s). That's much faster than B's floaty flips.
- **Camera:** stays behind and above; it doesn't rotate with the flip.

### A04: freeride rock drop (A 3:44–3:52)
- Steep, rocky terrain with exposed rock bands. Not measured frame by frame (overview only); see the clip.

### A05: rail park, switch 270 on / pretzel 270 out (A 6:00–6:08)
- Boxes and rails, with 270° rotations on and off the features. Not measured frame by frame (overview only); see the clip.

---

## What this means for Baldy Freeride (suggested defaults, all as settings)

| Thing | What the videos show | Suggested |
|---|---|---|
| Carve cycle | full left+right ≈1.0–1.2 s, edge change ≈0.25 s, no flat time | edge-change smoothing ~0.2–0.25 s; carving spray every turn |
| Carve spray | long white plume off the downhill ski on every turn | spray amount ∝ edge angle × speed |
| Pop | pre-load (crouch/wind-up) ≈0.5 s, release *at* the lip | keep the hold-to-load, release-at-lip timing window ≈0.15 s |
| Park spin speed | ≈360–450°/s (fast spins up to ≈720°/s on rails) | spin rate ≈400°/s, tuck → ≈600°/s |
| Big-air flip speed | ≈180–300°/s (slow and floaty on 2–3 s airs) | flip rate scales down with air time so rotations spread across the flight |
| Air time | small hops 0.3–0.6 s, park 1–1.5 s, big kickers 2–3 s | — |
| Landing absorb | hips drop ≈⅓–½ of standing height for 0.2–0.3 s, then back to stance in ≈0.4 s | land compression proportional to impact, recovery 0.4 s |
| Landing spray | big burst on every landing, bigger with impact | burst ∝ impact speed |
| Recovery | carving again within ≈0.5 s of landing | short "landed" state, then full control |
| Rails | arms out, shoulders counter-rotated, skis 90° to the rail, small balance wobble; swaps ≈0.25 s | balance wobble and counter-rotation in the pose |
| Butter | wind-up ≈0.5 s, pivot on tips ≈360°/s while touching snow | nose/tail press pivot rate ≈360°/s |
| Chase camera | ≈6–8 m back, 2–3 m up, FOV 75–80°, **no roll**, ≈0.2–0.3 s yaw lag; rises and pitches down in the air | camera yaw lag 0.25 s, air rise +1–2 m |
| Big-air camera | stays low near the lip and looks up as the rider rises (rider against the sky) | optional "lip cam" on big kickers |
| Slow-mo | none in these clips | — |
| Powder (other game's b-roll) | sink to boot tops, trench fills behind, spray off to the sides, close low camera | matches Kyle's "float a bit deeper, cut through, snow going aside" |
