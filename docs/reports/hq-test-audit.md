# Audit: 5 Largest Source Files in `src/js`

Measured with `wc -l src/js/*.js | sort -rn`:

1. **`src/js/25_towns.js` (672 lines)**
   - **Role:** Streams 512 m LOD town tiles across the Wood River Valley—building OSM roads, snowbanks, driveways, rivers, custom-shader walls/roofs, instanced Blender window/door kit geometry, and building/road queries.
   - **Risk:** `worldForce` calls `updateTowns(..., true)` (`L672`), which sets `end=1e18` in `ttStep` (`L639`) and bypasses the per-frame stream budget (`L660-661`), synchronously building every missing near (<1.1 km) and far (<7.5 km) tile in one frame and stalling the main thread on teleports.

2. **`src/js/73_heli_map_detail.js` (387 lines)**
   - **Role:** Streams quadtree close-up tiles with rasterized topo/satellite textures and vector overlays (runs, lifts, roads, rivers, buildings), plus 3D close-up trees, buildings, and lifts for the 3D helicopter map.
   - **Risk:** `mdWk` builds its bake Web Worker by serializing 9 functions with `.toString()` into an unrevoked `Blob` URL (`L209-215`), so any newly referenced helper/closure or minification silently breaks worker baking (falling back after a 4 s timeout) and leaks the object URL.

3. **`src/js/24_lifts.js` (314 lines)**
   - **Role:** Constructs OSM lift towers, terminals, sagged haul ropes, and instanced chairs/cabins/riders, provides the shared meshopt `GLTFLoader` and `data:`-to-`blob:` CSP URL modifier, and updates/culls lifts with pendulum chair swing each frame.
   - **Risk:** When Blender models finish loading, procedural fallback meshes (`_termProc`, `_chairTwProc`, `_chairs`) are only hidden via `visible=false` (`L212`, `L240`, `L251`) without disposal, and `updateLifts` still writes and re-uploads `_chairs.instanceMatrix` every frame while hidden (`L310`, `L312`).

4. **`src/js/34_cloth.js` (259 lines)**
   - **Role:** Retargets the physics rider onto the skinned Blender skeleton with leg-clearing grab IK, applies vertex-shader fabric wind/flutter, and simulates an 8-chain jacket-tail physics ring.
   - **Risk:** `tailStep` derives `dt` from wall-clock `performance.now()` (`L169`) rather than simulation `dt`, so pause/slow-mo desync cloth motion and any `dt <= 0` (coarse timer or two `driveMix` calls in 1 ms) or `dt > 0.5` snaps the entire jacket tail back to rest pose with zero velocity (`L208`).

5. **`src/js/38_physics.js` (244 lines)**
   - **Role:** Runs the core 240 Hz skier physics step (`step`) covering input smoothing, carving/skidding/powder/crust dynamics, balance wipeouts, kicker lips, superpipe transitions, air rotation/landing assist, and `legsReach` crest suspension.
   - **Risk:** Unseeded `Math.random()` calls run directly inside `step` (`L136-138`, `L149`)—and off-piste chop on `S.fore` (`L136`) is not scaled by `dt`—breaking determinism in replays/headless tests and coupling chop magnitude to physics tick rate.
