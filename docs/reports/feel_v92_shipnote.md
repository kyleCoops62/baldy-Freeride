# Ship note: feel v92

## What's new

- **Counter-rotation is softer.** Shoulders turning against the skis now ease off at about 14 degrees. Measured turns sit at 21-29 degrees. Before, they reached 40-44 on the blue run.
- **Short airs reach for the snow.** On short drops the legs push out to meet the ground. Hips now sit at 0.88-0.89 of standing height just before landing. Before, they sat at 0.80-0.81. Real riders are at 0.84-1.0.
- **Long drops keep the knees soft.** The legs no longer lock straight on long falls. Hips read 0.97, down from up to 1.08.
- **Landings bottom out faster.** You reach the deepest crouch in 0.15-0.28 seconds. Before, it took 0.37-0.42.
- **Powder hip reading fixed.** The meter was wrong, not the rider. It used each run's tallest frame as "standing," and powder never stands up. With one fixed yardstick, powder hips read 0.70. Real riders are at 0.58-0.76.
- **New helper: `tools/loop.py`.** One command each for the build, the feel loop, the headless tests (run in parallel), the docs checks, and the ship-note skeleton.

## What to test

1. Ride the blue run and carve hard. Shoulders should feel like they lag the skis a little, then stop.
2. Hit a short kicker and watch your legs. They should reach down for the snow before you land.
3. Drop off a long cliff. Your knees should stay bent, not lock straight.
4. Land a jump. The crouch should happen quickly, then come back up.
5. Ride powder. Check that the rider no longer looks like they are standing tall the whole time.

## Scores before -> after

| scenario | before | after | fps (1%) | still failing |
|---|---|---|---|---|
| blue_chase | 14/16 | 16/16 | 60.0 (54.1) | - |
| blue_film | 14/16 | 16/16 | 60.0 (54.1) | - |
| carve_chase | 16/16 | 16/16 | 60.0 (54.3) | - |
| carve_film | 15/16 | 15/16 | 60.0 (54.1) | speed 29.02 (14..24) |
| cliffs_chase | 20/24 | 23/24 | 60.0 (54.3) | tToMin 0.4 (0.12..0.32) |
| cliffs_film | 22/24 | 24/24 | 60.0 (54.6) | - |
| pow_chase | 16/16 | 16/16 | 60.0 (54.3) | - |
| pow_film | 15/16 | 15/16 | 60.0 (54.1) | handFwd 0.23 (0.24..0.5) |

Before is commit 1c295d8. The fps column shows average fps, with 1% low in brackets.

## Tests

- Headless tests: 12 of 12 pass.
- Tests run: simpace, holdrot, staples, airspin, kicklanding (test map), trickdepth, crash, skieject, coach, challenges, skitune, kicklanding (Baldy).

## Still weak

- **Carve film speed:** 29 m/s. The scripted rider lets it run. It was 27 before.
- **Powder hands:** 0.23 m forward. Target is 0.24 or more.
- **Cliff in the chase run:** the rider bottoms out at 0.4 seconds when they brush the cliff face.
- **Frame rate:** the 1% low is 54 fps. The average is 60.
