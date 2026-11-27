# Baldy Freeride: handoff

## Paste this to start (Kyle: copy everything in the box into a new chat with Claude)
```
I'm Kyle, and I'm building a ski game called Baldy Freeride. The code is in my GitHub repo kyleCoops62/baldy-freeride.
Before you do anything, read these three files in the repo: CLAUDE.md, CODEMAP.md and docs/HANDOFF.md. HANDOFF.md says where every part of the game stands and what's next.
Then keep working from the "what's next" lines in HANDOFF.md, starting with the first one that isn't done.
My rules:
- "always update it after you change something": after every change, rebuild with python3 tools/build.py and update the live game.
- "after you're done with something go through the weak points and then brute force till they're fixed"
- "Yes, merge them": merge your pull requests once the tests pass.
- "it's fine i'll check fps": I check the frame rate myself on my Mac.
- Never edit baldy.html by hand, only the files in src/.
- After each merge, update your line in docs/HANDOFF.md so the next Claude knows where things stand.
Tell me only when something goes live or when you're stuck.
```

## For the Claude reading this

Last updated 2026-11-26 (main at 746b10f + this file). Keep it current: every PR that changes a workstream also updates that workstream's line below (what's done, what's next), in the same PR.
Detail lives in GAME_PLAN.md (versions + Weak list), AUDIT.md, docs/blender-assets.md (Blender checklist), CLAUDE.md (where code is), CODEMAP.md (generated).

## Kyle's rules (his words)
- "always update it after you change something": republish the live game after every merge.
- "after you're done with something go through the weak points and then brute force till they're fixed"
- "Yes, merge them": merge each PR once its tests pass (rebase on main first; several sessions merge in parallel).
- "it's fine i'll check fps": fps checks are Kyle's, on his MacBook Air (60 fps Ultra target). Never lower quality for fps.
- Report to Kyle only when something goes live or blocks; keep messages short.
- No web photos/textures (photo sites are blocked here, Google Street View not allowed): model from what you know of the real place.

## How to build and publish
- Edit src/ only. `python3 tools/build.py` builds baldy.html (+ CODEMAP.md, syntax check). Never hand-edit baldy.html; keep each src file's first line.
- Tests: `MAP=test node --max-old-space-size=8000 tests/node/run.mjs tests/node/<name>.mjs` (also MAP=baldy), plus the plain-node tests in tests/*.mjs (run from a dir with npm/package = three 0.160).
- Live game = the claude.ai artifact https://claude.ai/artifact/XqXMXpAHfuhJAAUKacQFFF (Kyle's). Publish baldy.html as the page; send any changed asset (rider/*.json, lines.json, tex/, models/, lift/, park/, world/) in the files map at the same path. Repo: github.com/kyleCoops62/baldy-Freeride (private).
- Publishing: the live game was published by one cloud session after everyone's merges; that ended 11-27 (last publish: main 9b1dbde, PR 80). Now the session doing the work publishes after its own merge. If a publish is refused because another version is newer, pull main, rebuild, and only overwrite with Kyle's OK. Send changed assets in the files map (tex/*.jpg, tex/m_*.webp, rider/, lift/, park/, models/).
- Roadmap page: https://claude.ai/artifact/UhwMNc1T7RevkPd5zYLa9T

## Workstreams: where each stands, what's next
- Rider (Blender, tools/blender/make_rider.py -> rider/bf_rider.json): default rider, swinging jacket, natural face, helmet + goggles, straps on the jacket, clean jacket tail, pants seat under the jacket, thumbs round the pole grip, smooth glove cuffs. Snow sticks to the rider (v40, 50f_snow_stick): deep powder cakes boots, shins then thighs (face shots in deep fast turns), crashes pack snow on whatever side slid along the snow, snowfall settles on what faces up, and riding shakes it off (hard landings knock clumps off); granular clumps with a bump, Settings 'Rider · snow on the outfit'. Next: real cloth (motion is springs).
- Air tricks + rotation (53_air_tricks, 38_physics): realistic spin/flip rates (v29), one off-axis turn for corks/rodeos/misties, finish a beat early and spot the landing (v31), trick depth v37 (Left/Right names, double corks, style out of 10, rail switch-ups, 270 on, pop forgiveness). The body now shows the landing assist's tuck and open (Settings, Air tricks, shape), grabs keep the free arm relaxed, and a double cork stays off-axis between its two flips (dcFlow). Landing on a rail a little off square and popping or sliding out of a boardslide now ease the body instead of snapping (railCatch, railUnwind; a switch slide leaves switch). The last beat of a spin or flip now slows to a stop right on the finish about 0.1 s before touchdown (rotSettle), so 1080s and doubles land round and still instead of creeping 15° short. Grabs now really reach the ski: the body folds down to it (Settings, Air tricks, grabFold), tail and blunt grabs twist the shoulder back, the Blender hand goes to the ski itself instead of a point scaled to its arm (34_cloth), and the free arm stays at the side (riderfit checks the knuckles reach the ski). The grabbing hand's pole now points out and back, clear of the skis, instead of running through them (riderfit checks every grab). Left for air tricks: style polish checked by render (tools/blender, tests/node/airtricks.mjs DUMP=dir FRAMES=7); the free hand's pole and poles against the body in tucked flips are not checked yet; a cork-grab is still a little hard to read from behind; a 1080 thrown off a kicker too small for it still finishes late on purpose (lands 900); spin and flip rates not yet felt in a browser.
- Audit list (AUDIT.md + GAME_PLAN): done 1+3 frame rate and SMAA (v30), 2 sound (v30b), 4 locked 240 Hz physics + real crashes (v31b), 5 challenges/medals (v32), 6 snow spray (v33), 7 far shadows (v34), 8 lasting powder tracks (v36), 9 trick depth (v37); also slow-turn fix + speed check (v35). 10 life on the hill (v38). Second pass started 11-27: crash fling fix (v38b), playtest.mjs, coach tips + short key bar + full Controls list that follow your keys (v39), Half Dollar start on the slope (v39b), tips and medals hide behind the pause menu (v39c). Next: more weak spots from playtest on the Baldy map, menus.
- Textures + movable objects (docs/blender-assets.md is the checklist; tools/blender/make_textures.py bakes everything, `python3 -m pip install bpy` for headless Blender 5.3): done: map textures remade in Blender (snow, glint, corduroy, ripples, crust, rock, bark, water, needles, sky); tiling normals are .jpg 4:4:4 (lossy WebP put a line on every tile edge); boulders in Bald Mountain rock; lift towers, chairs, rails and boxes get Blender wear in model space (50f_detail_mats, tex/m_*.webp + mn_*.jpg, Settings > Graphics; not yet seen in a real browser). Editor (F4): every map tree and boulder, trees beyond the Baldy edge, and real lidar cliffs (click grabs ~270 m, Size to 560 m across) are movable, saved with edits. What's left, in order: 1) lift terminals (models/lift_terminal_*) and the wagon: rebake their node materials with bake_maps (make_terminal_*.py, make_wagon.py); 2) new Blender meshes for the lift tower and chair (only their surfaces are new); 3) town walls (replace the 8 photo-scan materials only if yours look at least as real), roofs, roads; 4) Blender models of the local trees (Douglas fir, lodgepole, subalpine fir, Engelmann spruce, aspen, cottonwood, snag, sagebrush); then the weak-spot pass. No web photos: model from what you know of Bald Mountain.
- 3D map (heli map, 70/72/73_heli_map*): detailed close-up tiles and trail-map runs, sharp in ~0.5 s coarse / ~1.4 s full with a background worker, smooth forest edges, flat run ends, overlapping runs merged. Next: heights + layers still on the main thread.
- Town homes (25_towns): done and merged (v27.9, PR #59, not yet published live): photo-scan walls, roof planner (L corners, angled wings), doors, porches, shop signs, decks, chimneys, garage doors + plowed driveways (ttDrivesG), standing-seam metal roofs, framed windows with sills/mullions, corner boards, night window glow + porch lamps, deeper house eaves, sliders in Settings > Towns; 53 MB GPU; tests/world/towndetail.mjs + townstream.mjs. Weak: details sit at +73% near tris (test limit 75%); night look and fps unseen on a real GPU. Next: real landmarks wait on photos from Kyle; some flat snow caps on odd wings.
- Lifts (24_lifts, 59_lift_ride): rideable, seated replays, flat graded station pads, Blender terminals, wait beside the line and step on (v28e), towers sized to the rope and raised where the snow came up under the chairs, rope rolls over each sheave train (v28f), chairs swing on their hangers (v28g), you stand up and glide off at the top with no camera cut (v28h). other skiers now stand up out of a crouch and leave at chair speed at the top (v28i). At the bottom they step onto the spot under their seats before the chair comes (v28j). They ride the gondola too (v28k). Gondola cabins creep through the stations (v28l). Skiers sink into a crouch as their chair comes (v28m). LIFT LIST FINISHED (11-27, v28m): every item from the lift weak-spot pass is merged; nothing open. Needs a browser check on Kyle's Mac (boarding, getting off, swing, towers, gondola stations, fps). Not play-tested in a browser yet (Kyle checks fps).

## Known risks
- Shaders (far shadows' patched lights_fragment_begin, heli map masked shaders, snow, town) are checked headless and with glslangValidator, not yet in a real browser on a real GPU.
- The 3D map's bake worker is a Blob-URL Worker: unknown whether the live artifact page allows it. If not, it falls back to the slower main-thread path (about 2.7 s to sharp).
- Cloud sessions can't measure real fps; the Mac checks are Kyle's.
- Several sessions merge at once: rebase before every merge, rebuild baldy.html and CODEMAP.md on conflicts (never hand-merge them).
