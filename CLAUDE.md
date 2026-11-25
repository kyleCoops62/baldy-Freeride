# CLAUDE.md (Baldy Freeride)
1st: read GAME_PLAN.md. After each milestone: update its D/P/T statuses. Don't reread chat history.
Artifact: https://claude.ai/artifact/XqXMXpAHfuhJAAUKacQFFF (publish baldy.html + files map below).
## Source layout (Kyle 11-24: modular, never rely on memory for where things are)
- EDIT src/, NEVER baldy.html by hand. `python3 tools/build.py` concatenates src/page.html + src/style.css + src/js/NN_*.js (name order) into baldy.html (one ES module, shared scope), runs node --check, and regenerates CODEMAP.md (every file's functions/state/settings). Commit src/, baldy.html and CODEMAP.md together.
- If a branch (e.g. the Mac perf branch) patched baldy.html directly: apply the patch to a fresh build, then `python3 tools/unbuild.py` maps it back into src/ (by each file's first line), then build.py. Keep each src file's first line unchanged.
- Ownership: Mac session = perf to 60 fps Ultra, real-hardware QA (tools/mac-test), lidar/Blender assets; cloud = feel, physics, cameras, features, roadmap, this map. Prefer editing src/ on both sides.
- Order rule: files share one scope. `function` declarations work anywhere; a top-level const/let must sit in an earlier file than any top-level code that uses it (TDZ). New system = new NN_name.js in the right slot (leave gaps of 2).
- Where to change things (see CODEMAP.md for the full list):
  - Feel / physics: 36_state_feel (S state, FEEL_DEF settings + migrations, FEEL_UI rows), 38_physics (step, takeoff, land, scoreAir, predictLand, awardTrick), 62_rails (railTry/railStep/railOff).
  - Body + pose: 40_body_pose (fluidBody springs, updateSkier), 30_rider_model (buildRider proc parts, poseRider IK, skis/boots/bindings, R.feet/R.bind), 32_rider_mixamo (Mixamo load, outfit, driveMix retarget), 34_cloth (CLOTH settings, clothShader, clothStep), 28_skis (ski types SK).
  - Cameras: 44_cameras (updateCamera chase incl. big-air pull-in, helmetCam chest mount), settings in 11_settings_world_cam (CAM_DEF, TER_DEF, WORLD_DEF).
  - Rocks: 23_rocks (Blender boulders models/rock_a..e + LOD1, procedural fallback, rockSnow shader, 256 m chunk LOD via updateRocks).
  - Snow/terrain: 12_terrain_data (DEM, POW, GROOM, moguls), 13_height (H/Hb/normalAt), 18_terrain_mesh (terrain mesh, textures, patch), 20_tracks, 42_spray, 22_trees.
  - Park/editor: 14_park_kickers (legacy KICK), 60_editor_types (ED_TYPES), 64_rail_gardens (seedRails), 66_editor_core (state/undo/export, picking, sculpt, ghost preview, edLoad).
  - World: 24_lifts (+Blender tower/chair models), 52_world_career, 54_cars, 56_bootpack (bootStep, bootWalkPose walk cycle, back skis), 58_npc (NPC + near full-rider pool).
  - UI: 68_hud_minimap, 70/72 heli maps, 74_input (keys), 76_menu, 78_settings (Settings UI, groups, presets), 80_menu_customizer, 10_ui_sun.
  - Frame + boot: 82_loop_init (frame loop, slow-mo, init, window.__game test hooks), 16_render_setup (QUALITY tiers, post, sky), 50_systems (system()/SYS/BUS/sysStore).
## Published files (this dir = published set)
- baldy.html (built), baldy.png (DEM R*256+G dm, B tree cover), detail.png, features.png, sat.jpg, lines.json, rider/rider.json+tex, car/*.json, lift/*.json, park/*.json, models/*.json (Blender hero models from tools/blender, each with _lod1) (artifact can't serve .glb/.gltf: publish glTF as .json with base64 buffer), tex/*.webp, tex/sky_rgbe.png. New asset dirs must be added to the Artifact files map.
- tools/blender/: bf_common.py (PBR texture gen, bevel, glTF+json export, LOD1, preview) + make_*.py per model; run on the Mac with ~/Applications/Blender.app/Contents/MacOS/Blender.
- tools/: build.py, codemap.py, fbxparse.py + fbx2glb.py (FBX -> glb), features.py, lines.py, s2fetch.py, fetch_dem.py.
- CREDITS.md: keep updated (USGS 3DEP via AWS terrain tiles, ESA WorldCover, Copernicus Sentinel-2, OSM/Overture, CC0 textures, Mixamo character, own Blender models).
- AUDIT.md: every ask from Kyle as a pass check with status. GAME_PLAN.md: roadmap, versions, weak list.
## Test (cloud)
- serve dir on :8765 (python3 -m http.server); Playwright + swiftshader; route three@0.160.0 build + examples/jsm/** to `npm pack three@0.160.0` copy; stub fonts.googleapis.
- window.__game exposes S, step, start, startLine, LINES, input, FEEL, H, rider, upd(updateSkier), updCam, openHeli, zoomAt. window.__shot={p,l} overrides camera.
- tests/: anum.js (numeric audit: carve, edge change, pole, spins, revert, landing squash, powder, camera), acap.js (regression screenshots, `node acap.js name1,name2` for a subset), kick2.js (`shots|num idx back|front|spin N skipSec` kicker sequence), bootwalk.js, lenscheck.js (raycast: nothing within 6 cm of chest cam lens through spins/flips), sheet.py (contact sheet). Run from a dir containing the built game served on :8765, npm/package (three 0.160), cap/ and strip/.
- Never run downloaded binaries. jsdelivr blocked in sandbox (hence routing).
## Rules
fluid+fun first; max quality default; keyboard primary; original art/names; confirm before irreversible actions.
## Weak list (Kyle rule 11-24)
Keep GAME_PLAN.md "## Weak list" current: every ship's "still weak" items go there. Each ship fixes some of them before/alongside new features and says which were fixed.
## Quality loop (Kyle 11-24: "check your work, brute force fix until it works, time doesn't matter")
1. Before building, write 3-6 concrete pass checks (e.g. arms fully visible in helmet cam through a 720, nothing floats >5 cm, 60 fps on Mac max).
2. Build. 3. Verify for real: headless Playwright or Mac; screenshots from several angles/situations (ground, air, landing, crash, every cam), log numbers (fps, ground offset, rotation rates), compare to reference videos.
4. Critique harshly as Kyle would; pass/fail each check. 5. Fail or weak -> fix root cause, back to 3. Switch approach after repeated failures (Blender asset, different technique) instead of stopping.
6. Regression: feel test course + helmet cam, park jumps, car, bootpack, powder. 7. Ship note: new, what was checked (before/after shots), weak-list fixes, truly unsolved + why. Don't ship weak items more iterations could fix.
