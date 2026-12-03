## What's new
- Walking-speed turns are quick again under Sim pace.
- Hips rise and sink more through linked turns (a leg spring gives the turns more flex).
- The inside ski now stays on the snow through edge changes.
- Fixed the ski digging in on landing.
## What was checked
- Measured on Kyle's MacBook Air, Ultra, real Chrome. 4 scenarios (blue, carve, powder, cliffs) x 2 cameras (chase, film), each ride 12-16 s, v94 and v94b against v93.
- Feel checks passed: v93 got full marks on 7 of 8 rides (carve_film 15/16). v94 got full marks on 7 of 8 (blue_film 15/16). v94b got full marks on 6 of 8 (carve_film 15/16, cliffs_chase 23/24).
- Frame rate: v94 held 60.0 fps on all 8 rides with 0 frames over 25 ms. v94b held 59.2-60.0 fps with 1 slow frame on carve_chase and 1 on carve_film. v93 had 5-22 slow frames on blue, carve_chase and cliffs_film.
- Slowest 1 percent of frames: 58.1-58.3 fps for v94, 56.5-57.0 fps for v94b.
- Higher ski above snow while carving (test map, 9 in 10 frames at or below this): v94 10.4 cm blue and 9.4 cm black, FAIL. v94b 0.8 cm blue and 2.1 cm black, PASS.
## Still weak
- v94: blue_film pole plants slightly too often (1.2 per turn, wanted 0.7 to 1.1).
- v94b: carve_film speed 29.09 on the black lane (wanted 14 to 24; v93 also lost a check there). cliffs_chase hips 0.83 just before landing (wanted 0.84 to 1, borderline).
- Still pending: Gemini's visual review and Qwen's mocap table.
