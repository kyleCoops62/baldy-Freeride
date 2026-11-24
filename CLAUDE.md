# CLAUDE.md (Baldy Freeride)
1st: read GAME_PLAN.md. After each milestone: update its D/P/T statuses. Don't reread chat history.
Artifact: https://claude.ai/artifact/XqXMXpAHfuhJAAUKacQFFF (publish baldy.html + files map below).
## Files (this dir = published set)
- baldy.html: whole game, one module. Sections (grep these): `// ---------- physics` step()/takeoff()/land()/scoreAir(); `FEEL_DEF` tune config (` or F2 panel, localStorage baldy.feel); `fluidBody` body springs; `poseRider` proc IK pose; `your character` Mixamo load/outfit/driveMix retarget; `buildRider` proc rider (skis/boots/poles/helmet parts); `updateCamera`; `buildMap`/heli map (HV, zoomAt); `loadDEM` data; `QUALITY` tiers; `readInput` keys; `frame` loop (timeK slow-mo).
- baldy.png (DEM R*256+G dm, B tree cover), detail.png, features.png, sat.jpg, lines.json, rider/rider.json+tex (artifact can't serve .glb: convert glb->gltf json w/ base64 buffer), tex/*.webp, tex/sky_rgbe.png.
- tools/: fbxparse.py + fbx2glb.py (FBX6/7 binary -> glb; args: src out meshes texsize), features.py, lines.py, s2fetch.py, fetch_dem.py.
- CREDITS.md: keep updated (USGS 3DEP via AWS terrain tiles, ESA WorldCover, Copernicus Sentinel-2, OSM/Overture, CC0 textures, Mixamo character).
## Test (cloud)
- serve dir on :8765 (python3 -m http.server); Playwright + swiftshader; route three@0.160.0 build + examples/jsm/** to `npm pack three@0.160.0` copy; stub fonts.googleapis.
- window.__game exposes S, step, start, startLine, LINES, input, FEEL, H, rider, upd(updateSkier), updCam, openHeli, zoomAt. window.__shot={p,l} overrides camera.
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
