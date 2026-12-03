# CLAUDE.md (Baldy Freeride)
1st: read GAME_PLAN.md. After each milestone: update its D/P/T statuses. Don't reread chat history.
Handoff: docs/HANDOFF.md = state of every workstream + Kyle's rules + a paste-in start prompt. Every PR updates its workstream's line there (same PR).
Artifact: https://claude.ai/artifact/QcsdZLxnJhyMZ2HemfEFo2 (publish baldy.html + files map below).
## Run these first (tools/loop.py: unattended drivers, logs in .loop/, stdout = short summary)
- `python3 tools/loop.py build` (build + lint) · `feel [--scen blue,carve,pow,cliffs] [--cams chase,film] [--before HEAD|origin/main] [--set '{"k":v}'] [--tag t]` (real Chrome Ultra: ride before+after, score vs tools/feel/targets.json, before/after sheets) · `tests [--only a,b]` (headless regression set in parallel + Baldy/Dollar kicklanding) · `docs` (CODEMAP/handoff consistency) · `shipnote` (skeleton -> .loop/shipnote.md) · `all`.
- Read the summaries, not the logs; open a log only for a FAIL. Mechanical follow-ups (reports, sheets review, docs drafts) go to AI HQ as scripted jobs.
## Source layout (Kyle 11-24: modular, never rely on memory for where things are)
- EDIT src/, NEVER baldy.html by hand. `python3 tools/build.py` concatenates src/page.html + src/style.css + src/js/NN_*.js (name order) into baldy.html (one ES module, shared scope), runs node --check, and regenerates CODEMAP.md (every file's functions/state/settings). Commit src/, baldy.html and CODEMAP.md together.
- If a branch (e.g. the Mac perf branch) patched baldy.html directly: apply the patch to a fresh build, then `python3 tools/unbuild.py` maps it back into src/ (by each file's first line), then build.py. Keep each src file's first line unchanged.
- Ownership: Mac session = perf to 60 fps Ultra, real-hardware QA (tools/mac-test), lidar/Blender assets; cloud = feel, physics, cameras, features, roadmap, this map. Prefer editing src/ on both sides.
- Order rule: files share one scope. `function` declarations work anywhere; a top-level const/let must sit in an earlier file than any top-level code that uses it (TDZ). New system = new NN_name.js in the right slot (leave gaps of 2).
- Where to change things (see CODEMAP.md for the full list):
  - Feel / physics: 36_state_feel (S state, FEEL_DEF settings + migrations, FEEL_UI rows), 38_physics (step: grounded edge/grip/balance, ski-footprint normal FEEL.foot, kicker lip launch via kickRampAt + rampFoot, crest hops + legsReach; air rotation + landing assist), 39_air_landing (predictLand, airFollowStep natural air pitch, takeoff wind-up, land judging/squash/hop ride-out, scoreAir, awardTrick), 62_rails (railTry/railStep/railOff).
  - Body + pose: 40_body_pose (fluidBody springs, landing squash envelope, updateSkier), 30_rider_model (materials, buildRider proc parts, skis/boots/bindings, R.feet/R.bind), 31_rider_pose (poseRider IK, grabs, walk arms), 32_rider_mixamo (Mixamo load, outfit, driveMix retarget), 34_cloth (CLOTH settings, clothShader, clothStep), 28_skis (ski types SK).
  - Cameras: 44_cameras (updateCamera chase incl. big-air pull-in, helmetCam chest mount incl. CAM.crouchUp tilt), settings in 11_settings_world_cam (CAM_DEF, TER_DEF, WORLD_DEF).
  - Rocks: 23_rocks (Blender boulders models/rock_a..e + LOD1 from tools/blender/make_rocks.py, Bald Mountain argillite/quartzite texture MT.rock_local, procedural fallback, rockSnow shader, 256 m chunk LOD via updateRocks).
  - Map textures: tools/blender/make_textures.py [name] bakes tex/n_snow, snow_glint, n_cord, n_ripple, n_crust, n_rock, n_bark, n_water (normals are .jpg 4:4:4: lossy WebP seams at tile edges), needles (species strips), sky_rgbe, and paint/metal/concrete/hdpe/pad = tex/m_*.webp + mn_*.jpg, the lift and park wear that 50f_detail_mats lays on in model space (triplanar, by glTF material name; tests/node/detailmats.mjs); bake_maps() gives the hero models node-baked materials; look_textures.py = Cycles look check. Cloud: python3 -m pip install bpy; BF_ENGINE=CYCLES for model previews (no GPU). Checklist: docs/blender-assets.md.
  - Snow/terrain: 12_terrain_data (DEM, POW, GROOM, moguls), 13_height (H/Hb/normalAt), 18_terrain_mesh (terrain mesh, textures, patch), 20_tracks, 42_spray, 22_trees.
  - Park/editor: 14_park_kickers (legacy KICK, kickerProfile, kickCut landing dims K.r/Ls/Lb/cut/Lr/le, kickRampAt), 60_editor_types (ED_TYPES, kickAutoRun, edDims, edObjH), 64_rail_gardens (seedRails), 66_editor_core (state/undo/export, picking, sculpt, panel), 67_editor_ghost_kick (ghost preview, edLoad, edSpeedCheck, kickSweet auto sweet-spot speed, edLip).
  - Editor entities: 69_editor_entities. Map trees/boulders stay instanced; clicking one gives a stand-in selection {t:'scat',ref} and overrides on the instance (dx,dz,dyaw,s,del) keyed by the map position (t.ox/oz, rk.ox/oz), saved as edState().scat, rewritten by treeWrite/rockWrite (22/23). Lidar cliffs: editor type 'relief' (grab tool): reliefGrab floods the steep/rocky cells round the click, reliefData = lidar minus a membrane fill pinned at 0.85 r; reliefH is added in Hb() (13_height, Hb0 = bare DEM) and reliefRock in ROCKM (12), so physics, patch, far terrain and rock texture all follow; reliefFar rebuilds far nodes and reseats trees/boulders. H() adds reliefH once itself (Hb0+rl) and shifts the graded flats (CT.h, RD.h, PAD.h/cap/fcap) by it, so a road or pad under a dropped cliff rides on it instead of cutting a wall. Auto grab reach RLF_REACH 110 m, Size slider to 280 m (SOR ω picked from the grid size). World trees (outside the box, 22 worldTreeChunk): key 'w'+ox_oz, overrides in SCAT.world survive the chunk being freed, scatWorldChunk applies them when it streams back, SCAT.wlive = the loaded ones (nearWorldTree checks them for trees moved across a chunk edge). Test: tests/node/entities.mjs.
  - Physics test map: 15_testmap (tmMarkers lane poles/signs, TESTMAP flag from ?map=test or localStorage baldy.map; TM lanes in pitch order, tmH height, buildTestWorld fills every terrain layer, tmGo lane start, tmSeed kickers/rails/cliffs as editor objects saved under baldy.edits.test+TM.ver). Menu button go-test; keys 1-0 = lanes.
  - World: 24_lifts (+Blender tower/chair models; chairs loop round the bullwheels), 59_lift_ride (ride lifts: L load/leave line, T skip, seat pose, lift cams, NPC lift lines; LIFTF settings group Lifts), 52_world_career, 54_cars, 56_bootpack (bootStep, bootWalkPose walk cycle, back skis), 58_npc (NPC + near full-rider pool).
  - UI: 68_hud_minimap, 70/72 heli maps, 74_input (keys), 76_menu, 78_settings (Settings UI, groups, presets), 80_menu_customizer, 10_ui_sun.
  - Frame + boot: 82_loop_init (frame loop, slow-mo, init, window.__game test hooks), 16_render_setup (QUALITY tiers, post, sky), 50_systems (system()/SYS/BUS/sysStore). 53_air_tricks (air trick rotation + body: trickStep/airBody/airPivot/airHead, Settings 'Air tricks', replay slots 32-49).
## Published files (this dir = published set)
- baldy.html (built), baldy.png (DEM R*256+G dm, B tree cover), detail.png, forest.png (4 m conifer canopy from NAIP aerial photo, groomers forced open; tools/forest/make_forest.mjs), features.png, sat.jpg, lines.json, rider/rider.json+tex, rider/bf_rider.json (Blender rider, default), car/*.json, lift/*.json, park/*.json, models/*.json (Blender hero models from tools/blender, each with _lod1) (artifact can't serve .glb/.gltf: publish glTF as .json with base64 buffer), tex/*.webp, tex/sky_rgbe.png. New asset dirs must be added to the Artifact files map.
- tools/blender/: bf_common.py (PBR texture gen, bevel, glTF+json export, LOD1, preview) + make_*.py per model; run on the Mac with ~/Applications/Blender.app/Contents/MacOS/Blender.
- tools/: build.py, codemap.py, fbxparse.py + fbx2glb.py (FBX -> glb), features.py, lines.py, s2fetch.py, fetch_dem.py.
- CREDITS.md: keep updated (USGS 3DEP via AWS terrain tiles, ESA WorldCover, Copernicus Sentinel-2, OSM/Overture, CC0 textures, Mixamo character, own Blender models).
- AUDIT.md: every ask from Kyle as a pass check with status. GAME_PLAN.md: roadmap, versions, weak list.
## Test (cloud)
- serve dir on :8765 (python3 -m http.server); Playwright + swiftshader; route three@0.160.0 build + examples/jsm/** to `npm pack three@0.160.0` copy; stub fonts.googleapis.
- window.__game exposes S, step, start, startLine, LINES, input, FEEL, H, rider, upd(updateSkier), updCam, openHeli, zoomAt. window.__shot={p,l} overrides camera.
- Tune physics on the TEST MAP first (fast load, every surface): tests/lanes.js [foot] [lanes] (crash/speed/air per lane, carve + centred straight), kickland.js test|baldy (takeoff u vs lip, landing u vs knuckle zone, pop/no pop), landcurve.js (landing crouch curve), hclanding.js [drop] (chest cam through a powder landing), testmapcap.js (lane screenshots). Then confirm on Baldy.
- tests/: anum.js (numeric audit: carve, edge change, pole, spins, revert, landing squash, powder, camera), acap.js (regression screenshots, `node acap.js name1,name2` for a subset), kick2.js (`shots|num idx back|front|spin N skipSec` kicker sequence), bootwalk.js, lenscheck.js (raycast: nothing within 6 cm of chest cam lens through spins/flips), sheet.py (contact sheet). Run from a dir containing the built game served on :8765, npm/package (three 0.160), cap/ and strip/.
- No browser in the cloud box? tests/node/run.mjs runs the built game headless in Node (DOM/WebGL stubbed, physics + drawn skier pose only; any map: MAP=test for the test map, no MAP for Baldy + Dollar, ~85 s for all 10 real kickers; needs --max-old-space-size=8000). Setup + usage in its header; tests/node/kicklanding.mjs (every test kicker x pop x spin: landing spot, EFH, ski penetration, PASS/FAIL), airspin.mjs (spin/flip rates per kicker x input vs real freeski rates), carvecontact.mjs.
- Never run downloaded binaries. jsdelivr blocked in sandbox (hence routing).
## Rules
fluid+fun first; max quality default; keyboard primary; original art/names; confirm before irreversible actions.
## Weak list (Kyle rule 11-24)
Keep GAME_PLAN.md "## Weak list" current: every ship's "still weak" items go there. Each ship fixes some of them before/alongside new features and says which were fixed.
## Quality loop (Kyle 11-24: "check your work, brute force fix until it works, time doesn't matter")
1. Before building, write 3-6 concrete pass checks (e.g. arms fully visible in helmet cam through a 720, nothing floats >5 cm, 60 fps on Mac max).
2. Build. 3. Verify for real: headless Playwright or Mac; screenshots from several angles/situations (ground, air, landing, crash, every cam), log numbers (fps, ground offset, rotation rates), compare to reference videos.
4. Critique harshly as Kyle would; pass/fail each check. 5. Fail or weak -> fix root cause, back to 3. Switch approach after repeated failures (Blender asset, different technique) instead of stopping.
6. Regression: feel test course + helmet cam, park jumps, car, bootpack, powder. 6b. Second review pass (Kyle 11-25): before shipping, re-check every changed thing against the standards (AUDIT.md checks, reference videos, every camera) as a separate pass; physics are reworked on the test map until they match the videos, not just close.
7. Ship note: new, what was checked (before/after shots), weak-list fixes, truly unsolved + why. Don't ship weak items more iterations could fix.

## Workflow (Kyle 11-25 "ultimate prompt", mirrored from project instructions)
Read CLAUDE.md + GAME_PLAN.md (weak list, handoff) and only the src files CODEMAP points to; never read baldy.html or old chat. Per change: pass checks -> build -> measure on the test map (numbers + screenshots from every camera) -> harsh critique -> root-cause fix -> regression (anum, kickland, lanes, lenscheck, Baldy captures) -> second review pass -> ship (link, new, what to test, still weak, which Kyle notes/weak items fixed). Every tuned number is a setting. Keep Kyle's notes in the roadmap doc (artifact UhwMNc1T7RevkPd5zYLa9T).
## Security review (Kyle 11-28)
Run /security-review on any change that adds network access, accounts, leaderboards, API keys or tokens, or external hosting (Netlify, GitHub Pages, Spotify, any third-party API) before it ships, and fix what it finds. The live game is a claude.ai artifact: its CSP blocks everything but cdnjs/jsdelivr/unpkg scripts, so such features need their own hosting first.

## Pitfalls (each cost a session before)
- A `//` comment in the middle of a line swallows the rest of the line in the built module: use `/* */` for notes mid-line.
- Top-level const/let must be defined in an earlier src file than any top-level code that uses it (TDZ); function declarations hoist. system() lives in 50_systems: register settings for earlier files in a 50x file.
- step() only runs through physFrame at PHYSL.hz (240): never call step(dt) with a frame dt.
- Never add another shadow-casting DirectionalLight (16b pairs sun = map 0, sunFar = map 1).
- SK is a derived copy (28 skiTune): compare SK.id, never SK===SKIS.x.
- The rider is bound in an A-pose (v70): bind-position rules in shaders must count arms down to ~1.0 m at |x|>0.3 as arm.
- After any feel/physics change run the full Baldy+Dollar kicker test (no MAP, ~2 min): the test map alone missed a Dollar regression.
- Wall/world shots: a camera 12 m from a big building's centre can sit inside it (walls are one-sided).
- The Mac throttles after long GPU runs: A/B in one page, or wait; GPU timer queries are useless on Apple silicon (every pass reads the same).

- The live artifact's CSP has no data: in connect-src: GLTFLoader can't fetch embedded base64 buffers/textures there (24 gltfMod's URL modifier turns them into blob: URLs). tools/mac-test/world.mjs and trick_look.mjs serve with the same CSP: check model loads there, not only without CSP.

## Testing on the Mac (tools/mac-test, real Chrome, Ultra)
world.mjs <root> <outDir> <script.json> (start/town/eval/snap/fps/ride), pose_look.mjs (rider stills), ride_fps.mjs, chair_look.mjs, pad_check.mjs. Headless physics: tests/node/run.mjs (MAP=test for the test map). Blender: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/<script>.py.

## Dev hooks + lint (11-28)
- .claude/settings.json: a PostToolUse hook (tools/hooks/build_after_src_edit.sh) rebuilds after any Edit/Write under src/ and shows the build error (exit 2). Edits made through Bash don't trigger it: run build.py yourself.
- tools/build.py runs ESLint (tools/lint: no-undef + same-scope use-before-define for the TDZ pitfall) when installed: cd tools/lint && npm install. Errors print as src file:line. Window globals the code reads bare are listed in tools/lint/eslint.config.mjs.
## CI
.github/workflows/tests.yml runs the build and the headless tests (test map set, Baldy+Dollar kickers, riderfit, lift_ride) on every push and PR. Merge only when it's green; add new node tests to its list.

## Handoff
State of every workstream, Kyle's rules and what's next: docs/HANDOFF.md (update its line in the same PR). Per-version history: docs/HISTORY.md. Every system's file, functions and settings: CODEMAP.md (regenerated by build.py).
