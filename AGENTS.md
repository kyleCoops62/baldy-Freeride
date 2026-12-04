# AGENTS.md: Baldy Freeride handoff

Baldy Freeride is a Three.js (r160) browser ski game on the real Bald Mountain (Sun Valley, Idaho) and its valley: Dollar Mountain, Ketchum, Sun Valley Village, Hailey, Bellevue and Rotarun, all in one open world. Owner: Kyle Cooper (GitHub `kyleCoops62`). Until 2026-11-28 it was built by Claude. This file is the single entry point for the next agent. Read it first, then CODEMAP.md, then only the source files your task needs.

## The game in one minute
- Freeride skiing on real terrain: USGS lidar/DEM, OSM runs, lifts, buildings and roads.
- Carving, powder, kickers, rails, superpipe and tricks:
  - hold-to-rotate spins and flips, corks, shifties, grabs and off-axis carved 3s;
  - crashes with ragdoll tumbles and ejected skis.
- Rideable lifts, bootpacking (B), a car (G), a helicopter drop map (H), and replays and photo mode.
- A trick feed, saved spots, challenges, a coach and a physics test map (`?map=test`).
- Rider: a Blender-built skinned rider (`rider/bf_rider.json`) with a cloth-like outfit; customizer under Character.
- Valley life: the Sun Valley outdoor ice rink with skating.

## Kyle's priorities and standing rules (follow these)
1. **Feel first.** Fluid, fun riding that's connected to the snow beats realism. Keep a strong freeride feel. Kyle asked for a "simulator" pace (Settings › Sim pace), not arcade speed.
2. **Quality.** Nothing ships "close enough". Check your work for real: screenshots from every camera, plus measured numbers.
3. **Performance.** Steady 60 fps on **Ultra** on Kyle's MacBook Air M5, 16 GB. Profile before optimizing. Never lower quality to hit the number, and watch memory.
4. **Efficiency.** Spend effort on the game, not on re-reading. Use targeted searches, and never read the built `baldy.html` whole.
- **Every tuned value is a setting.** Each one gets a slider in Settings, with search and per-group reset. Per-object edits go in the F4 editor.
- **Keep it original.** Games may inspire the feel, but never copy their content, names or look.
- **Ask Kyle only about big changes to the game's design or vision.** Everything else is your call.
- No Google Street View or web photo textures. Model from what you know, OSM, satellite and lidar. Kyle will upload photos of the lodges himself.
- Don't install third-party skills, plugins or binaries from unknown sources without Kyle's OK.
- **Security review** is required for any change that adds network access, accounts, leaderboards, API keys or tokens, or external hosting (Netlify, GitHub Pages, Spotify, any third-party API). Fix what it finds before shipping.
- **Shipping rhythm:**
  - Ship often: open a PR, CI must be green, then merge and publish the playable build.
  - Each ship note says what's new, what to test, what's still weak, and which of Kyle's notes it fixed. Keep it short and plain.
  - Keep the weak list (GAME_PLAN.md › "Weak list") and the handoff (docs/HANDOFF.md) current in the same PR as the code.

## Repo layout and build
- **Edit `src/` only, never `baldy.html` by hand.**
  - `src/page.html`, `src/style.css` and `src/js/NN_name.js` are concatenated in name order into one ES module, `baldy.html`.
  - `python3 tools/build.py` builds it. It also runs `node --check`, runs ESLint (if `tools/lint` is installed: `cd tools/lint && npm ci`) and regenerates **CODEMAP.md**.
  - Commit `src/`, `baldy.html` and `CODEMAP.md` together.
- **CODEMAP.md** lists every system: its file, key functions, state and settings. It is generated, so read it to find code.
- **Shared scope.** All `src/js` files share one scope:
  - A top-level `const`/`let` must live in an earlier file than any top-level code that uses it, or you get TDZ errors. `function` declarations hoist.
  - For a new system, add a new `NN_name.js` in the right slot. Settings register through `system()` in `50_systems.js`, so register settings for earlier files in a `50x`+ file.
- A `//` comment in the middle of a line swallows the rest of the line in the built module. Use `/* */` mid-line.
- `step()` runs only through `physFrame` at 240 Hz. Never call `step(dt)` with a frame dt.
- Never add another shadow-casting DirectionalLight. `16b` pairs the sun on map 0 with sunFar on map 1.
- `SK` (the ski type) is a derived copy, so compare `SK.id`.
- The rider is bound in an A-pose (v70). Shader rules on bind positions must count arms down to about 1.0 m at |x|>0.3.
- **Assets are all committed:**
  - DEM/forest/detail PNGs and `world/*`;
  - `rider/*`, `models/*`, `lift/*`, `park/*`, `car/*` (glTF as `.json` with an embedded base64 buffer, meshopt-compressed except the rider);
  - `tex/*` and `lines.json`.
- Blender sources live in `tools/blender/` (`make_rider.py`, `make_trees.py`, `make_textures.py`, …). Run them with `Blender -b -P tools/blender/<script>.py`. `tools/models/compress.mjs` handles meshopt compression.
- CREDITS.md lists data sources; keep it updated.

## Run and test
- **Play locally:** run `python3 -m http.server 8765` in the repo root and open `http://localhost:8765/baldy.html`. Add `?map=test` for the physics test map: lanes on keys 1-0, kickers S-XL, rails, cliffs.
- **Headless physics tests (Node, no GPU):**
  - Command: `MAP=test NODE_OPTIONS=--max-old-space-size=8000 node tests/node/run.mjs tests/node/<name>.mjs`.
  - With no `MAP`, it runs Baldy + Dollar. Run the full Baldy+Dollar `kicklanding` after any feel or physics change, because the test map alone once missed a Dollar regression.
  - three@0.160.0 must be available. CI does `npm pack three@0.160.0` and symlinks it into `tests/node/node_modules/three` and `npm/package`.
- **CI** (`.github/workflows/tests.yml`) runs on every push and PR:
  - the build with lint;
  - the test-map set: simpace, holdrot, staples, airspin, kicklanding, trickdepth, crash, skieject, coach, challenges, skitune;
  - Baldy+Dollar kicklanding, riderfit and lift_ride.
  - Merge only when it's green, and add new node tests to its list.
- **Real-GPU checks (Mac, Chrome via playwright-core;** `cd tools/mac-test && npm install`**):**
  - `node tools/mac-test/world.mjs <root> <outDir> '<script JSON>'` takes steps start/town/eval/snap/fps/ride/shot and reports fps and memory.
  - `trick_look.mjs <root> <out> sh|sp|ck|ckg` captures follow-cam frames of a shifty, flat spin or cork.
  - `pose_look.mjs`, `ride_fps.mjs`, `chair_look.mjs` and `pad_check.mjs` cover more cases.
  - `world.mjs` and `trick_look.mjs` serve the game with the live page's CSP (below).
  - The Mac throttles after long GPU runs, so A/B in one page. GPU timer queries are useless on Apple silicon.
- `window.__game` exposes test hooks: S, step, start, startLine, LINES, input, FEEL, H, rider, upd, updCam, CAM, TT, BUS, ED, townCar. `window.__shot={p,l}` overrides the camera. `window.__mix()` returns the loaded Blender rider.

## Publishing the playable build (needs a new home)
- Until now the live game was a **claude.ai artifact** (https://claude.ai/artifact/Qhw4JkrbDzpAU77BMj82ZK, the one live link since 12-04). That is Claude-hosted, and you can't update it.
- **You need your own static hosting.** Netlify or GitHub Pages work: serve the repo root as static files, with `baldy.html` as the page plus every asset directory listed above.
  - Run the security review first (see the rules).
  - A plain static host has no CSP problem. The game runs as-is from any static server.
- **CSP gotcha from the artifact:** its policy had no `data:` in connect-src, so GLTFLoader couldn't fetch the embedded base64 buffers and textures. Every model silently fell back to procedural ones there.
  - `24_lifts.js` fixes this with a `THREE.DefaultLoadingManager.setURLModifier` that turns `data:` URIs into `blob:` URLs. Keep it, unless every host you use allows `data:` fetches.
  - The artifact also blocked all third-party fetches and embeds. That's why Spotify, Draco and KTX2 never worked there. The meshopt decoder (inline wasm) works.
- After publishing, **check the live page itself**, not just your local build: the Character screen shows which rider loaded, and play-test the change with real key presses.

## Where things are (quick map; CODEMAP.md has everything)
- **Feel and physics:**
  - `36_state_feel` (S state, FEEL settings and migrations, `restartRun` and `respawn`), `37_sim_pace`, `38_physics` (grounded edge/grip/balance, kicker lips, air), `38b_speed_check`.
  - `38c_hold_rotate` (hold-to-rotate spins and flips, shifty), `39_air_landing` (takeoff, landing, carved off-axis `S.offK`).
  - `39b_trick_style` (trick names), `53_air_tricks` (cork tilt, trick body, shifty counter-twist), `62_rails`.
- **Rider:** `30_rider_model` (procedural fallback and skis), `31_rider_pose` (IK, grabs, shifty ski twist), `32_rider_mixamo` (Blender rider load and retarget), `34_cloth` (outfit motion, grab clearance), `40_body_pose` (fluid body, landing squash, root orientation), `28_skis`.
- **Cameras:** `44_cameras`, plus settings in `11_settings_world_cam`.
- **World:** `12_*` terrain data, `13_height` (H), `18_terrain_mesh`, `19_world_terrain`, `22_trees`/`22b_tree_models`, `23_rocks`, `24_lifts` (+ `gltfMod` loader), `25_towns` (towns, roads), `25b_ice_rink`, `17_dollar`, `14_park_kickers`, `14_superpipe`, `59_lift_ride`, `54_cars`, `56_bootpack`, `56b_skating`, `58_npc`, `58b_wildlife`.
- **UI:** `68_hud_minimap`, `69*` (challenges, coach, trick feed, saved spots), `74_input` (keys), `76_menu`, `78_settings` (start spots, `start()`), `80_menu_customizer`, `84_replay_photo`.
- **Editor (F4):** `60_editor_types`, `66_editor_core`, `67_editor_ghost_kick`, `69_editor_entities`.
- **Frame loop and init:** `82_loop_init`. Render setup and quality tiers: `16_render_setup`.

## Just shipped (2026-11-28, v76-v80)
- **v76:**
  - Sun Valley outdoor ice rink behind the Lodge. Take your skis off (B) and walk on to skate: W stride, A/D turn, S hockey stop, Shift sprint. It's on the start menu as "Ice rink".
  - Old saved outfit settings move onto the Blender rider once.
- **v77, steezier tricks:**
  - Single corks peak at about 64° (were 80°+). They lie over early and stay laid out, grabbed corks tuck tighter, and the head spots the landing.
  - New look tool: `trick_look.mjs`.
- **v78:** the Blender rider and all glTF models now load in the live artifact (the CSP `data:` fix above). Kyle had been seeing the procedural rider.
- **v79, shifty:** tap A or D in the air. The skis twist about 80° under a square body, hold, then come back. Holding the key past about 100° commits to a spin. Verified on the live page with real key presses.
- **v80:** R resets to the start of whatever you picked (start-menu spot, line, test lane, heli drop). Crashes and out-of-bounds still return you to the last safe spot.

## Kyle's notes (latest first) and status
- "when you press reset after starting a specific line … you start back at the top": **done, v80.**
- "shifty still doesn't work": **done, v79** (verified live).
- "the new character model … doesn't seem to be in": **done, v78** (CSP root cause).
- "make the corks and the shifties steezier, reference real tricks": **done, v77**. Kyle hasn't confirmed the feel yet.
- "hold on spotify": **on hold.** It would need its own hosting and a security review.
- Earlier (all done): sim pace, closer 3rd-person cam, more arms in first-person, carved off-axis 3s (stronger), arms clipping legs on grabs, tricks proportional to hold length (no locking onto 3/1/cork, constant acceleration, stall and resume with a slower restart), shifties, stronger speed bleed.
- Lodges: **waiting on Kyle's building photos.**

## Still weak (current)
- **Ice rink:**
  - no planar reflections in the ice;
  - the skating stride is procedural;
  - no other skaters yet;
  - the rink's position is approximate (there's no OSM footprint for it).
- **Shifty:**
  - Hips follow the skis only 25%, and the twist happens at the hip joint. Check that it looks natural in every camera.
  - Holding a spin key at takeoff gives a brief ski-lead before the spin commits.
- **Corks:** grab hand placement during corks is hard to read. The free arm's pole sticks straight out.
- **Performance:**
  - Dense forest drops to 54 fps in the worst cell (GTAO cost) on the Mac.
  - The first seconds after a teleport dip while terrain streams.
  - Now that the real models load on the live page, re-check Ultra fps live.
- Sagebrush was parked: it looked cartoonish, so try leaf cards.
- The long weak list is in GAME_PLAN.md › "Weak list". Many items there are already fixed, and are marked as such.

## Next steps (roadmap order)
1. Get the playable build hosted on your side (security review first). Re-verify on it: rider loads, shifty, reset, rink, 60 fps Ultra.
2. Valley life: more things to do in town after the rink (skaters on the rink, village activity), lodges once Kyle sends photos.
3. Dense-forest fps: AO cost in the worst cell. Try cheaper AO there, or parallax/impostor trees. Don't lower quality.
4. The rest of GAME_PLAN.md (physics first), clearing weak-list items with each ship.
- Deeper history: docs/HISTORY.md (per-version notes), docs/HANDOFF.md (workstream states), AUDIT.md (every ask from Kyle as a pass check), GAME_PLAN.md (roadmap, versions, weak list), docs/blender-assets.md (Blender checklist). CLAUDE.md holds the same rules, written for Claude.
