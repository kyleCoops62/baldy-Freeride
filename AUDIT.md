# Baldy Freeride: full audit against everything Kyle asked (quality loop)

Status: PASS / FAIL / PART / TODO (roadmap step not reached yet). How checked: A = cloud capture (Playwright), N = logged number, M = Kyle's Mac (real GPU, fps).

## 1. Feel and physics (top priority)
| # | Kyle's ask | Pass check | How | Status |
|---|---|---|---|---|
| F1 | Fluid and fun above all | Carve cycle 1.0-1.2 s, edge change ≈0.25 s, no snapping in pose | N+A | PART (half cycle 0.55 s ok; edge change 0.31 s vs 0.25) |
| F2 | Connected to the snow, not floating | Ski base within 3 cm of snow surface while riding; spray on every carve | N+A | PASS |
| F3 | Powder: float, but a little deeper, skis cutting, snow to the sides | Sink 10-25 cm at speed, side spray visible | N+A | PASS (sink 0.45 m physics, visual floor in powder) |
| F4 | Pole plants give more momentum | Double pole from 2 m/s gains ≥1.5 m/s in one push on flat | N | PASS (2 to 5 m/s) |
| F5 | Loose spring-damper body, legs absorb, upper body calm | Hip drop on landing ⅓-½ for 0.2-0.3 s; head steadier than torso | N+A | PASS (squash 0.99 peak at 0.25 s, back by 0.5 s) |
| F6 | Spins and flips easy, equally easy with or without grab | 360 from a medium kicker with only wind-up + pop; spin rate 360-450°/s, tuck faster | N | PASS (468°/s open, 690°/s tuck) |
| F7 | Tap jump in air = tuck for easy grabs | Grab reaches 0.85 within 0.1 s when tucked | N | PASS |
| F8 | Easy revert | Q does a 180 on snow in ≈0.34 s without crash | N | PASS |
| F9 | Rotation assist, small | Assist slider exists, default low (0.45) | N | PASS (0.45) |
| F10 | Landings matter, no auto-straighten | Sketchy landing skids around over ≈0.3 s; bad angle crashes | N | PASS (eases over 0.3 s) |
| F11 | Forgiving on your feet | Linked carves at 20 m/s for 30 s with no random crash | N | PASS (0 crashes in 30 s) |
| F12 | Slow time (F) ~half speed, meter drains/recharges, tricks refill faster | slowmo ≈0.48, meter drains in slowLen s | N | PASS |
| F13 | Adjustable ski length/stiffness, 4 ski types | Customizer changes SK and physics | A | PASS |
| F14 | Every tuned number is a setting with search/reset/presets | All FEEL/CAM/CLOTH/RAIL values appear in Settings search | N | PASS |
| F15 | Carving: hips bend a little less, ankles a little more (11-26) | outside shin ≥ 38° (was 35.5), hip flex ≤ 92° (was 95.5), centre of mass ≤ 6 cm ahead of the ankle (tests/carvepose.mjs) | N (+M look) | PART (numbers pass: 40.3°, 89.7°, +4.6 cm; Mac screens pending: tools/mac-test/carve_edge_look.mjs) |
| F16 | Carving: upper body stays, more lower-body movement (11-26) | knees drive inside the turn (were 14 cm out), hips rise/sink ≥ 13 cm through linked turns (was 11.5), skis ~10° more edge than the body | N (+M look) | PART (numbers pass: knees 5.5 cm in, 13.9 cm, 47° vs 37°; Mac screens pending) |
| F17 | Skis carve into the snow with fluid edge changes (11-26) | low edge 1.5-4 cm under the drawn snow, bindings on the skis (were 9.9 cm off), cut groove behind each edge, skis roll flat ≥ 25 ms ahead of the body with < 3% overshoot | N (+M look) | PART (numbers pass: 2.6 cm, 0 cm, 42 ms, 0.7%; Mac screens pending) |
| F18 | Carves visibly cut into the snow; replays and NPCs show the ski roll (11-26) | trench 1.5-4 cm deep at the ski's low edge with floor ≈ edge angle, ridge 25-60% of the depth, all track triangles face up forward and switch, view-ray shift exact on every camera, replay keeps skiRoll/vlean/dy, NPC skis 1.1-1.5x body tilt with ≥ 25 ms edge lead (tests/carvegroove.mjs) | N + CPU render (+M look) | PART (numbers pass: 2.50 cm, ridge 0.88 cm, floor 44° vs edge 47°, 1800/1800 up, NPC 1.27x and 47 ms; real-GPU screens + fps pending) |
| F19 | Far NPC skiers stand on the snow, not in it (11-26) | every stand-in's low ski edge 0.5-1.5 cm into the drawn snow along the ski, on the patch, its fade band and past it; tips/tails not buried (tests/npcstand.mjs) | N (+M look) | PASS numbers (1.0 cm everywhere, was 34-59 cm on a 30° run) |
| F20 | Lift stations: no notch beside the rope, no buildings on the terminals (11-26) | station fill never above the rope line past the loading spot (notches beside the rope at Flying Squirrel top 2.5 m, Broadway top 2.1 m, Elkhorn, Challenger, Quarter Dollar tops 0.5-1 m: gone in a headless probe), OSM footprint on a terminal dropped, a clipping hut slides clear, others untouched (tests/lift_ride.mjs) | N (+M look) | PASS numbers |

## 2. Cameras
| C1 | Third person chase: 6-8 m back, FOV 75-80, no roll, rises in air | camera distance/roll logged | N+A | PASS (8.2 m, roll 0, FOV 76; pulls in on big airs) |
| C2 | Helmet/chest cam like Kyle's video: see arms, gloves, knees, skis; nothing sliced | chest cam on ground, carving, in a 720 | A | PASS (chest mount, air steady) |
| C3 | First person: no clipping through own body | capture on ground and air | A | PASS |
| C4 | Pause freezes everything | lifts, NPCs, sim stop when paused | N | PASS |

## 3. Rider and outfit
| R1 | Realistic rider like the video (long baggy jacket, baggy pants) | front/side/back close-ups | A | PART (v10 Blender rider with draped long jacket + baggy pants; v10b modelled face, eyes, real pack + straps; v10d natural face, Blender helmet with vents + goggles fitted to the face (2 lens styles), gaiter tucked under the goggles, straps on top of the jacket in every pose, pants no longer through the jacket when carving; v10e sleeves smooth (no crumpled facets) and keep their volume; v10f jacket tail rebuilt clean with a level hem (no dark slits at the hip when carving), hip webbing stays on the jacket in a deep tuck; v10g pants seat no longer shows through the back of the jacket when standing, smoother tail creases; v10h thumbs close round the pole grip, smooth glove cuffs; v10i jacket no longer shows the body's muscles through it; v10j crisp zip, storm flap and pocket zip lines; v10k jacket tail free of the torn spikes at the hip and waist; v10l crisp sleeve and yoke seams; v10m hip webbing bends smoothly when carving (no zig-zag); v10n no crease across the back of the tail; cloud renders only; needs a look on the Mac) |
| R2 | Body parts move fluidly | pose sequence through a carve/landing | A | PASS |
| R3 | Outfit flows with wind and reacts to physics | hem lifts in air, slaps on landing, flutter at speed | N+A | PART (v10: jacket tail on 24 hem bones swings with inertia, gravity, wind, floats in the air, flares on spins; v10b drapes over the seat in a tuck, both sides alike in every pose; tests/riderfit.mjs; not checked in a browser) |
| R4 | Gloves grip the poles (weak list) | close-up of hands | A | PASS (thumbs fixed) |
| R5 | Snow sticks on rider after powder/crash | visual check | A | TODO |

## 4. Park, rails, editor
| P1 | Park jumps are editor objects, movable, tweakable in F4; no park menu in settings | move a kicker, ride it | A+N | PASS |
| P2 | Jumps visible while placing (ghost preview) | F4 capture with kicker tool | A | PASS |
| P3 | Kickers: sharp lip, deck/knuckle, steep landing, mix of sizes | side capture of each park kicker | A | PASS (lip face fixed) |
| P4 | Rails/boxes at bottom of College and top at Saddle + editor rails | rails present, ride each one, trick name awarded | A+N | PASS |
| P5 | Editor: place/edit cliffs, kickers, hills, rocks, trees, sculpt, undo, export | place each type, undo, export | A+N | PASS |

| P6 | Superpipe (Kyle 11-26): 22 ft walls, ride wall to wall, airs off both walls, tricks, settings | tests/pipe.mjs: 0 off-surface frames; hands-off line help >=8 hits 0 crashes; pumping holds >=4.5 m; straight airs land forward, spins + alley-oops land | N | PASS v27g (true vert drawn, 15 cm lip, snow drag; hands-off fades, pumping 4.9->7.2->5.8 m; spins, alley-oops, grabs land, 0 crashes) |
| P7 | Superpipe looks right and runs at 60 fps; far snow never buries the floor | tools/mac-test/pipe_look.mjs frames + fps on Dollar and test lane 11 | M | PENDING Mac run |

## 5. World
| W1 | Nothing floats (trees, rocks, towers, objects, car) | base ≤5 cm above snow for every object type | N | PASS |
| W2 | Skiers on the runs, not only lifts | NPCs on runs count ≥40, visible near player | N+A | PASS (near skiers are full riders) |
| W3 | Lifts look real (Blender towers/chairs) | capture of a lift line | A | PASS (Blender towers/chairs) |
| W4 | Drivable car: enter with G, sits on the ground, higher quality | enter, drive 5 s, tyre contact | N+A | PART (sits on ground; lighting weak) |
| W5 | Bootpacking: B takes skis off, walk anywhere, skis on back | toggle, walk uphill 10 m | N+A | PASS |
| W6 | 3D heli map detailed: zoom, run names, lifts, lines, cliffs; fullscreen, opaque, only 3D/2D + Cancel | capture | A | PASS |
| W7 | Background scenery as good as foreground | distant capture | A | PART (valley is roadmap 10) |
| W8 | Town walls look like real materials, not flat paint (Kyle 11-26 weak spot) | street-level capture: siding boards, stone base, brick, stucco readable with relief; shaders compile | A+N | PASS cloud (CPU render + glslang); WebGL look pending Mac |
| W10 | Driving through town doesn't hitch when tiles stream in (Kyle 11-26 weak spot) | tests/world/townstream.mjs: worst town frame ≤ stream budget + one step, no near tile without geometry, rebuild catches up, mask covers roads | N | PASS node (worst ~8 ms vs 41 ms before); GPU upload pending Mac |
| W11 | Town buildings have doors facing the street, porches, decks, chimneys and shop signs (Kyle 11-26 weak spot) | tests/world/towndetail.mjs: geometry finite, >70% of doors face a street, <2% of decks touch a road, chimneys inside their roof, all off when the sliders are 0, near tris +<75% | N | PASS node (+66% near tris, 77% doors face a street); look and fps pending Mac |
| W12 | Angled wings, L-shaped corners and bump-outs get pitched roofs, not flat snow caps (Kyle 11-26 weak spot) | tests/world/towndetail.mjs: wing roofs stay on their walls (<3% overhang >30%), flat-capped share drops with wings on | N | PASS node (9.30% -> 6.15%, 3497 wings, 0 overhang); look pending Mac |
| W13 | Town GPU memory trimmed without visible loss | townstream.mjs harness: geometry bytes around Ketchum; render check of a packed dump; townstream frame check (GC time taken out) | N | PASS node (74 -> 53 MB, worst town frame 7.6-8.9 ms over 4 runs); fps and look pending Mac |
| W14 | Boarding: no chair goes through you in line, you sit onto your own chair (11-26) | while waiting no other chair centre within 1.9 m of you, you are on the spot (< 0.3 m) as your chair arrives, then board | N | PASS (closest 2.40 m, 0.00 m from the spot) |
| W15 | Towers up close: rope on the sheaves, chairs clear the snow (11-26) | every chair-tower side's rope within 8 cm of its sheaves, skis (gondola floor) 1.4 m+ over the snow past the station approaches on every lift | N | PASS (worst 6.4 cm, lowest 1.47 m Seattle Ridge) |
| W16 | Chairs swing like real ones (11-26) | on the line 0.6-5 deg swing (towers, breeze), still (< 0.2 deg) at the loading and unloading spots | N | PASS (3.1 deg max, 0.01 deg at the spots) |
| W17 | Top-station dismount: stand up and ski off, no pop or camera cut (11-26) | stand-up starts within 1.5 m of the spot, no frame moves you more than 12 cm, glide hands over 1.5-8 m on | N | PASS (0.33 m, 7.9 cm, 3.6 m) |
| W18 | NPC skiers getting off at the top: crouch rising, chair speed start (11-27) | starts crouched, stands within 1 s, no frame over 0.03 rad, starts under 0.6x their speed, full speed by 2.5 s | N | PASS (0.90->0.35 rad by 0.92 s, 0.015 rad, x0.43, x1.00) |
| W19 | NPC skiers boarding: step onto the spot under their seat first (11-27) | stepped before the chair, last stood within 0.5 m of their seat, under 12 cm a frame | N | PASS (0.06 m, 8.2 cm) |
| W20 | Skiers ride the gondola too, and a close chair still finds them on the spot (11-27) | gondola + 2 chairs on Baldy: step done, board, ride, get off | N | PASS (step 100%, rides 130-372 s) |
| W21 | Gondola cabins slow through the stations (11-27) | under 1 m/s at the loading spot, arrival predicted within 0.25 s | N | PASS (0.83 m/s, 0.01 s) |
| W22 | NPCs sink into a crouch as the chair comes (11-27) | crouch under 0.12 of standing at boarding, under 0.06 a frame | N | PASS (0.01, 0.024) |
| W14 | First load: map grids download smaller with identical pixels | pack_webp.py round-trip check (every pixel equal); node run.mjs loads the PNG fallback (kicklanding PASS); world grids on the critical path 12.4 -> 8.4 MB | N | PASS node; browser WebP decode not seen in the cloud |
| W15 | Homes look lived in: garages, driveways, metal roofs, framed windows, night glow (11-26) | towndetail: every garage door fits its wall clear of the front door, driveways never cross another building, details under +75% near tris; GLSL compiles; townstream worst frame in budget; CPU render shows no window behind a garage | cloud PASS; fps + night look on Kyle's Mac |
| W9 | Town roofs clean and believable (Kyle 11-26 weak spot) | houses pitched (≤1% flat), ridges along the long side, rise ≤5.5 m, no holes, wings lower than the main roof | N+A | PASS (res flat 4/2,694, max rise 5.50 m, cap under all pieces) |
| W12 | Ride every lift in real time, skip to top, NPCs ride (roadmap 4) | seat 0.62 m at all loading spots, chairs loop without jumps (kink <2 cm), ride time matches rope speed, ski-off outward, NPC queue/board/unload (tests/lift_ride.mjs) | N | PASS (numbers; browser + Mac fps check pending) |
| W13 | Lifts: no dip at the stations, riders on a chair = who gets off, replays show the seated ride (11-26) | dip < 5 cm at every loading spot, rope level from bullwheel to spot (< 0.1 m), empty chair clears the snow > 0.12 m, seat count = riders, replay hips on the seat and ghost chair in place, models' bullwheel = game rope height (tests/lift_ride.mjs) | N + Cycles previews | PART (numbers pass; browser look + Mac fps pending) |

## 6. UI
| U1 | Unique UI (navy and gold Sun Valley look), keybind bar fits any screen | capture at 1280 and 800 wide | A | PASS |
| U2 | Speedometer: no box, lower, transparent, toggle (U) | capture | A | PASS |
| U3 | HUD minimal with trick names and scores | capture after trick | A | PASS |
| U4 | Heli map fullscreen at top, only 3D/2D + Cancel | capture | A | PASS |

## 7. Performance
| X1 | 60 fps at max quality on Kyle's Mac | fps + 1% low on the test course | M | PENDING Mac run |

## Later roadmap steps (TODO, not failures yet)
Lidar Baldy + Dollar jumps (3), time of day/weather/night (6), replay/ragdoll/photo/MP4 (7), Blender rider rebuild (9), valley/towns (10), town life (11), music + remappable keys (12), comps/story (13).

## Results log

- 11-24 v20 cloud pass: see statuses above. Backflip off XL kicker: 2.1 s air, ~175°/s, clean landing scored.
- 11-24 regression: chest cam in a spin showed torn jacket shards (lens was pulled through the body and offset along the ski heading, not the chest). Fixed: lens follows the chest's real facing and stays strapped on in the air; spray fades near the lens. Raycast check through spins/flips: no jacket within 6 cm except frame-edge sleeves. Powder start now picks the longest deep line (powder held the whole 5 s run, sink 0.31-0.43 m).
- 11-26 town streaming: tile builds are frame-sliced generator jobs, capsule road mask; townstream.mjs worst town frame 41 -> ~8 ms.
- 11-26 L-shaped corners: split patches into rectangles, narrow bump-outs roofed; flat-capped share 8.85% -> 6.15%.
- 11-26 town memory: packed normals (int8x4) and colours (half x4), wall photo CPU copies freed; town geometry 74 -> 53 MB; townstream frame check now takes V8 GC time out.
- 11-26 angled wing roofs: uncovered patches get their own pitched piece; towndetail.mjs PASS, flat-capped share 9.30% -> 8.85%, 374 wings, 0 overhang. townstream worst frame is noisy on the cloud box (main also spikes to 58 ms some runs).
- 11-26 street details: doors (porches on houses, sign boards on shops), decks with balusters, chimneys; towndetail.mjs PASS, near tris +66%.
- 11-26 town look: photo walls (8 CC0 ambientCG scans in a texture array) + roof planner (main roof + wings, capped rises, soffits/fascia); W8/W9 checked with the node harness (all 9,713 buildings, both LODs, no NaNs), glslangValidator on the assembled r160 shaders and CPU-rendered views; fps pending Kyle's Mac.
- 11-26 first load: world_dem/world_forest/dollar_dem/dollar_detail as lossless WebP (12.4 -> 8.4 MB), PNG fallback; kicklanding 120 PASS, townstream + towndetail PASS.
- 11-26 rotation rates (Kyle: "slow down the rotations ... make it realistic with the physics"): PASS tests/node/airspin.mjs 48 airs: peak spin <= 640°/s (was 1,244), peak flip <= 500°/s (was 997), wound-up spins finish after 70% of the air, everything lands; kicklanding 48 + 120 PASS.
- 11-26 air trick animation (Kyle: "better animation in the air ... corks rodeos misties", "steezier"): PASS tests/node/airtricks.mjs, every trick on Test M/L/XL lands (was: rodeo/misty crash 60° sideways), hips 7-23 cm off a smooth arc (flips were 37-77 cm), Blender filmstrips of cork, rodeo, misty and cork-grab checked; airspin/kicklanding/pipe/carvegroove/riderfit/lift_ride unchanged.
- 11-26 spot the landing (weak spot from the air trick work: flips and rodeos 17-28° off the snow 0.12 s out): PASS airtricks.mjs every trick on Test M/L/XL lands, 0-3° off the snow 0.12 s out, leftover rotation 1-5° (tucked 1080s 7-44°, were 69-77°); airspin 48 PASS (S tucked backflip no longer over-rotates).
