# Blender asset checklist (Kyle 11-26: "remake all of the textures for the map on blender, like every single one",
# "make each object (for example a tree or a cliff) its own entity so I can move it around",
# "base the blender objects on what real trees in the area would look like", "create a list of all of the objects you need to make")

Every map texture and object made in headless Blender (`python3 -m pip install bpy`, Blender 5.3). Textures are procedural
shader-node materials baked to maps by `tools/blender/make_textures.py`; models by `tools/blender/make_*.py`.
No photos or downloaded textures: everything is built from what we know of Bald Mountain and the Wood River Valley.
Tick an item only when it is merged to main and live.

Local reference (from knowledge, no photos): Bald Mountain is Paleozoic sedimentary rock (Milligen / Wood River formations:
dark grey argillite, shale and quartzite in thin beds, blocky fractures, rusty iron staining). Trees: Douglas fir (main
north-slope forest, thick deeply furrowed corky bark, drooping sprays), lodgepole pine (straight, thin scaly orange-grey
bark, crown up top, needles in pairs), subalpine fir (narrow spire, smooth grey bark with resin blisters, high up),
Engelmann spruce (high, wet draws, flaky bark, stiff blue-green needles), limber/whitebark pine near the summit ridge,
quaking aspen groves (white bark, black eye scars), black cottonwood + willow along the Big Wood River, big sagebrush on
south faces.

## Map textures
- [x] Snow base crust normal (replaces the canvas-made noise in 18_terrain_mesh) - tex/n_snow.jpg
- [x] Snow glitter / sparkle mask - tex/snow_glint.webp
- [x] Tiling normal maps saved as JPEG with full-res colour (11-27): lossy WebP left a faint line along every tile edge
- [x] Groomed corduroy normal - tex/n_cord.jpg
- [x] Wind ripples / sastrugi normal (off-piste) - tex/n_ripple.jpg
- [x] Wind crust normal - tex/n_crust.jpg
- [x] Cliff / rock face normal (layered argillite + quartzite) - tex/n_rock.jpg
- [x] Bark normal (Douglas fir furrows, vertical) - tex/n_bark.jpg
- [x] Needle branch cards, one per species (Douglas fir, lodgepole, subalpine fir) - tex/needles.webp
- [x] River water ripple normal - tex/n_water.jpg
- [x] Sky light (environment) - Blender Nishita sky over snow - tex/sky_rgbe.png
- [x] Boulder material (rocks a-e, models/rock_*.json): argillite, quartzite, quartz veins, iron stain, lichen
- [ ] Town walls x8: dark lap siding, cedar lap siding, grey boards, vertical barnwood, stucco, brick, fieldstone,
      corrugated metal - tex/town_wall_*.webp (kept as photo scans unless the Blender versions look at least as real)
- [ ] Town roofs (standing-seam metal, asphalt shingle, cedar shake)
- [ ] Roads + sidewalks (plowed asphalt, packed snow)
- [x] Lift tower + chair (concrete footing, painted steel, grating): Blender wear maps tex/m_*.webp + mn_*.jpg (paint chips and rust run-off, galvanised spangle and scratches, board-formed concrete, vinyl seat grain), laid on in model space (50f_detail_mats). The tower mesh is new (v44, make_lift_tower.py: three stretchable parts + LOD1); the chair mesh is new too (v45, make_lift_chair.py, mirrored per lift so the hanger is outboard).
- [x] Lift terminals (drive + gondola) and the wagon car (rebake from node materials: MT.model_* in make_textures.py)
- [x] Park rails + boxes (HDPE top, painted steel, legs): same wear maps; box tops get ski-edge scratches along the box (m_hdpe).

## Objects (each its own movable entity in the editor, F4)
- [x] Scatter trees: click any tree on the mountain to move, rotate, resize or delete it (saved), also the trees beyond the Baldy edge (kept while their area streams out and back in)
- [x] Scatter boulders: same
- [x] Lidar cliffs: select a cliff band of the real terrain and move it as one piece (saved). A click grabs the band up to about 270 m across; the Size slider goes up to 560 m across. Roads, cat tracks and lift pads ride on a dropped piece
- [ ] Douglas fir model (Blender)
- [ ] Lodgepole pine model (Blender)
- [ ] Subalpine fir model (Blender)
- [ ] Engelmann spruce model (Blender)
- [ ] Quaking aspen model (Blender, winter bare)
- [ ] Black cottonwood model (Blender, winter bare)
- [ ] Dead snag model (Blender)
- [ ] Sagebrush clump (Blender)
- [x] Boulders a-e (rebuilt in the local rock type)

## Kept as data, not remade (real measurements, not textures)
baldy.png, detail.png, features.png, forest.png, sat.jpg and world/*.png|webp are elevation, tree-cover and satellite
data grids; they are what makes the map the real mountain, so they stay.
