# Baldy Freeride: full audit against everything Kyle asked (quality loop)

Status: PASS / FAIL / PART / TODO (roadmap step not reached yet). How checked: A = cloud capture (Playwright), N = logged number, M = Kyle's Mac (real GPU, fps).

## 1. Feel and physics (top priority)
| # | Kyle's ask | Pass check | How | Status |
|---|---|---|---|---|
| F1 | Fluid and fun above all | Carve cycle 1.0-1.2 s, edge change ≈0.25 s, no snapping in pose | N+A | |
| F2 | Connected to the snow, not floating | Ski base within 3 cm of snow surface while riding; spray on every carve | N+A | |
| F3 | Powder: float, but a little deeper, skis cutting, snow to the sides | Sink 10-25 cm at speed, side spray visible | N+A | |
| F4 | Pole plants give more momentum | Double pole from 2 m/s gains ≥1.5 m/s in one push on flat | N | |
| F5 | Loose spring-damper body, legs absorb, upper body calm | Hip drop on landing ⅓-½ for 0.2-0.3 s; head steadier than torso | N+A | |
| F6 | Spins and flips easy, equally easy with or without grab | 360 from a medium kicker with only wind-up + pop; spin rate 360-450°/s, tuck faster | N | |
| F7 | Tap jump in air = tuck for easy grabs | Grab reaches 0.85 within 0.1 s when tucked | N | |
| F8 | Easy revert | Q does a 180 on snow in ≈0.34 s without crash | N | |
| F9 | Rotation assist, small | Assist slider exists, default low (0.45) | N | |
| F10 | Landings matter, no auto-straighten | Sketchy landing skids around over ≈0.3 s; bad angle crashes | N | |
| F11 | Forgiving on your feet | Linked carves at 20 m/s for 30 s with no random crash | N | |
| F12 | Slow time (F) ~half speed, meter drains/recharges, tricks refill faster | slowmo ≈0.48, meter drains in slowLen s | N | |
| F13 | Adjustable ski length/stiffness, 4 ski types | Customizer changes SK and physics | A | |
| F14 | Every tuned number is a setting with search/reset/presets | All FEEL/CAM/CLOTH/RAIL values appear in Settings search | N | |

## 2. Cameras
| C1 | Third person chase: 6-8 m back, FOV 75-80, no roll, rises in air | camera distance/roll logged | N+A | |
| C2 | Helmet/chest cam like Kyle's video: see arms, gloves, knees, skis; nothing sliced | chest cam on ground, carving, in a 720 | A | |
| C3 | First person: no clipping through own body | capture on ground and air | A | |
| C4 | Pause freezes everything | lifts, NPCs, sim stop when paused | N | |

## 3. Rider and outfit
| R1 | Realistic rider like the video (long baggy jacket, baggy pants) | front/side/back close-ups | A | |
| R2 | Body parts move fluidly | pose sequence through a carve/landing | A | |
| R3 | Outfit flows with wind and reacts to physics | hem lifts in air, slaps on landing, flutter at speed | N+A | |
| R4 | Gloves grip the poles (weak list) | close-up of hands | A | |
| R5 | Snow sticks on rider after powder/crash | visual check | A | TODO? |

## 4. Park, rails, editor
| P1 | Park jumps are editor objects, movable, tweakable in F4; no park menu in settings | move a kicker, ride it | A+N | |
| P2 | Jumps visible while placing (ghost preview) | F4 capture with kicker tool | A | |
| P3 | Kickers: sharp lip, deck/knuckle, steep landing, mix of sizes | side capture of each park kicker | A | |
| P4 | Rails/boxes at bottom of College and top at Saddle + editor rails | rails present, ride each one, trick name awarded | A+N | |
| P5 | Editor: place/edit cliffs, kickers, hills, rocks, trees, sculpt, undo, export | place each type, undo, export | A+N | |

## 5. World
| W1 | Nothing floats (trees, rocks, towers, objects, car) | base ≤5 cm above snow for every object type | N | |
| W2 | Skiers on the runs, not only lifts | NPCs on runs count ≥40, visible near player | N+A | |
| W3 | Lifts look real (Blender towers/chairs) | capture of a lift line | A | |
| W4 | Drivable car: enter with G, sits on the ground, higher quality | enter, drive 5 s, tyre contact | N+A | |
| W5 | Bootpacking: B takes skis off, walk anywhere, skis on back | toggle, walk uphill 10 m | N+A | |
| W6 | 3D heli map detailed: zoom, run names, lifts, lines, cliffs; fullscreen, opaque, only 3D/2D + Cancel | capture | A | |
| W7 | Background scenery as good as foreground | distant capture | A | |

## 6. UI
| U1 | Unique UI (navy and gold Sun Valley look), keybind bar fits any screen | capture at 1280 and 800 wide | A | |
| U2 | Speedometer: no box, lower, transparent, toggle (U) | capture | A | |
| U3 | HUD minimal with trick names and scores | capture after trick | A | |
| U4 | Heli map fullscreen at top, only 3D/2D + Cancel | capture | A | |

## 7. Performance
| X1 | 60 fps at max quality on Kyle's Mac | fps + 1% low on the test course | M | |

## Later roadmap steps (TODO, not failures yet)
Lidar Baldy + Dollar jumps (3), time of day/weather/night (6), replay/ragdoll/photo/MP4 (7), ridable lifts (8), Blender rider rebuild (9), valley/towns (10), town life (11), music + remappable keys (12), comps/story (13).

## Results log
