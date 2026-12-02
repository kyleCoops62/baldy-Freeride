# Baldy Freeride: GAME_PLAN (source of truth, terse, for Claude)
Vision: best free-roam big-mtn ski game, Bald Mtn Sun Valley ID, real data. Browser 3D (three.js 0.160). Jibbers-like body-driven feel + Steep-like realism. Original name/art/chars. For Kyle + friends, keyboard primary, max quality default (heavy code OK, optimize later).
TOP RULE: fluid + fun first. RULE 2 (Kyle 11-23): every constant I tune gets a player setting (snow type/depth/amount, physics, world, weather, light, NPC, visuals, audio), grouped menus + search + reset per setting/group + presets. Realism vs fun conflict -> fun. Check every change.
Status keys: D=done P=partial T=todo. Update after each milestone; don't reread chat.

## Physics/feel (top prio)
- D spring-damper body (fluidBody(): crouch/fore/lean/twist/sway/arms springs; FEEL bodyK/bodyD)
- D carve: sidecut+balance radius, v11 momentum redirect on carve (no scrub), softer lean release, body leads skis, carveFlow 6, end-of-turn drift (FEEL.drift), traverse edge hold, forgiving balance (wipeTol/wipeTime)
- D real drag ½ρCdA v², altitude ρ, no caps
- D powder sink/plane/plow/soft land/tip dive/crust, floaty shallow sink (v9); T snow conditions picked in menu only (Kyle 11-23: no auto daily change)
- D skis: 4 types (SKIS); D v71 adjustable length (±15 cm) + flex (soft..stiff) in Character > Skis (skiTune: radius ∝ length, swing weight ~1/L^1.5, stability, grip, pop, forgiveness; tests/node/skitune.mjs)
- D pole push (E, double-pole), revert (Q), slow time (hold F, FEEL.slowmo 0.48; v11 energy meter S.slowE drains slowLen s, refills slowRecharge s, tricks refill total/2500); carve yaw-rate filter (FEEL.carveFlow, drift 1.3) v10
- T crashes: keep current forgiving-on-feet behavior; ragdoll only on real mistakes (Kyle 11-23)
- D ragdoll crash (v31b/v51) + D v72 ejected skis (61b_ski_eject: bindings release on hard tumbling impacts, loose skis tumble, slide and brake; 'Yard sale!'); D v73 skippable slow-mo crash replay (84: auto after big crashes, 0.5x trackside, any key skips) (setting to disable)
- D 2nd-order lean smoothing (FEEL.inSmooth), camera offset spring (FEEL.camLag)
## Tricks
- D spins (wind-up Space+A/D, late pop), flips (fore/aft), air tuck (tap Space again in air: faster spin, instant grab; grab no longer slows spin v11; untucked grab ramps slow, must time), grabs, butters, switch takeoff naming
- D rotation/landing assist (predictLand, spin/flip target nudge, spotting slerp; FEEL.assist)
- D v26i true corks: spin + S at the lip = cork, spin + W = bio; the spin axis leans over mid-air (FEEL.corkTilt 40°) and stands up for the landing so every 180 lands on your feet (tests/cork.js: 6/6 land, Cork 540-1080, Bio 720-1080); T presses, rails+boxes (bottom of College, top at Saddle per real trail map)
- D v29 air trick animation (53_air_tricks): rodeos/misties as one off-axis rotation (no more 60° sideways landings), corks lie over, body turns about the hips, head/shoulders lead, tuck shows the spin timing, grabs held and released, spotting, opening up. (v31: rotations now finish 0.2 s early and the rider opens up and spots the landing, 0-3° off the snow 0.12 s out.) Weak: no grab-tweak variety yet
- D v74 HUD trick feed (69c_trick_feed: name, style /10, points under the minimap, live combo header; only big tricks flash centre, TFEED settings in HUD)
## Terrain
- D DEM 512² (baldy.png), detail.png 4m, features.png (sat rock, feature height, snow type), sat.jpg Sentinel-2, lines.json (101 OSM runs, 13 classic lines), run signs, cornices/pillows/spines/lips, windpack/sastrugi
- P every run as accurate as possible (OSM+DEM; no true lidar access, USGS TNM blocked)
- P Dollar Mtn (D v25: 3DEP DEM map, 3 big jumps, small line, rails, jump customizer; D v28: lifts ridable; T: lodge; D v75 Half Dollar beginner park (flat box, 0.8 m kicker, rainbow box, 1.1 m kicker on 7-10° Graduation slope, 45 m off the big line); D v27f superpipe)
- D (v27) far scenery M2 (Kyle 11-23, 11-25 "one big map"): extend map to whole Wood River Valley (topo DEM + Sentinel-2): Ketchum, Sun Valley, Hailey, Bellevue towns; lodges (River Run, Warm Springs, Roundhouse, Seattle Ridge, Lookout) modeled from satellite footprints
- T valley scope (Kyle 11-23): towns walkable up close w/ lots of detail + enterable shops (gear/clothing tied to customizer), NPC townspeople, things to do; lodges walkable interiors (Roundhouse, Seattle Ridge, Warm Springs, River Run, Lookout); backcountry hills around valley skiable
- D v12 park: KICK S/M/L/XL tabletops (kickerProfile), crisp 20cm kicker meshes (buildKickers; patch subtracts parkH), speed-check run-ins (parkCheck, K.vIn) so pop lands sweet spot; corridor trees cleared. D v80 park line: jib pairs (box + rail) beside each landing (PARKJIB, ED.parkJib). Was: P rework (Kyle 11-23): mix of sizes S..XL, real kickers (shaped ramp, sharp lip, flat deck/knuckle, steep landing), never bumps; same rule for Dollar. T rails/boxes
- T bootpack: B toggles skis off/on, walk/hike, skis animate onto back, poles+legs hiking anim
## World
- D v26a day/night real sun (51_sky_weather: solar path for Sun Valley, twilight dome, moon, stars), night groomer lamps + lift tower lamps + headlamp, weather presets + snowfall + auto weather (Settings: Time of day / Weather / Night)
- P tracks (patch); T persist all day, storms refill + fresh snow
- D v28 ride every lift real-time (L at the loading spot, A/D look around, seat view in helmet/first person, T skips to the top, ski off at the top); NPC skiers queue, ride and get off (light lift lines); teleport stays (heli drop D)
## Camera/UI
- D v13 UI skin 'lift ticket + trail sign': Alfa Slab One/Archivo/DM Mono, navy+gold+red on cream paper, hard ink shadows, topo bg, original drawn sun (#sunsvg; player can swap own image, localStorage baldy.sun; never publish resort logo), ticket home left + snow report board right, trail-sign icons (k-dd/d/b/g/p/h), key hint chips bottom-left (K toggles, auto-hide 20s)
- D v13 Settings screen (settingsList registry: FEEL groups, WORLD powDepth/crust/friction/gravity live, TER terrain build params apply on Rebuild=reload, View fov/view dist live, Park per-kicker lip/ang/gap/vIn live via rebuildPark); search, per-row + group reset, presets. Add every new constant here.
- D v14 C cycles third/helmet cam/eye FP (camMode). Helmet cam = chest mount in body frame (helmetCam(): CAM fov/fisheye/pitch/roll/shake/stiff/up/fwd, FISH ShaderPass barrel, pack+straps on layer 3 hidden), turn pole plants (B.tp, FEEL.plant/plantTime), wind/snow/helmet-buffet WebAudio (AUD), V records webm -> downloads capability (artifact declares downloads). Ref video = Kyle's Shredbound clip (shots/ref_keyframes.jpg). Kyle: fisheye milder default. v16: air view floats above/behind steadied on travel (CAM.airSteady/airPitch/airUp/airBack, hcAir), near clip CAM.near hides shoulders; signs = 2-post boards sunk 1.2 m (no sprite); spins/flips easier (air ctl 2.7/2.9, caps 3.6/3.9, windUp 5.3, flipUp 6.6).
- T drone, replay/photo
- D Start/Character menu, customizer (styles/colors, localStorage baldy.rider); D v26k remappable keys (menu → Controls: 20 actions, any key, reset; translation layer in 09_keymap.js so every system keeps its default code)
- D gauge speedometer (v11 clear, no box, U/menu toggle baldy.speedo) + heading-up minimap; heli map full-screen v11 (only 3D/2D + Cancel buttons, M sat toggle); D 3D heli map v9 (renderHeli3D: orbit/zoom/pan, topo|sat drape, overlay runs/lifts/cliffs, HTML labels declutter+occlusion, click drop; 2D fallback)
- D v77 saved spots (69d_fav_spots: pause menu 'Save this spot', Start > Your spots, x to remove) + best scores (69_challenges); D v76 pause freezes everything (82 loop dt=0 while paused; snowfall, auto weather, river flow too); D snow sticking to rider (v40)
## Visuals/audio
- P rider v10 (11-26): original Blender rider rider/bf_rider.json (tools/blender/make_rider.py, pip bpy headless: sculpted body, rig with the Mixamo bone names, jacket + pants draped with Blender cloth, skinned, 24 hem bones). Long jacket = the draped mesh + jacket tail chains (34_cloth tailStep: 8 two-link pendulums, inertia/gravity/wind, spin flare, thigh/belly collision; CLOTH.tail/tailStiff/tailDamp); other styles still use mixOutfit shells. Kyle's uploaded Remy kept: Settings Cloth > Rider model 0. v10b (11-26): modelled face (eyelids, iris/pupil eyes, nose, lips, ears, painted hair/brows/lips via vertex colours, MAT.skinV), modelled pack BFPack (shoulder straps over the jacket, sternum strap, hip webbing, buckles, pocket), jacket tail drapes over the seat in a tuck (wake shields the back from wind, lifted thighs carry the front panels, the hem opens at the front seams; symmetric). v10d (11-26): natural face (lofted face front, real nose, curved lips, cheeks, brow ridge), Blender helmet (vents, ear pads) and goggles fitted to the face with cylindrical/spherical lenses replace the built-in ones, gaiter tucks under the goggle foam with a clean edge, pack straps ride on top of the jacket in every pose, pants stay under the jacket when carving. v10e: sleeves smoothed after the drape (no crumpled facets). v10f: jacket tail rebuilt as a clean shape with a level hem (no dark slits at the hip), hip webbing follows the jacket in a deep tuck. v10g: pants seat stays under the jacket when standing, smoother tail weights. v10h: thumbs close round the pole grip, smooth glove cuffs. v10i: jacket bridges the body's muscles instead of showing them. v10j: crisp zip and pocket lines (edge loops under the vertex colours). v10k: clean jacket tail (no spikes at the hip and waist). v10l: crisp sleeve and yoke seams. v10m: hip webbing bends in one sweep when carving. v10n: wide body-to-tail weight hand-over, no crease across the back of the tail. T: fps on the Mac not measured yet
- (was v9) Kyle's Mixamo Remy -> rider/rider.json + rider/tex*; garment shells grown from Body+Tops+Bottoms (mixOutfit), driveMix retarget
- P quality tiers low..ultra (default ultra), GTAO, bloom; D v78 DOF in photo mode (F, [ ]); T motion blur
- T surface snow/wind sound, code soundtrack swappable (M7)
## Modeling sources (Kyle 11-23): for ALL buildings/lifts/runs/towns use trail map + public photos + satellite + blueprints/plans where findable (OSM footprints+heights, Sentinel-2 10m; ask Kyle to upload photos/plans if web blocked)
## Valley life (Kyle 11-23, after park)
- T avalanches: rare, visual-only backcountry slides, never catch rider
- T wildlife: elk, deer, birds etc in valley+backcountry
- T cars: town traffic + player can enter/drive between towns
- T money: shops cost $; sponsors later, for now give player lots of free money
- T time of day: player option real-time / sped up / fixed (menu)
## Customization everywhere (Kyle 11-23; add in stages as each area is built, all open, free $)
- T rider: body/face/hair/skin; jackets, pants, gloves, helmets, goggles, beanies, masks, packs; colors, patterns, fit tight..baggy, layering
- T gear: ski length/width/rocker-camber/stiffness/sidecut/graphics, bindings, boots, poles -> real physics
- T shops w/ purpose: ski shop (+wax/edge tune -> speed/grip), outerwear, helmet/goggle, rental/demo, tuning bench, cafe/bar, car dealer; later sponsor office, cabin decor
- T world settings: time, weather, snow type+depth, wind, fog, crowd/NPC/animal/traffic density, avalanche freq, night lights, track persistence
- T gameplay: physics sliders (carve snap, grip, gravity, air ctl, spin, slow-time), assists toggles, camera opts, per-HUD-element toggles, key remap, audio mix
- T map: editor + custom spots + favorite drops
## After editor (Kyle 11-23): optimization pass over everything (perf), but keep every asset an individual editable object (no merging/instancing that loses per-object edit)
## Not yet (structure for later): judging, hazards, rider voice, multiplayer, ghosts, leaderboards
## Milestones
v12: no edge catch, easier flips (flipUp 5.4), cliff zones red fill on maps. M1 D v9 shipped (feel, controls, character, 3D heli) | M2 scenery | M3 weather/time/night | M4 ragdoll+replay | M5 NPCs+lifts | M6 comps/Dollar/cameras | M7 audio. Each: ship link + "what to test" + "still weak".
## v17 (2026-11-24)
- D editor (ED_*: objs kicker/cliff/hill/rock/tree, per-object params, sculpt 2 m grid, undo, export/import, baldy.edits; editH() in H(), edCover in patch). Source copy tools/editor.js
- D systems skeleton (tools/systems.js): BUS events (trick, crash, drop, car-in/out, money, rep, day), SYS slots per roadmap step, CLOCK (baldy.clock), REPLAY ring buffer 30 s, STATS best scores (baldy.best), CAREER/JOBS/HOUSING/RESORTS (baldy.career, sandbox money on)
- D car (tools/car.js): CAR wagon at River Run lot, G in/out, CARF settings (baldy.car)
- D 3D heli map detail (MAP3D settings: res, trees, overlay, relief)
- D v33 heli map close-up (Kyle 11-26 "more detailed when you zoom in, rework the runs"): streamed detail tiles to 128 m with finer contours, streets, buildings, real-width run corridors in trail-map colours (green/blue/black/double black from OSM + pitch), towers/chairs/ropes, detailed trees and buildings near the camera, run and street names along their paths. Weak: not yet seen in a real browser, fps unmeasured, ~2 s to fully sharpen a fresh close view
- D v33b heli map sharpens faster (coordinator 11-26 "prefetch, nearest first, fade in"): whole screen has close-up map in ~0.5 s (was ~2.5 s), coarse first then refined, tiles dissolve in, nearby squares prefetched, tile painting 37% faster, fully sharp ~2.9 s (was ~3.2 s), frame spikes 35 -> ~20 ms, bake budget 12 ms (map-open frames skip the main 3D view).
- D v33c heli map bake worker: close-up tile pixels and run/lift/road drawing move to a background thread, so fully sharp takes ~1.4 s (was ~2.6 s), with a main-thread fallback if the page blocks workers. New settings: background thread, fade-in, load nearby squares ahead.
- D v33d heli map up close: forest edges along run cuts no longer stair-step, run corridors end flat (no round blobs past the top of a run).
- D v33e heli map up close: run corridors of the same kind are painted as one shape, so where runs join or cross the tint no longer doubles and one run's edge line no longer shows inside the other (tests/node/maprunpaint.mjs).
- D v33f heli map up close: run lines are smooth curves through their own points (sharp turns over 75° stay corners), simplified per tile and stroked in slices so wide corridors up close stay inside the frame budget.
- D v33g heli map up close: groomed snow no longer stair-steps along the groom raster (2x2 box filter like the forest, soft tint ramp instead of a hard cut).
- D feel: pole push stronger (5.6 base, fades at 13 m/s), FEEL camFollowY/bite/powSink/powSpray
- Kyle picked: main baldy.html is the base; Mac's separate game.html (lidar 1 m USGS heightmaps, career phone, garage, Blender pipeline) merges INTO it.
- Vision (Kyle): open world, many resorts, start as broke ski bum rolling into town, work up to pro.
## v18 (2026-11-24)
- D park kickers seeded as editor objects (PARK.off, edLoad seeds "Park Small..XL"); Park settings removed; ghost placement preview (R rotates)
- D bootpack (B, BOOT/BOOTF), car enter (G/Enter, carPrompt), Blender hatchback car/hatchback.json, groundY() sinks trees/rocks/towers/editor objs, NPC skiers on lines.json runs (NPC/NPCF)
## v19 (2026-11-24) physics + rider (ref: branch ref/physics-videos VIDEO_NOTES.md, B_CONNECTED.md)
- D landing squash ∝ impact (S.squash, FEEL landSquash/squashTime), landing spray burst every landing (landSpray), sketchy landing skids round over FEEL.straighten s (no snap)
- D legs soak terrain curvature (S.curvG -> fluidBody cT, legsTerrain), flips spread over long airs (flipSpread via predictLand), spin wind-up speed FEEL.spinBase 6.6, assist 0.45, body looser (bodyK 44, bodyD 0.52), head steadies on line (headSteady)
- D camera: chase FOV 76, rises in air (camAirUp); helmet cam back on chest OUTSIDE jacket (CAM.mount 3, chestOut 0.2, near 0.03) so arms/legs show whole
- D cloth: CLOTH (baldy.cloth) spring driven by -accel + wind drag + spin flare + flutter, shader on mix jacket/puff/pants hem, sleeves, pant legs; fabric folds baked in shells; default outfit tall+baggy
- P Mac assets to merge: rider_outfit.gltf (hem swing bones), park rails/boxes, lift tower/chair, lodge kit, baldy_hd.png, trees, HQ textures
## v20 (2026-11-24) physics vs videos (Jibbers refs + sik clip feel), rails, lifts, quality audit
- Big airs: flips spread over the air time (flipSpread); landing knee squash + spray burst; sketchy landings ease straight (no snap); legs soak terrain; head steady on line; powder landing explosion; skis sit in powder.
- Rails/boxes: 7 Blender models, 6 at bottom of Lower College + 6 at top of Upper College, editor rail tool, 50-50/boardslide/switch names.
- Lifts use Blender towers and chairs. Nearby NPCs are full riders. Ski topsheet art per model. Glove thumbs wrap the grip. Kicker lip faces are snow.
- Chase cam: rises, pulls in (camAirIn) and pitches down on big airs; Close chase cam preset (sik-style). Cloth: wind, swing, spin flare, flutter.
- AUDIT.md filled: 34 PASS, rest PART/TODO (see file).
## v21 (2026-11-24) bootpack walk, modular source, Mac perf merge
- Bootpack: bindings hidden, real skis A-frame on a pack with straps, upright on foot, heel-to-toe walk cycle (each boot finds the slope), arm + pole swing, hip bob; settings for each.
- Source split into src/ (39 system files) + tools/build.py/unbuild.py/codemap.py, CODEMAP.md generated per build. tests/ holds the cloud test scripts.
- Mac perf v2 merged: near detail patch actually draws (was z=0), tree LOD, time-sliced patch, shader warm-up, GTAO reuses scene depth, dynres opt-in (off). Ultra on Mac: carve 58, helmet 57, park 56 fps.

## v23 (2026-11-25) physics test map, real kicker lips, groomers, solid editor kickers
- Physics test map (menu, keys 1-0): 10 lanes in pitch order 10-38° (green, park S-XL + 7 rails, rollers, blue, glade, moguls, powder, black, cliffs 3/6/10 m, steep), ridges between lanes.
- Kickers leave at the real lip angle (was a 6 m average of the snow); speed checks fit each jump (16/16 test jumps land in the landing); crest hops ride out instead of scrubbing 40% speed; ski footprint, hop, lip pop are settings.
- Edge change 0.24 s, pole +1.5 m/s, landing squash back up ~0.5 s; groomers clear of trees from aerial photo + fall-through fix (Mac); editor kickers solid with lit preview; chest cam tips up in deep crouch.

## v24-models (2026-11-25) less blocky, way more detail (Kyle: "not just smoother but way higher detail")
- D Blender hero models (tools/blender, Mac): chairlift drive terminal (43k tris, hood over incoming line, operator hut, spinning bullwheel), gondola station (66k, glass hall), station wagon (43k, roof box, interior), 5 granite boulders (4k); each with _lod1 (~25%) swapped by distance (TERM.near 260 m, ROCK_DEF.hiDist 320 m)
- D rocks: 23_rocks.js, snow settles on upward faces (rockSnow), 256 m chunks; procedural fractured fallback until the models load
- D chair riders: helmet, goggles, gloves, boots, real skis within 140 m (LIFTR.near), simple figures beyond; far NPC skiers: merged 1-draw-call figure in ski stance
- D mid/far forest LOD: layered drooping skirts with needle noise instead of stacked cones; editor trees use the forest branch-card conifers
- Triangle budget per spot within noise of v21 (tests/tris.js, tests/models.js); Ultra fps on the Mac still to measure

## v24 (2026-11-25) kicker lips + landings, loose turns, boot prints
- Kicker lips (Kyle "kicker lips is messed up"): pop anywhere near the lip fires at the lip (no mid-air double jump); body follows the ramp (was flat on a 16° lip); skis leave at the lip angle and tip down to the landing slope through the air (was frozen flat, snapped at touchdown). Settings bodyFoot, airFollow.
- Landings 14-23° sized to the jump (was 13° for all), softer lip pop (0.35), longer rounded bottom; popped landings 1-2 m equivalent fall height (v23 up to 3.8 m); 23/24 test jumps land on the steep part (Baldy + test map).
- Loose body (Kyle "look looser linking turns"): one setting merging both versions: hips swing across, chest and arms follow late, spine twist 10° -> 20°; legs soak up crests (steep-lane hops 10 -> 2); boot prints; test map trail poles + lane signs; Mac: AO 4x cheaper, Ultra 60 fps.
## v25 (2026-11-25) Dollar Mountain + jump customizer, landings that fit the jump
- Dollar Mountain (menu button or ?map=dollar): real USGS 3DEP elevation (tools/dollar), runs traced down the real fall lines with groomed lanes, gully trees; Big Jump Line (3 tables, 14-20 m decks), small line + rail garden on the South Slope; all editor objects with auto speed checks.
- Jump customizer: J on the jump ahead (or select a kicker in F4): grouped settings (takeoff, deck + knuckle, landing incl. cut-in, run-in, walls), 6 presets, live flight arcs (straight, full pop, too fast) with air time, height and landing hardness.
- Landings: M 24°, L 28°, XL 32° (were 14-23°), cut into the slope 45% of lip, knuckle radius 0.8 x lip, smooth 8-12 m bottoms (a 0.9 m step at every landing bottom fixed), leaning into a spin no longer adds lip pop. 42/42 test jumps on test map, Baldy park and Dollar land on the landing; popped airs 0.8-1.6 m equivalent drop (were up to 2.0).
- Kickers render as white snow (crisp editor meshes were wound upside down and lit only by the blue sky fill); sloped side walls (wallAng); no seam step at the box edge.
- Models PR #1 (Mac): fps cost cut ~half (rock far LOD, near-only rock shadows, very-far tree band, lighter mid trees); hood windows; wagon nose/headlights/grille. Ultra on the Mac: riding Baldy 59.5 / Dollar 59.4 fps, 1% low ~54; customizer 60.
- Reference: played cork7 (Rail Yard) for feel: quick edge-to-edge carves with strong inclination, spray off the tails, low level chase cam, flat pop ~0.7 s air, instant spin response.
## v25.1-v25.3 (2026-11-25) models merged, switch skiing, presses
- Models PR #1 merged (Blender terminals, gondola station, wagon, boulders, forest LOD); Ultra on the Mac: riding 59.4 fps, lift base 56-60.
- Switch (Kyle: "switch skiing like carving is all messed up"): A/D were reversed riding backwards and the skid fought the carve; now A/D turn where you go (switchSteer), shoulders + head turn to look over the shoulder, helmet cam looks where you go (switchLook), chase cam + minimap follow travel. tests/switch.js: switch = forward (90° arc, 12.3 m/s, 5 clean edge changes).
- Rails/boxes: nose press (W) and tail press (S) with the pressed ski end on the rail (pressTilt, pressPts), lean forward on down features, sliding off a press no longer flips you; slide lines sampled along mesh edges (boxes had ±60° steps and riders sank through). tests/press.js: 21/21 slides land the right trick.
- Jump customizer arcs fitted to the game (K.vLip from the speed check, JC.spring 1.25): landing spot within ~0.5 m and hardness within ~0.2 m of 18 real test jumps.
## v26a (2026-11-26) time of day, weather, night skiing
- Sun follows the real path over Sun Valley from the game clock (mid-Feb: rise ~7:30, set ~17:55, noon 33.7°; June noon 69°), sky, fog and light colour follow it; the daylight sky image dims with the sun; twilight dome + stars + moonlight at night; exposure lift for moonlit snow.
- Weather: clear, high cloud, overcast flat light, snowing, storm (visibility 10-100%), GPU snowfall around the camera, optional auto weather; night: headlamp, lamps on every lift tower, night-skiing lamp posts along the groomers (4 nearest real lights). Snow spray takes the scene light.
- Ultra on the Mac: 56-60 fps capped in every case; in-page A/B shows snowfall and night lights cost nothing measurable.
## v26b (2026-11-26) Kyle's carving + butter notes
- Carving (Kyle: more lower body, hip drag at speed, easier carving, no tail drag on any ski): a laid-over carve now loads the edge with g/cos(edge) (FEEL.carveLoad), so every ski holds a full-lean carve: tail skid 7-22° -> 2-3° (tests/carve.js, all 4 skis, 10-22 m/s); hips drop toward the snow and inside the turn at speed (FEEL.hipDrop), knees drive into the turn and the pelvis tips with the legs (FEEL.legDrive).
- Reverts (Q) are now nose butter 180s: rock up onto the tips (hold S for tails), the skis bow, pivot round on them (FEEL.revTime 0.7 s, nbTilt, nbBend); awarded as Nose/Tail butter 180 (to switch).
- Run signs and cat tracks are in the valley-map thread (it owns buildSigns and 13_cat_tracks).
## v26c (2026-11-26) replay, photo mode, crash slow-mo
- Y = replay of the last seconds with your body pose (recorder now keeps lean, fore, crouch, grab): drone, trackside and chase cameras, pause, scrub, 0.1-2x speed; the run carries on where you left it. O = photo mode: frozen world, fly the camera, zoom, hide hints, Enter saves a PNG. Crashes drop the world to 0.3x for 1.2 s (settings). Real GPU: 60 fps in replay and photo mode (tools/mac-test/replay_look.mjs).
## v26d (2026-11-26) fewer wipeouts leaning into turns
- Kyle: "eating it too easily when I lean into my turn". Leaning in too far is now forgiving (FEEL.leanInTol 1.9x, only above 11 m/s) and a fast locked carve no longer adds pivot steering on top of the edge (it out-turned your lean and high-sided you). tests/wipe.js: full-lean hold + linked turns at 6-26 m/s on 6 lanes: 0 crashes except one landing off a mogul at 22 m/s (was crashing on the black at 26 m/s and on steep holds).
## v26e (2026-11-26) wipeouts tumble
- Crashes: (v31b) a real rigid body with snow contacts, see the v31b section; before that a canned end-over-end tumble timed by FEEL.tumbleTime (removed).
## v26f (2026-11-26) Kyle's rider + physics notes
- Hips less flexy (hipDrop 0.6, legDrive 0.75), ankles flex: shins press forward as you sink (FEEL.ankleFlex).
- Pop consistency: air control can start a spin/flip (airSpinRate/Cap, airFlipRate/Cap): air-started spins 130-160° -> 355-374°, flips 64-78° -> ~300° + landing assist (tests/popspin.js); armed by a pop or a key pressed in the air, so a lean held off a roller does not spin you; holding Space long still pops (popHoldMax 8 s).
- Fewer crashes: no high-side mid edge change, under-lean tolerance 1.5x (leanOutTol), powder forgives landings (powForgive) and tips dive less (powDive). Random-rider test (tests/powmonkey.js, powder/steep/black): 13/18 crashes -> 4-8/18.
- Carving look: both skis now sit within 5 mm of the snow (inside ski was 9.5 cm under, outside 10.5 cm above: legs were rigid while the body tipped); the inside leg folds (FEEL.footLevel), the edge rides on the surface (tests/skih.js).
## v26g (2026-11-26) skis ride on the drawn snow
- Kyle: "look more connected and realistic". Root cause found: the snow is drawn at H + fine relief + 2 cm, but the rider sat at H + 0.85 x relief - 2.5 cm, so the skis were ~5 cm under the visible snow with only tips and tails showing, everywhere, standing and carving. The rider now rides on the drawn surface (edge bites ~1 cm); with v26f's foot leveling both skis show fully in every pose (tools/mac-test/stand_look.mjs, rider_look.mjs).
## v27 (2026-11-26) ONE open world: Baldy + Dollar + Ketchum + Sun Valley Village + Hailey + Bellevue (Kyle 11-25)
- One seamless map, 19 x 31 km, on real USGS 3DEP elevation (10 m valley grid; Baldy keeps its 15 m + 4 m lidar; Dollar has its own 2 m lidar region); heights and layers blend across region edges. No load screens; ?map=dollar is gone (Dollar is part of the world).
- Streaming quadtree terrain (19_world_terrain): 64x64-cell nodes from 32 km down to 256 m leaves (4 m cells, lidar relief), split by distance, built in the background, parent drawn until children are ready, skirts, LRU free. ~200 nodes drawn. Near: the 1.5 m patch as before.
- Dollar rebuilt from real data: OSM runs (Dollar Face, Old/New Bowl, Dragon's Back, Bitteroot Bowl, Poverty Flats, Forbidden Fruit, ...), groomed wall to wall inside the real ski-area boundary, real chairs (Dollar, Half Dollar, Quarter Dollar, Elkhorn, carpets), base lodge + village buildings; 3 big tables down the real jump line beside the Half Dollar chair (found from summer snow piles in the aerial photo), small line + rails in Prospector Park. All jumps land (kickland).
- Towns (25_towns): 9,700 OSM buildings (walls with window/siding/stone-base styles, pitched snow roofs with eaves or flat snow caps), plowed streets with snowbanks that stop at intersections; 512 m tiles, near/far LOD, freed behind you; building collisions; trees kept off streets/roofs. Menu: drive from Ketchum, SV Village, Hailey or Bellevue.
- Valley forest from the NAIP photo, streamed in 256 m chunks, freed behind you. World minimap (whole valley: streets, buildings, river, Dollar runs, lifts).
- Kyle notes: cat tracks (13_cat_tracks: I-80 + Lanes flat across, never climbing, ≥4° where fill allows, faster packed snow); run signs at run entrances, off to the side.
- Perf: one 4 ms streaming budget per frame; Ultra branch-card trees to 280 m (520 before) fixed the lift-base dip (River Run lot + SV Village 56 → steady 60 in same-page A/B). Memory ~450 MB heap (GPU copies freed from JS).
- Fixed on the way: negative frame time after menu starts flung the skier (wipeout on drop-in), summer roads drawn across Baldy's runs.
## v28 (2026-11-26) landings cut into the slope (Kyle: popped L/XL airs still land a little hard; S late pop + spin lands 0.1 m into the bottom)
- Landings: full-steepness straight past the knuckle, then a short smooth bottom, cut as deep into the slope as that needs (S 1.9, M 2.5, L 3.1, XL 3.9 m on the test map); the old wide bottom blend took 4-5° off the spot popped airs land on. Popped airs on the test map: S 0.8, M 1.0, L 1.0-1.1, XL 0.6-0.8 m equivalent drop (were S 0.9, M 1.3-1.4, L 1.2-1.5, XL 0.9-1.1).
- Skis stay on firm snow after landing (skiContact): 2-3 cm on every kicker x pop x spin (spin landings sank 13-16 cm); groomer carves 3-6 cm peak (were 14-27).
- Runout climb back to the slope sized to the slope (cutRun -1 auto), so big landings are no longer ~20 m longer than needed on Baldy's 18°; test-map kickers spaced so a runout never climbs under the next speed check.
- Headless Node harness for the cloud (tests/node) since the cloud box has no browser.
- v28b (Kyle: fix the weak spots): headless harness now loads Baldy + Dollar too (real PNG decode), so all 10 real kickers are measured: 120/120 landings pass, plus 48/48 on the test map.
- v29 (Kyle 11-26 "put them where they would be in real life"): Dollar's big tables sit on their real piles again (17_dollar: deck centre on the pile; tables 1-2 get a steeper runout climb, cutRun, so it is back to the slope where the next take-off starts). The speed check of a table whose run-in is the runout above (K.chain) caps energy, not speed (KCH.loss 0.14 m per m for snow + drag), so the rider still reaches the lip at the sweet speed after climbing out. kicklanding rides such a table from the top of its chain. Dollar line: 36/36 landings pass, popped EFH 0.93-1.13.
- Kickers are packed, groomed snow (kickPack): Baldy's park sat on lidar ground the snow model called off-piste, so its landings were 0.3-0.6 m powder (XL skis sank 14 cm).
- Dollar big line starts 40 m higher and packs tighter: its third table sat on the 2° flat by the lodge, where no run-in reaches its speed, so straight airs hit the knuckle (1.6 m drop); now on ~8°.
- On gentle slopes (under 12°) landings come out steeper and their straight runs longer, and long-gap tables get a longer straight: Dollar popped airs were 1.15-1.4 m drops, now 0.7-1.1.
- XL straight air (no pop) aims past its big rounded knuckle: lands like a 0.9 m drop on Baldy and the test map (was 1.1-1.5); popped XL 0.7-0.9.
- Skis also stay on the snow just after a bounce (a half-sideways landing hopped and came down with a ski 12 cm under).
## v27.1 (2026-11-26) Kyle's map notes
- Big Wood River + East Fork, Trail, Hyndman, Deer creeks (13_rivers): carved channels from OSM centre lines, water level that only runs downhill, moving water + ragged shore ice (25_towns tiles), bridges, falling in = wipeout, car/walking stop at the bank.
- Map: whole valley on the 3D heli map (relief, every building, river, town/peak labels), 2D heli map zooms from the valley to street level (drawWorldVectors: streets at true width + names, buildings, river), minimap draws the same crisp layer.
- Streets: snow lies flat to each street's smoothed profile (RD in 25_towns, bridge decks span the river) -> no snow poking over road edges, flat streets for the car.
- Towns from the 0.6 m USDA NAIP photo (tools/world/make_roofs.mjs -> world/roofs.json): real roof colour, flat/gable/hip and ridge direction for 9,690 of 9,713 buildings; snow builds toward the ridge, metal roofs shed more. Landmark heights/colours (LANDMARK in 25_towns).
- Bare winter cottonwoods on the valley floor and along the river (cottonwoodGeometry, CWV) instead of conifers.
## v27d (2026-11-26) carves cut into the snow
- Kyle: "carves visibly cut into the snow". Each carving ski now leaves a real V trench (20_tracks): 2.5 cm deep (the ski's low edge: carveDepth + bite), a floor at the edge angle and an inside wall, cut on the inside edge, with a ridge of pushed-up snow beside it (FEEL.grooveLip, new setting). The trench is drawn open in the snow by sliding its sunk points toward the camera along their view ray (same pixel, now in front of the flat snow), lit by the sun and sky like the snow, with the sun shadow of the wall and a darker bottom. Skidding or carveGroove 0 leaves the old soft trail. Tracks laid riding switch or sideways face up too (were culled).
- Your skis show their buried strip inside the open trench (40_body_pose skiDent) instead of vanishing into flat snow.
- Replays keep the ski roll, the visual lean and the snow height offset (REPLAY stride 18), so carves in Y look like the live run. Near NPC skiers roll their skis ahead of the body like yours (edgeRoll shared with the player) and stand on the drawn snow (were 4 cm under it).
- tests/carvegroove.mjs: 23 checks (depth, ridge, notch angles, inside edge, face-up winding forward and switch, view-ray shift on 5 cameras, shader = JS twin, replay, NPC roll and lead) + CPU-rendered game / truth / old pictures.
## v27e (2026-11-26) far skiers stand on the snow
- The far NPC skiers (one merged figure each) were upright on the slope with their skis level, so on a 30° run the tails sat 34-59 cm inside the snow and the tips stuck out; past the detail patch they also floated ~0.4 m over the far terrain. They now square to the slope like the near riders, tip on edge about their feet, and stand so the low ski's edge is FEEL.bite cm in along its whole length, on the snow as it is drawn (snowSurfY: the patch's own triangles, its fade band, the world terrain past it). Near riders use the same height, so there is no pop when one swaps in.
- tests/npcstand.mjs (node): snowSurfY vs the patch triangles, and every stand-in's ski base vs the drawn snow on the patch, in its fade band and past it.
## v27 town look (2026-11-26) photo walls, clean roofs (Kyle: weak spots "generic building walls, noisy roofs")
- Walls: 8 CC0 photo-scanned materials (ambientCG: dark stained lap siding, cedar lap siding, weathered grey boards, vertical barnwood, stucco, brick, fieldstone, corrugated metal) in one texture array (tex/town_wall_*.webp, tools/world/make_walltex.py), real-size tiling along each wall, photo normal + roughness (relief catches the sun), stain/paint tint per building; houses mostly wood + stucco, ~45% with a fieldstone base; downtown adds brick/stone/metal; garages and barns barnwood/metal; landmarks get matched materials (LANDMARK m/base). Procedural windows/frames/storefronts kept on top.
- Roofs (roofPlan in 25_towns): houses and small buildings always pitched (the 0.6 m photo can't see complex roofs, it called half of all houses flat); flat roofs stay for commercial buildings in the Ketchum/Hailey/Bellevue cores and big untyped boxes; footprints rasterised and covered by the biggest rectangles (edges snapped to the real walls) = one main roof + up to 5 lower wings (10 on big complexes), wings that butt into a bigger roof run their ridge into it; one pitch per building (27-38 deg), rises capped at 5.5 m (wide gables become hips); gable ends only over real end walls (siding-textured gable triangles), otherwise hips; flat snow cap under everything so roofs never show holes; near roofs are slabs with dark wood soffits + fascia on every outer edge.
- Settings > Towns: photo walls, wall relief, texture size, stone-base share, houses always pitched, pitch min/max, tallest rise, eave overhang (roof changes rebuild tiles once the slider stops; plans are spread over spare frame time).
- Checked in the cloud (no GPU): shaders compiled with glslangValidator in three r160's WebGL2 form; all 9,713 buildings built at both LODs (no NaNs, attribute lengths match); res flat roofs 255 -> 4 of 2,694; max rise 5.5 m; CPU-rendered street + aerial views (shots/town-before-after.jpg; the "before" street view lacks the old shader's painted boards). Near-tile triangles +52% (410k -> 623k over the whole valley, worst tile 9k -> 11.5k). fps not measured (Kyle checks on the Mac).
- Tile streaming (v27.3): a tile build is a generator job (ttJob: buildings one at a time with their roof plans, road mask, roads, rivers) stepped each frame for the stream budget, at least TOWN.buildMs (Settings > Towns); old meshes stay up until the new ones commit. Road mask fills each segment as a capsule row by row (12x faster), road + berm vertices go straight into flat arrays. tests/world/townstream.mjs (node, same realm): Hailey -> Ketchum drive worst town frame 41 ms -> ~8 ms, p99 12 -> 5 ms, no tile within 400 m ever without geometry, settings rebuild catches up, mask covers every road. GPU upload of a finished tile still lands in one frame (Mac to measure).
- Street details (v27.4): detailPlan per building (cleared by townRebuild) puts a door on the wall facing the nearest street (trim, leaf, snowy step; a small snow-covered porch roof on two posts for houses; a sign board with painted word blocks over shop doors), a deck with posts, balusters and snow-topped rails on a house's sunniest long wall (never onto a road), and a stone or brick chimney through some house roofs. Near tiles only, in the roof mesh (no new draw calls). Every number is a Settings > Towns slider (doors, signs, chimney share, deck share, deck depth and length, baluster gap). tests/world/towndetail.mjs: 77% of doors face a street within 20 m, 17 of 1073 decks touch a road cell, chimneys all inside their roof, near triangles +66% across the whole valley.
- Angled wing roofs (v27.5): roofPlan floods each big patch the box-frame rectangles leave uncovered, fits it its own box along its own long side (convex hull + bOBB, snapped to the real walls) and gives it a pitched wing roof, so wings and bays set at an angle stop showing as flat snow caps. A patch is skipped when its box would hang past the walls (wingOut) or the patch fills its box poorly (wingFill); sliders wingMinArea, wingFill, wingOut. tests/world/towndetail.mjs: flat-capped share of pitched roof area 9.30% -> 8.85% across the valley, 374 wing roofs, none overhanging. Still open: L-shaped leftovers and small jogs keep a flat cap.
- Town memory (v27.6): town, road and river meshes store normals as 4 signed bytes and colours as 4 half floats (ttN/ttC; 4 wide keeps Metal's 4-byte alignment, half floats keep the >1 water and ice colours), so town geometry around Ketchum drops from 74 to 53 MB of GPU memory; the 32 MB CPU copy of each wall photo array is dropped once it is on the GPU; a tile's final packing is spread over steps. townstream.mjs now drops vertex arrays as the renderer's upload does and takes V8 GC pause time out of each frame's time (GC pauses made the worst-frame check flaky on main too).
- L-shaped corners and bump-outs (v27.7): a patch that doesn't fill its box is split into its biggest rectangles in its own frame (wingSplit, up to 3), each checked like a whole wing, and narrow bump-outs down to 2 m wide get their own small roof (wingThin 1.0 m half width). Flat-capped share of pitched roof area 8.85% -> 6.15% across the valley, 3497 wing roofs, none overhanging; near tris +6%. Patches under 6 m² stay flat.
- Faster first load (v27.8): the valley height and forest grids and the Dollar height and detail grids load as lossless WebP copies (tools/world/pack_webp.py, checked pixel for pixel), 12.4 -> 8.4 MB before the game can start. 12_world_data loadGrid falls back to the PNG if the WebP is missing or decodes to the wrong size; the PNGs stay the source for the tools and node tests.
- Detailed homes (v27.9, Kyle: "start making the homes more detailed"): every house keeps its real footprint and roof. detailPlan adds a garage door (3 m single or 5.2 m double, panels + trim, clear of the front door) on the wall facing a street within 30 m for ~55% of houses, and ttDrivesG lays a plowed driveway from it straight to the street (stops at another building or a river; stamped into the tile mask so the street's snowbank opens at the mouth; low shovelled banks, TOWN.driveBank). Standing-seam metal roofs on ~35% of houses and most sheds (roof shader seams from world position, colour alpha flag), deeper house eaves (TOWN.eaveHouse 0.9 m), window frames with sills, mullions, glass reveal and corner boards in the wall shader, windows centred in whole bays per wall piece (no window behind a garage or front door), warm window glow and porch lamps at night (TT.night from SKYS.day). Settings > Towns sliders for all of it. Blender (bpy) install is refused in the cloud, so this is procedural code; Kyle checks fps.
## v29 (2026-11-26) realistic spin and flip rates (Kyle: "slow down the rotations ... too unreal and arcady, make it realistic with the physics")
- Take-off momentum is soft-capped at a real pop (FEEL.spinMax 380°/s, flipMax 270°/s with the body open, x ski weight ^ skiSpinK): wind-up, carve yaw, late pop and held lean no longer stack.
- Spins and flips have their own tuck inertia (tuckSpin 0.24 = 1.3x, tuckFlip 0.36 = 1.55x). Rotation added in the air stays under airOver x the take-off cap and only in the first airAddT s (the lean you took off with is no longer counted twice in flips).
- Landing assist times the finish by tucking or opening the body (S.shS/S.shF, bodyTime, openUp) and only nudges momentum for what the body can't reach, never past a real pop.
- Measured (tests/node/airspin.mjs, test map S/M/L/XL): full wind-up was 550-600°/s open, 830°/s with a held lean, 1,220°/s tucked (720 on S, 2,250 on XL); now 410-490°/s open, 530-650 tucked: S 540, M 720, L 900, XL 900 (1080 tucked). Flips 650-1,000°/s -> 180-310 open (one flip spread over the air), 440-470 tucked. Every rotation still finishes after 90% of the air. kicklanding 48 + 120, pipe (its "360" bot now lands 1080s, was 1620s), carvepose, riderfit, carvegroove, npcstand, lift_ride pass.
- New Settings group "Air rotation" (search + reset): spinMax, flipMax, tuckSpin, tuckFlip, airOver, airAddT, bodyTime, openUp, skiSpinK and the in-air spin/flip rate + cap rows.

## v30 (2026-11-26) frame rate + anti-aliasing (Kyle: "do all of them", audit items 1 + 3)
- 24_lifts: chairs, chair riders, cabins, towers and terminals were instanced meshes with frustumCulled off, so every lift part on the map was drawn twice (scene + shadow pass) from anywhere. updateLifts now builds the view frustum once (_lfr) and liftSeen() keeps a part if it is within Q.shadowR+25 m (can shadow the view) or inside the view (margin 6 m + 2% of distance) and within LIFTF.drawFar (3000 m); seated riders past LIFTF.riderFar (1500 m) are left out; towers compacted per frame (liftTowersCull). Settings > Lifts: draw distances.
- Headless count (procedural fallback models, 240 frames, frustum-culled): park 7.23M -> 1.77M tris (shadow pass 6.40M -> 0.94M), Ketchum 6.44M -> 0.91M, Dollar park 6.16M -> 0.65M, summit 10.12M -> 6.98M. Draw calls unchanged (trees dominate them).
- 16_render_setup: SMAA pass after OutputPass when post effects are on (EffectComposer targets have no MSAA, so Medium+ had no anti-aliasing at all). Settings > Performance: Anti-aliasing (baldy.aa, default on).
- Dynamic resolution left off by default (Kyle's rule: never lower quality for fps).
- tests/lift_ride.mjs: real PerspectiveCamera stub + 3 culling checks.
## v30b (2026-11-26) sound (audit item 2)
- 46_sound rewrite: compressor master, buses (sfx with helmet lowpass, world, music, ui), a short room reverb; continuous layers follow physics each frame: wind + helmet buffet, glide hiss, carve (edge angle, corduroy grain on groomed), skid scrape + spray, powder rush, rail steel / box plastic slides.
- 55_sound_fx: one-shots off BUS events (land impact, takeoff pop, crash + tumble, trick sting on a pentatonic scale climbing with the combo, rail on/off, pole plant from S.fluid.tp), lift bullwheel hum near terminals + sheave clatter at towers on a chair, birds in daylight near trees. Voice cap SFX.maxVoices.
- 57_music: original generative groove (D major / B minor progressions): pad when still or on a lift, bass + kick riding, hats at speed, arpeggio with air and tricks; a crash pulls it back. All levels and tempo/swing/build in Settings > Sound.
- tests/sound.mjs: strict mock Web Audio (throws on NaN params and exp ramps to 0), checks each layer and one-shot, the voice cap and music build/stop.

## v31 (2026-11-26) finish the rotation a beat early and spot the landing (weak spot from v29: flips and rodeos 17-28° off the snow 0.12 s before touchdown)
- Landing assist (38_physics, 39 rotPace) now times the finish for FEEL.spotLead (0.2 s) before touchdown. It still picks how many turns you go for with the whole air, so finishing early means pulling in tighter, not a smaller trick; a bigger trick that needs more than a full tuck to be round early loses to a smaller clean one.
- Last beat (rotSettle): stays tucked if it is short, then opens right up (openUp) and FEEL.settle bleeds off the rest so you don't over-turn. Mid-air, when the next clean finish is out of reach even fully tucked (rotShort), it settles on the one you are at instead of landing short.
- Measured (airtricks.mjs, Test M/L/XL, 0.12 s before touchdown): flips 17-23° -> 0-2° off the snow, rodeos/misties 19-28° -> 2-3°; leftover rotation 18-29° -> 1-5° (tucked 1080s at the physical limit 7-44°, were 69-77°). Rotation done at 89-99% of the air. Same trick sizes as before (L 1080 input lands a clean 900, as before). The S tucked backflip no longer over-rotates; an M tucked backflip settles on a clean single (it was going for a double it couldn't reach).
- Settings > Air rotation: spotLead, settle.
## v31b (2026-11-26) locked physics + real crashes (audit item 4)
- 82_loop_init physFrame: physics runs at a fixed 240 Hz (Settings > Physics, 120-480) whatever the screen does, and the drawn rider is blended between the last two steps (smooth setting). Same input gives the same run at 30-240 fps (tests/node/fpslock.mjs: <=0.001 m apart after 10 s; the old 6-substep loop drifted 0.09-0.55 m on the same track and 20+ m with live input); frame-to-frame drawn speed steady within ~10% at 144 fps (was 43% judder).
- 61_crash_ragdoll: a wipeout is a 75 kg rigid body (inertia 12/3.2/12.5 kg m2) with 17 snow contacts (head, chest, shoulders, hands, hips, knees, boots, ski tips and tails): penalty springs that stiffen with depth, cloth friction, skis free along their base and grippy across it (scraping once off their base), powder drag, water. Carries the speed and air spin you crashed with; the legs fold over foldT; the cause trips you (tips/tails dig, edges catch, a tree knocks you back and is never passed through). Get up where you stop (across the fall line) after lying still getUp s or on a key below 4 m/s; unsafe spots (water, tree, >38 deg) go back to the safe spot; maxT caps it. Real impacts drive the crash sounds (crash-hit). Settings > Crashes (14 rows).
- tests/node/crash.mjs: four crash causes slide on, rest and get up within maxT, no body point >30 cm under the snow (12-23 cm on the hardest hits), air spin kept, tree bounce, key get-up, 30 vs 240 fps ends 0.000 m apart.
- Weak: limbs are still the old flail on loose springs over the rigid body (not per-limb physics); skis never come off.

## v32 (2026-11-26) challenges, medals and bests (audit item 5)
- 69_challenges: 15 challenges with bronze/silver/gold marks: big run (points between crashes), best trick, hang time, spin, flips, cork/bio, switch spin, grab hold, combo, clean streak, rail slide, top speed, longest carve, powder distance in a run, all-time vert. Bests count the moment you do them; a medal slides in at the top with a chime; the HUD Goal row shows the medal you're closest to; N (or Challenges on the start menu) opens the board. Saved as baldy.goals. Settings > Challenges.
- The trick event now carries what the trick was made of (kind air/rail/butter, deg, flips, cork, grab, grabT, air, switch, pipe, rail length, combo) for challenges and the coming style judging (item 9).
- tests/node/challenges.mjs: bests, medals, crash ends the run and streak, sketchy landings count air but not rotation, HUD pick, board.
- Weak: marks are one global set (not per mountain or per park line yet); no timed runs between gates yet.

## v33 (2026-11-26) snow spray and powder clouds (audit item 6)
- 42_spray rewrite: one GPU point cloud with three kinds: crystals (small, fast, glint in the sun), puffs (grow as they spread), clouds (hang 2-4 s, drift on the weather wind, settle on the snow under them). Lit in the shader from the sun colour and strength, the sky fill and the fog, tone mapped like the scene, soft lumpy edges, a soft underside, backlit glow; sub-pixel points fade instead of shimmering, and puffs at the lens fade so the chest cam never whites out.
- Snow leaves from the drawn skis' tails and edges (riding switch too): a carve throws a fan out of the turn, a skid or hockey stop throws a wall the way the skis slide, powder sends a plume off both skis plus clouds behind you and face shots up to the chest, fast gliding trickles crystals, takeoffs kick snow off the tails, landings burst (powder landings explode into clouds), and a crash bursts on every hit and ploughs snow as the body slides.
- Counts carry fractions between frames, so the amount per second is the same at any frame rate. Settings group Snow spray (baldy.spray): size, how long clouds hang, glint, crash snow, brightness, wind, face shots, gliding crystals. The old FEEL spray settings (sprayAmt, carveSpray, powSpray, landSpray, landBurst) still scale it.
- tests/node/spray.mjs: carve and skid direction, skid vs carve amount, clouds hang, landing and crash bursts, same rate at 30 and 144 fps, nothing under the snow or NaN, cost of a full buffer.
- Weak: no soft-particle depth fade where a big cloud meets the snow (the soft underside hides most of it); NPC skiers make no spray yet (item 10).

## v34 (2026-11-26) far shadows (audit item 7)
- The sun's shadow only reached Q.shadowR (90 m on Ultra), so ridges, far trees and valleys were lit flat. A second wide shadow map now covers about ±700 m (Medium), ±900 m (High) and ±1.1 km (Ultra); Low has none.
- 16b_far_shadow: sunFar (a DirectionalLight with intensity 0) casts a 2048/4096 map drawn by hand from its own small scene: a 160x160 terrain cast 1 m under the snow (rebuilt over frames when you move, 2 ms a frame) and one InstancedMesh per forest piece that shares the forest's own vlo geometry and instance matrices. Redrawn when you move 20% of its reach, when the sun moves, or every 20 s; an idle frame costs about 0.3 us.
- three's lights_fragment_begin is patched at load: in a scene with exactly two shadow-casting directional lights, the sun blends its near map into the far map over the near map's outer edge, and the far light adds nothing. Every other scene keeps three's own code. If three's text ever changes, far shadows switch off with a console warning.
- Settings (Shadows): far shadows on/off, reach, redraw interval, redraw distance, mountains cast, trees cast. Test: tests/node/farshadow.mjs.

## v35 (2026-11-26) slow-speed turning and the speed check (Kyle's reports)
- Kyle: "when you're going too slow, you can't turn and lean too far forward, and it messes with your skiing". Cause: holding W or S while steering slow started a butter, so the skis spun 275° in 2 s while you slid on straight, flipped you to switch and reversed A/D. Butters now start only above FEEL.butterMin (5 m/s); slower, W/S + A/D is a plain pivot turn. A butter keeps the stance it started in (no switch flip mid-spin). Slow, the drawn body leans only part way forward or back (FEEL.slowStance) so it stays over the feet, and powder tips no longer dive while you creep (under 2 m/s). Test: tests/node/slowturn.mjs.
- Kyle: "add a ability to speed check ... just make it like a little hip turn that helps bleed off speed". X (L3 on a gamepad, remappable): the hips turn the skis about 25° across, their edges brush sideways and scrub speed (Coulomb sliding friction, about 2.8 m/s² while held, less on its own than gravity on steep pitches), then they swing back and you carry on the same way. Shoulders keep facing where you go. A tap takes off about 2 mph, a 1.2 s hold about 7. Settings under Ski feel > Speed check. Code: 38b_speed_check.js. Test: tests/node/speedcheck.mjs.

## v36 (2026-11-26) lasting tracks in powder (audit item 8)
- In deep snow you leave a real trench: a U-shaped trough as deep as you sank plus the snow you packed (about 5 cm planing fast, 15 to 50 cm slow or after a landing), with a berm of pushed snow each side, lit by the sun like the slope.
- A crash in powder leaves a gouge where your body slid and a crater where you lay.
- Tracks stay all session (up to 4 km on High and Ultra) and come back next time on the same map. Snowfall fills them back in (about 10 minutes in a storm).
- Laid from the fixed physics step, so the same run draws the same line at any frame rate. Settings group Powder tracks: on, depth, berm, fill, keep, erase.

## v37 (2026-11-26) trick depth (audit item 9)
- Names say which way you spun: Left 720, Right Cork 1080, Left Rodeo 360, Left 360 out (spun off a rail).
- Double corks: hold the cork keys (spin + S, or spin + W for a bio) for the first moment after the lip on a spin heading for 900+, and the axis leans over twice. Let go at the lip for a single. Worth 700 more.
- Style out of 10 on every trick: clean landing, spotting the finish square, size, how long you held a grab, and whether it's new this run. It scales points from x0.7 to x1.3 and shows in the trick pop-up. New challenge: Style points.
- Rails: tap Grab to switch up (50-50 to boardslide and back), spinning onto a rail is a "270 on", and letting go of Space now really pops you off a rail (it never fired before).
- Pop forgiveness: let go of Space up to 0.15 s before a kicker and the pop still fires at its lip.
- Settings group Ski feel · Tricks and style: style weight, double corks on/off, pop forgiveness.

## v38 (2026-11-26) life on the hill (audit item 10)
- Ravens circle above the high ground near you, mostly soaring with a few wingbeats, banking into their turns, with a croak now and then when one is close.
- Small birds burst out of trees as you ski past (about one tree in eight), fly off away from you and climb, with a whirr of wings.
- Mule deer herds graze in the low open timber off the runs. They look up when you come within 75 m and the whole herd bounds away, stotting, when you get within 40 m.
- People walk the street shoulders in Ketchum, Sun Valley Village, Hailey and Bellevue (fewer at night), stopping now and then as if at a shop window.
- Skiers stop for a breather at the side of the run, others pull up beside them into little groups, then they push off; on the easier runs they hop rollers.
- Settings > Wildlife and town (ravens, flushing, deer herds, walkers, sound) and People on the mountain (stops, hops). About 0.06 to 0.16 ms a frame.

## v38b (2026-11-27) second pass: crash fling fix
- Found by a new scripted play-test (tests/node/playtest.mjs): a landing that turned into a wipeout halfway through a flip threw the rider about 150 m into the air at 119 mph.
- Cause: the crash body started from the air orientation, so upside down its head and hands were deep in the snow; the contact springs fired it out.
- Fix: the body starts just touching the snow, and the snow can only push it back out at a fraction of the speed it hit with. Crashes otherwise look the same (crash test unchanged).

## v39 (2026-11-27) second pass: first run, key hints, coach tips
- The key bar along the bottom listed 19 keys at once. Now it shows the seven you need to ski (lean, fore/aft, pop, grab, speed check, all keys, menu); K shows every key, K again hides the bar.
- The start menu's Controls list left out pole push, butter, speed check, slow time, challenges, the speedometer and K. It now lists every action.
- Both follow the keys you set on the Controls screen (they used to show the default keys even after you moved one).
- Coach tips: a short line the first time something happens (first air, rail, flying fast, stuck on a flat, sketchy landing, each kind of wipeout, first medal), naming the key that helps. Each shows once, one at a time, only on the ground, keyboard players only. Settings > Coach turns them off or shows them all again.

## v39b (2026-11-27) Half Dollar start
- Picking Half Dollar dropped you on the flat deck at the top of its lift: you stood still until you found the pole key. It now starts on the beginner slope just below the deck, facing down it.
- Seen on the play-test: the top deck at Half Dollar holds level 15 m out over a 25° slope, then ends in a ~48° bank under the arriving chairs (the deliberate rope-grade bank). Skiers unload to the sides, which are gentle, so it's left as is.

## v39c (2026-11-27) pause menu
- A coach tip or a medal pop-up drew on top of the pause menu, and a tip's time ran out while you were paused. Both now hide while the menu is up, and the tip comes back with its time left.

## Weak list (fix as we go; each ship clears some)
- (found 12-02, headless) Sim pace v63 re-opened Kyle's slow-turn note: tests/node/slowturn.mjs fails (W/S + A/D at 3.5 m/s turns the path 45-57° in 2 s, check 60°; skis 69-101° off the path; standing across the hill + A swings the skis 179°); all pass with SIM.pace 0. Also carvepose hip travel 10.7 cm (check 13) and tailcloth tuck tips 15 cm off rest (check 14). Feel changes: fix in the Mac feel loop.
- (improved v33c) heli map close-up: whole screen gets map in ~0.5 s, fully sharp ~1.5 s with the bake worker (~2.7 s without; now bound by heights + layers on the main thread, which need the world data). Unknown whether the live page allows a Blob worker (falls back to the main thread). Not seen in a real browser; dissolve and depth-bias swaps untested on a GPU; 90 cached tiles is ~170 MB of GPU memory
- v29: the landing assist's own tuck/open (S.shS/S.shF) changes the rotation rate but the drawn body doesn't show it yet (pose work, air trick animation thread). Rates not felt in a browser yet. v31: a tucked backflip that can't make the double stops on the single and floats open for the rest of the air (M kicker: done at 58% of the air); an M tucked 1080 held to touchdown is still 44° short 0.12 s out (at the physical limit).
- (fixed v27c, numbers only) carving pose: knees and hips pushed toward the OUTSIDE of the turn (hint/offset sign was flipped), bindings stayed put while the skis levelled on edge (9.9 cm off), skis only matched the body's tilt; still to check on the Mac: the look from every camera, the cut groove on bright and flat light, and fps (tools/mac-test/carve_edge_look.mjs)
- (fixed v27d/e, numbers + CPU renders) replays and near NPC riders roll their skis like yours; far stand-ins now stand on the snow squared to the slope (were 34-59 cm buried on steeps), but stay rigid figures: no extra ski roll or leg flex (under 2 px past 160 m), the upper ski floats up to ~10 cm at full tilt
- (fixed v27d, numbers + CPU renders) carve groove is a real V trench drawn open in the snow (view-ray parallax), not a painted strip; still to see on a real GPU: shimmer at grazing angles, fps with 900 track segments; trench shading is baked when it is laid (does not follow time of day); the ski dent uses a flat snow plane under the skis; Hdisp ignores parkH/edCover that the patch subtracts (pre-existing)
- (measured 11-25, Mac) the models cost ~4-6 fps at the lift base; cut with rock far LOD (4.0M -> 1.25M tris), rock shadows only near, a very-far tree band (30 tris), lighter mid trees; remaining models cost ~2-3 fps (tools/mac-test/ab_models.mjs). The lift base itself is ~45-50 fps on Ultra in BOTH v24 and this branch on a warm Air: near branch-card trees (to 520 m) are ~1/3 of the frame
- (fixed 11-25) terminal hood glass band now four framed windows; wagon nose rounded with swept projector headlights and a real grille
- (fixed v25) kicker side walls were vertical boxes; now sloped (wallAng)
- no snow on the car roof / terminal hood beyond what's modeled; buildings (lodges) still not placed
- outfit motion is a spring approximation, not real cloth (jacket tail improved v41: no flip-ups, no wind lift at speed; sleeves and pant legs still shader springs; deep squat skirt fixed v42b, sides still flare a little)
- editor object colors at the snow line
- (part fixed v27) roads drawn + plowed in towns; moving town traffic now signals at junctions. Drivers also check across segments for an occupied junction and hold five meters back. The player car still uses terrain physics. Parked cars keep their lamps off after dusk and use long, plowed residential driveways, with a separate count in Town traffic settings
- (boot prints fixed v24) knees a bit bent walking
- (fixed 11-25, Mac) Ultra steady 60: carving 60/56.5, helmet cam 60/56.4, park jump 59.9/46 (AO 4x cheaper, teleport shader stall gone); re-verify once the Mac is on power
- (fixed v26g) skis sank ~5 cm under the drawn snow; (checked v26j) linking turns on the snow has no snaps (tests/snap.js: twist peak/median 1.8, root 6 rad/s at the edge change); the snap was the body squaring up after an air landed off-rotation (15 rad/s), now eased (FEEL.landAlign 11, was 22)
- (fixed v40) snow sticking on rider
- open-loop lane test (A/D every 0.6 s even in the air) now spins in long airs on the green/rollers lanes and lands sideways: real input wiggled mid-air spins you now
- character realism (connected look): next pass
- replay: crash body is a procedural tumble, not physics ragdoll (no limb collisions); (v26h) V in replay saves the replay as a .webm clip from replay (V records live), drone cam does not avoid trees
- weather: no falling-snow accumulation or wind-blown ground snow; lamp posts are plain poles; flakes nearly invisible against white snow in daylight (true to life, but subtle)
- headless capture can't measure Ultra fps (Mac run pending)
- (fixed v30) every lift part on the map was drawn (and shadowed) from anywhere, ~5M triangles a frame away from Baldy; Medium+ had no anti-aliasing. Still: trees are ~500-1000 draw calls at the summit; SMAA not yet seen on a real GPU
- helmet cam: ground view on steeps shows little horizon; skis disappear under deep powder (hands only)
- rollers lane pops 1 s airs at 20+ m/s (physically right; absorb with Space) - check against refs
- deep-landing ~45° roll in helmet cam not reproduced in cloud tests (needs Mac recheck)
- (fixed v28) popped airs on L/XL kickers landed like a ~1.5 m drop; now 0.6-1.1 m on S-XL
- (fixed v28) small kicker late pop + spin: skis sank ~0.1-0.15 m into the snow on landing; now 2-3 cm on every kicker
- presses are W/S on the rail; no butter-press spins onto/off features yet
- (fixed v27) Dollar: real runs, names, chairs, lodge, wall-to-wall grooming, big line where the real one is
- (fixed v28) lifts can't be ridden yet (all lifts)
- (fixed v28c) chairs dipped at the stations (rope now level through graded pads, terminals rebuilt low in Blender); rider count on a chair now matches who gets off; replays show the seated ride
- v28c lifts: not yet play-tested in a browser or fps-checked on the Mac (Kyle checks fps); terminal renders are Cycles CPU previews only
- (fixed v28d) station notch: at steep tops the deck's fill rose again beside the rope cut (up to 2.5 m at Flying Squirrel, 2.1 m at Broadway); the fill now ends in one straight bank at the rope's grade (13_height padTrim). The 2.2 m dip by Flying Squirrel's first tower is the real I-80 cat-track bench crossing under the lift, kept
- (fixed v28d) OSM buildings on station pads: the station houses on Broadway's top and Lookout's terminal are dropped (the game draws its terminal + hut there), the hut between Christmas and Lookout Express tops slid 0.4 m clear of both housings; Dollar's small lift huts stay (25_towns stationClear)
- (fixed v28e) boarding: you waited on the loading spot, so the chair before yours went straight through you; you now wait 2.4 m beside the line and step on 2.2 s before your chair
- (fixed v28f) towers: the rope floated up to 1.5 m over the sheaves (tower feet sit on the ground under the snow); riders' skis dragged in the snow on Seattle Ridge and nearly on Challenger (towers now raised there, up to 11.8 m); the rope kinked at each tower instead of rolling over the sheave train
- (fixed v28g) chairs were rigid on the rope (no swing over towers, in the breeze or leaving the terminal); now they swing gently and hang still in the terminal
- (fixed v28h) top of the lift: you popped from seated to standing in one frame and the camera cut; now you stand up and glide off and the ski camera takes over smoothly
- FIXED (v28m) lifts: NPCs stood tall until the frame the chair took them; now they sink into a crouch as it comes, so the seated rider takes over from low
- FIXED (v28l) lifts: gondola cabins went through the stations at full rope speed (5.5 m/s past the loading spot); now they slow and creep through at 0.8 m/s
- FIXED (v28k) lifts: skiers lined up for the Roundhouse Gondola but never boarded (gave up after 2 min and vanished); now they ride it
- FIXED (v28j) lifts: NPCs in line vanished into the seats from beside the line; now the front group steps onto the loading spot under their seats before the chair comes
- FIXED (v28i) lifts: NPC riders got off standing tall at full skiing speed; now they rise out of a crouch over 0.9 s and leave at chair speed, picking up over ~1.5 s
- v28d: station banks and huts checked by headless numbers only, not yet seen in a browser
- (fixed v27f) superpipe: 22 ft pipe on Dollar where the real one is + test lane 11; rides wall to wall, airs, spins, alley-oops (cloud harness only)
- (fixed v27g) superpipe weak spots: walls drawn to true 90° vert at the top (physics arc 86°, rows mapped so drawn vs ridden ≤3 cm), overhanging 15 cm coping lip (catch it and you hang up), the speed cap replaced by real snow drag + leg-work pumping (hands-off now fades, pumping holds ~6-7 m), pipe trick names (Left/Right spins, Alley-oop, Flair, Michalchuk, Cork/Double Cork, Rodeo, Misty, grab airs), hand drag on the inside hand + a pipe stance
- v27g superpipe: still not seen or fps-checked in a browser (Mac: tools/mac-test/pipe_look.mjs); no frontside/backside naming or run judging; lip catch is a simple zone test
- (fixed v25.3) jump customizer preview now within ~0.2 m of the game; too-fast overshoots read as very hard (true, no in-game warning yet)
- Dollar big 1 spun pop lands at 1.6 m drop (rest <=1.5)
- (fixed v27) lift base fps: branch-card trees to 280 m + shared streaming budget: 60 at River Run lot / SV Village in same-page A/B
- open-loop carve audit now clips a tree at 27 s (test path changed with the loose body, not a physics fault; test needs steering)
- v27 open world: buildings are generic footprint extrusions (no real facades, interiors or shops yet; named lodges look like any building); Hailey/Bellevue have no ski content; valley forest is all conifers (cottonwoods along the river should be bare in winter)
- (fixed v27.1) heli maps show the valley; NPC skiers still only on Baldy runs
- v27: far terrain beyond ~6 km uses 64-128 m cells (silhouettes are smooth); map edge beyond the valley box extends flat
- v27: fps could not be confirmed at 60 at the end of the session: the Claude app was using the GPU during the final runs and current main (with v26a sky/weather) measured 28-42 fps under the same conditions, v27 within ~10% of it; earlier cool runs had v27 at 60 at summit, Dollar, Ketchum, Village and River Run
- v27: test controller can't hold Olympic Lane at speed (steering test artefact, not a terrain step); cat-track profiles off far nodes beyond ~1.5 km are not flattened
- (fixed v27.1) road edges
- (improved v27 town look) Street View can't be used (Google terms): walls are now real photo materials (siding, stucco, brick, stone, metal) but picked per building by type, not each real building's material/colour; doors, porches, decks, chimneys and shop signs are now procedural (v27.4) but not matched to each real building, and shop signs carry no real lettering; windows are a procedural grid. Landmarks from open street photos are blocked in the cloud workspace (Wikimedia Commons, Mapillary and Flickr unreachable, Blender install refused)
- (fixed v27 town look) complex footprints get a main roof + wings; still: angled (non-right-angle) wings and small bays on big complexes get flat snow caps, wings are hips/gables not real valleys/dormers, the far LOD shares the near plan; (fixed v27.3) tile builds spread over frames (worst town frame ~8 ms in node); a finished tile's GPU upload still lands in one frame (watch on the Mac)
- (fixed v27 town look: houses always pitched, ridges along each piece's long side) (improved v27.2) roof ridge direction + flat vs pitched: stricter photo tests (downtown Ketchum now mostly flat roofs like the real one, ridges along the long side unless the photo clearly says otherwise)
- (fixed v28b) landings measured on the test map only; now Baldy park + Dollar measured headless too (120/120). Still not played in a browser or on the Mac: feel + Ultra fps of skiContact unconfirmed (Kyle checks fps)
- (fixed v28b) unpopped straight air on XL landed at a 1.0-1.5 m drop; now ~0.9
- (checked v29, left as is) steering on a kicker ramp without popping takes off turned and lands short; that is how a real jump rides, and those landings stay soft (EFH 0.4-1.3)
- (fixed v29) Dollar's big line is back on the real snow piles, each table's landing running into the next run-in
- v29: Dollar layout version 7 reseeds Dollar's jumps (old Dollar jump edits are replaced; your own objects stay)
- v28: test map save key changed (TM.ver 4): test-map edits made before v28 are not loaded
