# Mocap report

22 clips captured in 114 min. Targets compared: origin/claude/project-thread-ebmr8e:tools/feel/targets.json.

| clip | kind | cat | frames | posed | usable | turns | edge ch. | compr. | spins | hipApex | angul. | counter | landMin |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ath_goguen_verbier24 | athlete | freeride | 6138 | 27% | 2% | 5 | 3 | 0 | 0 | 0.93 | 9.25 | 9.77 |  |
| ath_eder_ultimate | athlete | freeride | 15004 | 26% | 1% | 8 | 1 | 0 | 0 | 0.91 | 3.90 | 13.13 |  |
| ath_richards_verbier26 | athlete | freeride | 4058 | 50% | 2% | 0 | 0 | 0 | 0 |  |  |  |  |
| ath_ligety_gs_slomo | athlete | carve | 4268 | 94% | 34% | 36 | 9 | 13 | 0 | 0.78 | 29.26 | 18.68 | 0.72 |
| ath_pow_squaw_slomo | athlete | pow | 787 | 85% | 8% | 3 | 0 | 1 | 0 | 0.89 | 6.68 | 24.59 | 0.62 |
| ath_pow_slomo_2016 | athlete | pow | 1642 | 34% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A_full | game | park | 14556 | 88% | 2% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B_full | game | park | 11492 | 66% | 3% | 8 | 0 | 1 | 0 | 0.93 | 6.15 | 16.33 | 0.72 |
| game_A01_rail_swap | game | park | 480 | 69% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A02_butter_180_360 | game | park | 480 | 99% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A03_backflip | game | park | 480 | 75% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A04_rock_drop | game | freeride | 480 | 99% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A05_270_pretzel | game | park | 480 | 80% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B01_rail_spin_carve | game | park | 480 | 62% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B02_bigair_flip | game | freeride | 480 | 49% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B03_kicker_flip | game | park | 480 | 55% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B04_carve_spray | game | carve | 480 | 50% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B05_hop_powder | game | pow | 480 | 60% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B06_log_rail_drop | game | park | 480 | 49% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B07_rock_rail | game | park | 480 | 51% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| kyle_sikrun_clip | kyle | freeride | 402 | 13% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |
| kyle_pov_clip | kyle | carve | 564 | 24% | 0% | 0 | 0 | 0 | 0 |  |  |  |  |

## Real athletes vs current targets.json

| scenario | key | measured p25-p75 (n) | target | overlap |
|---|---|---|---|---|
| carve | hipApex | 0.761..0.901 (49) | [0.5, 0.78] | 14% |
| carve | hipCross | 0.85..0.907 (13) | [0.86, 0.98] | 82% |
| carve | angulation | 7.535..34.925 (49) | [8, 26] | 66% |
| carve | counter | 8.458..24.564 (49) | [8, 35] | 100% |
| carve | handFwd | -0.058..0.103 (49) | [0.22, 0.45] | 0% |
| carve | handUp | -0.285..-0.116 (49) | [-0.38, -0.08] | 100% |
| carve | edgeChange | 0.3..0.45 (4) | [0.2, 0.4] | 67% |
| carve | incl | 18.944..49.68 (49) | [38, 56] | 38% |
| landing | hipPreLand | 0.853..0.877 (14) | [0.84, 1.0] | 100% |
| landing | landMin | 0.687..0.734 (14) | [0.42, 0.65] | 0% |
| landing | tToMin | too few | [0.12, 0.32] | |
| landing | recover | too few | [0.35, 0.9] | |
| pow | hipApex | 0.873..0.907 (3) | [0.58, 0.76] | 0% |
| pow | hipCross | too few | [0.82, 0.98] | |
| pow | angulation | 6.403..10.86 (3) | [0, 18] | 100% |
| pow | counter | 14.705..38.064 (3) | [10, 40] | 100% |
| pow | handFwd | 0.075..0.149 (3) | [0.24, 0.5] | 0% |
| pow | handUp | -0.351..-0.285 (3) | [-0.38, -0.05] | 100% |
| pow | edgeChange | too few | [0.2, 0.45] | |
| pow | incl | 30.117..38.275 (3) | [18, 40] | 100% |

## Differs (measured IQR overlaps target < 50%)

- carve.hipApex measured 0.761..0.901 vs target 0.5..0.78
- carve.handFwd measured -0.058..0.103 vs target 0.22..0.45
- carve.incl measured 18.944..49.68 vs target 38..56
- landing.landMin measured 0.687..0.734 vs target 0.42..0.65
- pow.hipApex measured 0.873..0.907 vs target 0.58..0.76
- pow.handFwd measured 0.075..0.149 vs target 0.24..0.5
