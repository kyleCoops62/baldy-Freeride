# Baldy Freeride credits and data licenses

- Terrain: USGS 3DEP 1 m lidar (ID_SouthernID_2018_D19, ID_SouthernGaps_D23), public domain; AWS Terrain Tiles (Mapzen/USGS), public domain.
- Forest and bare ground: ESA WorldCover 2021, CC BY 4.0 (© ESA WorldCover project / contains modified Copernicus Sentinel data).
- Forest outline (tree-covered vs open runs): USDA NAIP aerial imagery via the USGS National Map ImageServer (public domain), traced by tools/forest/make_forest.mjs.
- Lifts and pistes: OpenStreetMap contributors via Overture Maps, ODbL 1.0.
- Sky light (environment map): original, rendered in Blender (multiple-scattering sky over a snowfield) by tools/blender/make_textures.py.
- Map textures (snow, sparkle, groomer corduroy, wind ripples, crust, cliff rock, bark, river water, boulder rock, needle branch cards for subalpine fir, Douglas fir and lodgepole pine): original, built from procedural materials and geometry in Blender by tools/blender/make_textures.py.
- Rider fabric normal maps (weave, knit, nylon): CC0 (via @pmndrs/assets).
- Renderer: three.js 0.160, MIT.
- Fonts: Barlow, Barlow Condensed, IBM Plex Mono (Google Fonts, OFL).
- Satellite imagery and rock/snow features: contains modified Copernicus Sentinel-2 data (2023-02-12, scene S2A_11TQJ_20230212), via sentinel-cogs on AWS. Free and open (Copernicus data policy).
- Rider (default, v10): original model built for this game in Blender by tools/blender/make_rider.py (body, face, rig, jacket, pants, pack, helmet, goggles, eyes; no outside assets).
- Rider (option, Settings Cloth > Rider model 0): character model uploaded by Kyle (Mixamo "Remy", Adobe Mixamo license, free for use in games); converted to glTF and dressed in procedural ski gear by the game.
- Valley elevation (v27): USGS 3D Elevation Program (3DEP) 1 m lidar and 1/3 arc-second DEM via the USGS National Map ImageServer. Public domain.
- Valley forest (v27): USDA NAIP aerial imagery via the USGS National Map. Public domain.
- Streets, buildings, rivers, Dollar's runs, lifts and ski-area boundaries (v27): © OpenStreetMap contributors, ODbL (world/osm.json is derived from OSM).
- Building walls (wood siding, barnwood, stucco, brick, fieldstone, corrugated metal): ambientCG photo-scanned materials WoodSiding008, WoodSiding003, WoodSiding011, Planks001, PaintedPlaster017, Bricks031, Rocks001, CorrugatedSteel005 by Lennart Demes (ambientCG.com), CC0 1.0; fetched from the zuujis-cc0 GitHub mirror of ambientCG and packed into tex/town_wall_albedo.webp + tex/town_wall_nrm.webp by tools/world/make_walltex.py.
- River Run, Seattle Ridge, Roundhouse, Tamarack, Kentwood, Mountain Valley and Sun Valley Lodge and Limelight Hotel model references (tools/blender/ref): USDA NAIP 2025 aerial via the Idaho State University GIS Center ImageServer. Public domain. Architect and liftblog photos were used for measurement only and are not shipped.
